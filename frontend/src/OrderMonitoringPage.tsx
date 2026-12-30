import { useEffect, useState } from 'react'
import { getApiError, ordersApi, type AdminOrder } from './api'

const statuses = ['all', 'pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled']

function OrderMonitoringPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  async function loadOrders() {
    setLoading(true)
    try {
      setOrders(await ordersApi.list(search, status))
      setError('')
    } catch (loadError) {
      setError(getApiError(loadError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadOrders()
  }, [search, status])

  async function changeStatus(order: AdminOrder, nextStatus: string) {
    if (nextStatus === order.order_status) return
    setUpdatingId(order.order_id)
    try {
      const updated = await ordersApi.updateStatus(order.order_id, nextStatus)
      setOrders((current) => current.map((item) => item.order_id === updated.order_id ? { ...item, ...updated } : item))
      setError('')
    } catch (updateError) {
      setError(getApiError(updateError))
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-heading">
        <div>
          <p className="admin-dashboard-kicker">Admin workspace</p>
          <h1>Order monitoring</h1>
          <p>Keep every marketplace order moving from payment to delivery.</p>
        </div>
        <div className="admin-page-stat"><strong>{orders.length}</strong><span>orders shown</span></div>
      </div>
      <section className="admin-panel order-monitor-panel">
        <div className="order-toolbar">
          <div className="order-tabs" role="tablist" aria-label="Filter orders by status">
            {statuses.map((item) => <button key={item} className={status === item ? 'active' : ''} onClick={() => setStatus(item)} type="button">{item}<span>{item === 'all' ? 'All' : item.charAt(0).toUpperCase() + item.slice(1)}</span></button>)}
          </div>
          <input aria-label="Search orders" placeholder="Search order or customer" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        {error && <p className="admin-inline-error">{error}</p>}
        {loading ? <div className="admin-empty-state">Loading orders…</div> : orders.length === 0 ? <div className="admin-empty-state"><strong>No orders found</strong><span>Orders will appear here when customers complete checkout.</span></div> : <div className="admin-order-table-wrap">
          <table className="admin-order-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Status</th><th>Update</th></tr></thead>
            <tbody>{orders.map((order) => <tr key={order.order_id}>
              <td><strong>#{order.order_id}</strong><small>Marketplace order</small></td>
              <td><strong>{order.customer_name}</strong><small>{order.customer_email}</small></td>
              <td>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(order.created_at))}</td>
              <td>{order.item_count}</td>
              <td className="order-total">${Number(order.total_amount).toFixed(2)}</td>
              <td><span className={`order-status-pill ${order.order_status}`}>{order.order_status}</span></td>
              <td><select aria-label={`Update order ${order.order_id} status`} disabled={updatingId === order.order_id} value={order.order_status} onChange={(event) => void changeStatus(order, event.target.value)}>{statuses.filter((item) => item !== 'all').map((item) => <option key={item} value={item}>{item}</option>)}</select></td>
            </tr>)}</tbody>
          </table>
        </div>}
      </section>
    </div>
  )
}

export default OrderMonitoringPage
