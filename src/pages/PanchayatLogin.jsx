import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Eye, EyeOff } from 'lucide-react';
import { usePanchayats } from '@/lib/usePanchayats';
import PanchayatStatus from '@/components/PanchayatStatus';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SearchableSelect from '@/components/SearchableSelect';

// Set VITE_PANCHAYAT_PASSWORD in .env.local. Client-side checks are a demo gate only.
const PANCHAYAT_PASSWORD = import.meta.env.VITE_PANCHAYAT_PASSWORD || 'demo-panchayat';

export default function PanchayatLogin() {
  const [selectedPanchayat, setSelectedPanchayat] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { panchayats, loading, error: panchayatsError, reload } = usePanchayats();

  const handleLogin = (e) => {
    e.preventDefault();
    if (!selectedPanchayat) { setError('Please select your panchayat.'); return; }
    if (password !== PANCHAYAT_PASSWORD) { setError('Invalid password.'); return; }
    const p = panchayats.find(x => x.name === selectedPanchayat);
    sessionStorage.setItem('panchayat_auth', 'true');
    sessionStorage.setItem('panchayat_name', p.name);
    sessionStorage.setItem('panchayat_email', p.official_email || '');
    navigate('/panchayat-dashboard');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary/10 via-background to-secondary/10 px-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="rounded-3xl border border-border bg-card p-8 shadow-xl">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary">
              <Shield className="h-8 w-8 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold">Panchayat Login</h1>
            <p className="mt-1 text-sm text-muted-foreground">ಪಂಚಾಯತ್ ಪ್ರವೇಶ · पंचायत प्रवेश</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <Label>Your Panchayat</Label>
              <SearchableSelect
                value={selectedPanchayat}
                onChange={setSelectedPanchayat}
                options={panchayats.map(p => ({ value: p.name, label: p.name }))}
                placeholder={loading ? 'Loading...' : 'Type to search your panchayat'}
              />
              <PanchayatStatus loading={loading} error={panchayatsError} count={panchayats.length} onRetry={reload} />
            </div>
            <div className="space-y-2">
              <Label>Password</Label>
              <div className="relative">
                <Input
                  type={showPw ? 'text' : 'password'}
                  placeholder="Enter password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="pr-10"
                />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-label="Toggle password visibility">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full rounded-xl bg-primary py-6 font-semibold text-primary-foreground">
              Login to Dashboard
            </Button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
