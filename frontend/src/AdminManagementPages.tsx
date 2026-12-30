import { useEffect, useState, type FormEvent } from 'react'
import {
  getApiError,
  productsApi,
  type Product,
  type ProductCategory,
  type ProductPayload,
  type ProductStatus,
  type Seller,
  type User,
  type UserPayload,
  type UserRole,
  type AccountStatus,
  usersApi,
  sellersApi,
} from './api'

const emptyUser: UserPayload = {
  name: '',
  email: '',
  role: 'customer',
  status: 'active',
  password: '',
}

const emptyProduct: ProductPayload = {
  name: '',
  description: '',
  price: 0,
  stock: 0,
  category: 'other',
  status: 'active',
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
  }).format(new Date(value))
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`status-badge ${status}`}>{status}</span>
}

function UserForm({
  editingUser,
  onCancel,
  onSaved,
}: {
  editingUser: User | null
  onCancel: () => void
  onSaved: () => Promise<void>
}) {
  const [form, setForm] = useState<UserPayload>(emptyUser)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setForm(
      editingUser
        ? {
            name: editingUser.name,
            email: editingUser.email,
            role: editingUser.role,
            status: editingUser.status,
            password: '',
          }
        : emptyUser,
    )
    setError('')
  }, [editingUser])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = editingUser && !form.password ? { ...form, password: undefined } : form
      if (editingUser) {
        await usersApi.update(editingUser.id, payload)
      } else {
        await usersApi.create(payload)
      }
      await onSaved()
      onCancel()
    } catch (submitError) {
      setError(getApiError(submitError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="crud-form" onSubmit={handleSubmit}>
      <div className="form-heading">
        <h3>{editingUser ? 'Edit user' : 'Add user'}</h3>
        <button className="button-muted" onClick={onCancel} type="button">
          Cancel
        </button>
      </div>
      <div className="form-grid">
        <label>
          Name
          <input
            required
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
        </label>
        <label>
          Email
          <input
            required
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
        </label>
        <label>
          Role
          <select
            value={form.role}
            onChange={(event) =>
              setForm({ ...form, role: event.target.value as UserRole })
            }
          >
            <option value="customer">Customer</option>
            <option value="seller">Seller</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <label>
          Status
          <select
            value={form.status}
            onChange={(event) =>
              setForm({ ...form, status: event.target.value as AccountStatus })
            }
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <label>
          Password{editingUser ? ' (optional)' : ''}
          <input
            required={!editingUser}
            minLength={8}
            type="password"
            autoComplete={editingUser ? 'new-password' : 'new-password'}
            value={form.password ?? ''}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            placeholder={editingUser ? 'Leave blank to keep current password' : 'At least 8 characters'}
          />
        </label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <button disabled={saving} type="submit">
        {saving ? 'Saving...' : editingUser ? 'Save changes' : 'Create user'}
      </button>
    </form>
  )
}

export function UserManagementPage() {
  const [users, setUsers] = useState<User[]>([])
  const [search, setSearch] = useState('')
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadUsers() {
    setLoading(true)
    try {
      setUsers(await usersApi.list(search))
      setError('')
    } catch (loadError) {
      setError(getApiError(loadError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadUsers()
  }, [search])

  function startCreate() {
    setEditingUser(null)
    setShowForm(true)
  }

  function startEdit(user: User) {
    setEditingUser(user)
    setShowForm(true)
  }

  async function removeUser(user: User) {
    if (!window.confirm(`Delete ${user.name}?`)) return
    try {
      await usersApi.remove(user.id)
      await loadUsers()
    } catch (removeError) {
      setError(getApiError(removeError))
    }
  }

  return (
    <div className="management-page">
      <div className="page-header page-header-row">
        <div>
          <p className="eyebrow">Admin workspace</p>
          <h2>User Management</h2>
          <p className="page-description">Create, update, and remove user accounts.</p>
        </div>
        <button onClick={startCreate} type="button">Add user</button>
      </div>
      {showForm && (
        <UserForm
          editingUser={editingUser}
          onCancel={() => setShowForm(false)}
          onSaved={loadUsers}
        />
      )}
      <section className="panel">
        <div className="panel-toolbar">
          <input
            aria-label="Search users"
            placeholder="Search users by name or email"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <span className="result-count">{users.length} users</span>
        </div>
        {error && <p className="inline-error">{error}</p>}
        {loading ? (
          <div className="empty-state">Loading users...</div>
        ) : users.length === 0 ? (
          <div className="empty-state">No users found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Created</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>{user.name}</td>
                    <td>{user.email}</td>
                    <td>{user.role}</td>
                    <td><StatusBadge status={user.status} /></td>
                    <td>{formatDate(user.created_at)}</td>
                    <td className="actions">
                      <button className="button-link" onClick={() => startEdit(user)} type="button">Edit</button>
                      <button className="button-danger" onClick={() => void removeUser(user)} type="button">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

function ProductForm({
  editingProduct,
  sellers,
  onCancel,
  onSaved,
}: {
  editingProduct: Product | null
  sellers: Seller[]
  onCancel: () => void
  onSaved: () => Promise<void>
}) {
  const [form, setForm] = useState<ProductPayload>(emptyProduct)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setForm(
      editingProduct
        ? {
            name: editingProduct.name,
            description: editingProduct.description,
            price: editingProduct.price,
            stock: editingProduct.stock,
            category: editingProduct.category,
            status: editingProduct.status,
            seller_id: editingProduct.seller_id,
          }
        : emptyProduct,
    )
    setError('')
  }, [editingProduct])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (editingProduct) {
        await productsApi.update(editingProduct.id, form)
      } else {
        await productsApi.create(form)
      }
      await onSaved()
      onCancel()
    } catch (submitError) {
      setError(getApiError(submitError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="crud-form" onSubmit={handleSubmit}>
      <div className="form-heading">
        <h3>{editingProduct ? 'Edit product' : 'Add product'}</h3>
        <button className="button-muted" onClick={onCancel} type="button">Cancel</button>
      </div>
      <div className="form-grid">
        <label>
          Product name
          <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </label>
        <label>
          Price
          <input min="0.01" required step="0.01" type="number" value={form.price} onChange={(event) => setForm({ ...form, price: Number(event.target.value) })} />
        </label>
        <label>
          Stock
          <input min="0" required step="1" type="number" value={form.stock} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} />
        </label>
        <label>
          Category
          <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as ProductCategory })}>
            <option value="electronics">Electronics</option>
            <option value="fashion">Fashion</option>
            <option value="home">Home</option>
            <option value="beauty">Beauty</option>
            <option value="accessories">Accessories</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Status
          <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ProductStatus })}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <label>
          Seller
          <select value={form.seller_id ?? ''} onChange={(event) => setForm({ ...form, seller_id: event.target.value ? Number(event.target.value) : undefined })}>
            <option value="">Default approved seller</option>
            {sellers.map((seller) => <option key={seller.seller_id} value={seller.seller_id}>{seller.shop_name}</option>)}
          </select>
        </label>
        <label className="wide-field">
          Description
          <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <button disabled={saving} type="submit">{saving ? 'Saving...' : editingProduct ? 'Save changes' : 'Create product'}</button>
    </form>
  )
}

