import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { toast } from 'sonner'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [busy, setBusy] = useState(false)
  const { signIn, mfaPending, verifyMfa, signOut, session } = useAuth()
  const [code, setCode] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as any)?.from?.pathname || '/'

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const { error } = await signIn(email, password)
    setBusy(false)
    if (error) {
      toast.error('Sign-in failed', { description: error })
      return
    }
    // If the account has an authenticator, mfaPending turns true and the code step shows.
    // Otherwise the effect below sends the user into the app.
  }

  useEffect(() => {
    if (session && !mfaPending) {
      navigate(from, { replace: true })
    }
  }, [session, mfaPending])

  const submitCode = async (value: string) => {
    if (value.length !== 6 || busy) return
    setBusy(true)
    const { error } = await verifyMfa(value)
    setBusy(false)
    if (error) {
      setCode('')
      toast.error('Code not accepted', { description: error })
      return
    }
    toast.success('Welcome back')
  }

  const label = 'block text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500'
  const field =
    'h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-900 placeholder:text-neutral-400 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20'
  const primary =
    'flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-orange-500 text-sm font-medium text-white transition hover:bg-orange-600 disabled:opacity-60'

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#FBFAF7] px-4 py-10">
      <img src="/logo.png" alt="Logo" className="mb-8 h-20 w-auto object-contain" />

      <div className="w-full max-w-[400px] rounded-xl border border-neutral-200 bg-white p-7 shadow-sm">
        <h1 className="mb-6 text-lg font-medium text-neutral-900">
          {mfaPending ? 'Enter your code' : 'Sign in to continue'}
        </h1>

        {mfaPending ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="otp" className={label}>6-digit code</label>
              <input
                id="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                value={code}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 6)
                  setCode(v)
                  if (v.length === 6) void submitCode(v)
                }}
                placeholder="123456"
                className={`${field} text-center text-lg tracking-[0.5em]`}
              />
              <p className="text-xs text-neutral-500">
                Open Google Authenticator and enter the code shown for this account.
              </p>
            </div>
            <button type="button" className={primary} disabled={busy || code.length !== 6} onClick={() => submitCode(code)}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Verify
            </button>
            <button
              type="button"
              className="text-sm text-neutral-500 hover:text-neutral-900"
              onClick={() => { setCode(''); void signOut() }}
            >
              Use a different account
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-5" autoComplete="off">
            <div className="space-y-2">
              <label htmlFor="email" className={label}>Email</label>
              <input
                id="email"
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@company.com"
                className={field}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="password" className={label}>Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className={`${field} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-neutral-400 hover:text-neutral-700"
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button type="submit" className={primary} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        )}
      </div>

      <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-400">
        HRM + Payroll &middot; Internal use only
      </p>
    </div>
  )
}
