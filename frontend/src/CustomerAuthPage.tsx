import { useState, type FormEvent } from 'react'
import './App.css'

type AuthMode = 'signin' | 'signup'
type AuthResponse = { access_token: string; user: { role: string }; detail?: string }

export default function CustomerAuthPage({ mode, onClose, onModeChange, onAuthenticated }: { mode: AuthMode; onClose?: () => void; onModeChange?: (mode: AuthMode) => void; onAuthenticated?: () => void }) {
  const isSignup = mode === 'signup'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'}/auth/${mode}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isSignup ? { full_name: name.trim(), email: email.trim(), password } : { email_or_phone: email.trim(), password }),
      })
      const result = await response.json() as AuthResponse
      if (!response.ok) throw new Error(result.detail ?? 'Unable to continue. Please try again.')
      if (result.user.role !== 'buyer') throw new Error('Please use the sign-in page for your dashboard account.')
      localStorage.setItem('paradise_access_token', result.access_token)
      localStorage.removeItem('paradise_dashboard_role')
      if (onAuthenticated) onAuthenticated()
      else window.location.assign('/')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to continue. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <main className={`dashboard-signin ${onClose ? 'customer-auth-overlay' : ''}`}>
    <section className="dashboard-signin-card customer-auth-card">
      {onClose && <button type="button" className="customer-auth-close" aria-label="Close sign in" onClick={onClose}>×</button>}
      <a className="dashboard-signin-brand" href="/"><span className="brand-mark">P</span><span>Paradise<span className="brand-dot">.</span></span></a>
      <p className="eyebrow">YOUR PARADISE ACCOUNT</p>
      <h1>{isSignup ? 'Create your account' : 'Welcome back'}</h1>
      <p className="dashboard-signin-copy">{isSignup ? 'Join the community and find something you’ll love.' : 'Sign in to continue shopping with Paradise.'}</p>
      <form onSubmit={submit}>
        {isSignup && <label>Your name<input autoComplete="name" required minLength={2} value={name} onChange={event => setName(event.target.value)} placeholder="Your full name" /></label>}
        <label>Email address<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label>Password<input type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} required minLength={isSignup ? 8 : undefined} value={password} onChange={event => setPassword(event.target.value)} placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'} /></label>
        {error && <p className="dashboard-signin-error" role="alert">{error}</p>}
        <button className="dashboard-signin-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'} <span>→</span></button>
      </form>
      <p className="customer-auth-switch">{isSignup ? 'Already have an account?' : 'New to Paradise?'} {onModeChange ? <button type="button" onClick={() => onModeChange(isSignup ? 'signin' : 'signup')}>{isSignup ? 'Sign in' : 'Create an account'}</button> : <a href={isSignup ? '/signin' : '/signup'}>{isSignup ? 'Sign in' : 'Create an account'}</a>}</p>
      {!onClose && <a className="dashboard-signin-back" href="/">← Back to Paradise</a>}
    </section>
  </main>
}
