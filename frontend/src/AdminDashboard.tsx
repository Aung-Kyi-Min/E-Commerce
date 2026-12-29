import { useEffect, useState } from 'react'
import { ClipboardList, Package, Store, Users } from 'lucide-react'
import { productsApi, type Product, usersApi, type User } from './api'

function AdminDashboard() {
  const [users, setUsers] = useState<User[]>([])
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    void Promise.all([usersApi.list(''), productsApi.list('')])
      .then(([userRows, productRows]) => {
        setUsers(userRows)
        setProducts(productRows)
      })
      .catch(() => {
        setUsers([])
        setProducts([])
      })
  }, [])

  const activeProducts = products.filter((product) => product.status === 'active').length
  const activeUsers = users.filter((user) => user.status === 'active').length
  const sellers = users.filter((user) => user.role === 'seller').length

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/admindashboard"><span className="brand-mark">P</span><span>Paradise<span className="brand-dot">.</span><small>ADMIN STUDIO</small></span></a>
        <button className="store-switcher" type="button"><span className="store-avatar">P</span><span><b>Paradise Goods</b><small>Administration</small></span><span className="switch-chevron">⌄</span></button>
        <div className="sidebar-nav">
          <div className="nav-group"><p>MANAGE</p><a className="nav-item selected" href="/admindashboard"><span className="nav-icon">▣</span>Overview</a><a className="nav-item" href="/admin/users"><span className="nav-icon">♙</span>Users</a><a className="nav-item" href="/admin/sellers"><span className="nav-icon">◇</span>Sellers</a><a className="nav-item" href="/admin/products"><span className="nav-icon">▤</span>Products</a><a className="nav-item" href="/admin/orders"><span className="nav-icon">▥</span>Orders</a></div>
          <div className="nav-group"><p>INSIGHTS</p><a className="nav-item" href="/admindashboard"><span className="nav-icon">↗</span>Analytics</a><a className="nav-item" href="/admindashboard"><span className="nav-icon">⚙</span>Settings</a></div>
        </div>
        <div className="sidebar-bottom"><div className="help-card"><span>✦</span><b>Need a hand?</b><small>Visit the admin help center</small><button type="button">Get support <span>↗</span></button></div><button className="profile-button" type="button"><span className="profile-avatar">AD</span><span><b>Admin</b><small>Marketplace owner</small></span><span className="profile-more">•••</span></button></div>
      </aside>
      <main className="main-area">
        <header className="topbar"><div className="breadcrumbs"><span>Paradise Goods</span><b>/</b><strong>Admin overview</strong></div><div className="top-actions"><label className="global-search"><span>⌕</span><input placeholder="Search anything..." /><kbd>⌘ K</kbd></label><button className="top-icon" aria-label="Notifications" type="button">♧<i /></button><button className="top-help" type="button">Help center <span>↗</span></button></div></header>
        <div className="page-content">
    <div className="admin-dashboard-shell">
      <header className="admin-dashboard-topbar">
        <div>
          <p className="admin-dashboard-kicker">Paradise / Administration</p>
          <h1>Good morning, Admin <span>✦</span></h1>
          <p>Here&apos;s what&apos;s happening across your marketplace today.</p>
        </div>
        <div className="admin-dashboard-actions">
          <button className="admin-dashboard-secondary" type="button">Last 30 days⌄</button>
          <button className="admin-dashboard-primary" type="button">+ Export report</button>
        </div>
      </header>

      <section className="admin-metric-grid" aria-label="Marketplace metrics">
        <article className="admin-metric-card"><div><span>Total users</span><strong>{users.length}</strong><small>↑ {activeUsers} active accounts</small></div><i className="admin-metric-icon blue"><Users size={17} /></i></article>
        <article className="admin-metric-card"><div><span>Active sellers</span><strong>{sellers}</strong><small>↑ Seller accounts</small></div><i className="admin-metric-icon green"><Store size={17} /></i></article>
        <article className="admin-metric-card"><div><span>Products listed</span><strong>{products.length}</strong><small>↑ {activeProducts} active listings</small></div><i className="admin-metric-icon orange"><Package size={17} /></i></article>
        <article className="admin-metric-card"><div><span>Orders to monitor</span><strong>0</strong><small>All systems operational</small></div><i className="admin-metric-icon lilac"><ClipboardList size={17} /></i></article>
      </section>

      <section className="admin-dashboard-grid">
        <article className="admin-panel admin-panel-wide">
          <div className="admin-panel-heading"><div><h2>Marketplace activity</h2><p>Users and products currently in the platform.</p></div><button type="button">View reports →</button></div>
          <div className="admin-bars" aria-label="Marketplace activity chart">
            {[42, 58, 48, 76, 64, 88, 72, 95, 80, 100, 84, 92].map((height, index) => <div key={index}><span style={{ height: `${height}%` }} /><small>{['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][index]}</small></div>)}
          </div>
        </article>
        <article className="admin-panel admin-health-panel">
          <div className="admin-panel-heading"><div><h2>Store health</h2><p>Operational overview</p></div><span className="admin-live-dot">● Live</span></div>
          <div className="admin-health-ring"><strong>100%</strong><small>Operational</small></div>
          <div className="admin-health-list"><span><i className="health-green" />API status <b>Healthy</b></span><span><i className="health-blue" />Database <b>Connected</b></span><span><i className="health-orange" />Pending reviews <b>0</b></span></div>
        </article>
      </section>

      <section className="admin-dashboard-grid admin-lower-grid">
        <article className="admin-panel">
          <div className="admin-panel-heading"><div><h2>Recent users</h2><p>Latest accounts on Paradise.</p></div><a href="/admin/users">Manage users →</a></div>
          <div className="admin-list">
            {users.slice(0, 4).map((user) => <div className="admin-list-row" key={user.id}><span className="admin-avatar">{user.name.charAt(0)}</span><div><strong>{user.name}</strong><small>{user.email}</small></div><span className={`admin-status ${user.status}`}>{user.status}</span></div>)}
            {users.length === 0 && <p className="admin-empty">No users loaded. Start the backend API to see live data.</p>}
          </div>
        </article>
        <article className="admin-panel">
          <div className="admin-panel-heading"><div><h2>Top products</h2><p>Current product catalogue.</p></div><a href="/admin/products">Manage products →</a></div>
          <div className="admin-list">
            {products.slice(0, 4).map((product) => <div className="admin-list-row" key={product.id}><span className="admin-product-icon">✦</span><div><strong>{product.name}</strong><small>{product.category} · ${product.price.toFixed(2)}</small></div><span className="admin-stock">{product.stock} in stock</span></div>)}
            {products.length === 0 && <p className="admin-empty">No products loaded. Start the backend API to see live data.</p>}
          </div>
        </article>
      </section>
    </div>
        </div>
      </main>
    </div>
  )
}

export default AdminDashboard
