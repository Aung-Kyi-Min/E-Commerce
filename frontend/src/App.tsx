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
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
} from 'react-router-dom'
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
              className={({ isActive }) =>
                `nav-link${isActive ? ' active' : ''}`
              }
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
      <div>
        <p className="eyebrow">Admin workspace</p>
        <h2>{title}</h2>
        <p className="page-description">{description}</p>
      </div>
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
        <article className="stat-card">
          <span>Pending sellers</span>
          <strong>0</strong>
        </article>
        <article className="stat-card">
          <span>Total users</span>
          <strong>0</strong>
        </article>
        <article className="stat-card">
          <span>Active products</span>
          <strong>0</strong>
        </article>
        <article className="stat-card">
          <span>Open orders</span>
          <strong>0</strong>
        </article>
      </section>
    </>
  )
}

function ManagementPage({
  title,
  description,
  actionLabel,
}: {
  title: string
  description: string
  actionLabel: string
}) {
  return (
    <>
      <PageHeader description={description} title={title} />
      <section className="panel">
        <div className="panel-toolbar">
          <input
            aria-label={`Search ${title}`}
            placeholder={`Search ${title.toLowerCase()}`}
          />
          <button type="button">{actionLabel}</button>
        </div>
        <div className="empty-state">
          <h3>{title} is ready to build</h3>
          <p>
            Connect this page to the backend API to load records, filters, and
            actions.
          </p>
        </div>
      </section>
    </>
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
              <ManagementPage
                actionLabel="Review applications"
                description="Review and approve seller applications."
                title="Seller Approval"
              />
            }
            path="sellers"
          />
          <Route
            element={
              <ManagementPage
                actionLabel="Add user"
                description="Manage customer and seller accounts."
                title="User Management"
              />
            }
            path="users"
          />
          <Route
            element={
              <ManagementPage
                actionLabel="Add product"
                description="Review, create, and manage marketplace products."
                title="Product Management"
              />
            }
            path="products"
          />
          <Route
            element={
              <ManagementPage
                actionLabel="Export orders"
                description="Track order status and marketplace fulfillment."
                title="Order Monitoring"
              />
            }
            path="orders"
          />
        </Route>
        <Route element={<Navigate replace to="/admin" />} path="*" />
      </Routes>
    </BrowserRouter>
  )
}

export default App
