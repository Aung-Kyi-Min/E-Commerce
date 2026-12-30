import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import SellerDashboard from './SellerDashboard'
import AdminDashboard from './AdminDashboard'
import DashboardSignIn from './DashboardSignIn'
import CustomerAuthPage from './CustomerAuthPage'

type Product = { id?: number; name: string; category: string; subcategory?: string; price: number; oldPrice?: number; rating: string; reviews: number; color: string; emoji: string; badge?: string; description: string; seller: string; location: string; sellerRating: string; sponsored?: boolean; condition?: string; images?: string[]; features?: string[] }
type Review = { id: number; reviewer: string; rating: number; comment: string; imageUrl?: string; date: string; verified?: boolean }
type CartLine = { product: Product; quantity: number }
type CustomerOrder = { order_id: number; created_at: string; total_amount: number | string; order_status: string; items: Array<{ order_item_id: number; product_name: string; quantity: number; unit_price: number | string; shop_name: string; seller_status: string }> }
type CustomerProfile = { full_name: string; email: string; phone: string | null }
const categories = ['All products', 'New arrivals', 'Electronics', 'Fashion & Accessories', 'Home & Living', 'Beauty & Personal Care', 'Sports & Outdoors', 'Books & Media', 'Toys & Hobbies', 'Baby & Kids', 'Automotive']
const subcategories: Record<string, string[]> = {
  Electronics: ['Phones & Tablets', 'Computers & Accessories', 'Audio'],
  'Fashion & Accessories': ["Women's Fashion", "Men's Fashion", 'Bags & Accessories'],
  'Home & Living': ['Furniture', 'Kitchen & Dining', 'Decor & Lighting'],
  'Books & Media': ['Vinyl & Record Players'],
}
const products: Product[] = [
  { name: 'Linen lounge chair', category: 'Home & Living', subcategory: 'Furniture', price: 129, oldPrice: 169, rating: '4.9', reviews: 128, color: 'sand', emoji: 'chair', badge: '25% off', description: 'A relaxed, hand-finished seat made for slow afternoons. Built with a solid hardwood frame and generous cushions upholstered in breathable, durable linen. Designed for everyday lounging and easy care.', seller: 'Form & Field Studio', location: 'Kuala Lumpur', sellerRating: '4.9', features: ['Solid hardwood frame', 'Breathable linen upholstery', 'Removable cushion covers', 'Made for everyday indoor use'] },
  { name: 'Everyday canvas tote', category: 'Fashion & Accessories', subcategory: 'Bags & Accessories', price: 38, rating: '4.8', reviews: 86, color: 'peach', emoji: 'bag', badge: 'Bestseller', description: 'A sturdy everyday carry, sewn locally from cotton canvas.', seller: 'Sunday Carry Co.', location: 'Petaling Jaya', sellerRating: '4.8' },
  { name: 'Studio wireless headphones', category: 'Electronics', subcategory: 'Audio', price: 89, oldPrice: 119, rating: '4.7', reviews: 214, color: 'lavender', emoji: 'headphones', badge: 'New', description: 'Comfortable wireless sound with a 30-hour battery.', seller: 'Good Sound Supply', location: 'George Town', sellerRating: '4.9' },
  { name: 'Ceramic pour-over set', category: 'Home & Living', subcategory: 'Kitchen & Dining', price: 46, rating: '4.9', reviews: 64, color: 'mint', emoji: 'coffee', description: 'Small-batch glazed stoneware for your morning brew.', seller: 'Morrow Ceramics', location: 'Ipoh', sellerRating: '5.0' },
  { name: 'First press: Blue Note jazz vinyl', category: 'Books & Media', subcategory: 'Vinyl & Record Players', price: 58, oldPrice: 72, rating: '4.9', reviews: 37, color: 'lavender', emoji: 'record', badge: 'Seller spotlight', description: 'A carefully graded pre-loved record, cleaned and packed by an independent collector.', seller: 'Needle & Groove', location: 'Kuala Lumpur', sellerRating: '4.9', sponsored: true, condition: 'Very good · pre-loved' },
  { name: 'Vintage denim jacket', category: 'Fashion & Accessories', subcategory: "Women's Fashion", price: 64, rating: '4.8', reviews: 21, color: 'peach', emoji: 'jacket', badge: 'Pre-loved', description: 'One-of-a-kind secondhand denim, honestly described and ready for a new wardrobe.', seller: 'Second Story Finds', location: 'Shah Alam', sellerRating: '4.8', condition: 'Good · pre-loved' },
]
const money = (amount: number) => `$${amount.toFixed(2)}`
function ReviewList({ reviews }: { reviews: Review[] }) {
  if (!reviews.length) return <p className="empty-state">No feedback has been published for this product yet.</p>
  return <div className="reviews-list">{reviews.map((review) => <article className="review-card" key={review.id}>
    <div className="review-heading"><strong>{review.reviewer}</strong><span className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}<span>{'★'.repeat(5 - review.rating)}</span></span><time>{review.date}</time></div>
    {review.verified && <small className="verified-review">Verified purchase</small>}
    <p>{review.comment}</p>
    {review.imageUrl && <img className="review-photo" src={review.imageUrl} alt={`Photo shared by ${review.reviewer} with their product feedback`} />}
  </article>)}</div>
}
const demoReviews: Record<string, Review[]> = {
  'Linen lounge chair': [
    { id: 1, reviewer: 'Maya R.', rating: 5, comment: 'The linen feels lovely and the chair is even more comfortable than expected. The seller packed it carefully.', date: '12/18/2026', verified: true },
    { id: 2, reviewer: 'Daniel T.', rating: 5, comment: 'Beautiful finish and sturdy frame. It fits perfectly in our reading corner.', date: '12/12/2026', verified: true },
    { id: 3, reviewer: 'Aina S.', rating: 4, comment: 'Great quality and the seller answered my sizing questions quickly.', date: '12/08/2026' },
    { id: 4, reviewer: 'Jules K.', rating: 5, comment: 'The removable covers are a thoughtful touch. Delivery was smooth too.', date: '11/30/2026', verified: true },
    { id: 5, reviewer: 'Priya N.', rating: 5, comment: 'Exactly as described, comfortable, and beautifully made.', date: '11/22/2026', verified: true },
    { id: 6, reviewer: 'Farid H.', rating: 4, comment: 'A lovely everyday chair. I appreciate the clear care instructions.', date: '11/15/2026' },
  ],
}

