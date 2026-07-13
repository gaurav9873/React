import { useEffect, useId, useRef, useState } from 'react';
import type { AxiosProgressEvent } from 'axios';
import { UploadCloud, X, ImageOff } from 'lucide-react';
import { Button, Alert } from '@/components/ui';
import { http, ApiError } from '@/lib/apiClient';
import { cn } from '@/lib/cn';
import type { ApiSuccess } from '@/types/api';

/* ------------------------------------------------------------------ */
/* Client-side constraints                                             */
/* ------------------------------------------------------------------ */

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;

/**
 * These checks are a UX FEATURE, NOT A SECURITY CONTROL.
 *
 * Every line of validation below runs in a browser we do not control. An attacker does not
 * use our form: they `curl -F image=@shell.php` straight at the endpoint, or they open
 * devtools and delete this function. The `accept` attribute on the input is a filter in a
 * file picker, nothing more — the OS dialog will happily hand over any file if you switch
 * it to "All files".
 *
 * What these checks buy us is real, just not security: the user learns in 5ms — instead of
 * after a 30-second upload on hotel wifi — that their 40MB TIFF is not going to work. That
 * is worth doing. It is simply not the same job as the server's.
 *
 * The SERVER must independently: cap the body size (before buffering it!), sniff the real
 * MIME type from the file's magic bytes rather than trusting the multipart `Content-Type`
 * header (which the client also picks), re-encode or strip the image to destroy any
 * embedded payload, generate its own filename (never echo the user's — `../../etc/passwd`
 * is a filename), and serve the result from a separate origin or with
 * `Content-Disposition: attachment` so a file that manages to be HTML cannot execute as
 * script on our origin. `file.type` here is a string the client supplied. Treat it as one.
 */
