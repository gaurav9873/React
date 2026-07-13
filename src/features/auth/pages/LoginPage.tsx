import { useState } from 'react';
import { Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Mail, Info } from 'lucide-react';
import { Alert, Button, Card, Input } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/apiClient';
import { loginSchema, type LoginFormValues } from '../schema/authSchema';

/** Shape of the state ProtectedRoute stuffs into `navigate('/login', { state })`. */
interface LocationState {
  from?: { pathname: string };
}

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);

  const state = location.state as LocationState | null;
  // The page the user was trying to reach before ProtectedRoute bounced them here.
  // Sending everyone to '/' after login is a small, constant tax on every deep link.
  const from = state?.from?.pathname ?? '/';

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    shouldFocusError: true,
    defaultValues: { email: '', password: '' },
  });

  // Already signed in and someone navigated to /login — bounce them out during render
  // rather than in an effect, so the form never flashes on screen.
  if (isAuthenticated) return <Navigate to={from} replace />;

  const onSubmit = async (values: LoginFormValues) => {
    try {
      await login(values);
      // `replace`, not `push`. Otherwise the Back button takes the freshly-logged-in user
      // straight back to the login page — which, being already authenticated, immediately
      // redirects them forward again. A history loop the user cannot escape with Back.
      navigate(from, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        /**
         * Server-side field errors (`error.details`) get mapped back onto the exact fields
         * they belong to. This is what makes a server 422 feel like client validation
         * rather than a mysterious banner — and it is why the API bothers to return
         * `details` keyed by field name at all.
         */
        if (error.details) {
          for (const [field, messages] of Object.entries(error.details)) {
            if (field === 'email' || field === 'password') {
              setError(field, { type: 'server', message: messages[0] });
            }
          }
        }

        // Anything without a field home becomes a form-level error. RHF's `root` namespace
        // exists precisely for errors that belong to the FORM, not to a field: "invalid
        // credentials" is not the email's fault or the password's, it is about the pair.
        setError('root.serverError', {
          type: String(error.code),
          message: error.message,
        });
        return;
      }

      setError('root.serverError', {
        message: 'Something went wrong. Please try again.',
      });
    }
  };

  const fillDemo = (email: string, password: string) => {
    // `shouldValidate` so the fields don't sit there looking pristine-but-unvalidated, and
    // `shouldDirty` so any "unsaved changes" guard sees them as user-provided.
    setValue('email', email, { shouldValidate: true, shouldDirty: true });
    setValue('password', password, { shouldValidate: true, shouldDirty: true });
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <Card>
        <Card.Header>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Sign in
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Welcome back to ShopSphere.
          </p>
        </Card.Header>

        <Card.Body>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {errors.root?.serverError && (
              // role="alert" gives this an implicit aria-live="assertive": it is injected
              // into the DOM *after* the user acted, so without the role a screen-reader
              // user would submit, hear nothing, and have no idea the attempt failed.
              <div role="alert">
                <Alert variant="error" title="We couldn't sign you in">
                  {errors.root.serverError.message}
                </Alert>
              </div>
            )}

            <Input
              label="Email"
              type="email"
              autoComplete="email"
              // autoFocus on a page whose ONLY purpose is this form is one of the few
              // places it is not user-hostile. On a content page it would be.
              autoFocus
              leftIcon={<Mail className="size-4" aria-hidden="true" />}
              error={errors.email?.message}
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />

            <div>
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                // "current-password" (not "password") is what tells a password manager to
                // OFFER a saved credential rather than to generate a new one.
                autoComplete="current-password"
                error={errors.password?.message}
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                // The button's own label must describe the ACTION, and aria-pressed must
                // describe the STATE. "Show password" alone leaves a screen-reader user
                // unable to tell whether the password is currently exposed.
                aria-pressed={showPassword}
              >
                {showPassword ? (
                  <EyeOff className="size-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="size-3.5" aria-hidden="true" />
                )}
                {showPassword ? 'Hide password' : 'Show password'}
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              // Disabled ONLY while in flight. A double-click on a login button is a real
              // thing users do, and two concurrent POSTs to /auth/login means two refresh
              // tokens issued, one of which is immediately orphaned.
              disabled={isSubmitting}
            >
              Sign in
            </Button>
          </form>

          <DemoCredentials onFill={fillDemo} />
        </Card.Body>

        <Card.Footer>
          <p className="text-center text-sm text-slate-600 dark:text-slate-400">
            New here?{' '}
            <Link
              to="/register"
              state={location.state}
              className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Create an account
            </Link>
          </p>
        </Card.Footer>
      </Card>
    </div>
  );
}

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@shopsphere.dev', password: 'Admin@123' },
  { role: 'Customer', email: 'user@shopsphere.dev', password: 'User@123' },
] as const;

function DemoCredentials({
  onFill,
}: {
  onFill: (email: string, password: string) => void;
}) {
  return (
    <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/50">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
        <Info className="size-3.5" aria-hidden="true" />
        Demo credentials
      </p>
      <ul className="mt-2 space-y-1.5">
        {DEMO_ACCOUNTS.map((account) => (
          <li key={account.email} className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
              {account.email} / {account.password}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onFill(account.email, account.password)}
              aria-label={`Fill the form with the ${account.role} demo account`}
            >
              Use {account.role}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default LoginPage;
