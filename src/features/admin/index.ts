export { AdminDashboardPage } from './pages/AdminDashboardPage';
export { AdminProductsPage } from './pages/AdminProductsPage';
export { AdminOrdersPage } from './pages/AdminOrdersPage';
export { ProductFormModal } from './components/ProductFormModal';
export { ImageUpload } from './components/ImageUpload';
export {
  useAdminProductList,
  useCategories,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
} from './hooks/useAdminProducts';
export {
  productSchema,
  emptyProduct,
  type ProductFormInput,
  type ProductFormValues,
} from './schema/productSchema';
