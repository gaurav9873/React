import { z } from 'zod';

/**
 * The product form's schema.
 *
 * Every numeric field is modelled as a STRING that transforms to a number, not as
 * `z.coerce.number()`. The reason is that `<input>` values are always strings — there is no
 * such thing as an empty number input; there is an input whose value is `''`. With
 * `z.coerce.number()`, `Number('')` is 0, so a blank price field silently validates as a
 * FREE PRODUCT. Coercion is not validation. Parsing the string ourselves lets "empty" and
 * "zero" stay two different things, which they very much are when the field is a price.
 */

const money = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter a ${label}.`)
    .refine((value) => !Number.isNaN(Number(value)), `The ${label} must be a number.`)
    .refine((value) => Number(value) >= 0, `The ${label} can’t be negative.`)
    .transform(Number);

export const productSchema = z
  .object({
    /**
     * These rules MIRROR `server/src/modules/products/product.schema.ts` exactly — same
     * length bounds, same character class. They did not always, and the bug that caused is
     * the best possible argument for sharing a schema:
     *
     *   client: .max(32) and /^[A-Z0-9-]+$/i   (case-INsensitive)
     *   server: .max(40) and /^[A-Z0-9-]+$/    (uppercase only)
     *
     * So an admin typing `abc-123` sailed through the form, hit the API, and got back a
     * 422 the UI had already promised could not happen. Client-side validation that is
     * LOOSER than the server's is not a nicety that occasionally annoys someone — it is a
     * promise the client cannot keep, and it surfaces as a "the save button is broken" bug
     * report that takes an afternoon to reproduce.
     *
     * The `.transform` is the friendlier half of the fix: rather than scolding the user for
     * typing lowercase, normalise it. Validation should reject what is genuinely invalid
     * and quietly fix what is merely unconventional.
     *
     * The real fix, in a production monorepo, is one schema in a shared package that both
     * sides import — see docs/09-forms-and-api.md §8. Duplicating it here is a deliberate
     * concession to keeping the client and server independently runnable.
     */
    sku: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, 'A SKU needs at least 3 characters.')
      .max(40, 'Keep the SKU under 40 characters.')
      .regex(/^[A-Z0-9-]+$/, 'A SKU can only contain letters, numbers and hyphens.'),

    title: z
      .string()
      .trim()
      .min(3, 'Give the product a title of at least 3 characters.')
      .max(120, 'Keep the title under 120 characters.'),

    description: z
      .string()
      .trim()
      .min(20, 'Write at least 20 characters — this is what sells the product.')
      .max(2000, 'Keep the description under 2000 characters.'),

    price: money('price'),

    // Empty means "not discounted", which is null, NOT 0. See the note above.
    compareAtPrice: z
      .string()
      .trim()
      .optional()
      .refine(
        (value) => !value || !Number.isNaN(Number(value)),
        'The compare-at price must be a number.',
      )
      .transform((value) => (value ? Number(value) : null)),

    stock: z
      .string()
      .trim()
      .min(1, 'Enter the stock on hand (0 is fine).')
      .refine((value) => Number.isInteger(Number(value)), 'Stock must be a whole number.')
      .refine((value) => Number(value) >= 0, 'Stock can’t be negative.')
      .transform(Number),

    categoryId: z
      .string()
      .min(1, 'Pick a category.')
      .transform(Number),

    // The URL comes from the upload endpoint, not from the user's keyboard — but the form
    // still has to insist that one exists before it will submit.
    imageUrl: z.string().min(1, 'Upload a product image.'),

    isActive: z.boolean(),
  })
  /**
   * A cross-field rule, and therefore a `.refine` on the object rather than on the field —
   * `compareAtPrice`'s own validator cannot see `price`. A compare-at price BELOW the price
   * would render as a negative discount ("-20% off"), which is the kind of bug that reaches
   * production because each field is individually valid.
   */
  .refine(
    (values) => values.compareAtPrice === null || values.compareAtPrice > values.price,
    {
      message: 'The compare-at price must be higher than the price, or left blank.',
      path: ['compareAtPrice'],
    },
  );

export type ProductFormInput = z.input<typeof productSchema>;
export type ProductFormValues = z.output<typeof productSchema>;

export const emptyProduct: ProductFormInput = {
  sku: '',
  title: '',
  description: '',
  price: '',
  compareAtPrice: '',
  stock: '',
  categoryId: '',
  imageUrl: '',
  isActive: true,
};
