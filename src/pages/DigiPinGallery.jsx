import { useState, useEffect } from 'react';
import { MapPin, CheckCircle2, Clock, Loader2, Send, MessageSquare, ImageOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import DigiPinLink from '@/components/DigiPinLink';
import { timeAgo } from '@/lib/dateUtils';
import AppNav from '@/components/AppNav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

const STATUS_META = {
  pending: { label: 'Not Solved', cls: 'bg-amber-100 text-amber-800 border-amber-300', icon: Clock },
  in_progress: { label: 'In Progress', cls: 'bg-blue-100 text-blue-800 border-blue-300', icon: Clock },
  resolved: { label: 'Solved', cls: 'bg-green-100 text-green-800 border-green-300', icon: CheckCircle2 },
};

const CATEGORY_EMOJI = { electrical: '⚡', roads: '🛣️', water: '💧', sanitation: '🧹', public_property: '🏛️', other: '📋' };


export default function DigiPinGallery() {
  const [reports, setReports] = useState([]);
  const [commentsByReport, setCommentsByReport] = useState({});
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const all = await base44.entities.Report.list('-created_date', 200);
        setReports(all.filter(r => r.photo_url));
        const comments = await base44.entities.Comment.list('-created_date', 500);
        const grouped = {};
        for (const c of comments) {
          (grouped[c.report_id] ||= []).push(c);
        }
        setCommentsByReport(grouped);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const submitComment = async (reportId) => {
    const draft = drafts[reportId] || { author_name: '', text: '' };
    if (!draft.text?.trim()) return;
    setPosting(reportId);
    try {
      const created = await base44.entities.Comment.create({
        report_id: reportId,
        author_name: draft.author_name?.trim() || 'Anonymous',
        text: draft.text.trim(),
      });
      setCommentsByReport(prev => ({ ...prev, [reportId]: [created, ...(prev[reportId] || [])] }));
      setDrafts(prev => ({ ...prev, [reportId]: { author_name: prev[reportId]?.author_name || '', text: '' } }));
    } finally {
      setPosting(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <AppNav />
        <div className="flex items-center justify-center py-32"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-8">
      <AppNav />
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8">
          <h1 className="flex items-center gap-2 text-3xl font-bold">
            <MapPin className="h-7 w-7 text-primary" /> DIGIPIN Verified Reports
          </h1>
          <p className="mt-1 text-muted-foreground">
            Each problem photo is tagged with its India Post DIGIPIN code, a precise location of roughly 4 m. See status, description, and community discussion below each photo.
          </p>
        </div>

        {reports.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground">
            <ImageOff className="mx-auto mb-3 h-12 w-12 opacity-40" />
            <p>No verified photo reports yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {reports.map(r => {
              const status = STATUS_META[r.status] || STATUS_META.pending;
              const StatusIcon = status.icon;
              const comments = commentsByReport[r.id] || [];
              const draft = drafts[r.id] || { author_name: '', text: '' };
              return (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
                >
                  <div className="relative">
                    <img src={r.photo_url} alt={r.title} className="h-56 w-full object-cover" />
                    <div className="absolute left-3 top-3">
                      <DigiPinLink latitude={r.latitude} longitude={r.longitude} className="bg-white/95 shadow" />
                    </div>
                    <div className={`absolute right-3 top-3 flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${status.cls}`}>
                      <StatusIcon className="h-3.5 w-3.5" />
                      {status.label}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <div>
                      <h3 className="text-lg font-semibold leading-tight">{CATEGORY_EMOJI[r.category] || '📋'} {r.title}</h3>
                      {r.panchayat_name && <p className="mt-0.5 text-xs text-muted-foreground">🏛️ {r.panchayat_name}</p>}
                    </div>

                    {r.description && <p className="text-sm leading-relaxed text-muted-foreground">{r.description}</p>}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>👤 {r.reporter_name || 'Anonymous'}</span>
                      <span>· {timeAgo(r.created_date)}</span>
                      {r.latitude != null && <span className="font-mono">{r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}</span>}
                    </div>

                    <div className="mt-auto border-t border-border pt-4">
                      <div className="mb-3 flex items-center gap-1.5 text-sm font-medium">
                        <MessageSquare className="h-4 w-4 text-primary" />
                        Comments ({comments.length})
                      </div>

                      <div className="mb-3 space-y-2">
                        <Input
                          placeholder="Your name (optional)"
                          value={draft.author_name}
                          onChange={e => setDrafts(p => ({ ...p, [r.id]: { ...draft, author_name: e.target.value } }))}
                          className="h-8 text-sm"
                        />
                        <div className="flex gap-2">
                          <Textarea
                            placeholder="Write a comment..."
                            value={draft.text}
                            onChange={e => setDrafts(p => ({ ...p, [r.id]: { ...draft, text: e.target.value } }))}
                            rows={2}
                            className="text-sm"
                          />
                          <Button
                            size="icon"
                            onClick={() => submitComment(r.id)}
                            disabled={!draft.text?.trim() || posting === r.id}
                            className="self-end"
                            aria-label="Post comment"
                          >
                            {posting === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                          </Button>
                        </div>
                      </div>

                      {comments.length > 0 && (
                        <div className="max-h-48 space-y-2 overflow-y-auto">
                          {comments.map(c => (
                            <div key={c.id} className="rounded-lg bg-muted/50 px-3 py-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold">{c.author_name || 'Anonymous'}</span>
                                <span className="text-[10px] text-muted-foreground">{timeAgo(c.created_date)}</span>
                              </div>
                              <p className="mt-0.5 text-sm">{c.text}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