function App() {
  const pathname = window.location.pathname.replace(/\/+$/, '')
  const [activeCategory, setActiveCategory] = useState('All products')
  const [categoryTrail, setCategoryTrail] = useState<string[]>([])
  const [page, setPage] = useState<'home' | 'catalog' | 'product' | 'favorites' | 'reviews' | 'cart' | 'profile' | 'orders'>('home')
  const [clientSession, setClientSession] = useState(() => Boolean(localStorage.getItem('paradise_access_token') && !['seller', 'admin'].includes(localStorage.getItem('paradise_dashboard_role') ?? '')))
  const [customerAuthMode, setCustomerAuthMode] = useState<'signin' | 'signup' | null>(() => pathname === '/signin' ? 'signin' : pathname === '/signup' ? 'signup' : null)
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null)
  const [customerOrders, setCustomerOrders] = useState<CustomerOrder[]>([])
  const [accountError, setAccountError] = useState('')
  const [catalogProducts, setCatalogProducts] = useState<Product[] | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [selectedView, setSelectedView] = useState(0)
  const [productReviews, setProductReviews] = useState<Review[]>([])
  const [reviewTotal, setReviewTotal] = useState(0)
  const [reviewsPage, setReviewsPage] = useState(1)
  const [query, setQuery] = useState('')
  const [cartItems, setCartItems] = useState<CartLine[]>(() => {
    try { return JSON.parse(localStorage.getItem('paradise-cart') ?? '[]') as CartLine[] } catch { return [] }
  })
  const [saved, setSaved] = useState<Product[]>(() => {
    try { return JSON.parse(localStorage.getItem('paradise-saved-products') ?? '[]') as Product[] } catch { return [] }
  })
  const [menuOpen, setMenuOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [carouselIndex, setCarouselIndex] = useState(0)
  const [sortBy, setSortBy] = useState('featured')
  const [maxPrice, setMaxPrice] = useState(200)
  const [showBackToTop, setShowBackToTop] = useState(false)
  const [language, setLanguage] = useState('English')
  const [helpOpen, setHelpOpen] = useState(false)
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const helpPanelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!clientSession) return
    const token = localStorage.getItem('paradise_access_token')
    if (!token) { setClientSession(false); return }
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000'
    const headers = { Authorization: `Bearer ${token}` }
    setAccountError('')
    fetch(`${baseUrl}/auth/me`, { headers }).then(async response => {
      if (!response.ok) throw new Error('Your session has expired. Please sign in again.')
      setCustomerProfile(await response.json() as CustomerProfile)
    }).catch(error => setAccountError(error instanceof Error ? error.message : 'Could not load your profile.'))
    if (page === 'orders') fetch(`${baseUrl}/orders/my`, { headers }).then(async response => {
      if (!response.ok) throw new Error('Could not load your orders.')
      setCustomerOrders(await response.json() as CustomerOrder[])
    }).catch(error => setAccountError(error instanceof Error ? error.message : 'Could not load your orders.'))
  }, [clientSession, page])

  useEffect(() => {
    const updateScrollState = () => setShowBackToTop(window.scrollY > 240)
    updateScrollState()
    window.addEventListener('scroll', updateScrollState, { passive: true })
    return () => window.removeEventListener('scroll', updateScrollState)
  }, [])

  useEffect(() => {
    if (page === 'product' || page === 'favorites' || page === 'cart' || page === 'reviews') return
    const controller = new AbortController()
    const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
    const params = new URLSearchParams({ page_size: '60', sort: sortBy === 'price-low' ? 'price_asc' : sortBy === 'price-high' ? 'price_desc' : 'popular' })
    const filteredHome = page === 'home' && (activeCategory !== 'All products' || Boolean(query.trim()) || maxPrice < 200 || sortBy !== 'featured')
    const shouldFetchCatalog = page === 'catalog' || filteredHome
    if (query.trim()) params.set('q', query.trim())
    if (activeCategory === 'Deals & discounts') params.set('special', 'deals')
    else if (activeCategory === 'Pre-loved finds') params.set('special', 'preloved')
    else if (activeCategory === 'New arrivals') params.set('special', 'new_arrivals')
    else if (activeCategory !== 'All products') params.set('category', activeCategory)
    if (maxPrice < 200) params.set('max_price', String(maxPrice))
    const endpoint = shouldFetchCatalog ? `${baseUrl}/catalog/products?${params}` : `${baseUrl}/catalog/featured?limit=8`
    fetch(endpoint, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Catalog API unavailable')))
      .then((result: { items: Array<Record<string, unknown>> }) => {
        const colors = ['sand', 'peach', 'lavender', 'mint']
        setCatalogProducts(result.items.map((item, index) => ({
          id: Number(item.product_id), name: String(item.name), category: activeCategory !== 'All products' ? activeCategory : String(item.category ?? 'Marketplace'), price: Number(item.price),
          oldPrice: item.old_price == null ? undefined : Number(item.old_price), rating: Number(item.rating ?? 0).toFixed(1),
          reviews: Number(item.reviews ?? 0), color: colors[index % colors.length], emoji: String(item.name).toLowerCase().includes('headphone') ? 'headphones' : String(item.category ?? '').toLowerCase().includes('media') ? 'record' : String(item.category ?? '').toLowerCase().includes('fashion') ? 'bag' : String(item.category ?? '').toLowerCase().includes('home') ? 'chair' : 'market-item',
          badge: item.sponsored ? 'Seller spotlight' : item.is_new ? 'New' : item.is_featured ? 'Popular' : undefined,
          description: String(item.description ?? ''), seller: String(item.seller), location: 'Malaysia',
          sellerRating: 'Verified', sponsored: Boolean(item.sponsored), condition: String(item.condition ?? 'new').replace('_', ' '),
          images: Array.isArray(item.image_urls) ? item.image_urls.map(String).slice(0, 4) : item.image_url ? [String(item.image_url)] : [],
        })))
      })
      .catch(() => setCatalogProducts(null))
    return () => controller.abort()
  }, [activeCategory, maxPrice, page, query, sortBy])

  const carouselProducts = useMemo(() => [...(catalogProducts ?? products)].sort((a, b) => b.reviews - a.reviews).slice(0, 5), [catalogProducts])
  useEffect(() => {
    if (page !== 'home' || carouselProducts.length < 2) return
    const timer = window.setInterval(() => setCarouselIndex((current) => (current + 1) % carouselProducts.length), 3000)
    return () => window.clearInterval(timer)
  }, [carouselProducts.length, page])
  useEffect(() => {
    if (carouselIndex >= carouselProducts.length) setCarouselIndex(0)
  }, [carouselIndex, carouselProducts.length])

  useEffect(() => {
    localStorage.setItem('paradise-saved-products', JSON.stringify(saved))
  }, [saved])

  useEffect(() => {
    localStorage.setItem('paradise-cart', JSON.stringify(cartItems))
  }, [cartItems])

  useEffect(() => {
    if (page !== 'product' || !selectedProduct?.id) return
    const controller = new AbortController()
    fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/catalog/products/${selectedProduct.id}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Product details unavailable')))
      .then((details: Record<string, unknown>) => setSelectedProduct((current) => current ? {
        ...current,
        description: String(details.description ?? current.description),
        images: Array.isArray(details.image_urls) ? details.image_urls.map(String).slice(0, 4) : current.images,
        features: Array.isArray(details.features) ? details.features.map(String) : current.features,
        condition: String(details.condition ?? current.condition ?? 'new').replace('_', ' '),
        seller: String(details.seller ?? current.seller),
      } : current))
      .catch(() => undefined)
    return () => controller.abort()
  }, [page, selectedProduct?.id])

  useEffect(() => {
    if (!selectedProduct?.id || (page !== 'product' && page !== 'reviews')) return
    const controller = new AbortController()
    const requestedPage = page === 'product' ? 1 : reviewsPage
    const pageSize = page === 'product' ? 5 : 10
    fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}/catalog/products/${selectedProduct.id}/reviews?page=${requestedPage}&page_size=${pageSize}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Reviews unavailable')))
      .then((result: { items: Array<Record<string, unknown>>; total: number }) => {
        setProductReviews(result.items.map((item) => ({ id: Number(item.review_id), reviewer: String(item.reviewer), rating: Number(item.rating), comment: String(item.comment), imageUrl: item.image_url ? String(item.image_url) : undefined, date: new Date(String(item.created_at)).toLocaleDateString(), verified: Boolean(item.is_verified_purchase) })))
        setReviewTotal(Number(result.total))
      })
      .catch(() => { if (!controller.signal.aborted) { setProductReviews([]); setReviewTotal(0) } })
    return () => controller.abort()
  }, [page, reviewsPage, selectedProduct?.id])

  useEffect(() => {
    if (!helpOpen) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node
      if (!helpPanelRef.current?.contains(target) && !helpButtonRef.current?.contains(target)) setHelpOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer)
  }, [helpOpen])

  const applyCategory = (category: string) => {
    const parent = Object.entries(subcategories).find(([, children]) => children.includes(category))?.[0]
    const path = category === 'All products' ? [] : parent ? [parent, category] : [category]
    setActiveCategory(category)
    setCategoryTrail(path)
  }
  const selectCategory = (category: string) => { applyCategory(category); setPage('catalog'); setOpenDropdown(null); setMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const filterHomeCategory = (category: string) => { applyCategory(category); setPage('home'); document.querySelector('#new')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const visibleProducts = useMemo(() => {
    const filtered = (catalogProducts ?? products).filter((product) => {
      const categoryMatch = activeCategory === 'All products' || (activeCategory === 'New arrivals' ? product.badge === 'New' : activeCategory === 'Deals & discounts' ? Boolean(product.oldPrice && product.oldPrice > product.price) : activeCategory === 'Pre-loved finds' ? Boolean(product.condition && product.condition.toLowerCase() !== 'new') : product.category === activeCategory || product.subcategory === activeCategory || subcategories[activeCategory]?.some((subcategory) => product.subcategory === subcategory || product.category === subcategory) === true)
      return categoryMatch && product.price <= maxPrice && product.name.toLowerCase().includes(query.toLowerCase())
    })
    return [...filtered].sort((a, b) => sortBy === 'price-low' ? a.price - b.price : sortBy === 'price-high' ? b.price - a.price : sortBy === 'popular' ? b.reviews - a.reviews : Number(Boolean(b.sponsored)) - Number(Boolean(a.sponsored)))
  }, [activeCategory, catalogProducts, maxPrice, query, sortBy])
  const isSaved = (product: Product) => saved.some((item) => item.id && product.id ? item.id === product.id : item.name === product.name)
  const toggleSaved = (product: Product) => setSaved((current) => current.some((item) => item.id && product.id ? item.id === product.id : item.name === product.name) ? current.filter((item) => item.id && product.id ? item.id !== product.id : item.name !== product.name) : [...current, product])
  const cartCount = cartItems.reduce((count, item) => count + item.quantity, 0)
  const addToCart = (product: Product) => setCartItems((current) => {
    const existing = current.find((item) => item.product.id && product.id ? item.product.id === product.id : item.product.name === product.name)
    return existing ? current.map((item) => item === existing ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { product, quantity: 1 }]
  })
  const setCartQuantity = (product: Product, quantity: number) => setCartItems((current) => quantity < 1 ? current.filter((item) => !(item.product.id && product.id ? item.product.id === product.id : item.product.name === product.name)) : current.map((item) => item.product.id && product.id ? item.product.id === product.id ? { ...item, quantity } : item : item.product.name === product.name ? { ...item, quantity } : item))
  const cartSubtotal = cartItems.reduce((total, item) => total + item.product.price * item.quantity, 0)
  const openProduct = (product: Product) => { setSelectedProduct(product); setSelectedView(0); const examples = demoReviews[product.name] ?? []; setProductReviews(product.id ? [] : examples); setReviewTotal(product.id ? product.reviews : examples.length); setReviewsPage(1); setPage('product'); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const activeFilters = [
    ...((categoryTrail.length ? categoryTrail : activeCategory !== 'All products' ? [activeCategory] : []).map((category, index) => ({ key: `category:${index}`, label: category }))),
    ...(query.trim() ? [{ key: 'query', label: `Search: ${query.trim()}` }] : []),
    ...(maxPrice < 200 ? [{ key: 'price', label: `Up to ${money(maxPrice)}` }] : []),
    ...(sortBy !== 'featured' ? [{ key: 'sort', label: `Sort: ${sortBy === 'price-low' ? 'Price low to high' : sortBy === 'price-high' ? 'Price high to low' : 'Popular'}` }] : []),
  ]
  const clearFilter = (key: string) => {
    if (key.startsWith('category:')) {
      const keepCount = Number(key.split(':')[1])
      const nextTrail = categoryTrail.slice(0, keepCount)
      setCategoryTrail(nextTrail)
      setActiveCategory(nextTrail.at(-1) ?? 'All products')
    }
    if (key === 'query') setQuery('')
    if (key === 'price') setMaxPrice(200)
    if (key === 'sort') setSortBy('featured')
  }
  const clearAllFilters = () => { setActiveCategory('All products'); setCategoryTrail([]); setQuery(''); setMaxPrice(200); setSortBy('featured') }
  const activeFilterBar = activeFilters.length ? <div className="active-filter-bar" aria-label="Selected filters"><span>Selected filters</span>{activeFilters.map((filter) => <button className="filter-chip" key={filter.key} onClick={() => clearFilter(filter.key)}>{filter.label}<span aria-hidden="true">×</span></button>)}<button className="clear-all-filters" onClick={clearAllFilters}>Remove all</button></div> : null

  if (pathname === '/sellerdashboard') {
    if (!localStorage.getItem('paradise_access_token') || localStorage.getItem('paradise_dashboard_role') !== 'seller') return <DashboardSignIn role="seller" />
    return <SellerDashboard />
  }

  if (['/admin', '/admindashboard', '/admin/sellers', '/admin/users', '/admin/products', '/admin/orders'].includes(pathname)) {
    if (!localStorage.getItem('paradise_access_token') || localStorage.getItem('paradise_dashboard_role') !== 'admin') return <DashboardSignIn role="admin" />
    return <AdminDashboard />
  }

  return (
    <main className="storefront">
      <div className="announcement">Free shipping on orders over $75 <span>*</span> Easy 30-day returns</div>
      <header className="site-header">
        <div className="header-topline"><div className="header-top-inner"><div className="utility-links"><a href="#about">Seller centre</a><a href="#about">Start selling</a><a href="#about">Our community</a></div><div className="utility-actions"><label className="language-picker"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></svg><select aria-label="Choose language" value={language} onChange={(event) => setLanguage(event.target.value)}><option>English</option><option>Bahasa Melayu</option><option>中文</option></select><span aria-hidden="true">⌄</span></label><a href="#contact">Help</a>{clientSession ? <><button className="utility-account-link" onClick={() => { setPage("profile"); window.scrollTo({ top: 0, behavior: "smooth" }) }}>Hi, {customerProfile?.full_name?.split(" ")[0] ?? "Account"}</button><button className="utility-account-link" onClick={() => { setPage("orders"); window.scrollTo({ top: 0, behavior: "smooth" }) }}>Orders</button><button className="utility-account-link" onClick={() => { localStorage.removeItem("paradise_access_token"); localStorage.removeItem("paradise_dashboard_role"); setClientSession(false); setCustomerProfile(null); setPage("home") }}>Sign out</button></> : <><button className="utility-account-link" onClick={() => setCustomerAuthMode("signin")}>Sign in</button><button className="utility-signup utility-auth-signup" onClick={() => setCustomerAuthMode("signup")}>Sign up</button></>}</div></div></div>
        <div className="header-main"><a className="brand" href="#top" aria-label="Paradise home" onClick={() => setPage('home')}><span className="brand-mark">P</span><span>Paradise<span className="brand-dot">.</span></span></a><form className="search-box" onSubmit={(event) => { event.preventDefault(); setPage('catalog'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, shops and more" aria-label="Search products" /><button type="submit" aria-label="Search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg></button></form><div className="header-actions"><button className="favorites-button" onClick={() => { setPage('favorites'); window.scrollTo({ top: 0, behavior: 'smooth' }) }} aria-label={`${saved.length} saved items`} title="Saved items"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.1-8.8 11-8.8 11s-8.8-5.9-8.8-11a4.8 4.8 0 0 1 8.8-2.6 4.8 4.8 0 0 1 8.8 2.6Z" /></svg><span>{saved.length}</span></button><button className="cart-button" onClick={() => { setPage('cart'); window.scrollTo({ top: 0, behavior: 'smooth' }) }} aria-label={`${cartCount} items in cart`} title="Shopping cart"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 3h2.2l2.1 12.2a2 2 0 0 0 2 1.7h9.1a2 2 0 0 0 1.9-1.4L22 8H6" /><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /></svg><span>{cartCount}</span></button><button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">☰</button></div></div>
        <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation"><div className="nav-dropdown" onMouseEnter={() => setOpenDropdown('shop')} onMouseLeave={() => setOpenDropdown(null)}><button onClick={() => setOpenDropdown(openDropdown === 'shop' ? null : 'shop')} aria-expanded={openDropdown === 'shop'}>Shop <small>⌄</small></button>{openDropdown === 'shop' && <div className="dropdown-menu"><button onClick={() => selectCategory('All products')}>All products</button><button onClick={() => selectCategory('New arrivals')}>New arrivals</button><button onClick={() => selectCategory('Deals & discounts')}>Deals &amp; discounts</button><button onClick={() => selectCategory('Pre-loved finds')}>Pre-loved finds</button><button onClick={() => selectCategory('Vinyl & Record Players')}>Vinyl &amp; media</button></div>}</div><div className="nav-dropdown" onMouseEnter={() => setOpenDropdown('categories')} onMouseLeave={() => setOpenDropdown(null)}><button onClick={() => setOpenDropdown(openDropdown === 'categories' ? null : 'categories')} aria-expanded={openDropdown === 'categories'}>Categories <small>⌄</small></button>{openDropdown === 'categories' && <div className="dropdown-menu category-dropdown">{categories.slice(2).map((category) => <div className="category-menu-group" key={category}><button onClick={() => selectCategory(category)}>{category}</button>{subcategories[category]?.map((sub) => <button className="subcategory-link" key={sub} onClick={() => selectCategory(sub)}>{sub}</button>)}</div>)}</div>}</div><a className="nav-link" href="#about" onClick={() => setMenuOpen(false)}>About us</a><a className="nav-link" href="#contact" onClick={() => setMenuOpen(false)}>Contact us</a></nav>
      </header>
      {page === 'profile' && <section className="customer-account-page"><p className="eyebrow">YOUR PARADISE ACCOUNT</p><h1>My profile</h1><p className="customer-account-intro">Manage your account and keep up with your purchases.</p>{accountError && <p className="customer-account-error" role="alert">{accountError}</p>}<article className="customer-profile-card"><span className="customer-profile-avatar">{customerProfile?.full_name?.split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase() ?? 'P'}</span><div><h2>{customerProfile?.full_name ?? 'Loading your profile…'}</h2><p>{customerProfile?.email ?? ''}</p>{customerProfile?.phone && <p>{customerProfile.phone}</p>}</div></article><button className="primary-button" onClick={() => { setPage('orders'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>View my orders <span>→</span></button></section>}
      {page === 'orders' && <section className="customer-account-page"><p className="eyebrow">YOUR PARADISE ACCOUNT</p><h1>My orders</h1><p className="customer-account-intro">Track the latest status and details for your purchases.</p>{accountError && <p className="customer-account-error" role="alert">{accountError}</p>}{customerOrders.length ? <div className="customer-orders-list">{customerOrders.map(order => <article className="customer-order-card" key={order.order_id}><div className="customer-order-heading"><div><small>ORDER #{order.order_id}</small><time>{new Date(order.created_at).toLocaleDateString()}</time></div><span className="customer-order-status">{order.order_status.replaceAll('_', ' ')}</span></div><div className="customer-order-items">{order.items.map(item => <div key={item.order_item_id}><span>{item.product_name} <small>× {item.quantity}</small></span><span>{money(Number(item.unit_price) * item.quantity)}</span></div>)}</div><div className="customer-order-total"><span>Order total</span><strong>{money(Number(order.total_amount))}</strong></div></article>)}</div> : !accountError && <div className="customer-empty-orders"><span>▤</span><h2>No orders yet</h2><p>Your purchases will show here once you place an order.</p><button className="primary-button" onClick={() => selectCategory('All products')}>Explore products <span>→</span></button></div>}</section>}
      {page === 'home' && <section className="hero" id="top"><div className="hero-copy"><p className="eyebrow">Thoughtfully made, beautifully lived</p><h1>Good things for<br /><em>everyday living.</em></h1><p className="hero-text">Discover considered essentials that bring a little more joy, ease, and intention to your daily rituals.</p><button className="primary-button" onClick={() => selectCategory('All products')}>Explore the collection <span>{'->'}</span></button><div className="hero-note"><span className="avatar-stack"><i>*</i><i>+</i><i>o</i></span> Loved by 12,000+ customers</div></div><div className="hero-art product-carousel" aria-label="Popular products carousel"><div className="carousel-track" style={{ transform: `translateX(-${carouselIndex * 100}%)` }}>{carouselProducts.map((product) => <button className="carousel-slide" key={product.id ?? product.name} onClick={() => openProduct(product)} aria-label={`View ${product.name}`}><span className={`carousel-image ${product.color}`}>{product.images?.[0] ? <img src={product.images[0]} alt={product.name} /> : <span className={`product-emoji ${product.emoji}`} aria-hidden="true"></span>}</span><span className="carousel-caption"><small>Popular with the community</small><strong>{product.name}</strong><span>{money(product.price)}</span></span></button>)}</div><button className="carousel-arrow carousel-previous" aria-label="Previous popular product" onClick={() => setCarouselIndex((current) => (current - 1 + carouselProducts.length) % carouselProducts.length)}>‹</button><button className="carousel-arrow carousel-next" aria-label="Next popular product" onClick={() => setCarouselIndex((current) => (current + 1) % carouselProducts.length)}>›</button><div className="carousel-dots" aria-label={`Slide ${carouselIndex + 1} of ${carouselProducts.length}`}>{carouselProducts.map((product, index) => <button key={product.id ?? product.name} className={index === carouselIndex ? 'active' : ''} onClick={() => setCarouselIndex(index)} aria-label={`Show slide ${index + 1}: ${product.name}`} />)}</div></div></section>}
      {page === 'home' && <section className="category-strip" id="shop" aria-label="Product categories"><span className="section-kicker">Browse by</span><div className="category-toolbar"><div className="category-list">{['Electronics', 'Fashion & Accessories', 'Home & Living', 'Beauty & Personal Care', 'Books & Media'].map((category) => <button key={category} className={activeCategory === category ? 'active' : ''} onClick={() => filterHomeCategory(category)}>{category}</button>)}</div><div className="category-strip-actions"><button className={`filter-button ${filterOpen ? 'active' : ''}`} onClick={() => setFilterOpen(!filterOpen)}>Filter <span>⌄</span></button><button className="text-link" onClick={() => selectCategory('All products')}>View all products <span>→</span></button></div></div>{activeFilterBar}{filterOpen && <div className="filter-panel"><label>Category<select value={activeCategory} onChange={(event) => filterHomeCategory(event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Sort by<select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="popular">Popular</option></select></label><label>Maximum price <strong>{money(maxPrice)}</strong><input type="range" min="40" max="200" step="10" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))} /></label><button className="clear-filter" onClick={clearAllFilters}>Clear filters</button></div>}</section>}
      {page === 'catalog' && <section className="catalog-intro"><button className="catalog-back" onClick={() => setPage('home')}>← Back to home</button><p className="eyebrow">The Paradise marketplace</p><h1>{activeCategory}</h1><p>Shop independent sellers, discover pre-loved treasures, and compare thoughtful finds across every department.</p><div className="catalog-toolbar"><div className="catalog-departments">{categories.slice(2).map((category) => <button className={categoryTrail.includes(category) ? 'selected' : ''} key={category} onClick={() => selectCategory(category)}>{category}</button>)}</div><button className={`filter-button ${filterOpen ? 'active' : ''}`} onClick={() => setFilterOpen(!filterOpen)}>Filter <span>⌄</span></button></div>{activeFilterBar}{subcategories[activeCategory] && <div className="catalog-subcategories">{subcategories[activeCategory].map((sub) => <button key={sub} onClick={() => selectCategory(sub)}>{sub} <span>→</span></button>)}</div>}{filterOpen && <div className="filter-panel"><label>Category<select value={activeCategory} onChange={(event) => applyCategory(event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Sort by<select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="popular">Popular</option></select></label><label>Maximum price <strong>{money(maxPrice)}</strong><input type="range" min="40" max="200" step="10" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))} /></label><button className="clear-filter" onClick={clearAllFilters}>Clear filters</button></div>}</section>}
      {page === 'favorites' && <section className="favorites-page"><button className="catalog-back" onClick={() => setPage('home')}>← Continue shopping</button><p className="eyebrow">Your personal shortlist</p><h1>Saved items</h1>{saved.length ? <div className="saved-items-list">{saved.map((product) => <article className="saved-item" key={product.id ?? product.name}><button className={`saved-item-image ${product.color}`} onClick={() => openProduct(product)} aria-label={`View ${product.name}`}>{product.images?.[0] ? <img src={product.images[0]} alt="" /> : <span className={`product-emoji ${product.emoji}`} aria-hidden="true"></span>}</button><div className="saved-item-info"><button className="product-title-button" onClick={() => openProduct(product)}>{product.name}</button><small>{product.seller} · {product.category}</small><strong>{money(product.price)}</strong></div><button className="saved-remove" onClick={() => toggleSaved(product)} aria-label={`Remove ${product.name} from saved items`}>Remove</button></article>)}</div> : <div className="favorites-empty"><span>♡</span><h2>Your saved list is waiting</h2><p>Tap the heart on a product to keep it here for later.</p><button className="primary-button" onClick={() => selectCategory('All products')}>Explore all products →</button></div>}</section>}
      {page === 'reviews' && selectedProduct && <section className="reviews-page"><button className="catalog-back" onClick={() => setPage('product')}>← Back to product</button><div className="reviews-product-summary"><div className={`review-product-image ${selectedProduct.color}`}>{selectedProduct.images?.[0] ? <img src={selectedProduct.images[0]} alt={selectedProduct.name} /> : <span className={`product-emoji ${selectedProduct.emoji}`} aria-hidden="true"></span>}</div><div><p className="eyebrow">Customer feedback</p><h1>{selectedProduct.name}</h1><p className="detail-rating">★ {selectedProduct.rating} · {reviewTotal} reviews</p><button className="product-title-button" onClick={() => setPage('product')}>View product details →</button></div></div><div className="reviews-page-heading"><h2>All product feedback</h2><span>{reviewTotal} reviews</span></div><ReviewList reviews={productReviews} />{Math.ceil(reviewTotal / 10) > 1 && <div className="review-pagination"><button disabled={reviewsPage <= 1} onClick={() => setReviewsPage((current) => current - 1)}>← Previous</button><span>Page {reviewsPage} of {Math.ceil(reviewTotal / 10)}</span><button disabled={reviewsPage >= Math.ceil(reviewTotal / 10)} onClick={() => setReviewsPage((current) => current + 1)}>Next →</button></div>}</section>}
      {page === 'cart' && <section className="cart-page"><button className="catalog-back" onClick={() => selectCategory('All products')}>← Continue shopping</button><p className="eyebrow">Ready when you are</p><h1>Your cart</h1>{cartItems.length ? <div className="cart-layout"><div className="cart-lines">{cartItems.map(({ product, quantity }) => <article className="cart-line" key={product.id ?? product.name}><div className={`cart-line-image ${product.color}`}>{product.images?.[0] ? <img src={product.images[0]} alt={product.name} /> : <span className={`product-emoji ${product.emoji}`} aria-hidden="true"></span>}</div><div className="cart-line-info"><button className="product-title-button" onClick={() => openProduct(product)}>{product.name}</button><small>{product.seller} · {product.condition ?? product.category}</small><strong className="cart-line-price">{money(product.price)}</strong><div className="quantity-control" aria-label={`Quantity for ${product.name}`}><button onClick={() => setCartQuantity(product, quantity - 1)} aria-label={`Decrease ${product.name} quantity`}>−</button><span>{quantity}</span><button onClick={() => setCartQuantity(product, quantity + 1)} aria-label={`Increase ${product.name} quantity`}>+</button></div></div><div className="cart-line-total"><strong>{money(product.price * quantity)}</strong><button className="saved-remove" onClick={() => setCartQuantity(product, 0)}>Remove</button></div></article>)}</div><aside className="cart-summary"><h2>Order summary</h2><div><span>Subtotal ({cartCount} items)</span><strong>{money(cartSubtotal)}</strong></div><div><span>Shipping</span><span>Calculated at checkout</span></div><div className="cart-summary-total"><strong>Items total</strong><strong>{money(cartSubtotal)}</strong></div><p>Final shipping and any seller-specific delivery costs are confirmed at checkout.</p><button className="checkout-button" disabled>Checkout <span>→</span></button><small className="checkout-note">Checkout will be available once delivery and payment setup is connected.</small></aside></div> : <div className="cart-empty"><span>🛒</span><h2>Your cart is empty</h2><p>When you add something you love, its image, seller, quantity, and price will appear here.</p><button className="primary-button" onClick={() => selectCategory('All products')}>Browse products →</button></div>}</section>}
      {(page === 'home' || page === 'catalog') && <section className={`products-section ${page === 'catalog' ? 'catalog-page-products' : ''}`} id="new"><div className="section-heading"><div><p className="eyebrow">{page === 'catalog' ? 'Find your next favorite' : 'A little something new'}</p><h2>{page === 'catalog' ? 'All marketplace listings' : 'Popular with the community'}</h2></div></div>
        <div className="product-grid">{visibleProducts.length ? visibleProducts.map((product) => <article className={`product-card ${product.sponsored ? 'sponsored-card' : ''}`} key={product.id ?? product.name}><div className={`product-image ${product.color}`} role="button" tabIndex={0} aria-label={`View ${product.name} details`} onClick={() => openProduct(product)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openProduct(product) } }}>{product.badge && <span className="product-badge">{product.badge}</span>}{product.sponsored && <span className="sponsored-label">Sponsored · seller promotion</span>}<button className={`heart-button ${isSaved(product) ? 'saved' : ''}`} onClick={(event) => { event.stopPropagation(); toggleSaved(product) }} aria-label={`Save ${product.name}`}>{isSaved(product) ? '♥' : '♡'}</button><span className={`product-emoji ${product.emoji}`} role="img" aria-label={product.name}></span></div><div className="product-details"><div><h3><button className="product-title-button" onClick={() => openProduct(product)}>{product.name}</button></h3><p className="rating">★ {product.rating} <span>({product.reviews})</span></p><p className="product-category">{product.category}</p></div><div className="price"><strong>{money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</div></div><p className="product-description">{product.description}</p>{product.condition && <p className="item-condition">{product.condition}</p>}<div className="seller-info"><span className="seller-avatar">{product.seller.charAt(0)}</span><span><strong>{product.seller}</strong><small>{product.location} · ★ {product.sellerRating} seller</small></span></div><button className="view-product-button" onClick={() => openProduct(product)}>View product details <span>→</span></button><button className="add-button" onClick={() => addToCart(product)}>Add to cart <span>+</span></button></article>) : <p className="empty-state">No products found. Try another filter.</p>}</div>
      </section>}
      {page === 'product' && selectedProduct && <section className="product-detail-page" aria-label={`${selectedProduct.name} product details`}>
        <button className="catalog-back" onClick={() => setPage('catalog')}>← Back to marketplace</button>
        <div className="product-detail-layout">
          <div className="product-gallery">
            <div className={`gallery-main ${selectedProduct.color}`}>
              {selectedProduct.images?.[selectedView] ? <img src={selectedProduct.images[selectedView]} alt={`${selectedProduct.name} — ${['Front view', 'Side view', 'Back view', 'Product detail'][selectedView]}`} /> : <div className="gallery-empty"><span className={`product-emoji ${selectedProduct.emoji}`} aria-hidden="true"></span><strong>{['Front view', 'Side view', 'Back view', 'Product detail'][selectedView]}</strong><small>Seller photo not provided yet</small></div>}
              <span className="gallery-view-label">{['Front', 'Side', 'Back', 'Details'][selectedView]} view</span>
            </div>
            <div className="gallery-thumbnails" aria-label="Choose product view">{['Front', 'Side', 'Back', 'Details'].map((view, index) => <button key={view} className={selectedView === index ? 'active' : ''} onClick={() => setSelectedView(index)} aria-label={`Show ${view.toLowerCase()} view`}>
              {selectedProduct.images?.[index] ? <img src={selectedProduct.images[index]} alt="" /> : <span className={`product-emoji ${selectedProduct.emoji}`} aria-hidden="true"></span>}<small>{view}</small>
            </button>)}</div>
          </div>
          <div className="product-detail-copy">
            <p className="eyebrow">{selectedProduct.category} {selectedProduct.condition && `· ${selectedProduct.condition}`}</p>
            <h1>{selectedProduct.name}</h1>
            <p className="detail-rating">★ {selectedProduct.rating} <span>({reviewTotal} reviews)</span></p>
            <div className="detail-price"><strong>{money(selectedProduct.price)}</strong>{selectedProduct.oldPrice && <del>{money(selectedProduct.oldPrice)}</del>}</div>
            {selectedProduct.sponsored && <span className="detail-sponsored">Sponsored seller listing</span>}
            <h2>About this item</h2><p className="detail-description">{selectedProduct.description || 'The seller has not added a full description yet.'}</p>
            <h2>Product features</h2>{selectedProduct.features?.length ? <ul className="feature-list">{selectedProduct.features.map((feature) => <li key={feature}>{feature}</li>)}</ul> : <p className="detail-description">Feature details will be added by the seller.</p>}
            <div className="detail-seller"><span className="seller-avatar">{selectedProduct.seller.charAt(0)}</span><span><strong>{selectedProduct.seller}</strong><small>{selectedProduct.location} · ★ {selectedProduct.sellerRating} seller</small></span><span className="seller-verified">Seller</span></div>
            <div className="detail-actions"><button className="add-button" onClick={() => addToCart(selectedProduct)}>Add to cart <span>+</span></button><button className={`detail-save ${isSaved(selectedProduct) ? 'saved' : ''}`} onClick={() => toggleSaved(selectedProduct)}>{isSaved(selectedProduct) ? '♥ Saved' : '♡ Save item'}</button></div>
            <p className="detail-trust">Seller-provided details · Buyer protection · Secure checkout</p>
            <div className="product-reviews-preview"><div className="reviews-preview-heading"><div><p className="eyebrow">Real customer experiences</p><h2>Customer feedback</h2></div><span>★ {selectedProduct.rating} <small>({reviewTotal})</small></span></div><ReviewList reviews={productReviews.slice(0, 5)} />{reviewTotal > 5 && <button className="all-reviews-button" onClick={() => { setReviewsPage(1); setPage('reviews'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>View all {reviewTotal} reviews <span>→</span></button>}</div>
          </div>
        </div>
      </section>}
      <section className="benefits" id="about"><div className="benefit"><span>o</span><div><strong>A marketplace with a little more meaning</strong><p>Paradise brings independent makers and thoughtful shoppers together.</p></div></div><div className="benefit"><span>R</span><div><strong>Shop small, shop directly</strong><p>Every listing comes from a real seller with a story behind it.</p></div></div><div className="benefit"><span>*</span><div><strong>Kindly packed</strong><p>Beautifully wrapped, plastic-free delivery.</p></div></div></section>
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
        <div className="footer-column">
          <h2>Your account</h2>
          {clientSession ? <><button className="footer-account-link" onClick={() => { setPage('profile'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>My profile</button><button className="footer-account-link" onClick={() => { setPage('orders'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>My orders</button><button className="footer-account-link" onClick={() => { localStorage.removeItem('paradise_access_token'); localStorage.removeItem('paradise_dashboard_role'); setClientSession(false); setCustomerProfile(null); setPage('home'); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Sign out</button></> : <><button className="footer-account-link" onClick={() => setCustomerAuthMode("signin")}>Sign in</button><button className="footer-account-link" onClick={() => setCustomerAuthMode("signup")}>Create an account</button></>}
        </div>
        <div className="footer-bottom"><span>© 2026 Paradise Goods</span><span>Made for the everyday.</span></div>
      </footer>
      {customerAuthMode && <CustomerAuthPage key={customerAuthMode} mode={customerAuthMode} onClose={() => setCustomerAuthMode(null)} onModeChange={setCustomerAuthMode} onAuthenticated={() => { setClientSession(true); setCustomerAuthMode(null); setPage("home") }} />}
      <div className="floating-actions">{showBackToTop && <button className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top" title="Back to top">↑</button>}<button ref={helpButtonRef} className="help-chat-button" onClick={() => setHelpOpen(!helpOpen)} aria-label={helpOpen ? 'Close customer help center' : 'Open customer help center'} aria-expanded={helpOpen} title="Customer help center"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 11.4a8.4 8.4 0 0 1-8.7 8.1 9.4 9.4 0 0 1-3.9-.8l-4.4 1.1 1.2-4A7.7 7.7 0 0 1 3 11.4a8.4 8.4 0 0 1 8.8-8.1 8.4 8.4 0 0 1 8.7 8.1Z" /><path d="M8 11.5h.1m3.9 0h.1m3.9 0h.1" /></svg></button></div>
      {helpOpen && <aside ref={helpPanelRef} className="help-chat-panel" aria-label="Customer help center"><div className="help-chat-heading"><span>Paradise support</span><button onClick={() => setHelpOpen(false)} aria-label="Close help center">×</button></div><p>Hi there! How can we help you today?</p><a href="mailto:hello@paradise.goods">Contact our customer care team <span>→</span></a><a href="#contact" onClick={() => setHelpOpen(false)}>Visit the help center <span>→</span></a></aside>}
    </main>
  )
}

export default App
