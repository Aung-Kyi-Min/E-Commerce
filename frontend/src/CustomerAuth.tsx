import { useState, type FormEvent } from 'react'

type AuthMode = 'signin' | 'signup'

export default function CustomerAuth({ mode, onClose, onSwitch }: { mode: AuthMode; onClose: () => void; onSwitch: () => void }) {
  const [form, setForm] = useState({ full_name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const endpoint = mode === 'signup' ? '/auth/signup' : '/auth/signin'
      const body = mode === 'signup'
        ? form
        : { email_or_phone: form.email.trim(), password: form.password }
      const response = await fetch(`${import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const result = await response.json() as { access_token?: string; detail?: string }
      if (!response.ok || !result.access_token) throw new Error(result.detail ?? 'Could not complete authentication.')
      localStorage.setItem('paradise_access_token', result.access_token)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not connect to the server.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="auth-page">
    <div className="auth-card">
      <button className="auth-back" type="button" onClick={onClose}>← Back to shopping</button>
      <p className="eyebrow">Welcome to Paradise</p>
      <h1>{mode === 'signin' ? 'Good to see you again.' : 'Create your account.'}</h1>
      <p className="auth-intro">{mode === 'signin' ? 'Sign in to continue your thoughtful finds.' : 'Join our community of thoughtful shoppers.'}</p>
      <form className="auth-form" onSubmit={submit}>
        {mode === 'signup' && <label>Full name<input required minLength={2} value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} placeholder="Your name" /></label>}
        <label>Email address<input required type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
        <label>Password<input required minLength={mode === 'signup' ? 8 : 1} type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
      </form>
      <p className="auth-switch">{mode === 'signin' ? 'New to Paradise?' : 'Already have an account?'} <button type="button" onClick={onSwitch}>{mode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>
    </div>
  </section>
}
