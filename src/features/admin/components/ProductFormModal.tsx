import { useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Button,
  Checkbox,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import type { Product, UpsertProductPayload } from '@/types/api';
import { useCategories, useCreateProduct, useUpdateProduct } from '../hooks/useAdminProducts';
import { ImageUpload } from './ImageUpload';
import {
  emptyProduct,
  productSchema,
  type ProductFormInput,
  type ProductFormValues,
} from '../schema/productSchema';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** null => create. A Product => edit. One component, two modes; the difference is data. */
  product: Product | null;
}

/** A Product -> the string-shaped values the form's inputs actually hold. */
function toFormValues(product: Product): ProductFormInput {
  return {
    sku: product.sku,
    title: product.title,
    description: product.description,
    price: String(product.price),
    compareAtPrice: product.compareAtPrice === null ? '' : String(product.compareAtPrice),
    stock: String(product.stock),
    categoryId: String(product.categoryId),
    imageUrl: product.imageUrl,
    isActive: product.isActive,
  };
}

export function ProductFormModal({ isOpen, onClose, product }: ProductFormModalProps) {
  const isEdit = product !== null;

  const { data: categories = [], isPending: categoriesPending } = useCategories();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productSchema),
    mode: 'onBlur',
    reValidateMode: 'onChange',
    shouldFocusError: true,
    defaultValues: product ? toFormValues(product) : emptyProduct,
  });

  /**
   * `defaultValues` is read once at mount, so a modal that stays mounted between "edit
   * product A" and "edit product B" would still be showing A. `reset` is the escape hatch:
   * it re-seeds the whole form imperatively.
   *
   * The alternative — and, honestly, the better one — is to give the <Modal> a
   * `key={product?.id ?? 'new'}` at the CALL SITE, so React unmounts and remounts the form
   * and `defaultValues` is simply re-read. Changing the key to reset a component's state is
   * an underused React idiom and the more declarative answer. This `reset` exists because
   * the modal is also expected to work if a caller does NOT re-key it, and a form that
   * silently shows the wrong product's data is a genuinely dangerous bug in an admin panel.
   */
  useEffect(() => {
    if (isOpen) reset(product ? toFormValues(product) : emptyProduct);
  }, [isOpen, product, reset]);

  const onSubmit = async (values: ProductFormValues) => {
    // The schema's OUTPUT type already lines up with the API payload — the transforms did
    // the string->number work, so there is no ad-hoc `Number(form.price)` here to get wrong.
    const payload: UpsertProductPayload = values;

    try {
      if (isEdit) {
        await updateProduct.mutateAsync({ id: product.id, payload });
      } else {
        await createProduct.mutateAsync(payload);
      }
      onClose();
    } catch {
      // The mutations already toast the error and `mutation.error` renders below. Closing
      // the modal on failure would throw away everything the admin typed.
    }
  };

  const mutationError = isEdit ? updateProduct.error : createProduct.error;

  const categoryOptions = categories.map((category) => ({
    value: String(category.id),
    label: category.name,
  }));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit ${product.title}` : 'New product'}
      description={
        isEdit
          ? 'Changes go live immediately across the storefront.'
          : 'Create a product. It appears in the catalogue as soon as it is active.'
      }
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {mutationError && (
          <div role="alert">
            <Alert variant="error" title="The server rejected this product">
              {mutationError.message}
            </Alert>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="SKU"
            hint="Uppercase letters, numbers and hyphens."
            error={errors.sku?.message}
            aria-invalid={Boolean(errors.sku)}
            {...register('sku')}
          />

          <Select
            label="Category"
            placeholder={categoriesPending ? 'Loading…' : 'Select a category'}
            options={categoryOptions}
            error={errors.categoryId?.message}
            aria-invalid={Boolean(errors.categoryId)}
            disabled={categoriesPending}
            {...register('categoryId')}
          />

          <div className="sm:col-span-2">
            <Input
              label="Title"
              error={errors.title?.message}
              aria-invalid={Boolean(errors.title)}
              {...register('title')}
            />
          </div>

          <div className="sm:col-span-2">
            <Textarea
              label="Description"
              rows={4}
              error={errors.description?.message}
              aria-invalid={Boolean(errors.description)}
              {...register('description')}
            />
          </div>

          <Input
            label="Price (₹)"
            // inputMode="decimal" gives a numeric keypad on mobile WITHOUT type="number",
            // which brings scroll-wheel-changes-the-value, a spinner nobody wants, and
            // browser-specific behaviour for empty values. type=text + inputMode is the
            // pattern most design systems land on for money.
            inputMode="decimal"
            error={errors.price?.message}
            aria-invalid={Boolean(errors.price)}
            {...register('price')}
          />

          <Input
            label="Compare-at price (₹)"
            hint="Leave blank if this isn’t discounted."
            inputMode="decimal"
            error={errors.compareAtPrice?.message}
            aria-invalid={Boolean(errors.compareAtPrice)}
            {...register('compareAtPrice')}
          />

          <Input
            label="Stock"
            inputMode="numeric"
            error={errors.stock?.message}
            aria-invalid={Boolean(errors.stock)}
            {...register('stock')}
          />

          <div className="flex items-end pb-1">
            <Checkbox
              label="Active"
              description="Inactive products are hidden from the storefront but keep their order history."
              {...register('isActive')}
            />
          </div>

          <div className="sm:col-span-2">
            {/*
              `Controller` — the bridge between react-hook-form's uncontrolled world and a
              component that has no <input> to attach a ref to. ImageUpload's "value" is a
              URL produced by an async upload, not by a DOM node the user typed into, so
              `register()` has nothing to register. Controller subscribes to the field and
              hands us `value`/`onChange`, i.e. it makes that ONE field controlled while the
              rest of the form stays uncontrolled. That is the correct use of Controller: a
              targeted exception, not the default. Wrapping every field in it re-renders the
              form on every keystroke and gives back the performance you came for.
            */}
            <Controller
              control={control}
              name="imageUrl"
              render={({ field, fieldState }) => (
                <ImageUpload
                  value={field.value || null}
                  onChange={(url) => field.onChange(url ?? '')}
                  error={fieldState.error?.message}
                />
              )}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting} disabled={isSubmitting}>
            {isEdit ? 'Save changes' : 'Create product'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