export function ProductManagementPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [search, setSearch] = useState('')
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sellers, setSellers] = useState<Seller[]>([])

  async function loadProducts() {
    setLoading(true)
    try {
      setProducts(await productsApi.list(search))
      setError('')
    } catch (loadError) {
      setError(getApiError(loadError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadProducts()
  }, [search])

  useEffect(() => {
    void sellersApi.list('', 'approved').then(setSellers).catch(() => setSellers([]))
  }, [])

  async function removeProduct(product: Product) {
    if (!window.confirm(`Delete ${product.name}?`)) return
    try {
      await productsApi.remove(product.id)
      await loadProducts()
    } catch (removeError) {
      setError(getApiError(removeError))
    }
  }

  return (
    <div className="management-page">
      <div className="page-header page-header-row">
        <div>
          <p className="eyebrow">Admin workspace</p>
          <h2>Product Management</h2>
          <p className="page-description">Create, update, and remove marketplace products.</p>
        </div>
        <button onClick={() => { setEditingProduct(null); setShowForm(true) }} type="button">Add product</button>
      </div>
      {showForm && (
        <ProductForm
          editingProduct={editingProduct}
          sellers={sellers}
          onCancel={() => setShowForm(false)}
          onSaved={loadProducts}
        />
      )}
      <section className="panel">
        <div className="panel-toolbar">
          <input aria-label="Search products" placeholder="Search products" value={search} onChange={(event) => setSearch(event.target.value)} />
          <span className="result-count">{products.length} products</span>
        </div>
        {error && <p className="inline-error">{error}</p>}
        {loading ? (
          <div className="empty-state">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="empty-state">No products found.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td><strong>{product.name}</strong><small>{product.description}</small></td>
                    <td>{product.category}</td>
                    <td>${product.price.toFixed(2)}</td>
                    <td>{product.stock}</td>
                    <td><StatusBadge status={product.status} /></td>
                    <td className="actions">
                      <button className="button-link" onClick={() => { setEditingProduct(product); setShowForm(true) }} type="button">Edit</button>
                      <button className="button-danger" onClick={() => void removeProduct(product)} type="button">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
