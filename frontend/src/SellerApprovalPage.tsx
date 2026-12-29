import { useEffect, useState } from 'react'
import { getApiError, sellersApi, type Seller, type SellerApprovalStatus } from './api'

const filters: Array<{ label: string; value: SellerApprovalStatus | 'all' }> = [
  { label: 'All applications', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
]

function SellerApprovalPage() {
  const [sellers, setSellers] = useState<Seller[]>([])
  const [filter, setFilter] = useState<SellerApprovalStatus | 'all'>('pending')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadSellers() {
    setLoading(true)
    try {
      setSellers(await sellersApi.list(search, filter))
      setError('')
    } catch (loadError) {
      setError(getApiError(loadError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSellers()
  }, [filter, search])

  async function approve(seller: Seller) {
    if (!window.confirm(`Approve ${seller.shop_name}?`)) return
    try {
      await sellersApi.approve(seller.seller_id)
      await loadSellers()
    } catch (actionError) {
      setError(getApiError(actionError))
    }
  }

  async function reject(seller: Seller) {
    const reason = window.prompt(`Why are you rejecting ${seller.shop_name}?`)
    if (!reason?.trim()) return
    try {
      await sellersApi.reject(seller.seller_id, reason.trim())
      await loadSellers()
    } catch (actionError) {
      setError(getApiError(actionError))
    }
  }

  return (
    <div className="admin-dashboard-shell seller-approval-page">
      <div className="admin-dashboard-topbar">
        <div>
          <p className="admin-dashboard-kicker">Paradise / Seller management</p>
          <h1>Seller approval <span>✳</span></h1>
          <p>Review applications before sellers can publish products.</p>
        </div>
      </div>
      <section className="admin-panel approval-panel">
        <div className="approval-toolbar">
          <div className="approval-tabs">
            {filters.map((item) => <button className={filter === item.value ? 'active' : ''} key={item.value} onClick={() => setFilter(item.value)} type="button">{item.label}</button>)}
          </div>
          <input aria-label="Search seller applications" placeholder="Search sellers or shops" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        {error && <p className="approval-error">{error}</p>}
        {loading ? <div className="admin-empty">Loading seller applications...</div> : sellers.length === 0 ? <div className="admin-empty">No seller applications found.</div> : <div className="approval-table-wrap"><table className="approval-table"><thead><tr><th>SELLER</th><th>SHOP</th><th>CONTACT</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{sellers.map((seller) => <tr key={seller.seller_id}><td><strong>{seller.full_name}</strong><small>Seller #{seller.seller_id}</small></td><td><strong>{seller.shop_name}</strong><small>{seller.shop_description || 'No description provided'}</small></td><td><strong>{seller.email}</strong><small>{seller.phone || 'No phone number'}</small></td><td><span className={`approval-status ${seller.approval_status}`}>{seller.approval_status}</span></td><td className="approval-actions">{seller.approval_status === 'pending' && <><button className="approve-button" onClick={() => void approve(seller)} type="button">Approve</button><button className="reject-button" onClick={() => void reject(seller)} type="button">Reject</button></>}{seller.approval_status === 'rejected' && seller.rejection_reason && <small title={seller.rejection_reason}>Reason available</small>}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
  )
}

export default SellerApprovalPage
