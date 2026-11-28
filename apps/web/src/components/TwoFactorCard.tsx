import { useEffect, useState } from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'

type Enroll = { factorId: string; qr: string; secret: string }

export function TwoFactorCard() {
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [factorId, setFactorId] = useState<string | null>(null) // verified factor
  const [enroll, setEnroll] = useState<Enroll | null>(null)
  const [code, setCode] = useState('')

  async function load() {
    const { data } = await supabase.auth.mfa.listFactors()
    setFactorId(data?.totp?.[0]?.id ?? null)
    setLoading(false)
  }

  useEffect(() => {
    void load()
  }, [])

  const start = async () => {
    setBusy(true)
    // Remove any half-finished setup first
    const { data: all } = await supabase.auth.mfa.listFactors()
    for (const f of all?.all ?? []) {
      if (f.factor_type === 'totp' && f.status === 'unverified') {
        await supabase.auth.mfa.unenroll({ factorId: f.id })
      }
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `HRM ${new Date().toISOString().slice(0, 10)}`,
    })
    setBusy(false)
    if (error || !data) {
      toast.error('Could not start setup', { description: error?.message ?? 'Authenticator may be turned off in Supabase (Authentication → MFA).' })
      return
    }
    setEnroll({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
  }

  const confirm = async () => {
    if (!enroll || code.length !== 6) return
    setBusy(true)
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.factorId, code })
    setBusy(false)
    if (error) {
      toast.error('Code not accepted', { description: error.message })
      return
    }
    toast.success('Authenticator enabled')
    setEnroll(null)
    setCode('')
    await load()
  }

  const cancel = async () => {
    if (enroll) await supabase.auth.mfa.unenroll({ factorId: enroll.factorId })
    setEnroll(null)
    setCode('')
  }

  const disable = async () => {
    if (!factorId || !window.confirm('Turn off two-factor authentication for your account?')) return
    setBusy(true)
    const { error } = await supabase.auth.mfa.unenroll({ factorId })
    setBusy(false)
    if (error) {
      toast.error('Could not turn off', { description: error.message })
      return
    }
    toast.success('Authenticator removed')
    await load()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" /> Two-factor authentication
          {factorId ? <Badge variant="outline" className="ml-2">On</Badge> : null}
        </CardTitle>
        <CardDescription>Use Google Authenticator to protect your sign-in</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : enroll ? (
          <div className="space-y-4">
            <p className="text-sm">Open Google Authenticator, tap <b>+</b>, then scan this QR code.</p>
            <img src={enroll.qr} alt="Authenticator QR code" className="h-44 w-44 rounded border bg-white p-2" />
            <p className="text-xs text-muted-foreground break-all">
              Can't scan? Choose "Enter a setup key" and type: <code className="text-foreground">{enroll.secret}</code>
            </p>
            <div className="space-y-2 max-w-[200px]">
              <Label>6-digit code</Label>
              <Input
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={confirm} disabled={busy || code.length !== 6}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Confirm
              </Button>
              <Button variant="outline" onClick={cancel} disabled={busy}>Cancel</Button>
            </div>
          </div>
        ) : factorId ? (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">You'll be asked for a code from the app every time you sign in.</p>
            <Button variant="outline" onClick={disable} disabled={busy}>Turn off</Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">Not set up. You scan a QR code once, then use the app's 6-digit code at sign-in.</p>
            <Button onClick={start} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Set up authenticator
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
