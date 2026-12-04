import { useEffect, useState, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';
import { formatDateTime } from '@/lib/dateUtils';

// Private conversation with the reporter, strikes for irrelevant photos, and unblocking.
// Only the panchayat member sees this panel. Citizens see the messages in My Reports.
export default function ReporterPanel({ report, onChanged }) {
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const [reason, setReason] = useState('');
  const [unblockReason, setUnblockReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    if (!report.reporter_citizen_id) { setThread({ messages: [], reporter: null, struck: false }); return; }
    base44.member.thread(report.id).then(setThread).catch(err => setMsg(err.message));
  }, [report.id, report.reporter_citizen_id]);

  useEffect(() => { setText(''); setReason(''); setUnblockReason(''); setMsg(''); load(); }, [report.id, load]);

  const run = async (fn, done) => {
    setBusy(true); setMsg('');
    try { await fn(); setMsg(done); load(); if (onChanged) onChanged(); }
    catch (err) { setMsg(err.message); }
    finally { setBusy(false); }
  };

  if (!thread) return <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;
  if (!report.reporter_citizen_id) {
    return <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">This report was made before verified accounts, so there is no reporter to message.</p>;
  }

  const r = thread.reporter;
  const lastIsPanchayat = thread.messages.length && thread.messages[thread.messages.length - 1].from === 'panchayat';

  return (
    <div className="space-y-3 rounded-xl border border-border p-3 text-xs">
      {(report.co_reporters || []).length > 0 && (
        <div className="rounded-lg bg-muted p-2">
          <p className="font-medium">Also reported by:</p>
          {report.co_reporters.map((c, i) => <p key={i}>{c.name} · {c.phone}</p>)}
        </div>
      )}
      <p className="font-semibold">Reporter and private messages</p>
      {r && (
        <div className="space-y-1 text-muted-foreground">
          <p>Email: {r.email_masked} · Active strikes: {r.active_strikes} of 3</p>
          {r.blocked_until && <p className="font-medium text-red-700">Blocked until {new Date(r.blocked_until).toLocaleDateString('en-IN')}. Reason: {r.block_reason}</p>}
        </div>
      )}

      <div className="max-h-48 space-y-2 overflow-y-auto">
        {thread.messages.length === 0 && <p className="text-muted-foreground">No messages yet.</p>}
        {thread.messages.map(m => (
          <div key={m.id} className={`rounded-lg p-2 ${m.from === 'panchayat' ? 'bg-primary/5' : 'bg-muted'}`}>
            <p className="font-medium">{m.from === 'panchayat' ? m.author : 'Reporter'} <span className="font-normal text-muted-foreground">· {formatDateTime(m.created_date)}</span></p>
            <p className="whitespace-pre-line">{m.text}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <Textarea rows={2} placeholder="Message the reporter (only they will see it)" value={text} onChange={e => setText(e.target.value)} />
        <Button size="sm" disabled={busy || text.trim().length < 2}
          onClick={() => run(() => base44.member.send(report.id, text.trim()), 'Message sent.')}>
          Send message
        </Button>
        {lastIsPanchayat && <p className="text-muted-foreground">The reporter can reply once to your last message.</p>}
      </div>

      {!report.strike_date ? (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="font-medium">Strike for an irrelevant photo</p>
          <Textarea rows={2} placeholder="Reason, for example: the photo shows a cat, not the reported problem" value={reason} onChange={e => setReason(e.target.value)} />
          <Button size="sm" variant="outline" disabled={busy || reason.trim().length < 5}
            onClick={() => { if (window.confirm('Give a strike to this reporter? Three strikes block the account for 30 days.')) run(() => base44.member.strike(report.id, reason.trim()), 'Strike recorded.'); }}>
            Give strike
          </Button>
        </div>
      ) : (
        <p className="border-t border-border pt-3 text-muted-foreground">Strike given on this report: {report.strike_reason}</p>
      )}

      {r && r.blocked_until && (
        <div className="space-y-2 border-t border-border pt-3">
          <p className="font-medium">Unblock this reporter</p>
          <Textarea rows={2} placeholder="Reason for unblocking" value={unblockReason} onChange={e => setUnblockReason(e.target.value)} />
          <Button size="sm" variant="outline" disabled={busy || unblockReason.trim().length < 5}
            onClick={() => run(() => base44.member.unblock(report.reporter_citizen_id, unblockReason.trim()), 'Reporter unblocked.')}>
            Unblock reporter
          </Button>
        </div>
      )}

      {msg && <p className="text-muted-foreground">{msg}</p>}
    </div>
  );
}
