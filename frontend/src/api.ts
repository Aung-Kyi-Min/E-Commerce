import axios from 'axios'

export type UserRole = 'customer' | 'seller' | 'admin'
export type AccountStatus = 'active' | 'inactive'
export type ProductCategory =
  | 'electronics'
  | 'fashion'
  | 'home'
  | 'beauty'
  | 'accessories'
  | 'other'
export type ProductStatus = 'active' | 'inactive' | 'draft' | 'archived'
export type SellerApprovalStatus = 'pending' | 'approved' | 'rejected'

export interface User {
  id: number
  name: string
  email: string
  role: UserRole
  status: AccountStatus
  created_at: string
}

export interface UserPayload {
  name: string
  email: string
  role: UserRole
  status: AccountStatus
  password?: string
}

export interface Product {
  id: number
  seller_id: number
  seller_name: string
  name: string
  description: string
  price: number
  stock: number
  category: ProductCategory
  status: ProductStatus
  created_at: string
}

export interface ProductPayload {
  name: string
  description: string
  price: number
  stock: number
  category: ProductCategory
  status: ProductStatus
  seller_id?: number
}

export interface Seller {
  seller_id: number
  user_id: number
  full_name: string
  email: string
  phone: string | null
  shop_name: string
  shop_description: string | null
  approval_status: SellerApprovalStatus
  rejection_reason: string | null
}

export interface AdminOrder {
  order_id: number
  created_at: string
  total_amount: number | string
  order_status: string
  customer_name: string
  customer_email: string
  item_count: number
}

function normalizeProduct(product: Product): Product {
  return { ...product, price: Number(product.price), stock: Number(product.stock) }
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000',
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('paradise_access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const usersApi = {
  list: async (search: string) =>
    (await api.get<User[]>('/api/admin/users', { params: { search: search || undefined } })).data,
  create: async (payload: UserPayload) =>
    (await api.post<User>('/api/admin/users', payload)).data,
  update: async (id: number, payload: Partial<UserPayload>) =>
    (await api.put<User>(`/api/admin/users/${id}`, payload)).data,
  remove: async (id: number) => {
    await api.delete(`/api/admin/users/${id}`)
  },
}

export const productsApi = {
  list: async (search: string) =>
    (await api.get<Product[]>('/api/admin/products', { params: { search: search || undefined } })).data.map(normalizeProduct),
  create: async (payload: ProductPayload) =>
    normalizeProduct((await api.post<Product>('/api/admin/products', payload)).data),
  update: async (id: number, payload: Partial<ProductPayload>) =>
    normalizeProduct((await api.put<Product>(`/api/admin/products/${id}`, payload)).data),
  remove: async (id: number) => {
    await api.delete(`/api/admin/products/${id}`)
  },
}

export const sellersApi = {
  list: async (search: string, approvalStatus: SellerApprovalStatus | 'all') =>
    (await api.get<Seller[]>('/api/admin/sellers', {
      params: {
        search: search || undefined,
        approval_status: approvalStatus === 'all' ? undefined : approvalStatus,
      },
    })).data,
  approve: async (id: number) =>
    (await api.patch<Seller>(`/api/admin/sellers/${id}/approve`)).data,
  reject: async (id: number, reason: string) =>
    (await api.patch<Seller>(`/api/admin/sellers/${id}/reject`, { reason })).data,
}

export const ordersApi = {
  list: async (search: string, status: string) =>
    (await api.get<AdminOrder[]>('/api/admin/orders', {
      params: { search: search || undefined, status: status === 'all' ? undefined : status },
    })).data,
  updateStatus: async (id: number, status: string) =>
    (await api.patch<AdminOrder>(`/api/admin/orders/${id}/status`, { status })).data,
}

export function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
  }
  return 'Something went wrong. Please try again.'
}
