/**
 * Barrel for the ShopSphere UI kit.
 *
 * One import site (`import { Button, Modal } from '@/components/ui'`) means the internal file
 * layout is a private implementation detail — splitting Modal into Modal + useDialogA11y did
 * not break a single consumer, and that is exactly the property a barrel buys.
 *
 * Types are re-exported with `export type` because `verbatimModuleSyntax` is on: the emitted
 * JS must not contain a runtime import for something that only ever existed in the type layer.
 */

export { Accordion, AccordionItem } from './Accordion';
export type { AccordionProps, AccordionItemProps } from './Accordion';

export { Alert } from './Alert';
export type { AlertProps } from './Alert';

export { Avatar } from './Avatar';
export type { AvatarProps } from './Avatar';

export { Badge } from './Badge';
export type { BadgeProps } from './Badge';

export { Breadcrumbs } from './Breadcrumbs';
export type { BreadcrumbsProps, BreadcrumbItem } from './Breadcrumbs';

export { Button } from './Button';
export type { ButtonProps } from './Button';

export { Card, CardHeader, CardBody, CardFooter } from './Card';
export type { CardProps, CardHeaderProps, CardBodyProps, CardFooterProps } from './Card';

export { Checkbox } from './Checkbox';
export type { CheckboxProps } from './Checkbox';

export { Drawer } from './Drawer';
export type { DrawerProps } from './Drawer';

export { EmptyState } from './EmptyState';
export type { EmptyStateProps } from './EmptyState';

export { Input } from './Input';
export type { InputProps } from './Input';

export { Modal } from './Modal';
export type { ModalProps } from './Modal';

export { Pagination, getPaginationRange } from './Pagination';
export type { PaginationProps } from './Pagination';

export { Price } from './Price';
export type { PriceProps } from './Price';

export { QuantityStepper } from './QuantityStepper';
export type { QuantityStepperProps } from './QuantityStepper';

export { Rating } from './Rating';
export type { RatingProps } from './Rating';

export { Select } from './Select';
export type { SelectProps, SelectOption } from './Select';

export { Skeleton, SkeletonText, ProductCardSkeleton } from './Skeleton';
export type { SkeletonProps, SkeletonTextProps, ProductCardSkeletonProps } from './Skeleton';

export { Spinner, FullPageSpinner } from './Spinner';
export type { SpinnerProps, FullPageSpinnerProps } from './Spinner';

export { Tabs, TabsList, Tab, TabPanel } from './Tabs';
export type { TabsProps, TabsListProps, TabProps, TabPanelProps } from './Tabs';

export { Textarea } from './Textarea';
export type { TextareaProps } from './Textarea';

export { Tooltip } from './Tooltip';
export type { TooltipProps } from './Tooltip';

// Exported because Modal and Drawer both consume it, and a consumer building a bespoke
// overlay (a command palette, say) should get the same focus-trap/scroll-lock guarantees
// rather than writing a third, subtly-wrong copy.
export { useDialogA11y } from './useDialogA11y';
export type { UseDialogA11yOptions } from './useDialogA11y';
