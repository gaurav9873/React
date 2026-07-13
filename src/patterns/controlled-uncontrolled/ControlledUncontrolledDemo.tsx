import { useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { useRenderCount } from '@/hooks';
import { DemoPanel, DemoSection, Metric, MetricGrid, SplitView, Takeaway } from '../_shared/DemoShell';
import { SMALL_CATALOGUE } from '../_shared/demoData';
import { HybridInput } from './HybridInput';

/* ------------------------------------------------------------------ */
/* 1. CONTROLLED — useState, one render per keystroke                  */
/* ------------------------------------------------------------------ */

function ControlledSearch() {
  const [query, setQuery] = useState('');
  const renders = useRenderCount();

  // The payoff for re-rendering on every keystroke: everything below is DERIVED, live, from
  // the current value. None of this is possible without a render per keystroke.
  const matches = SMALL_CATALOGUE.filter((product) =>
    product.title.toLowerCase().includes(query.toLowerCase()),
  );
  const tooLong = query.length > 20;

  return (
    <DemoPanel
      title="Controlled — useState"
      tone="neutral"
      footer="React state is the single source of truth. The DOM node just displays it."
    >
      <label className="block space-y-1">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          Search (controlled)
        </span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value.toUpperCase())}
          aria-invalid={tooLong}
          placeholder="type here…"
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
      </label>

      <MetricGrid>
        <Metric label="Renders" value={renders} tone="bad" hint="one per keystroke" />
        <Metric label="Live matches" value={matches.length} tone="good" />
      </MetricGrid>

      <ul className="mt-2 space-y-1 text-xs">
        {/* FORMATTING on every keystroke — the input force-uppercases as you type. */}
        <li className="text-slate-600 dark:text-slate-400">
          Formatted on the fly: <code className="font-mono">{query || '—'}</code>
        </li>
        {/* VALIDATION on every keystroke. */}
        {tooLong ? (
          <li role="alert" className="text-red-600 dark:text-red-400">
            Too long — search terms are capped at 20 characters.
          </li>
        ) : null}
        {/* DERIVED UI on every keystroke: live results. */}
        {query && matches.length > 0 ? (
          <li className="text-slate-600 dark:text-slate-400">
            Top hit: {matches[0].title}
          </li>
        ) : null}
      </ul>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 2. UNCONTROLLED — useRef + defaultValue, zero renders               */
/* ------------------------------------------------------------------ */

function UncontrolledSearch() {
  // The DOM node is the source of truth. React never sees the value until we ask for it.
  const inputRef = useRef<HTMLInputElement>(null);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const renders = useRenderCount();

  return (
    <DemoPanel
      title="Uncontrolled — useRef + defaultValue"
      tone="good"
      footer="Zero renders while typing. This is what react-hook-form does, and why it is fast."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          // Read the value ONCE, at the moment it matters.
          setSubmitted(inputRef.current?.value ?? '');
        }}
        className="space-y-2"
      >
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Search (uncontrolled)
          </span>
          <input
            ref={inputRef}
            // `defaultValue`, NOT `value`. Passing `value` without `onChange` makes the input
            // read-only and React warns; `defaultValue` seeds the DOM node and then lets go.
            defaultValue=""
            placeholder="type here… (React is not watching)"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>

        <Button type="submit" size="sm" variant="outline">
          Read the value
        </Button>
      </form>

      <MetricGrid>
        <Metric
          label="Renders"
          value={renders}
          tone="good"
          hint="typing causes none at all"
        />
        <Metric label="Last read" value={submitted === null ? '—' : submitted || '(empty)'} />
      </MetricGrid>

      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
        The cost: React has no idea what is in the box until you ask. No live validation, no
        formatting, no derived UI — nothing can react to a keystroke, because nothing knows one
        happened.
      </p>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 3. HYBRID — useControllableState, either mode                       */
/* ------------------------------------------------------------------ */

function HybridDemo() {
  const [coupon, setCoupon] = useState('');

  return (
    <DemoPanel
      title="Hybrid — useControllableState (what real design systems ship)"
      footer="Left: nobody is driving it. Right: the parent is driving it — and TRANSFORMING every change on the way through."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-medium text-slate-500">
            UNCONTROLLED: <code className="font-mono">{'<HybridInput defaultValue="" />'}</code>
          </p>
          <HybridInput
            label="Gift note"
            defaultValue=""
            hint="The component owns this value. The parent is not involved."
          />
        </div>

        <div>
          <p className="mb-2 text-xs font-medium text-slate-500">
            CONTROLLED:{' '}
            <code className="font-mono">{'<HybridInput value={coupon} onChange={…} />'}</code>
          </p>
          <HybridInput
            label="Coupon code"
            value={coupon}
            // The parent REJECTS and TRANSFORMS: uppercase, alphanumeric only, max 8 chars.
            // Only possible because the component reports up and waits, rather than
            // optimistically updating itself.
            onChange={(next) => setCoupon(next.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
            hint="Parent state: uppercased, alphanumeric, capped at 8. Try typing lowercase or a symbol."
          />
          <p className="mt-1 text-[0.6875rem] text-slate-500">
            Parent holds: <code className="font-mono">{coupon || '""'}</code>
          </p>
        </div>
      </div>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 4. THE CLASSIC BUG — uncontrolled → controlled mid-life             */
/* ------------------------------------------------------------------ */

function ModeSwitchBugDemo() {
  // The bug, staged exactly as it happens in real life: the value is fetched, so it starts as
  // `undefined` and becomes a string when the request lands.
  const [savedAddress, setSavedAddress] = useState<string | undefined>(undefined);

  return (
    <DemoSection
      title="The classic bug: switching uncontrolled → controlled mid-life"
      description="Type into the input, put the cursor in the MIDDLE of your text, then press the button. Watch the cursor jump to the end — and watch the console."
    >
      <DemoPanel tone="bad" title="value: undefined → string">
        <div className="space-y-3">
          {/*
            React decides which strategy to use for a DOM input by looking at whether `value` is
            `undefined`. `undefined` ⇒ uncontrolled: the browser owns the text, React does not
            touch it. A string ⇒ controlled: React owns the text and rewrites the DOM node's
            value on every render.

            When the prop flips from `undefined` to a string, React swaps strategies mid-flight.
            It logs:

              "A component is changing an uncontrolled input to be controlled. This is likely
               caused by the value changing from undefined to a defined value, which should not
               happen."

            And the user-visible symptom is worse than the warning: assigning to `input.value`
            resets the selection range, so THE CURSOR JUMPS TO THE END. On a phone number field
            where the user is fixing a digit in the middle, this is maddening and nobody can ever
            reproduce it.
          */}
          <input
            value={savedAddress}
            onChange={(event) => setSavedAddress(event.target.value)}
            placeholder="Delivery address"
            className="w-full rounded-lg border border-red-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-red-800 dark:bg-slate-950 dark:text-slate-100"
          />

          <Button
            size="sm"
            variant="danger"
            onClick={() => setSavedAddress('221B Baker Street, London')}
          >
            Simulate “saved address loaded from the API”
          </Button>

          <Button size="sm" variant="ghost" onClick={() => setSavedAddress(undefined)}>
            Reset to undefined (and back to uncontrolled — React warns about this too)
          </Button>
        </div>
      </DemoPanel>

      <Takeaway variant="warning" title="The fix is one character">
        <p>
          Initialise the state with an empty string, not <code>undefined</code>:{' '}
          <code>useState(&apos;&apos;)</code>, not <code>useState&lt;string | undefined&gt;()</code>.
          The input is then controlled from its very first render and never switches strategy.
        </p>
        <p>
          If the value genuinely arrives later, either seed it with <code>&apos;&apos;</code> and
          fill it in when the data lands, or do not render the form until the data is there.
          Whichever you choose, <em>decide the mode once and never change it</em> — which is
          exactly the invariant <code>useControllableState</code> enforces with its dev error.
        </p>
      </Takeaway>
    </DemoSection>
  );
}

/* ------------------------------------------------------------------ */

export function ControlledUncontrolledDemo() {
  return (
    <div className="space-y-8">
      <Takeaway title="The actual trade-off">
        <p>
          <strong>Controlled</strong> — React state is the source of truth. You pay{' '}
          <em>one render per keystroke</em>, and in exchange you can validate, format, mask, and
          derive UI on every keystroke. Anything that must react <em>while</em> the user types has
          to be controlled.
        </p>
        <p>
          <strong>Uncontrolled</strong> — the DOM node is the source of truth. Typing causes{' '}
          <em>zero renders</em>, and you read the value when you need it (usually on submit). This
          is exactly what <code>react-hook-form</code> does with its uncontrolled{' '}
          <code>register()</code> API, and it is why it out-performs Formik on a 40-field form:
          Formik re-rendered the whole form on every keystroke.
        </p>
        <p>
          <strong>Default to controlled.</strong> A render per keystroke is not a performance
          problem for a normal form — React can do that thousands of times a second. Reach for
          uncontrolled when you have a large form, a file input (which is{' '}
          <em>always</em> uncontrolled — you cannot set <code>input.files</code> from JS), or an
          integration with a non-React widget.
        </p>
      </Takeaway>

      <DemoSection
        title="The same search box, built both ways"
        description="Watch the render counters as you type in each one."
      >
        <SplitView>
          <ControlledSearch />
          <UncontrolledSearch />
        </SplitView>
      </DemoSection>

      <DemoSection title="…and built to be either">
        <HybridDemo />
      </DemoSection>

      <ModeSwitchBugDemo />
    </div>
  );
}

export default ControlledUncontrolledDemo;
