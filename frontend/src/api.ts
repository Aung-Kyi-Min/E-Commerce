import axios from 'axios'

export type UserRole = 'customer' | 'seller' | 'admin'
export type AccountStatus = 'active' | 'inactive'
export type ProductCategory =
  | 'electronics'
  | 'fashion'
  | 'home'
  | 'beauty'
  | 'other'
export type ProductStatus = 'active' | 'inactive'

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
}

export interface Product {
  id: number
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
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000',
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
    (await api.get<Product[]>('/api/admin/products', { params: { search: search || undefined } })).data,
  create: async (payload: ProductPayload) =>
    (await api.post<Product>('/api/admin/products', payload)).data,
  update: async (id: number, payload: Partial<ProductPayload>) =>
    (await api.put<Product>(`/api/admin/products/${id}`, payload)).data,
  remove: async (id: number) => {
    await api.delete(`/api/admin/products/${id}`)
  },
}

export function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
  }
  return 'Something went wrong. Please try again.'
}
