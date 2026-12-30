import { useState, type FormEvent } from 'react'
import './App.css'

type DashboardRole = 'seller' | 'admin'
type SignInResult = { access_token: string; user: { full_name: string; role: string } }

export default function DashboardSignIn({ role }: { role: DashboardRole }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const title = role === 'seller' ? 'Seller Studio' : 'Admin Studio'
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'}/auth/signin`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email_or_phone: email.trim(), password }),
      })
      const result = await response.json() as SignInResult & { detail?: string }
      if (!response.ok) throw new Error(result.detail ?? 'Could not sign in. Please try again.')
      if (result.user.role !== role) throw new Error(`This account does not have access to the ${role} dashboard.`)
      localStorage.setItem('paradise_access_token', result.access_token)
      localStorage.setItem('seller_access_token', result.access_token)
      localStorage.setItem('paradise_dashboard_role', role)
      window.location.reload()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not sign in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="dashboard-signin">
    <section className="dashboard-signin-card">
      <a className="dashboard-signin-brand" href="/"><span className="brand-mark">P</span><span>Paradise<span className="brand-dot">.</span></span></a>
      <p className="eyebrow">{role.toUpperCase()} ACCESS</p>
      <h1>Welcome to {title}</h1>
      <p className="dashboard-signin-copy">Sign in with your {role} account to continue.</p>
      <form onSubmit={submit}>
        <label>Email address<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" /></label>
        {error && <p className="dashboard-signin-error" role="alert">{error}</p>}
        <button className="dashboard-signin-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <span>→</span></button>
      </form>
      <a className="dashboard-signin-back" href="/">← Back to Paradise</a>
    </section>
  </main>
}
