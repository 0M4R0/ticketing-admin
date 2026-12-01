import { useCallback, useState } from "react";
import { apiBaseUrl, apiRequest, formatApiError } from "./services/apiClient.js";
import UsersPanel from "./components/UsersPanel.jsx";
import EventsPanel from "./components/EventsPanel.jsx";
import OrdersPanel from "./components/OrdersPanel.jsx";

const DEMO_ENABLED = String(import.meta.env.VITE_DEMO_MODE || "false").toLowerCase() === "true";

function Login({ onLogin, onPreviewDemo, error, busy, deniedUser, onReturn }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function submit(event) {
    event.preventDefault();
    await onLogin(email, password);
    setPassword("");
  }

  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="brand-mark" aria-hidden="true">T</div>
        <p className="eyebrow">TICKETING CONTROL</p>
        <h1>Admin dashboard</h1>
        {deniedUser ? (
          <div className="notice error" role="alert">
            <strong>Admin access required.</strong> {deniedUser.name || deniedUser.email} signed in with the role “{deniedUser.role}”.
            <button className="text-button" type="button" onClick={onReturn}>Return to sign in</button>
          </div>
        ) : (
          <>
            <p className="muted">Sign in with an administrator account to manage your ticketing catalog.</p>
            <form className="stack-form login-form" onSubmit={submit}>
              <label>Email<input autoComplete="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
              <label>Password<input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="button primary full" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
            </form>
            {DEMO_ENABLED && (
              <div className="demo-entry">
                <span className="divider-label">or</span>
                <button className="button secondary full" type="button" onClick={onPreviewDemo}>Preview with demo data</button>
                <p className="tiny muted">Demo preview is isolated and does not use your live API account.</p>
              </div>
            )}
          </>
        )}
        <p className="api-caption">API: {apiBaseUrl()}</p>
      </section>
    </main>
  );
}

function AccessDenied({ user, onBack }) {
  return (
    <main className="login-shell">
      <section className="login-card access-card">
        <div className="brand-mark muted-mark" aria-hidden="true">!</div>
        <p className="eyebrow">ACCESS RESTRICTED</p>
        <h1>Administrator role required</h1>
        <p className="muted">Signed in as <strong>{user.name || user.email}</strong> ({user.role}). This account cannot access admin tools.</p>
        <button className="button primary full" onClick={onBack}>Return to sign in</button>
      </section>
    </main>
  );
}

function Dashboard({ session, demo, onSignOut, setSession }) {
  const [tab, setTab] = useState("Users");
  const request = useCallback((path, options = {}) => apiRequest(path, {
    ...options,
    token: session?.accessToken,
    onToken: (accessToken) => setSession((current) => current ? { ...current, accessToken } : current),
  }), [session?.accessToken, setSession]);
  const tabs = ["Users", "Events", "Orders"];

  return (
    <div className="app-frame">
      <header className="topbar">
        <a className="brand" href="#dashboard" aria-label="Ticketing admin home">
          <span className="brand-mark small-mark" aria-hidden="true">T</span>
          <span>Ticketing<span className="brand-light"> / Admin</span></span>
        </a>
        <div className="topbar-right">
          <span className={`mode-pill ${demo ? "demo-pill" : "live-pill"}`}><span className="mode-dot" />{demo ? "DEMO DATA" : "LIVE API"}</span>
          {!demo && <span className="admin-identity"><span className="avatar">{(session.user.name || "A").slice(0, 1).toUpperCase()}</span><span>{session.user.name || session.user.email}<small>Administrator</small></span></span>}
          <button className="button quiet signout" type="button" onClick={onSignOut}>Exit {demo ? "preview" : "session"}</button>
        </div>
      </header>
      <div className="layout">
        <aside className="sidebar" aria-label="Main navigation">
          <p className="sidebar-label">WORKSPACE</p>
          <nav className="nav-list">
            {tabs.map((name, index) => (
              <button key={name} className={`nav-item ${tab === name ? "active" : ""}`} aria-current={tab === name ? "page" : undefined} onClick={() => setTab(name)}>
                <span className="nav-icon" aria-hidden="true">{["♙", "▣", "↗"][index]}</span><span>{name}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-footer">
            <span className="footer-dot" />
            <span><strong>{demo ? "Sample workspace" : "Connected session"}</strong><small>{demo ? "Changes stay in this preview" : "Role checked: admin"}</small></span>
          </div>
        </aside>
        <main className="content" id="dashboard">
          <div className="page-heading">
            <div><p className="eyebrow">ADMINISTRATION</p><h1>{tab}</h1></div>
            <div className="heading-context"><span className={`status-dot ${demo ? "orange" : "green"}`} />{demo ? "Sample data preview" : "Live backend"}</div>
          </div>
          {tab === "Users" && <UsersPanel demo={demo} request={request} />}
          {tab === "Events" && <EventsPanel demo={demo} request={request} />}
          {tab === "Orders" && <OrdersPanel demo={demo} />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [demo, setDemo] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [deniedUser, setDeniedUser] = useState(null);

  async function login(email, password) {
    setLoginError("");
    setLoginBusy(true);
    try {
      const result = await apiRequest("/auth/login", { method: "POST", body: { email, password } });
      if (result.user?.role !== "admin") {
        setDeniedUser(result.user || { email, role: "unknown" });
        try { await apiRequest("/auth/logout", { method: "POST" }); } catch { /* Keep the access denial clear even if logout fails. */ }
        return;
      }
      setDeniedUser(null);
      setDemo(false);
      setSession({ accessToken: result.accessToken, user: result.user });
    } catch (error) {
      setLoginError(formatApiError(error));
    } finally {
      setLoginBusy(false);
    }
  }

  async function signOut() {
    if (!demo) {
      try { await apiRequest("/auth/logout", { method: "POST", token: session?.accessToken }); } catch { /* The local session is cleared regardless. */ }
    }
    setSession(null);
    setDemo(false);
    setDeniedUser(null);
    setLoginError("");
  }

  if (!demo && !session) {
    return <Login onLogin={login} onPreviewDemo={() => { setDeniedUser(null); setDemo(true); }} error={loginError} busy={loginBusy} deniedUser={deniedUser} onReturn={() => setDeniedUser(null)} />;
  }
  if (session && session.user.role !== "admin") return <AccessDenied user={session.user} onBack={signOut} />;
  return <Dashboard session={session} demo={demo} onSignOut={signOut} setSession={setSession} />;
}
