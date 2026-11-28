import { useEffect, useState } from 'react'
import { api, setUnauthorizedHandler } from './api.js'
import Summary from './pages/Summary.jsx'
import Records, { AddRecord } from './pages/Records.jsx'
import Owners from './pages/Owners.jsx'
import Fees from './pages/Fees.jsx'
import CloseDay from './pages/CloseDay.jsx'
import './App.css'

const INSPECTOR = 'Meat inspector'
const CASHIER = 'Cashier'

// Sidebar items for each role. The real permission check is in the PHP API (require_role),
// hiding a tab here is only for convenience.
const TABS = {
  [INSPECTOR]: [
    ['summary', 'Daily Summary'],
    ['records', 'Slaughter Records'],
    ['add', 'Add Record'],
    ['owners', 'Owners'],
  ],
  [CASHIER]: [
    ['summary', 'Daily Summary'],
    ['fees', 'Manage Fees'],
    ['close', 'Close Day'],
  ],
}

export default function App() {
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)   // true until we know whether a session already exists
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [activeTab, setActiveTab] = useState('summary')

  // 1. Check if already logged in on mount, and watch for an expired session.
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null))
    api.get('login.php')
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setChecking(false))
  }, [])

  // 2. Handle Login
  async function handleLogin(e) {
    e.preventDefault()
    setSigningIn(true)
    try {
      setLoginError('')
      const data = await api.post('login.php', { email, password })
      setActiveTab('summary')
      setUser(data.user)
      setPassword('')
    } catch (err) {
      setLoginError(err.message)
    } finally {
      setSigningIn(false)
    }
  }

  // 3. Handle Logout
  async function handleLogout() {
    await api.del('login.php').catch(() => { })
    setUser(null)
  }

  if (checking) return <div className="boot"><p className="muted">Loading…</p></div>

  // --- RENDER LOGIN SCREEN IF NOT LOGGED IN ---
  if (!user) {
    return (
      <div className="login-split-screen">
        {/* LEFT SIDE: IMAGE */}
        <div
          className="login-image-side"
          style={{ backgroundImage: `url('/login-bg.jpg')` }}
        >
          <div className="login-image-overlay">
            <h1>MatadaLog</h1>
            <p>Municipal Slaughterhouse Records System</p>
          </div>
        </div>

        {/* RIGHT SIDE: FORM */}
        <div className="login-form-side">
          <div className="login-card">
            <h2 style={{ color: '#355E3B', marginBottom: '8px' }}>Welcome</h2>
            <p className="muted" style={{ marginBottom: '24px' }}>Please sign in to your account</p>

            {loginError && <div className="lumina-alert error">⚠ {loginError}</div>}

            <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label htmlFor="email">Email Address</label>
                <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" autoComplete="username" required />
              </div><div>
                <label htmlFor="password">Password</label>
                <div className="password-field">
                  <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" autoComplete="current-password" required />
                  <button type="button" className="eye-btn" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                    ) : (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                    )}
                  </button>
                </div>
              </div>
              <button type="submit" className="lumina-btn primary" style={{ marginTop: '10px' }} disabled={signingIn}>
                {signingIn ? 'Logging in…' : 'Log In'}
              </button>
            </form>

            <div style={{ marginTop: '24px', borderTop: '1px solid #e5e7eb', paddingTop: '20px', fontSize: '13px', color: '#6b7280', textAlign: 'center' }}>
              <p style={{ marginBottom: '4px' }}><strong style={{ color: '#355E3B' }}>Inspector:</strong> inspector@matadalog.test / inspector@123</p>
              <p><strong style={{ color: '#4F7942' }}>Cashier:</strong> cashier@matadalog.test / cashier@123</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // --- RENDER DASHBOARD IF LOGGED IN ---
  const tabs = TABS[user.role] || []
  const title = (tabs.find(([id]) => id === activeTab) || tabs[0] || ['', ''])[1]
  const tab = tabs.some(([id]) => id === activeTab) ? activeTab : 'summary'

  return (
    <div className="lumina-layout">
      <aside className="lumina-sidebar">
        <h2 className="lumina-logo">MatadaLog</h2>
        <ul className="lumina-nav">
          {tabs.map(([id, label]) => (
            <li key={id} className={tab === id ? 'active' : ''} onClick={() => setActiveTab(id)}>{label}</li>
          ))}
        </ul>

        <div className="lumina-sidebar-foot">
          <p>Logged in as: {user.role}<br /><span>{user.email}</span></p>
          <button onClick={handleLogout} className="lumina-btn ghost" style={{ width: '100%', borderColor: '#4b5563', color: '#9ca3af' }}>Logout</button>
        </div>
      </aside>

      <main className="lumina-main">
        <header className="lumina-header">
          <h1>{title}</h1>
          <p className="muted">Municipal Slaughterhouse Management System</p>
        </header>

        {tab === 'summary' && <Summary user={user} />}
        {tab === 'records' && user.role === INSPECTOR && <Records />}
        {tab === 'add' && user.role === INSPECTOR && <AddRecord onDone={() => setActiveTab('records')} />}
        {tab === 'owners' && user.role === INSPECTOR && <Owners />}
        {tab === 'fees' && user.role === CASHIER && <Fees />}
        {tab === 'close' && user.role === CASHIER && <CloseDay />}
      </main>
    </div>
  )
}
