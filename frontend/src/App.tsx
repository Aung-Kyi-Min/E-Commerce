import { useMemo, useState } from 'react'
import './App.css'

type Product = { name: string; category: string; price: number; oldPrice?: number; rating: string; reviews: number; color: string; emoji: string; badge?: string }
const categories = ['All products', 'New arrivals', 'Home & living', 'Fashion', 'Tech essentials']
const products: Product[] = [
  { name: 'Linen lounge chair', category: 'Home & living', price: 129, oldPrice: 169, rating: '4.9', reviews: 128, color: 'sand', emoji: 'chair', badge: '25% off' },
  { name: 'Everyday canvas tote', category: 'Fashion', price: 38, rating: '4.8', reviews: 86, color: 'peach', emoji: 'bag', badge: 'Bestseller' },
  { name: 'Studio wireless headphones', category: 'Tech essentials', price: 89, oldPrice: 119, rating: '4.7', reviews: 214, color: 'lavender', emoji: 'headphones', badge: 'New' },
  { name: 'Ceramic pour-over set', category: 'Home & living', price: 46, rating: '4.9', reviews: 64, color: 'mint', emoji: 'coffee' },
]
const money = (amount: number) => `$${amount.toFixed(2)}`

function App() {
  const [activeCategory, setActiveCategory] = useState('All products')
  const [query, setQuery] = useState('')
  const [cartCount, setCartCount] = useState(0)
  const [saved, setSaved] = useState<string[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [sortBy, setSortBy] = useState('featured')
  const [maxPrice, setMaxPrice] = useState(200)

  const selectCategory = (category: string) => { setActiveCategory(category); setOpenDropdown(null); document.querySelector('#new')?.scrollIntoView({ behavior: 'smooth' }) }
  const visibleProducts = useMemo(() => {
    const filtered = products.filter((product) => {
      const categoryMatch = activeCategory === 'All products' || (activeCategory === 'New arrivals' ? product.badge === 'New' : product.category === activeCategory)
      return categoryMatch && product.price <= maxPrice && product.name.toLowerCase().includes(query.toLowerCase())
    })
    return [...filtered].sort((a, b) => sortBy === 'price-low' ? a.price - b.price : sortBy === 'price-high' ? b.price - a.price : 0)
  }, [activeCategory, maxPrice, query, sortBy])
  const toggleSaved = (name: string) => setSaved((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name])

  return (
    <main className="storefront">
      <div className="announcement">Free shipping on orders over $75 <span>*</span> Easy 30-day returns</div>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Paradise home"><span className="brand-mark">P</span><span>Paradise<span className="brand-dot">.</span></span></a>
        <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
          <div className="nav-dropdown"><button onClick={() => setOpenDropdown(openDropdown === 'shop' ? null : 'shop')} aria-expanded={openDropdown === 'shop'}>Shop <small>v</small></button>{openDropdown === 'shop' && <div className="dropdown-menu"><button onClick={() => selectCategory('All products')}>All products</button><button onClick={() => selectCategory('New arrivals')}>New arrivals</button><button onClick={() => selectCategory('Best sellers')}>Best sellers</button></div>}</div>
          <div className="nav-dropdown"><button onClick={() => setOpenDropdown(openDropdown === 'categories' ? null : 'categories')} aria-expanded={openDropdown === 'categories'}>Categories <small>v</small></button>{openDropdown === 'categories' && <div className="dropdown-menu">{categories.slice(2).map((category) => <button key={category} onClick={() => selectCategory(category)}>{category}</button>)}</div>}</div>
          <div className="nav-dropdown"><button onClick={() => setOpenDropdown(openDropdown === 'about' ? null : 'about')} aria-expanded={openDropdown === 'about'}>About us <small>v</small></button>{openDropdown === 'about' && <div className="dropdown-menu"><a href="#story">Our story</a><a href="#story">Sustainability</a><a href="#story">Contact</a></div>}</div>
        </nav>
        <div className="header-actions"><label className="search-box"><span aria-hidden="true">?</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" aria-label="Search products" /></label><button className="icon-button account-button" aria-label="Account">o</button><button className="cart-button" aria-label={`${cartCount} items in cart`}>Bag <span>{cartCount}</span></button><button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">☰</button></div>
      </header>
      <section className="hero" id="top"><div className="hero-copy"><p className="eyebrow">Thoughtfully made, beautifully lived</p><h1>Good things for<br /><em>everyday living.</em></h1><p className="hero-text">Discover considered essentials that bring a little more joy, ease, and intention to your daily rituals.</p><a className="primary-button" href="#shop">Explore the collection <span>{'->'}</span></a><div className="hero-note"><span className="avatar-stack"><i>*</i><i>+</i><i>o</i></span> Loved by 12,000+ customers</div></div><div className="hero-art" aria-label="A curated selection of lifestyle products"><div className="sun-shape" /><div className="hero-card hero-card-back">*</div><div className="hero-card hero-card-front"><span>o</span><small>slow mornings</small></div><div className="hero-sticker">made for<br /><strong>the good<br />parts</strong></div></div></section>
      <section className="category-strip" id="shop" aria-label="Product categories"><span className="section-kicker">Browse by</span><div className="category-list">{categories.map((category) => <button key={category} className={activeCategory === category ? 'active' : ''} onClick={() => selectCategory(category)}>{category}</button>)}</div></section>
      <section className="products-section" id="new"><div className="section-heading"><div><p className="eyebrow">A little something new</p><h2>Curated for you</h2></div><div className="catalog-actions"><button className={`filter-button ${filterOpen ? 'active' : ''}`} onClick={() => setFilterOpen(!filterOpen)}>Filter <span>F</span></button><a className="text-link" href="#shop">View all products <span>{'->'}</span></a></div></div>
        {filterOpen && <div className="filter-panel"><label>Category<select value={activeCategory} onChange={(event) => setActiveCategory(event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label><label>Sort by<select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label><label>Maximum price <strong>{money(maxPrice)}</strong><input type="range" min="40" max="200" step="10" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))} /></label><button className="clear-filter" onClick={() => { setActiveCategory('All products'); setSortBy('featured'); setMaxPrice(200); setQuery('') }}>Clear filters</button></div>}
        <div className="tag-row" aria-label="Product category tags"><span className="tag-label">Tags:</span>{categories.map((category) => <button key={category} className={`category-tag ${activeCategory === category ? 'selected' : ''}`} onClick={() => selectCategory(category)}>{category}<span>{category === 'All products' ? products.length : products.filter((product) => category === 'New arrivals' ? product.badge === 'New' : product.category === category).length}</span></button>)}</div>
        <div className="product-grid">{visibleProducts.length ? visibleProducts.map((product) => <article className="product-card" key={product.name}><div className={`product-image ${product.color}`}>{product.badge && <span className="product-badge">{product.badge}</span>}<button className={`heart-button ${saved.includes(product.name) ? 'saved' : ''}`} onClick={() => toggleSaved(product.name)} aria-label={`Save ${product.name}`}>{saved.includes(product.name) ? '♥' : '♡'}</button><span className={`product-emoji ${product.emoji}`} role="img" aria-label={product.name}></span></div><div className="product-details"><div><h3>{product.name}</h3><p className="rating">* {product.rating} <span>({product.reviews})</span></p><p className="product-category">{product.category}</p></div><div className="price"><strong>{money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</div></div><button className="add-button" onClick={() => setCartCount(cartCount + 1)}>Add to bag <span>+</span></button></article>) : <p className="empty-state">No products found. Try another filter.</p>}</div>
      </section>
      <section className="benefits" id="story"><div className="benefit"><span>o</span><div><strong>Made to last</strong><p>Thoughtful materials, timeless design.</p></div></div><div className="benefit"><span>R</span><div><strong>Simple returns</strong><p>30 days to decide, no questions asked.</p></div></div><div className="benefit"><span>*</span><div><strong>Kindly packed</strong><p>Beautifully wrapped, plastic-free delivery.</p></div></div></section>
      <footer><span>Copyright 2026 Paradise Goods</span><span>Made for the everyday.</span><div><a href="#top">Instagram</a><a href="#top">Contact</a></div></footer>
    </main>
  )
}

export default App
