import { useEffect, useMemo, useState } from "react";
import { demoAdapter } from "../services/demoAdapter.js";
import { formatApiError } from "../services/apiClient.js";
import { formatDate, formatMoney } from "../utils/format.js";

export default function OrdersPanel({ demo }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    if (demo) {
      demoAdapter.listOrders().then((result) => { if (active) setOrders(result); }).catch((reason) => { if (active) setError(formatApiError(reason)); }).finally(() => { if (active) setLoading(false); });
    } else {
      setOrders([]);
      setSelected(null);
      setLoading(false);
    }
    return () => { active = false; };
  }, [demo]);

  const filtered = useMemo(() => orders.filter((order) => {
    const term = query.toLowerCase().trim();
    return (status === "all" || order.status === status) && (!term || [order.id, order.userName, order.eventTitle].some((value) => String(value || "").toLowerCase().includes(term)));
  }), [orders, query, status]);

  return (
    <>
      <section className="section-intro"><div><h2>Order activity</h2><p className="muted">Review recent ticket purchases and payment status.</p></div>{demo ? <span className="tag demo-tag">DEMO ONLY</span> : <span className="tag live-tag">LIVE API</span>}</section>
      {demo ? (
        <>
          <div className="notice warning"><span><strong>Demo-only view.</strong> The order records below are generated sample data and are not returned from the backend.</span></div>
          <section className="panel orders-panel">
            <div className="panel-heading"><div><h2>Recent orders</h2><p className="muted">Sample order history · values are stored in cents</p></div><span className="count-chip">{filtered.length} shown</span></div>
            <div className="list-filters"><label className="search-field"><span className="sr-only">Search orders</span><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search order, user, event" /></label><label className="filter-label">Status<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="cancelled">Cancelled</option></select></label></div>
            {loading ? <div className="panel-state" role="status">Loading demo orders…</div> : error ? <div className="panel-state form-error" role="alert">{error}</div> : filtered.length === 0 ? <div className="panel-state empty-state"><span className="empty-icon">↗</span><strong>No orders match the current filters</strong></div> : <div className="table-scroll"><table><thead><tr><th>Order</th><th>Customer</th><th>Event</th><th>Date</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>{filtered.map((order) => <tr key={order.id}><td><span className="mono-label">{order.id}</span></td><td>{order.userName}</td><td>{order.eventTitle}<small className="table-subtitle">{order.itemSummary}</small></td><td>{formatDate(order.createdAt)}</td><td className="money-cell">{formatMoney(order.totalCents)}</td><td><span className={`tag status-${order.status}`}>{order.status}</span></td><td><button className="button small secondary" onClick={() => setSelected(order)}>View</button></td></tr>)}</tbody></table></div>}
          </section>
          {selected && <div className="dialog-backdrop"><section className="confirm-dialog order-dialog" role="dialog" aria-modal="true" aria-labelledby="order-title"><div className="dialog-header"><div><p className="eyebrow">DEMO ORDER</p><h2 id="order-title">{selected.id}</h2></div><button className="icon-button" type="button" aria-label="Close order details" onClick={() => setSelected(null)}>×</button></div><dl className="detail-list"><dt>Customer</dt><dd>{selected.userName}</dd><dt>Event</dt><dd>{selected.eventTitle}</dd><dt>Items</dt><dd>{selected.itemSummary}</dd><dt>Placed</dt><dd>{formatDate(selected.createdAt)}</dd><dt>Status</dt><dd><span className={`tag status-${selected.status}`}>{selected.status}</span></dd><dt>Total</dt><dd><strong>{formatMoney(selected.totalCents)}</strong></dd></dl><p className="tiny muted">This order exists only in the isolated demo adapter.</p></section></div>}
        </>
      ) : (
        <section className="panel live-gap orders-gap"><span className="empty-icon" aria-hidden="true">↗</span><strong>Admin order access is unavailable</strong><span>The existing <code>GET /orders</code> and <code>GET /orders/:id</code> routes return only orders owned by the signed-in user. This dashboard does not call them for other customers.</span><span className="muted">Switch to demo preview to explore sample order tables and details.</span></section>
      )}
    </>
  );
}
