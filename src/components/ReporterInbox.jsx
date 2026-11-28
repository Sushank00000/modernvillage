import { useEffect, useState, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/lib/dateUtils';

// The reporter's private messages from the panchayat, with one reply allowed per message.
// Only the verified reporter sees these.
export default function ReporterInbox() {
  const [messages, setMessages] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    base44.citizen.messages().then(setMessages).catch(() => setMessages([]));
  }, []);

  useEffect(() => { load(); }, [load]);

  if (messages.length === 0) return null;

  // Group by report, newest report first.
  const byReport = new Map();
  for (const m of messages) {
    if (!byReport.has(m.report_id)) byReport.set(m.report_id, { title: m.report_title, items: [] });
    byReport.get(m.report_id).items.push(m);
  }

  const reply = async (reportId) => {
    const text = (drafts[reportId] || '').trim();
    if (text.length < 2) return;
    setBusy(reportId); setMsg('');
    try {
      await base44.citizen.reply(reportId, text);
      setDrafts({ ...drafts, [reportId]: '' });
      load();
    } catch (err) {
      setMsg(err.message);
    } finally { setBusy(''); }
  };

  return (
    <div className="mb-8 rounded-2xl border border-blue-200 bg-blue-50 p-4">
      <h2 className="mb-3 font-semibold text-blue-900">Messages from the panchayat (only you can see these)</h2>
      <div className="space-y-4">
        {[...byReport.entries()].map(([reportId, group]) => {
          const last = group.items[group.items.length - 1];
          const canReply = last.from === 'panchayat';
          return (
            <div key={reportId} className="rounded-xl bg-white p-3 text-sm">
              <p className="mb-2 font-medium">{group.title}</p>
              <div className="space-y-2">
                {group.items.map(m => (
                  <div key={m.id} className={`rounded-lg p-2 text-xs ${m.from === 'panchayat' ? 'bg-primary/5' : 'bg-muted'}`}>
                    <p className="font-medium">{m.from === 'panchayat' ? m.author : 'You'} <span className="font-normal text-muted-foreground">· {formatDateTime(m.created_date)}</span></p>
                    <p className="whitespace-pre-line">{m.text}</p>
                  </div>
                ))}
              </div>
              {canReply && (
                <div className="mt-3 space-y-2">
                  <Textarea rows={2} placeholder="Reply once (the panchayat will see it)" value={drafts[reportId] || ''} onChange={e => setDrafts({ ...drafts, [reportId]: e.target.value })} />
                  <Button size="sm" disabled={busy === reportId || (drafts[reportId] || '').trim().length < 2} onClick={() => reply(reportId)}>Send reply</Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {msg && <p className="mt-2 text-xs text-red-700">{msg}</p>}
    </div>
  );
}

