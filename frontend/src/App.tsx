import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  Package,
  Store,
  Users,
} from 'lucide-react'
import {
  BrowserRouter,
  NavLink,
  Outlet,
  Route,
  Routes,
} from 'react-router-dom'
import {
  ProductManagementPage,
  UserManagementPage,
} from './AdminManagementPages'
import './App.css'

const navigationItems = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Seller Approval', to: '/admin/sellers', icon: Store },
  { label: 'User Management', to: '/admin/users', icon: Users },
  { label: 'Product Management', to: '/admin/products', icon: Package },
  { label: 'Order Monitoring', to: '/admin/orders', icon: ClipboardList },
]

function AdminLayout() {
  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <div className="brand">
          <BarChart3 aria-hidden="true" size={24} />
          <span>Admin Console</span>
        </div>
        <nav aria-label="Admin navigation" className="sidebar-nav">
          {navigationItems.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              end={end}
              key={to}
              to={to}
            >
              <Icon aria-hidden="true" size={19} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">E-Commerce Admin</div>
      </aside>

      <div className="admin-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">Administration</p>
            <h1>Store management</h1>
          </div>
          <div className="admin-user">Admin</div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function PageHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="page-header">
      <p className="eyebrow">Admin workspace</p>
      <h2>{title}</h2>
      <p className="page-description">{description}</p>
    </div>
  )
}

function DashboardPage() {
  return (
    <>
      <PageHeader
        description="Overview of your marketplace operations."
        title="Dashboard"
      />
      <section className="stat-grid" aria-label="Dashboard summary">
        <article className="stat-card"><span>Pending sellers</span><strong>0</strong></article>
        <article className="stat-card"><span>Total users</span><strong>0</strong></article>
        <article className="stat-card"><span>Active products</span><strong>0</strong></article>
        <article className="stat-card"><span>Open orders</span><strong>0</strong></article>
      </section>
    </>
  )
}

function PlaceholderPage({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <>
      <PageHeader description={description} title={title} />
      <section className="panel">
        <div className="empty-state">
          <h3>{title} is ready to build</h3>
          <p>Connect this page to its backend API when that module is implemented.</p>
        </div>
      </section>
    </>
  )
}

function StorefrontPage() {
  return (
    <main className="storefront-entry">
      <p className="eyebrow">Paradise marketplace</p>
      <h1>Good things for everyday living.</h1>
      <p>Browse thoughtful products from independent sellers.</p>
      <a className="primary-button" href="/admin">Open admin dashboard</a>
    </main>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AdminLayout />} path="/admin">
          <Route element={<DashboardPage />} index />
          <Route
            element={
              <PlaceholderPage
                description="Review and approve seller applications."
                title="Seller Approval"
              />
            }
            path="sellers"
          />
          <Route element={<UserManagementPage />} path="users" />
          <Route element={<ProductManagementPage />} path="products" />
          <Route
            element={
              <PlaceholderPage
                description="Track order status and marketplace fulfillment."
                title="Order Monitoring"
              />
            }
            path="orders"
          />
        </Route>
        <Route element={<StorefrontPage />} path="*" />
      </Routes>
    </BrowserRouter>
  )
}

export default App
