import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import './App.css'
import SellerDashboard from './SellerDashboard'
import AdminDashboard from './AdminDashboard'

type Product = { name: string; category: string; price: number; oldPrice?: number; rating: string; reviews: number; color: string; emoji: string; badge?: string; description: string; seller: string; location: string; sellerRating: string }
type Customer = { user_id: number; full_name: string; email: string; phone: string | null; status: string }
type CustomerOrder = { order_id: number; created_at: string; total_amount: number; order_status: string; items: { order_item_id: number; product_name: string; quantity: number; unit_price: number; shop_name: string; seller_status: string }[] }
const categories = ['All products', 'New arrivals', 'Home & living', 'Fashion', 'Tech essentials']
const products: Product[] = [
  { name: 'Linen lounge chair', category: 'Home & living', price: 129, oldPrice: 169, rating: '4.9', reviews: 128, color: 'sand', emoji: 'chair', badge: '25% off', description: 'A relaxed, hand-finished seat made for slow afternoons.', seller: 'Form & Field Studio', location: 'Kuala Lumpur', sellerRating: '4.9' },
  { name: 'Everyday canvas tote', category: 'Fashion', price: 38, rating: '4.8', reviews: 86, color: 'peach', emoji: 'bag', badge: 'Bestseller', description: 'A sturdy everyday carry, sewn locally from cotton canvas.', seller: 'Sunday Carry Co.', location: 'Petaling Jaya', sellerRating: '4.8' },
  { name: 'Studio wireless headphones', category: 'Tech essentials', price: 89, oldPrice: 119, rating: '4.7', reviews: 214, color: 'lavender', emoji: 'headphones', badge: 'New', description: 'Comfortable wireless sound with a 30-hour battery.', seller: 'Good Sound Supply', location: 'George Town', sellerRating: '4.9' },
  { name: 'Ceramic pour-over set', category: 'Home & living', price: 46, rating: '4.9', reviews: 64, color: 'mint', emoji: 'coffee', description: 'Small-batch glazed stoneware for your morning brew.', seller: 'Morrow Ceramics', location: 'Ipoh', sellerRating: '5.0' },
]
const money = (amount: number) => `$${amount.toFixed(2)}`