function validateFile(file: File): string | null {
  if (!ACCEPTED.includes(file.type as (typeof ACCEPTED)[number])) {
    return 'That file type isn’t supported. Use a JPEG, PNG, WebP or AVIF image.';
  }
  if (file.size > MAX_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    return `That image is ${mb} MB. The limit is 2 MB — try compressing it first.`;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

interface ImageUploadProps {
  /** The currently-saved image URL (from the server), or null. */
  value: string | null;
  onChange: (url: string | null) => void;
  label?: string;
  shape?: 'square' | 'circle';
  error?: string;
}

type UploadState =
  | { phase: 'idle' }
  | { phase: 'uploading'; progress: number }
  | { phase: 'error'; message: string };

export function ImageUpload({
  value,
  onChange,
  label = 'Product image',
  shape = 'square',
  error,
}: ImageUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [state, setState] = useState<UploadState>({ phase: 'idle' });
  const [isDragging, setIsDragging] = useState(false);

  /** The local, instant preview — an object URL pointing at the File in memory. */
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  /**
   * The in-flight request's controller, in a ref because cancelling must not re-render, and
   * because the value must survive re-renders (a `let` inside the component body would be
   * reset on every one).
   */
  const abortRef = useRef<AbortController | null>(null);

  /**
   * THE MEMORY LEAK, and why this cleanup is not optional.
   *
   * `URL.createObjectURL(file)` does not "make a string" — it registers a strong reference
   * from the document to the underlying Blob and hands you a handle. That Blob is the whole
   * file, held in memory. The reference lives until the document is unloaded OR you call
   * `URL.revokeObjectURL`. Garbage collection will NOT reclaim it: from the GC's point of
   * view the document is still pointing at it, and it is doing exactly what you asked.
   *
   * So in an admin panel where someone edits forty products in one session, previewing a
   * 2MB image each time and never revoking, you have leaked 80MB into a tab that is never
   * reloaded — and it is invisible in the JS heap snapshot, because the Blob is not on the
   * JS heap. This is the classic object-URL leak, it is a favourite interview question, and
   * this five-line effect is the entire fix.
   *
   * The effect is keyed on `previewUrl`, so it revokes the PREVIOUS url when a new file is
   * picked, and the last one on unmount. Revoking eagerly inside the change handler would
   * be wrong — the <img> may not have finished decoding it yet.
   */
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  // On unmount, kill any upload still in flight. Without this the request runs to
  // completion into a component that no longer exists — wasted bandwidth, and (before the
  // guards below) a setState on an unmounted tree.
  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function upload(file: File) {
    const validationError = validateFile(file);
    if (validationError) {
      setState({ phase: 'error', message: validationError });
      return;
    }

    // Abort a previous upload if the user picks a second file while the first is going.
    // Otherwise two responses race and the LOSER may land last — the admin ends up with
    // the image they replaced.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPreviewUrl(URL.createObjectURL(file));
    setState({ phase: 'uploading', progress: 0 });

    // Multipart, not base64-in-JSON: base64 inflates the payload by ~33% and forces the
    // whole file through JSON.stringify and the JSON parser on both ends. The field name
    // ('image') is the contract with multer on the server.
    const formData = new FormData();
    formData.append('image', file);

    try {
      // `http`, not `api.post` — the wrapper unwraps the envelope but does not expose the
      // per-request axios config we need for `onUploadProgress` and `signal`. Reaching for
      // the underlying instance here (and unwrapping by hand) is the right call; widening
      // `api.post`'s signature for one caller is not.
      const response = await http.post<ApiSuccess<{ url: string }>>(
        '/uploads/image',
        formData,
        {
          signal: controller.signal,

          // Note we do NOT set Content-Type. Axios detects the FormData body and lets the
          // browser set `multipart/form-data; boundary=----WebKitFormBoundary...`. Setting
          // it by hand omits the boundary, and the server cannot parse a multipart body
          // whose part separator it was never told.

          /**
           * Real progress, not a fake animated bar.
           *
           * `onUploadProgress` is axios's wrapper over XHR's `upload.onprogress` event —
           * which is the reason this component uses XHR-based axios and not `fetch()`.
           * `fetch` has no upload-progress event at all (the ReadableStream request-body
           * API that would enable it is still not usable in practice), so "show upload
           * progress" is one of the few remaining places where XHR genuinely wins.
           *
           * `event.total` can be undefined when the size is not computable, so the
           * fallback matters — `loaded / undefined` is NaN, and a NaN% progress bar
           * renders at width: NaN% (i.e. nothing) with no error anywhere.
           */
          onUploadProgress: (event: AxiosProgressEvent) => {
            const total = event.total ?? file.size;
            const progress = total > 0 ? Math.round((event.loaded / total) * 100) : 0;
            setState({ phase: 'uploading', progress });
          },
        },
      );

      const url = response.data.data.url;
      onChange(url);
      setState({ phase: 'idle' });

      // The server's URL has replaced the local blob, so the preview is dead weight. The
      // effect above revokes the old object URL when this state change lands.
      setPreviewUrl(null);
    } catch (err) {
      // An abort is not a failure — it is the user changing their mind. Rendering "upload
      // failed" for a cancellation the user themselves triggered is a lie.
      if (controller.signal.aborted) {
        setState({ phase: 'idle' });
        setPreviewUrl(null);
        return;
      }
      setState({
        phase: 'error',
        message:
          err instanceof ApiError ? err.message : 'The upload failed. Please try again.',
      });
      setPreviewUrl(null);
    }
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    // Both preventDefault calls are mandatory. The browser's DEFAULT behaviour for a
    // dropped file is to navigate the tab to it — the SPA is simply gone, unsaved form and
    // all. You must also preventDefault on dragOver, or the drop event never fires at all:
    // the element is not a valid drop target until it says so by cancelling dragover.
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files[0];
    if (file) void upload(file);
  }

  const displayUrl = previewUrl ?? value;
  const isUploading = state.phase === 'uploading';

  return (
    <div>
      <span
        id={`${inputId}-label`}
        className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
      >
        {label}
      </span>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 transition',
          isDragging
            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30'
            : 'border-slate-300 dark:border-slate-700',
          error && 'border-rose-400',
        )}
      >
        {displayUrl ? (
          <div className="relative">
            <img
              src={displayUrl}
              alt="Selected image preview"
              className={cn(
                'size-32 object-cover',
                shape === 'circle' ? 'rounded-full' : 'rounded-lg',
                isUploading && 'opacity-50',
              )}
            />
            {!isUploading && (
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setPreviewUrl(null);
                  // Reset the input's value, or picking the SAME file again fires no
                  // change event (the value didn't change) and the user thinks the
                  // control is broken. A genuinely surprising bit of DOM behaviour.
                  if (inputRef.current) inputRef.current.value = '';
                }}
                aria-label="Remove image"
                className="absolute -right-2 -top-2 rounded-full bg-slate-900 p-1 text-white shadow hover:bg-slate-700"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
          <span
            aria-hidden="true"
            className="flex size-32 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800"
          >
            <ImageOff className="size-8" />
          </span>
        )}

        {isUploading ? (
          <div className="w-full max-w-xs">
            {/* A real progressbar role with real values. `aria-valuenow` is what makes the
                percentage audible; a styled div with a width is invisible to a screen
                reader, and an upload with no perceivable progress is indistinguishable
                from a hang. */}
            <div
              role="progressbar"
              aria-valuenow={state.progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Upload progress"
              className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
            >
              <div
                className="h-full rounded-full bg-indigo-600 transition-[width] duration-150"
                style={{ width: `${state.progress}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
                Uploading… {state.progress}%
              </span>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => abortRef.current?.abort()}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-center text-sm text-slate-600 dark:text-slate-400">
              Drag an image here, or{' '}
              {/*
                THE FILE INPUT.

                It is `sr-only` (clipped to a 1px box), NOT `display: none` and NOT
                `visibility: hidden`. This is the entire accessibility story of a custom
                file picker, and it is the detail almost every hand-rolled one gets wrong:

                  - `display: none` and `visibility: hidden` remove the element from the
                    accessibility tree AND from the tab order. A keyboard user tabbing
                    through the form skips straight past it. There is then NO WAY to attach
                    a file without a mouse — the pretty <div> you drew is not focusable and
                    not a control. You have built a form a keyboard user cannot complete.
                  - `sr-only` keeps the input rendered, focusable and announced ("Choose
                    file, button"). It is merely painted outside the viewport.
                  - The <label> is what makes the visible text a click target: clicking a
                    label forwards the activation to its input, so the styled label IS the
                    button, for free, with correct semantics and no JS.
                  - `focus-within` on the label gives the visible focus ring, because the
                    focus is really on the invisible input. Without it, a keyboard user
                    tabs to a control whose focus they cannot see — which is WCAG 2.4.7.

                A `<div role="button" onClick={() => inputRef.current.click()}>` is the
                popular alternative and it is strictly worse: you now have to reimplement
                Enter/Space activation, focus, and the accessible name by hand, and you
                still need the real input in the DOM anyway.
              */}
              <label
                htmlFor={inputId}
                className="cursor-pointer rounded font-medium text-indigo-600 underline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-600 dark:text-indigo-400"
              >
                browse for one
                <input
                  ref={inputRef}
                  id={inputId}
                  type="file"
                  className="sr-only"
                  // A hint to the file picker, not a guarantee — see validateFile().
                  accept={ACCEPTED.join(',')}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void upload(file);
                  }}
                />
              </label>
            </p>
            <p className="text-xs text-slate-400">JPEG, PNG, WebP or AVIF &middot; up to 2 MB</p>
          </>
        )}
      </div>

      {(state.phase === 'error' || error) && (
        <div role="alert" className="mt-2">
          <Alert variant="error">
            {state.phase === 'error' ? state.message : error}
          </Alert>
        </div>
      )}

      {/* A polite announcement of the outcome. The visual change (a preview appearing) is
          not perceivable to a screen-reader user; this is. */}
      <p aria-live="polite" className="sr-only">
        {value && state.phase === 'idle' ? 'Image uploaded.' : ''}
      </p>

      <span className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
        <UploadCloud className="size-3.5" aria-hidden="true" />
        Uploads are re-validated and re-encoded on the server.
      </span>
    </div>
  );
}
