import { useState, useEffect } from 'react';
import { ExternalLink, Search, Loader2, RefreshCw, Bell } from 'lucide-react';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import AppNav from '@/components/AppNav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDateTime } from '@/lib/dateUtils';

const CATEGORY_COLORS = {
  agriculture: 'bg-green-100 text-green-700',
  health: 'bg-red-100 text-red-700',
  education: 'bg-blue-100 text-blue-700',
  housing: 'bg-amber-100 text-amber-700',
  employment: 'bg-purple-100 text-purple-700',
  women: 'bg-pink-100 text-pink-700',
  other: 'bg-gray-100 text-gray-700',
};

const CATEGORY_ICONS = { agriculture: '🌾', health: '🏥', education: '📚', housing: '🏠', employment: '💼', women: '👩', other: '📋' };

export default function Schemes() {
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState(null); // { kind: 'ok' | 'error', text }
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');

  const load = () => base44.entities.Scheme.list('-created_date', 200).then(setSchemes);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const refreshLive = async () => {
    setRefreshing(true);
    setNotice(null);
    try {
      const res = await base44.integrations.Core.RefreshSchemes();
      await load();
      setNotice({
        kind: 'ok',
        text: res.added > 0
          ? `Added ${res.added} new scheme${res.added === 1 ? '' : 's'} found on the web just now.`
          : 'Checked the web just now. No new schemes beyond the ones listed.',
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err.status === 503
          ? 'Live search needs a Gemini or Claude key in .env.local (GEMINI_API_KEY or ANTHROPIC_API_KEY).'
          : `Could not fetch live schemes: ${err.message}`,
      });
    } finally {
      setRefreshing(false);
    }
  };

  const liveCount = schemes.filter(s => s.source === 'live').length;
  const newestLive = schemes.filter(s => s.source === 'live' && s.fetched_at).map(s => s.fetched_at).sort().pop();

  const filtered = schemes.filter(s => {
    const q = search.toLowerCase();
    const matchSearch = s.name?.toLowerCase().includes(q) || s.description?.toLowerCase().includes(q);
    const matchCat = selectedCat === 'all' || s.category === selectedCat;
    return matchSearch && matchCat;
  });

  const categories = ['all', ...new Set(schemes.map(s => s.category).filter(Boolean))];

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <AppNav />
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Government Schemes</h1>
            <p className="mt-1 text-sm text-muted-foreground">ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು · सरकारी योजनाएं</p>
          </div>
          <Button onClick={refreshLive} disabled={refreshing} variant="outline" className="gap-2">
            {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {refreshing ? 'Searching the web...' : 'Fetch live schemes'}
          </Button>
        </div>

        <p className="mb-4 text-xs text-muted-foreground">
          {liveCount > 0
            ? `${liveCount} live scheme${liveCount === 1 ? '' : 's'} from web search${newestLive ? `, last checked ${formatDateTime(newestLive)}` : ''}. Sample entries are marked "Sample".`
            : 'Showing sample entries. Press "Fetch live schemes" to search the web for current schemes.'}
        </p>

        {notice && (
          <p className={`mb-4 rounded-lg border p-3 text-sm ${notice.kind === 'ok' ? 'border-green-200 bg-green-50 text-green-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
            {notice.text}
          </p>
        )}

        <div className="mb-6 flex flex-wrap gap-3">
          <div className="relative min-w-48 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search schemes..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {categories.map(c => (
              <button
                key={c}
                onClick={() => setSelectedCat(c)}
                className={`flex-shrink-0 rounded-full px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                  selectedCat === c ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-primary/10'
                }`}
              >
                {c === 'all' ? 'All' : `${CATEGORY_ICONS[c] || ''} ${c}`}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((scheme, i) => (
              <motion.div
                key={scheme.id}
                initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                className="rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
              >
                <div className="mb-3 flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{CATEGORY_ICONS[scheme.category] || '📋'}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_COLORS[scheme.category] || 'bg-gray-100 text-gray-700'}`}>
                      {scheme.category}
                    </span>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    scheme.source === 'live' ? 'border-green-200 bg-green-50 text-green-700' : 'border-gray-200 bg-gray-50 text-gray-500'
                  }`}>
                    {scheme.source === 'live' ? 'LIVE' : 'SAMPLE'}
                  </span>
                </div>
                <h3 className="mb-2 text-base font-semibold">{scheme.name}</h3>
                <p className="mb-3 line-clamp-3 text-sm text-muted-foreground">{scheme.description}</p>
                {scheme.eligibility && (
                  <p className="mb-1 text-xs text-muted-foreground"><span className="font-medium text-foreground">Eligibility:</span> {scheme.eligibility}</p>
                )}
                {scheme.benefits && (
                  <p className="mb-1 text-xs text-muted-foreground"><span className="font-medium text-foreground">Benefits:</span> {scheme.benefits}</p>
                )}
                {scheme.deadline && (
                  <p className="mb-1 text-xs text-muted-foreground"><span className="font-medium text-foreground">Deadline:</span> {scheme.deadline}</p>
                )}
                {scheme.apply_url ? (
                  <a href={scheme.apply_url} target="_blank" rel="noopener noreferrer" className="mt-3 block">
                    <Button size="sm" className="w-full gap-2 bg-primary text-primary-foreground">
                      <ExternalLink className="h-3.5 w-3.5" /> Apply / official site
                    </Button>
                  </a>
                ) : (
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(`${scheme.name} official site apply`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 block"
                  >
                    <Button size="sm" variant="outline" className="w-full gap-2">
                      <ExternalLink className="h-3.5 w-3.5" /> Search official site
                    </Button>
                  </a>
                )}
              </motion.div>
            ))}
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="py-20 text-center text-muted-foreground">
            <Bell className="mx-auto mb-3 h-10 w-10 opacity-40" />
            <p>No schemes match your search.</p>
          </div>
        )}
      </div>
    </div>
  );
}
