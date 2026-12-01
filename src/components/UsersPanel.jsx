import { useEffect, useRef, useState } from "react";
import { demoAdapter } from "../services/demoAdapter.js";
import { formatApiError } from "../services/apiClient.js";
import { formatDate, formatMoney } from "../utils/format.js";

const PAGE_SIZE = 20;

function Status({ value }) {
  const normalized = String(value || "unknown").toLowerCase();
  return <span className={`tag status-${normalized}`}>{normalized}</span>;
}

function BanDialog({ item, onCancel, onConfirm, busy }) {
  const reasonRef = useRef(null);
  useEffect(() => {
    reasonRef.current?.focus();
    const handleKey = (event) => { if (event.key === "Escape" && !busy) onCancel(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [busy, onCancel]);

  return (
    <div className="dialog-backdrop">
      <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="ban-title">
        <div className="dialog-icon" aria-hidden="true">!</div>
        <p className="eyebrow">CONFIRM USER ACTION</p>
        <h2 id="ban-title">Ban {item.name}?</h2>
        <p className="muted">This prevents the account from signing in. You can unban it later.</p>
        <label className="field-label">Reason <span className="muted">(optional)</span>
          <textarea ref={reasonRef} maxLength={1000} rows="3" value={item.reason} onChange={(event) => item.onReason(event.target.value)} placeholder="Add a note for the account record" />
        </label>
        <div className="dialog-actions"><button className="button secondary" type="button" onClick={onCancel} disabled={busy}>Cancel</button><button className="button danger" type="button" onClick={onConfirm} disabled={busy}>{busy ? "Applying…" : "Confirm ban"}</button></div>
      </section>
    </div>
  );
}

export default function UsersPanel({ demo, request }) {
  const [users, setUsers] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [lastOrder, setLastOrder] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const selected = users.find((user) => user.id === selectedId);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    const loadUsers = demo
      ? demoAdapter.listUsers().then((result) => ({ users: result, pagination: { page: 1, pageSize: result.length, total: result.length, totalPages: result.length ? 1 : 0 } }))
      : request(`/users?page=${page}&pageSize=${PAGE_SIZE}`);

    loadUsers.then((result) => {
      if (!active) return;
      setUsers(result.users || []);
      setPagination(result.pagination || { page: 1, pageSize: PAGE_SIZE, total: result.users?.length || 0, totalPages: 1 });
      setSelectedId((current) => result.users?.some((user) => user.id === current) ? current : result.users?.[0]?.id || "");
    }).catch((error) => {
      if (active) setLoadError(formatApiError(error));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [demo, page, reload, request]);

  useEffect(() => {
    let active = true;
    if (demo && selectedId) {
      demoAdapter.getLastOrder(selectedId).then((order) => { if (active) setLastOrder(order); });
    } else setLastOrder(null);
    return () => { active = false; };
  }, [demo, selectedId]);

  function applyUser(updated) {
    setUsers((current) => current.map((user) => user.id === updated.id ? { ...user, ...updated } : user));
  }

  function openBan(user) {
    setPending({ id: user.id, name: user.name, reason: "" });
  }

  async function runUnban(user) {
    setMessage(null);
    setBusy(true);
    try {
      const updated = demo
        ? await demoAdapter.setUserStatus(user.id, "active")
        : (await request(`/users/${encodeURIComponent(user.id)}/unban`, { method: "POST" })).user;
      applyUser(updated);
      setMessage({ type: "success", text: `${user.name} was unbanned.` });
    } catch (error) {
      setMessage({ type: "error", text: formatApiError(error) });
    } finally { setBusy(false); }
  }

  async function confirmBan() {
    if (!pending) return;
    setMessage(null);
    setBusy(true);
    try {
      const updated = demo
        ? await demoAdapter.setUserStatus(pending.id, "banned", pending.reason.trim())
        : (await request(`/users/${encodeURIComponent(pending.id)}/ban`, {
          method: "POST",
          body: pending.reason.trim() ? { reason: pending.reason.trim() } : undefined,
        })).user;
      applyUser(updated);
      setMessage({ type: "success", text: `${pending.name} was banned.` });
      setPending(null);
    } catch (error) {
      setMessage({ type: "error", text: formatApiError(error) });
    } finally { setBusy(false); }
  }

  return (
    <>
      <section className="section-intro">
        <div><h2>Account management</h2><p className="muted">Review user access and select a record for available details.</p></div>
        {demo ? <span className="tag demo-tag">DEMO USERS</span> : <span className="tag live-tag">LIVE API</span>}
      </section>
      {message && <div className={`notice ${message.type}`} role={message.type === "error" ? "alert" : "status"}><span>{message.text}</span><button className="notice-close" onClick={() => setMessage(null)} aria-label="Dismiss message">×</button></div>}

      <div className="users-layout">
        <section className="panel table-panel">
          <div className="panel-heading"><div><h2>Users</h2><p className="muted">{demo ? "Sample records for interface preview" : "Accounts returned by the admin users endpoint"}</p></div><span className="count-chip">{pagination.total} records</span></div>
          {loading ? <p className="panel-state" role="status">Loading users…</p> : loadError ? <div className="panel-state error-state" role="alert"><span>{loadError}</span><button className="button secondary" type="button" onClick={() => setReload((current) => current + 1)}>Retry</button></div> : users.length === 0 ? <div className="panel-state empty-state"><span className="empty-icon" aria-hidden="true">♙</span><strong>No users found</strong><span>There are no accounts on this page.</span></div> : (
            <div className="table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Last signed in</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>{users.map((user) => (
                <tr
                  key={user.id}
                  className={selectedId === user.id ? "selected-row" : ""}
                  onClick={(event) => {
                    if (event.target.closest("button, summary, details, a, input, textarea, select")) return;
                    setSelectedId(user.id);
                  }}
                >
                  <td><button className="link-button user-name" onClick={() => setSelectedId(user.id)} aria-pressed={selectedId === user.id}>{user.name}</button></td>
                  <td className="email-cell">{user.email}</td><td>{formatDate(demo ? user.lastSignedInAt : user.lastLoginAt)}</td><td><span className="role-label">{user.role}</span></td><td><Status value={user.status} /></td>
                  <td><details className="action-menu"><summary className="button small secondary">Actions</summary><div className="action-options" aria-label={`Actions for ${user.name}`}><button type="button" onClick={() => openBan(user)} disabled={user.status === "banned" || busy}>Ban</button><button type="button" onClick={() => runUnban(user)} disabled={user.status !== "banned" || busy}>Unban</button></div></details></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          {demo ? <div className="table-footnote"><span className="status-dot orange" />Sample records are generated by the demo adapter; they are not live accounts.</div> : <div className="table-footnote"><span className="status-dot green" />Live admin data from <code>GET /users</code>. Password-related fields are not returned.</div>}
          {!demo && pagination.totalPages > 1 && <div className="pagination"><span>Page {pagination.page} of {pagination.totalPages}</span><div><button className="button small secondary" type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={loading || page <= 1}>Previous</button><button className="button small secondary" type="button" onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))} disabled={loading || page >= pagination.totalPages}>Next</button></div></div>}
        </section>
        <UserDetails user={selected} order={lastOrder} demo={demo} />
      </div>
      {pending && <BanDialog item={{ ...pending, onReason: (reason) => setPending((current) => current ? { ...current, reason } : current) }} onCancel={() => !busy && setPending(null)} onConfirm={confirmBan} busy={busy} />}
    </>
  );
}

function UserDetails({ user, order, demo }) {
  if (!user) return <aside className="panel details-empty"><span className="empty-icon" aria-hidden="true">↖</span><h2>User details</h2><p className="muted">Select a user to see the information available in this {demo ? "demo" : "live API"} view.</p></aside>;
  const lastSignedIn = demo ? user.lastSignedInAt : user.lastLoginAt;
  return (
    <aside className="panel user-details">
      <div className="detail-top"><span className="avatar large-avatar">{user.name.slice(0, 1).toUpperCase()}</span><div><span className="eyebrow">{demo ? "DEMO PROFILE" : "LIVE PROFILE"}</span><h2>{user.name}</h2><p className="muted">{user.email}</p></div></div>
      <dl className="detail-list"><dt>Role</dt><dd>{user.role}</dd><dt>Status</dt><dd><Status value={user.status} /></dd><dt>Last signed in</dt><dd>{formatDate(lastSignedIn)}</dd>{demo && <><dt>Phone</dt><dd>{user.phone || "Not provided"}</dd></>}<dt>Joined</dt><dd>{formatDate(user.createdAt)}</dd></dl>
      <div className="last-order"><span className="eyebrow">LAST ORDER {demo && <span className="demo-inline">DEMO</span>}</span>
        {demo ? order ? <><h3>{order.eventTitle}</h3><p>{order.itemSummary}</p><div className="order-mini"><span>{order.id}</span><strong>{formatMoney(order.totalCents)}</strong></div><p className="tiny muted">{formatDate(order.createdAt)}</p></> : <p className="muted">No demo order is associated with this user.</p> : <p className="muted">Unavailable in live mode: the API has no admin endpoint for a user’s latest order.</p>}
      </div>
      <p className="tiny muted">{demo ? "Profile and order details above are sample data." : "Details use fields returned by GET /users. No password-related fields are displayed."}</p>
    </aside>
  );
}
