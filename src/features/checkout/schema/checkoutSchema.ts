import { z } from 'zod';

/**
 * The shipping-address schema.
 *
 * One schema, two jobs: it validates the form AND it *is* the source of the form's
 * TypeScript type (`z.infer`). Hand-writing an `AddressFormValues` interface next to a
 * separate validator is how the two drift apart — you add a field to the type, forget the
 * validator, and ship a form that silently accepts garbage.
 *
 * A note on the error messages: every one of them says what to do, not what went wrong.
 * "Invalid input" is a non-message. "Enter a 6-digit PIN code" tells the user exactly how
 * to get unstuck, which is the entire point of validation copy.
 */

/** Digits only, exactly 6 — Indian PIN codes. Anchored, or `.test()` would match a substring. */
const PIN_CODE = /^\d{6}$/;
/** 10 digits, first one 6-9 — the Indian mobile numbering plan. */
const PHONE = /^[6-9]\d{9}$/;

export const addressSchema = z.object({
  fullName: z
    .string()
    .trim()
    // `.trim()` runs BEFORE the length check, so a field containing only spaces fails as
    // empty instead of passing a `.min(2)` on whitespace. Order of operations matters.
    .min(2, 'Enter the recipient’s full name.')
    .max(80, 'That name is too long — 80 characters maximum.'),

  line1: z
    .string()
    .trim()
    .min(4, 'Enter the house or flat number and the street.')
    .max(120, 'Keep the first address line under 120 characters.'),

  // `.optional()` after the transform: an empty input yields '' (inputs are never
  // undefined), so we normalise '' -> undefined ourselves rather than sending the server
  // an empty string it would have to special-case.
  line2: z
    .string()
    .trim()
    .max(120, 'Keep the second address line under 120 characters.')
    .optional()
    .transform((value) => (value === '' ? undefined : value)),

  city: z.string().trim().min(2, 'Enter your city.').max(60, 'That city name is too long.'),

  state: z.string().trim().min(2, 'Select or enter your state.').max(60, 'That state name is too long.'),

  postalCode: z
    .string()
    .trim()
    .regex(PIN_CODE, 'Enter a 6-digit PIN code, e.g. 560001.'),

  country: z.string().trim().min(2, 'Enter your country.'),

  phone: z
    .string()
    .trim()
    .regex(PHONE, 'Enter a 10-digit mobile number so the courier can reach you.'),
});

/**
 * The form's value type is DERIVED, not declared. `z.input` is what the form fields hold
 * before transforms run; `z.output` is what the resolver hands to `onSubmit`. They differ
 * here because of `line2`'s transform, and conflating them is a real source of type pain
 * with react-hook-form + zod.
 */
export type AddressFormInput = z.input<typeof addressSchema>;
export type AddressFormValues = z.output<typeof addressSchema>;

export const emptyAddress: AddressFormInput = {
  fullName: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
  phone: '',
};

/** The list is short enough to ship client-side, and a Select beats a free-text state field. */
export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export const stateOptions = INDIAN_STATES.map((state) => ({ value: state, label: state }));
