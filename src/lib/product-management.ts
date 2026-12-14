import type { Movement, Product, Unit } from './inventory';

export type ProductDetails = Omit<Product, 'id' | 'stock'>;

export function validateProductEdit(product: Product, value: ProductDetails, products: Product[], units: Unit[], movements: Movement[]) {
  if (!value.name.trim() || !value.sku.trim() || !Number.isFinite(value.minimum) || value.minimum < 0) throw new Error('Confira os dados do produto.');
  if (products.some(p => p.id !== product.id && p.sku === value.sku.trim())) throw new Error('Já existe um produto com este código.');
  if (!units.some(u => u.code === value.unit)) throw new Error('Selecione uma unidade cadastrada.');
  if (product.unit !== value.unit && (product.stock !== 0 || movements.some(m => m.productId === product.id))) throw new Error('A unidade não pode mudar em um produto com saldo ou movimentações.');
}

export function validateProductDelete(product: Product, movements: Movement[]) {
  if (product.stock !== 0 || movements.some(m => m.productId === product.id)) throw new Error('Não é possível excluir um produto com saldo ou movimentações. O histórico deve ser preservado.');
}