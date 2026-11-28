import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Eye, EyeOff, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SearchableSelect from '@/components/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// The panchayat chooses its office and enters the shared office password.
// The password is checked on the server; the session can only act on that panchayat's reports.
export default function PanchayatLogin() {
  const [panchayats, setPanchayats] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selected, setSelected] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    base44.entities.Panchayat.list('name', 500)
      .then(setPanchayats)
      .catch(() => setError('Could not load the panchayat list. Check that the server is running.'))
      .finally(() => setLoadingList(false));
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await base44.member.login(selected, password);
      sessionStorage.setItem('member_token', res.token);
      sessionStorage.setItem('panchayat_auth', 'true');
      sessionStorage.setItem('panchayat_name', res.member.panchayat_name);
      sessionStorage.setItem('panchayat_email', '');
      navigate('/panchayat-dashboard');
    } catch (err) {
      setError(err.message || 'Could not log in');
    } finally { setLoading(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary/10 via-background to-secondary/10 px-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <div className="rounded-3xl border border-border bg-card p-8 shadow-xl">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary">
              <Shield className="h-8 w-8 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold">Panchayat login</h1>
            <p className="mt-1 text-sm text-muted-foreground">ಪಂಚಾಯತ್ ಪ್ರವೇಶ · पंचायत प्रवेश</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <Label>Your Panchayat</Label>
              <SearchableSelect
                value={selected}
                onChange={setSelected}
                options={panchayats.map(p => ({ value: p.name, label: p.name }))}
                placeholder={loadingList ? 'Loading...' : 'Type to search your panchayat'}
              />
            </div>
            <div className="space-y-2">
              <Label>Office password</Label>
              <div className="relative">
                <Input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required className="pr-10" />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-label="Show or hide password">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" disabled={loading || !selected || !password} className="w-full rounded-xl bg-primary py-6 font-semibold text-primary-foreground">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Login to dashboard'}
            </Button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
