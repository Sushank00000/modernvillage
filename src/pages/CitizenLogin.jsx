import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mail, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { saveCitizen } from '@/lib/citizenSession';
import AppNav from '@/components/AppNav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Step 1: enter your email and mobile number. Step 2: enter the 6-digit code sent to your email.
// Your email is verified. Your reports carry it, together with the mobile number you registered,
// and neither can be changed afterwards.
export default function CitizenLogin() {
  const [step, setStep] = useState('details');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [masked, setMasked] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const next = location.state?.from || '/report';

  const sendCode = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await base44.citizen.requestOtp(email, phone);
      setMasked(res.email_masked);
      setStep('code');
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  const verify = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const res = await base44.citizen.verify(email, code);
      saveCitizen(res.token, res.citizen);
      navigate(next);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <AppNav />
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-3xl border border-border bg-card p-8 shadow-lg">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary">
              <Mail className="h-7 w-7 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold">Verify your email</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              To stop fake reports, each report is linked to a verified email and the mobile number you register with. These cannot be changed after you submit a report.
            </p>
          </div>

          {step === 'details' ? (
            <form onSubmit={sendCode} className="space-y-4">
              <div className="space-y-2">
                <Label>Email address</Label>
                <Input type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label>Mobile number</Label>
                <Input inputMode="numeric" placeholder="10-digit number, for example 98765 43210" value={phone} onChange={e => setPhone(e.target.value)} required />
                <p className="text-xs text-muted-foreground">The panchayat uses this number to call you about your report.</p>
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" disabled={busy || !email || !phone} className="w-full bg-primary py-5 text-primary-foreground">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send code to my email'}
              </Button>
            </form>
          ) : (
            <form onSubmit={verify} className="space-y-4">
              <p className="text-sm text-muted-foreground">Enter the 6-digit code sent to {masked}. It expires in 5 minutes. Check your spam folder if you can't see it.</p>
              <div className="space-y-2">
                <Label>Code</Label>
                <Input inputMode="numeric" maxLength={6} placeholder="6-digit code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} required />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" disabled={busy || code.length !== 6} className="w-full bg-primary py-5 text-primary-foreground">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify and continue'}
              </Button>
              <button type="button" onClick={() => { setStep('details'); setCode(''); setError(''); }} className="w-full text-center text-xs text-muted-foreground underline">
                Change email or number
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
