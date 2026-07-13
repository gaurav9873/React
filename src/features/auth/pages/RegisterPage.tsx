import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, User } from 'lucide-react';
import { Alert, Button, Card, Input } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/apiClient';
import { registerSchema, type RegisterFormValues } from '../schema/authSchema';
import { PasswordStrengthMeter } from '../components/PasswordStrengthMeter';

interface LocationState {
  from?: { pathname: string };
}

/**
 * CONTROLLED vs UNCONTROLLED — the real answer to "how do you optimise a large form".
 *
 * The controlled pattern everyone writes first:
 *
 *   const [email, setEmail] = useState('');
 *   <input value={email} onChange={(e) => setEmail(e.target.value)} />
 *
 * React owns the value. Every keystroke calls setState, which re-renders the component
 * that owns the state — and therefore its entire subtree. On a 5-field form nobody
 * notices. On a 40-field checkout with a validation pass and a few `useMemo`s per field,
 * every single keypress re-renders the whole form and you get visible input lag. The
 * usual "fixes" (memo every field, split state per field, debounce the onChange) are all
 * ways of coping with a design decision that was wrong to begin with.
 *
 * react-hook-form is UNCONTROLLED by design. `{...register('email')}` spreads a `ref`
 * (plus name/onChange/onBlur) onto the input, and the DOM node keeps the value — exactly
 * as an HTML form has done since 1995. RHF reads values off the refs when it needs them
 * (on submit, on blur, on validate). Typing therefore causes ZERO React re-renders: it is
 * a DOM node updating itself, which is what DOM nodes are good at. The component re-renders
 * only when something React actually needs to display changes — an error message
 * appearing, `isSubmitting` flipping.
 *
 * That is the whole trick, and it's why "uncontrolled + refs" is the honest answer to
 * form performance rather than "wrap everything in memo".
 *
 * The cost of uncontrolled: to RENDER something derived from a field (this page's password
 * strength meter), you have to opt back into a subscription. `useWatch` is that opt-in —
 * and note it is called inside a CHILD component below, not here. Calling `watch('password')`
 * in this component would re-render the entire form on every keystroke and hand back the
 * exact performance problem we came here to avoid. Subscribing in the leaf that needs the
 * value confines the re-render to that leaf. This is the same "push state down" principle
 * as the memoized cart selector, applied to forms.
 */
export function RegisterPage() {
  const { register: registerUser, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state as LocationState | null;
  const from = state?.from?.pathname ?? '/';

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    shouldFocusError: true,
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  if (isAuthenticated) return <Navigate to={from} replace />;

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      // `confirmPassword` never leaves the browser. It is a UX device to catch a typo, not
      // a credential — sending it would just be a second copy of the password in transit
      // and in the server's request logs.
      await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      navigate(from, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.details) {
          for (const [field, messages] of Object.entries(error.details)) {
            if (
              field === 'name' ||
              field === 'email' ||
              field === 'password'
            ) {
              setError(field, { type: 'server', message: messages[0] });
            }
          }
        }
        // 409 CONFLICT here means "email already registered". Note the server chooses how
        // much to leak: a generic "could not create the account" avoids confirming which
        // addresses have accounts (an enumeration oracle), at a real cost in usability.
        // Most consumer shops take the usability; a bank does not. It is a decision, and
        // it should be a conscious one — this page just renders whatever the server said.
        setError('root.serverError', { message: error.message });
        return;
      }
      setError('root.serverError', {
        message: 'Something went wrong. Please try again.',
      });
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <Card>
        <Card.Header>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            It takes about twenty seconds.
          </p>
        </Card.Header>

        <Card.Body>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {errors.root?.serverError && (
              <div role="alert">
                <Alert variant="error" title="We couldn't create your account">
                  {errors.root.serverError.message}
                </Alert>
              </div>
            )}

            <Input
              label="Full name"
              autoComplete="name"
              autoFocus
              leftIcon={<User className="size-4" aria-hidden="true" />}
              error={errors.name?.message}
              aria-invalid={Boolean(errors.name)}
              {...register('name')}
            />

            <Input
              label="Email"
              type="email"
              autoComplete="email"
              leftIcon={<Mail className="size-4" aria-hidden="true" />}
              error={errors.email?.message}
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />

            <div>
              <Input
                label="Password"
                type="password"
                // "new-password" is the token that makes a password manager OFFER to
                // generate and save one, instead of trying to autofill an existing login.
                autoComplete="new-password"
                hint="At least 8 characters, with a letter and a number."
                error={errors.password?.message}
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
              {/* The subscription lives in here, not in the page — see the header comment. */}
              <PasswordStrengthField control={control} />
            </div>

            <Input
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              disabled={isSubmitting}
            >
              Create account
            </Button>
          </form>
        </Card.Body>

        <Card.Footer>
          <p className="text-center text-sm text-slate-600 dark:text-slate-400">
            Already have an account?{' '}
            <Link
              to="/login"
              state={location.state}
              className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Sign in
            </Link>
          </p>
        </Card.Footer>
      </Card>
    </div>
  );
}

/**
 * An isolation boundary. `useWatch` subscribes THIS component — and only this component —
 * to the `password` field, so a keystroke re-renders a 20-line meter instead of a 4-field
 * form. Same information, a fraction of the work, and it scales: on a 40-field form the
 * difference between `watch()` in the parent and `useWatch` in the leaf is the difference
 * between a form that lags and one that doesn't.
 */
function PasswordStrengthField({ control }: { control: Control<RegisterFormValues> }) {
  const password = useWatch({ control, name: 'password' });
  return <PasswordStrengthMeter password={password ?? ''} />;
}

export default RegisterPage;
