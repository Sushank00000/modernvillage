import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, FileText, Pencil, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import AppNav from '@/components/AppNav';
import ImageZoom from '@/components/ImageZoom';
import ReporterInbox from '@/components/ReporterInbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { timeAgo } from '@/lib/dateUtils';
import { getCitizen } from '@/lib/citizenSession';
import { PRIORITY_COLORS, STATUS_COLORS, CAT_ICONS } from '@/lib/reportStyles';

// The verified reporter's own reports. A report can be edited or deleted only while it is pending
// and the panchayat has not struck it or started work on it.
export default function MyReports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ title: '', description: '', location: '' });
  const [error, setError] = useState('');
  const citizen = getCitizen();

  const load = () =>
    base44.citizen.reports()
      .then(rows => setReports(rows))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));

  useEffect(() => { if (citizen) load(); else setLoading(false); }, []);

  const canChange = (r) => r.status === 'pending' && !r.strike_date && !r.assigned_manager_id && !r.resolved_by;

  const workDone = async (report) => {
    setBusyId(report.id); setError('');
    try { await base44.citizen.confirm(report.id); await load(); }
    catch (err) { setError(err.message); }
    finally { setBusyId(null); }
  };

  const startEdit = (r) => {
    setEditingId(r.id);
    setDraft({ title: r.title || '', description: r.description || '', location: r.location || '' });
    setError('');
  };

  const saveEdit = async (id) => {
    setBusyId(id); setError('');
    try {
      await base44.citizen.editReport(id, draft);
      setEditingId(null);
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusyId(null); }
  };

  const removeReport = async (r) => {
    if (!window.confirm('Delete this report? This cannot be undone.')) return;
    setBusyId(r.id); setError('');
    try { await base44.citizen.deleteReport(r.id); await load(); }
    catch (err) { setError(err.message); }
    finally { setBusyId(null); }
  };

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <AppNav />
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">My Reports</h1>
            <p className="mt-1 text-sm text-muted-foreground">ನನ್ನ ವರದಿಗಳು · मेरी रिपोर्ट</p>
          </div>
          <Link to="/report"><Button className="gap-2 bg-primary text-primary-foreground">+ New Report</Button></Link>
        </div>

        {citizen && <ReporterInbox />}

        {!citizen ? (
          <div className="py-16 text-center">
            <p className="mb-4 text-muted-foreground">Verify your email to see your reports.</p>
            <Link to="/citizen-login" state={{ from: '/my-reports' }}><Button className="bg-primary text-primary-foreground">Verify my email</Button></Link>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : reports.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground">
            <FileText className="mx-auto mb-4 h-12 w-12 opacity-30" />
            <p className="mb-2 text-lg font-medium">No reports from your account yet</p>
            <p className="mb-6 text-sm">Reports you submit from your verified account appear here.</p>
            <Link to="/report"><Button className="bg-primary text-primary-foreground">Report a Problem</Button></Link>
          </div>
        ) : (
          <div className="space-y-4">
            {error && <p className="text-sm text-red-600">{error}</p>}
            {reports.map((report, i) => (
              <motion.div
                key={report.id}
                initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                className="rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
              >
                <div className="flex items-start gap-4">
                  {report.photo_url && <ImageZoom src={report.photo_url} alt="Problem photo" className="h-16 w-16 flex-shrink-0 rounded-xl object-cover" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{CAT_ICONS[report.category] || '📋'}</span>
                        <h3 className="truncate font-semibold">{report.title}</h3>
                      </div>
                      <div className="flex gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_COLORS[report.priority]}`}>{report.priority}</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[report.status]}`}>{report.status?.replace('_', ' ')}</span>
                      </div>
                    </div>

                    {editingId === report.id ? (
                      <div className="mt-3 space-y-2">
                        <Input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder="Title" />
                        <Textarea rows={3} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} placeholder="Description" />
                        <Input value={draft.location} onChange={e => setDraft({ ...draft, location: e.target.value })} placeholder="Location description" />
                        <div className="flex gap-2">
                          <Button size="sm" disabled={busyId === report.id} onClick={() => saveEdit(report.id)} className="bg-primary text-primary-foreground">Save changes</Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {report.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{report.description}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                          {report.location && <span>📍 {report.location}</span>}
                          {report.panchayat_name && <span className="text-blue-700">🏛️ {report.panchayat_name}</span>}
                          <span>🕐 {report.created_date ? timeAgo(report.created_date) : '-'}</span>
                        </div>
                      </>
                    )}

                    {report.status === 'resolved' && report.resolved_by === 'panchayat' && (
                      <div className="mt-3 space-y-1 rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-green-800">
                        <p className="font-semibold">✅ Work completed{report.resolved_at ? ` on ${new Date(report.resolved_at).toLocaleDateString('en-IN')}` : ''}</p>
                        {report.final_message && <p>{report.final_message}</p>}
                        {report.closing_photo_url && <ImageZoom src={report.closing_photo_url} alt="Work completed" className="mt-2 h-44 w-full rounded-lg object-cover" />}
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2">
                      {canChange(report) && editingId !== report.id && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => startEdit(report)} className="gap-1"><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                          <Button size="sm" variant="outline" disabled={busyId === report.id} onClick={() => removeReport(report)} className="gap-1 border-red-300 text-red-700"><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                        </>
                      )}
                      {report.status === 'resolved' && !report.resident_confirmed && (
                        <Button size="sm" variant="outline" disabled={busyId === report.id} onClick={() => workDone(report)} className="border-green-300 text-green-700">
                          {busyId === report.id ? <Loader2 className="h-4 w-4 animate-spin" /> : '✅ Work done'}
                        </Button>
                      )}
                    </div>
                    {!canChange(report) && report.status === 'pending' && (
                      <p className="mt-2 text-xs text-muted-foreground">The panchayat has started on this report, so it can no longer be edited or deleted.</p>
                    )}
                    {report.resident_confirmed && (
                      <p className="mt-3 text-xs font-medium text-green-700">You confirmed the work is done. Thank you.</p>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
