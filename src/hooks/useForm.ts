import { useCallback, useState } from 'react';

type Values = Record<string, string>;
type Errors = Record<string, string>;

interface UseFormOptions {
  initialValues: Values;
  validate?: (values: Values) => Errors;
  onSubmit?: (values: Values) => void;
}

export function useForm({ initialValues, validate, onSubmit }: UseFormOptions) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const handleChange = useCallback((name: string, value: string) => {
    setValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleBlur = useCallback(
    (name: string) => {
      setTouched((prev) => ({ ...prev, [name]: true }));
      if (validate) setErrors(validate({ ...values, [name]: values[name] }));
    },
    [validate, values],
  );

  const handleSubmit = useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();
      const nextErrors = validate ? validate(values) : {};
      setErrors(nextErrors);
      setTouched(Object.fromEntries(Object.keys(values).map((k) => [k, true])));
      if (Object.keys(nextErrors).length === 0) onSubmit?.(values);
    },
    [onSubmit, validate, values],
  );

  const reset = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setTouched({});
  }, [initialValues]);

  return { values, errors, touched, handleChange, handleBlur, handleSubmit, reset } as const;
}