function OrdersPage({ onBack }: { onBack: () => void }) {
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const token = localStorage.getItem('paradise_access_token')
    if (!token) {
      setError('Please sign in to view your orders.')
      setLoading(false)
      return
    }
    fetch('http://127.0.0.1:8000/orders/my', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not load your orders.')
        setOrders(data)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load your orders.'))
      .finally(() => setLoading(false))
  }, [])

  return <section className="orders-page">
    <div className="orders-heading"><button className="orders-back" onClick={onBack}>← Continue shopping</button><p className="eyebrow">Your Paradise account</p><h1>My orders</h1><p>Track your purchases and revisit the things you love.</p></div>
    {loading ? <div className="orders-state">Loading your orders…</div> : error ? <div className="orders-state orders-error" role="alert">{error}</div> : orders.length === 0 ? <div className="orders-state"><span className="orders-empty-icon">♡</span><h2>No orders yet</h2><p>Your purchases will show up here once you place an order.</p><button className="orders-shop-button" onClick={onBack}>Explore the collection</button></div> : <div className="orders-list">{orders.map((order) => <article className="order-card" key={order.order_id}><header className="order-card-header"><div><span className="order-label">Order</span><strong>#{order.order_id}</strong><span className="order-date">{new Date(order.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span></div><span className={`order-status status-${order.order_status.toLowerCase()}`}>{order.order_status}</span></header><div className="order-items">{order.items.map((item) => <div className="order-item" key={item.order_item_id}><span className="order-item-mark">{item.product_name.charAt(0)}</span><div className="order-item-info"><strong>{item.product_name}</strong><small>{item.shop_name} · Qty {item.quantity}</small></div><div className="order-item-price">{money(Number(item.unit_price) * item.quantity)}<small>{item.seller_status}</small></div></div>)}</div><footer className="order-card-footer"><span>{order.items.length} {order.items.length === 1 ? 'item' : 'items'}</span><strong>Total {money(Number(order.total_amount))}</strong></footer></article>)}</div>}
  </section>
}

function App() {
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | null>(null)
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authForm, setAuthForm] = useState({ full_name: '', email: '', password: '', phone: '' })
  const [otpSent, setOtpSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [currentUser, setCurrentUser] = useState<Customer | null>(null)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [currentPage, setCurrentPage] = useState<'home' | 'orders'>('home')
  const [activeCategory, setActiveCategory] = useState('All products')
  const [query, setQuery] = useState('')
  const [cartCount, setCartCount] = useState(0)
  const [saved, setSaved] = useState<string[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [sortBy, setSortBy] = useState('featured')
  const [maxPrice, setMaxPrice] = useState(200)
  const [showBackToTop, setShowBackToTop] = useState(false)
  const [language, setLanguage] = useState('English')
  const [helpOpen, setHelpOpen] = useState(false)
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const helpPanelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const token = localStorage.getItem('paradise_access_token')
    if (!token) return
    fetch('http://127.0.0.1:8000/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Session expired')
        setCurrentUser(await response.json())
      })
      .catch(() => localStorage.removeItem('paradise_access_token'))
  }, [])

  useEffect(() => {
    const updateScrollState = () => setShowBackToTop(window.scrollY > 240)
    updateScrollState()
    window.addEventListener('scroll', updateScrollState, { passive: true })
    return () => window.removeEventListener('scroll', updateScrollState)
  }, [])

  useEffect(() => {
    if (!helpOpen) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node
      if (!helpPanelRef.current?.contains(target) && !helpButtonRef.current?.contains(target)) setHelpOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [helpOpen])

  const selectCategory = (category: string) => { setActiveCategory(category); setOpenDropdown(null); setMenuOpen(false); document.querySelector('#new')?.scrollIntoView({ behavior: 'smooth' }) }
  const visibleProducts = useMemo(() => {
    const filtered = products.filter((product) => {
      const categoryMatch = activeCategory === 'All products' || (activeCategory === 'New arrivals' ? product.badge === 'New' : product.category === activeCategory)
      return categoryMatch && product.price <= maxPrice && product.name.toLowerCase().includes(query.toLowerCase())
    })
    return [...filtered].sort((a, b) => sortBy === 'price-low' ? a.price - b.price : sortBy === 'price-high' ? b.price - a.price : 0)
  }, [activeCategory, maxPrice, query, sortBy])
  const toggleSaved = (name: string) => setSaved((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name])

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!authMode) return
    setAuthError('')
    setAuthMessage('')
    setAuthBusy(true)
    try {
      const phoneFlow = authMode === 'signup' || !authForm.email.includes('@')
      const phone = authMode === 'signup' ? authForm.phone : authForm.email
      const endpoint = phoneFlow
        ? otpSent ? '/auth/phone/verify-otp' : '/auth/phone/send-otp'
        : `/auth/${authMode}`
      const body = phoneFlow
        ? otpSent
          ? { purpose: authMode, phone, code: otpCode, ...(authMode === 'signup' ? { full_name: authForm.full_name, email: authForm.email, password: authForm.password } : {}) }
          : { purpose: authMode, phone, ...(authMode === 'signup' ? { full_name: authForm.full_name, email: authForm.email, password: authForm.password } : {}) }
        : { email_or_phone: authForm.email, password: authForm.password }
      const response = await fetch(`http://127.0.0.1:8000${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Please check your details and try again.')
      if (phoneFlow && !otpSent) {
        setOtpSent(true)
        setAuthMessage(data.delivery_method === 'console'
          ? 'Development mode: check the backend terminal for your 6-digit code.'
          : 'We sent a 6-digit code by SMS. Enter it below to continue.')
        return
      }
      localStorage.setItem('paradise_access_token', data.access_token)
      setCurrentUser(data.user)
      setAuthMessage(`Welcome${data.user?.full_name ? `, ${data.user.full_name}` : ''}! You are signed in.`)
      window.setTimeout(() => setAuthMode(null), 900)
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not connect to the server. Please try again.')
    } finally {
      setAuthBusy(false)
    }
  }

  const signOut = () => {
    localStorage.removeItem('paradise_access_token')
    setCurrentUser(null)
    setAccountMenuOpen(false)
  }

  if (window.location.pathname.replace(/\/+$/, '') === '/sellerdashboard') {
    return <SellerDashboard />
  }

  if (['/admin', '/admindashboard', '/admin/sellers', '/admin/users', '/admin/products', '/admin/orders'].includes(window.location.pathname.replace(/\/+$/, ''))) {
    return <AdminDashboard />
  }

  return (
    <main className="storefront">
      <div className="announcement">Free shipping on orders over $75 <span>*</span> Easy 30-day returns</div>
      <header className="site-header">
      <div className="header-topline"><div className="header-top-inner"><div className="utility-links"><a href="#about">Seller centre</a><a href="#about">Start selling</a><a href="#about">Our community</a></div><div className="utility-actions"><label className="language-picker"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></svg><select aria-label="Choose language" value={language} onChange={(event) => setLanguage(event.target.value)}><option>English</option><option>Bahasa Melayu</option><option>中文</option></select><span aria-hidden="true">⌄</span></label><a href="#contact">Help</a>{currentUser ? <div className="profile-menu-wrap"><button className="profile-nav-button" onClick={() => setAccountMenuOpen(!accountMenuOpen)} aria-expanded={accountMenuOpen}><span className="profile-nav-avatar">{currentUser.full_name.charAt(0).toUpperCase()}</span><span>Profile</span><span aria-hidden="true">⌄</span></button>{accountMenuOpen && <div className="profile-dropdown"><strong>{currentUser.full_name}</strong><small>{currentUser.email}</small><button onClick={() => { setAccountMenuOpen(false); setAuthMode(null); setCurrentPage('orders') }}>My orders</button><button onClick={signOut}>Sign out</button></div>}</div> : <><button className="auth-nav-link" onClick={() => setAuthMode('signin')}>Sign in</button><button className="auth-nav-link utility-signup" onClick={() => setAuthMode('signup')}>Sign up</button></>}</div></div></div>
        <div className="header-main"><a className="brand" href="#top" aria-label="Paradise home"><span className="brand-mark">P</span><span>Paradise<span className="brand-dot">.</span></span></a><form className="search-box" onSubmit={(event) => { event.preventDefault(); document.querySelector('#new')?.scrollIntoView({ behavior: 'smooth' }) }}><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, shops and more" aria-label="Search products" /><button type="submit" aria-label="Search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg></button></form><div className="header-actions"><button className="cart-button" aria-label={`${cartCount} items in cart`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 3h2.2l2.1 12.2a2 2 0 0 0 2 1.7h9.1a2 2 0 0 0 1.9-1.4L22 8H6" /><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /></svg><span>{cartCount}</span></button><button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">☰</button></div></div>
        <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation"><div className="nav-dropdown" onMouseEnter={() => setOpenDropdown('shop')} onMouseLeave={() => setOpenDropdown(null)}><button onClick={() => setOpenDropdown(openDropdown === 'shop' ? null : 'shop')} aria-expanded={openDropdown === 'shop'}>Shop <small>⌄</small></button>{openDropdown === 'shop' && <div className="dropdown-menu"><button onClick={() => selectCategory('All products')}>All products</button><button onClick={() => selectCategory('New arrivals')}>New arrivals</button></div>}</div><div className="nav-dropdown" onMouseEnter={() => setOpenDropdown('categories')} onMouseLeave={() => setOpenDropdown(null)}><button onClick={() => setOpenDropdown(openDropdown === 'categories' ? null : 'categories')} aria-expanded={openDropdown === 'categories'}>Categories <small>⌄</small></button>{openDropdown === 'categories' && <div className="dropdown-menu">{categories.slice(2).map((category) => <button key={category} onClick={() => selectCategory(category)}>{category}</button>)}</div>}</div><a className="nav-link" href="#about" onClick={() => setMenuOpen(false)}>About us</a><a className="nav-link" href="#contact" onClick={() => setMenuOpen(false)}>Contact us</a></nav>
      </header>
      {currentPage === 'orders' ? <OrdersPage onBack={() => setCurrentPage('home')} /> : authMode ? <section className="auth-page">
        <div className="auth-card">
          <a className="auth-back" href="#top" onClick={(event) => { event.preventDefault(); setAuthMode(null) }}>← Back to shopping</a>
          <p className="eyebrow">Welcome to Paradise</p>
          <h1>{authMode === 'signin' ? 'Good to see you again.' : 'Create your account.'}</h1>
          <p className="auth-intro">{authMode === 'signin' ? 'Sign in to continue your thoughtful finds.' : 'Join our community of thoughtful shoppers.'}</p>
          <form className="auth-form" onSubmit={submitAuth}>
            {authMode === 'signup' && <label>Full name<input autoComplete="name" required minLength={2} value={authForm.full_name} onChange={(event) => setAuthForm({ ...authForm, full_name: event.target.value })} placeholder="Your name" /></label>}
            {authMode === 'signup' && <label>Email address<input type="email" autoComplete="email" required value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} placeholder="you@example.com" /></label>}
            {authMode === 'signin' && <label>Email or phone number<input type="text" autoComplete="username" required value={authForm.email} onChange={(event) => { setAuthForm({ ...authForm, email: event.target.value }); setOtpSent(false); setOtpCode('') }} placeholder="you@example.com or +60 12 345 6789" /></label>}
            {authMode === 'signup' && <label>Phone number<input type="tel" autoComplete="tel" required value={authForm.phone} onChange={(event) => { setAuthForm({ ...authForm, phone: event.target.value }); setOtpSent(false); setOtpCode('') }} placeholder="+60 12 345 6789" /></label>}
            {(authMode === 'signup' || authForm.email.includes('@')) && <label>Password<input type="password" autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} required minLength={authMode === 'signup' ? 8 : 1} value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} placeholder={authMode === 'signup' ? 'At least 8 characters' : 'Your password'} /></label>}
            {otpSent && <label>SMS verification code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otpCode} onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" /></label>}
            {authError && <p className="auth-error" role="alert">{authError}</p>}
            {authMessage && <p className="auth-success" role="status">{authMessage}</p>}
            <button className="auth-submit" type="submit" disabled={authBusy}>{authBusy ? 'Please wait…' : otpSent ? authMode === 'signin' ? 'Verify code and sign in' : 'Verify code and create account' : authMode === 'signin' ? authForm.email.includes('@') ? 'Sign in' : 'Send sign in code' : 'Send signup code'}</button>
          </form>
          <p className="auth-switch">{authMode === 'signin' ? 'New to Paradise?' : 'Already have an account?'} <button onClick={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setAuthError(''); setAuthMessage(''); setOtpSent(false); setOtpCode('') }}>{authMode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>
        </div>
      </section> : <>
      <section className="hero" id="top"><div className="hero-copy"><p className="eyebrow">Thoughtfully made, beautifully lived</p><h1>Good things for<br /><em>everyday living.</em></h1><p className="hero-text">Discover considered essentials that bring a little more joy, ease, and intention to your daily rituals.</p><a className="primary-button" href="#shop">Explore the collection <span>{'->'}</span></a><div className="hero-note"><span className="avatar-stack"><i>*</i><i>+</i><i>o</i></span> Loved by 12,000+ customers</div></div><div className="hero-art" aria-label="A curated selection of lifestyle products"><div className="sun-shape" /><div className="hero-card hero-card-back">*</div><div className="hero-card hero-card-front"><span>o</span><small>slow mornings</small></div><div className="hero-sticker">made for<br /><strong>the good<br />parts</strong></div></div></section>
      <section className="category-strip" id="shop" aria-label="Product categories"><span className="section-kicker">Browse by</span><div className="category-list">{categories.map((category) => <button key={category} className={activeCategory === category ? 'active' : ''} onClick={() => selectCategory(category)}>{category}</button>)}</div></section>
      <section className="products-section" id="new"><div className="section-heading"><div><p className="eyebrow">A little something new</p><h2>Curated for you</h2></div><div className="catalog-actions"><button className={`filter-button ${filterOpen ? 'active' : ''}`} onClick={() => setFilterOpen(!filterOpen)}>Filter <span>F</span></button><a className="text-link" href="#shop">View all products <span>{'->'}</span></a></div></div>
        {filterOpen && <div className="filter-panel"><label>Category<select value={activeCategory} onChange={(event) => setActiveCategory(event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Sort by<select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label><label>Maximum price <strong>{money(maxPrice)}</strong><input type="range" min="40" max="200" step="10" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))} /></label><button className="clear-filter" onClick={() => { setActiveCategory('All products'); setSortBy('featured'); setMaxPrice(200); setQuery('') }}>Clear filters</button></div>}
        <div className="tag-row" aria-label="Product category tags"><span className="tag-label">Tags:</span>{categories.map((category) => <button key={category} className={`category-tag ${activeCategory === category ? 'selected' : ''}`} onClick={() => selectCategory(category)}>{category}<span>{category === 'All products' ? products.length : products.filter((product) => category === 'New arrivals' ? product.badge === 'New' : product.category === category).length}</span></button>)}</div>
        <div className="product-grid">{visibleProducts.length ? visibleProducts.map((product) => <article className="product-card" key={product.name}><div className={`product-image ${product.color}`}>{product.badge && <span className="product-badge">{product.badge}</span>}<button className={`heart-button ${saved.includes(product.name) ? 'saved' : ''}`} onClick={() => toggleSaved(product.name)} aria-label={`Save ${product.name}`}>{saved.includes(product.name) ? '♥' : '♡'}</button><span className={`product-emoji ${product.emoji}`} role="img" aria-label={product.name}></span></div><div className="product-details"><div><h3>{product.name}</h3><p className="rating">★ {product.rating} <span>({product.reviews})</span></p><p className="product-category">{product.category}</p></div><div className="price"><strong>{money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</div></div><p className="product-description">{product.description}</p><div className="seller-info"><span className="seller-avatar">{product.seller.charAt(0)}</span><span><strong>{product.seller}</strong><small>{product.location} · ★ {product.sellerRating} seller</small></span></div><button className="add-button" onClick={() => setCartCount(cartCount + 1)}>Add to cart <span>+</span></button></article>) : <p className="empty-state">No products found. Try another filter.</p>}</div>
      </section>
      <section className="benefits" id="about"><div className="benefit"><span>o</span><div><strong>A marketplace with a little more meaning</strong><p>Paradise brings independent makers and thoughtful shoppers together.</p></div></div><div className="benefit"><span>R</span><div><strong>Shop small, shop directly</strong><p>Every listing comes from a real seller with a story behind it.</p></div></div><div className="benefit"><span>*</span><div><strong>Kindly packed</strong><p>Beautifully wrapped, plastic-free delivery.</p></div></div></section>
      </>}
      <footer className="site-footer" id="contact">
        <div className="footer-column">
          <h2>Need a hand?</h2>
          <a href="mailto:hello@paradise.goods">Help center</a>
          <a href="#shop">How to buy</a>
          <a href="#shop">Shipping &amp; delivery</a>
          <a href="#shop">Returns &amp; refunds</a>
          <a href="mailto:hello@paradise.goods">Questions?</a>
          <a href="mailto:hello@paradise.goods">Contact us</a>
        </div>
        <div className="footer-column">
          <h2>Paradise</h2>
          <a href="#about">About Paradise</a>
          <a href="#about">Sell with us</a>
          <a href="#about">Our community</a>
          <a href="#about">Terms &amp; conditions</a>
          <a href="#about">Privacy policy</a>
          <a href="#top">Instagram</a>
        </div>
        <div className="footer-bottom"><span>© 2026 Paradise Goods</span><span>Made for the everyday.</span></div>
      </footer>
      <div className="floating-actions">{showBackToTop && <button className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top" title="Back to top">↑</button>}<button ref={helpButtonRef} className="help-chat-button" onClick={() => setHelpOpen(!helpOpen)} aria-label={helpOpen ? 'Close customer help center' : 'Open customer help center'} aria-expanded={helpOpen} title="Customer help center"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.4a8.4 8.4 0 0 1-8.7 8.1 9.4 9.4 0 0 1-3.9-.8l-4.4 1.1 1.2-4A7.7 7.7 0 0 1 3 11.4a8.4 8.4 0 0 1 8.8-8.1 8.4 8.4 0 0 1 8.7 8.1Z" /><path d="M8 11.5h.1m3.9 0h.1m3.9 0h.1" /></svg></button></div>
      {helpOpen && <aside ref={helpPanelRef} className="help-chat-panel" aria-label="Customer help center"><div className="help-chat-heading"><span>Paradise support</span><button onClick={() => setHelpOpen(false)} aria-label="Close help center">×</button></div><p>Hi there! How can we help you today?</p><a href="mailto:hello@paradise.goods">Contact our customer care team <span>→</span></a><a href="#contact" onClick={() => setHelpOpen(false)}>Visit the help center <span>→</span></a></aside>}
    </main>
  )
}

export default App
