import { ProductRepository } from '../repositories/productRepository'
import { Product } from '@/types'

const productRepository = new ProductRepository()

export class ProductService {
  async getAllProducts(limit?: number, includeHidden = false): Promise<Product[]> {
    const products = await productRepository.findAll(limit, includeHidden)
    console.log(`[ProductService] Retrieved ${products.length} products`)
    return products
  }

  async getLowStockProducts(limit = 200): Promise<Product[]> {
    return productRepository.findLowStock(limit)
  }

  async countProducts(): Promise<number> {
    return productRepository.countAll()
  }

  async getProductById(id: string): Promise<Product | null> {
    console.log(`[ProductService] Getting product by ID: ${id}`)
    return productRepository.findById(id)
  }

  async getProductsByCategory(category: string): Promise<Product[]> {
    console.log(`[ProductService] Getting products by category: ${category}`)
    return productRepository.findByCategory(category)
  }

  async getProductsByCategoryPaged(
    category: string,
    limit: number,
    offset: number
  ): Promise<{ products: Product[]; total: number }> {
    return productRepository.findByCategoryPaged(category, limit, offset)
  }

  async createProduct(product: Omit<Product, 'id' | 'created_at'>): Promise<Product | null> {
    console.log(`[ProductService] Creating product: ${product.name}`)
    return productRepository.create(product)
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product | null> {
    console.log(`[ProductService] Updating product ${id}`)
    return productRepository.update(id, updates)
  }

  async deleteProduct(id: string): Promise<boolean> {
    console.log(`[ProductService] Deleting product ${id}`)
    return productRepository.delete(id)
  }

  async setBarcode(productId: string, barcode: string): Promise<Product | null> {
    return productRepository.setBarcodeIfEmpty(productId, barcode)
  }

  async findByBarcode(barcode: string): Promise<Product | null> {
    return productRepository.findByBarcode(barcode)
  }

  async searchProducts(query: string, includeHidden = false): Promise<Product[]> {
    console.log(`[ProductService] Searching products with query: ${query}`)
    return productRepository.search(query, includeHidden)
  }
}
