import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogOut, Loader2, CheckCircle, Users } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import ReportCard from '@/components/ReportCard';
import DashboardStats from '@/components/DashboardStats';
import ImageZoom from '@/components/ImageZoom';
import ReporterPanel from '@/components/ReporterPanel';
import ReportLocationMap from '@/components/ReportLocationMap';
import EscalationTimer from '@/components/EscalationTimer';
import { parseServerDate } from '@/lib/dateUtils';
import { haversineMeters, formatDistance } from '@/lib/panchayatRouting';

const PRIORITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
const PRIORITY_DEADLINE_HOURS = { critical: 6, high: 24, medium: 72, low: 168 };
const PRIORITY_BADGE = {
  critical: 'bg-red-100 text-red-700 border-red-300',
  high: 'bg-orange-100 text-orange-700 border-orange-300',
  medium: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  low: 'bg-green-100 text-green-700 border-green-300',
};

const STATUS_OPTIONS = [
  { value: 'pending', label: '⏳ Pending' },
  { value: 'in_progress', label: '🔧 In Progress' },
  { value: 'resolved', label: '✅ Resolved (requires photo)' },
];
const PRIORITY_FILTER_OPTIONS = [
  { value: 'critical', label: '🚨 Critical' },
  { value: 'high', label: '⚠️ High' },
  { value: 'medium', label: '⚡ Medium' },
  { value: 'low', label: '✅ Low' },
];
const CATEGORY_FILTER_OPTIONS = [
  { value: 'electrical', label: '⚡ Electrical' },
  { value: 'roads', label: '🛣️ Roads' },
  { value: 'water', label: '💧 Water' },
  { value: 'sanitation', label: '🧹 Sanitation' },
  { value: 'public_property', label: '🏛️ Public Property' },
  { value: 'other', label: '📋 Other' },
];

export default function PanchayatDashboard() {
  const navigate = useNavigate();
  const panchayatName = sessionStorage.getItem('panchayat_name') || '';
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedReport, setSelectedReport] = useState(null);
  const [notes, setNotes] = useState('');
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState('');
  const [resolutionPhoto, setResolutionPhoto] = useState(null);
  const [resolutionPreview, setResolutionPreview] = useState(null);
  const [finalMessage, setFinalMessage] = useState('');
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [panchayatRecord, setPanchayatRecord] = useState(null);
  const [managers, setManagers] = useState([]);
  const [showManagers, setShowManagers] = useState(false);
  const [newManager, setNewManager] = useState({ name: '', username: '', password: '', phone: '' });
  const [managerMessage, setManagerMessage] = useState('');

  const loadReports = useCallback(async () => {
    const data = await base44.entities.Report.list('-created_date', 500);
    setReports(data.filter(r => r.panchayat_name === panchayatName));
    setLoading(false);
  }, [panchayatName]);

  // Promote stale reports to the next authority level when their deadline has passed.
  const runEscalationCheck = useCallback(async () => {
    try {
      const now = Date.now();
      const data = await base44.entities.Report.list('-created_date', 500);
      for (const r of data) {
        if (r.panchayat_name !== panchayatName || r.status === 'resolved') continue;
        const hoursOld = (now - parseServerDate(r.created_date).getTime()) / 36e5;
        const deadline = PRIORITY_DEADLINE_HOURS[r.priority] || 72;
        const currentLevel = r.escalation_level || 0;
        if (hoursOld > deadline * (currentLevel + 1) && currentLevel < 1) {
          const newLevel = currentLevel + 1;
          const history = [...(r.status_history || []), `${new Date().toISOString()} — ${r.status} — system — ⏫ Forwarded to a manager after ${Math.round(hoursOld)}h`];
          await base44.entities.Report.update(r.id, { escalation_level: newLevel, status_history: history });
        }
      }
    } catch { /* ignore: escalation is best-effort */ }
  }, [panchayatName]);

  useEffect(() => {
    if (!sessionStorage.getItem('panchayat_auth') || !panchayatName) {
      navigate('/panchayat-login');
      return;
    }
    loadReports();
    runEscalationCheck();
  }, [navigate, panchayatName, loadReports, runEscalationCheck]);

  // Office record for the selected report (coverage area and GPS).
  useEffect(() => {
    if (!selectedReport?.panchayat_name) { setPanchayatRecord(null); return; }
    let active = true;
    base44.entities.Panchayat.list('-created_date', 100).then(list => {
      const match = list.find(p => p.name === selectedReport.panchayat_name);
      if (active) setPanchayatRecord(match || null);
    }).catch(() => { if (active) setPanchayatRecord(null); });
    return () => { active = false; };
  }, [selectedReport?.id, selectedReport?.panchayat_name]);

  const loadManagers = useCallback(() => {
    base44.managers.list(panchayatName).then(setManagers).catch(() => setManagers([]));
  }, [panchayatName]);

  useEffect(() => { loadManagers(); }, [loadManagers]);

  // Assign a report to one of this panchayat's managers. The manager sees it on their own dashboard.
  const assignManager = async (managerId) => {
    if (!selectedReport) return;
    const mgr = managers.find(m => m.id === managerId);
    const now = new Date().toISOString();
    setUpdating(true);
    setActionError('');
    try {
      await base44.entities.Report.update(selectedReport.id, {
        assigned_manager_id: managerId,
        assigned_manager_name: mgr ? mgr.name : '',
        assigned_at: now,
        status_history: [...(selectedReport.status_history || []), `${now} — ${selectedReport.status} — panchayat — Forwarded to manager ${mgr ? mgr.name : ''}`],
      });
      await loadReports();
      setSelectedReport(prev => (prev ? { ...prev, assigned_manager_id: managerId, assigned_manager_name: mgr ? mgr.name : '' } : null));
    } catch (e) {
      setActionError(`Could not assign: ${e.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const createManager = async (e) => {
    e.preventDefault();
    setManagerMessage('');
    try {
      await base44.managers.create({ ...newManager, panchayat_name: panchayatName });
      setNewManager({ name: '', username: '', password: '', phone: '' });
      setManagerMessage('Manager added. They can now log in on the Manager Login page.');
      loadManagers();
    } catch (err) {
      setManagerMessage(err.message);
    }
  };

  const logout = () => {
    base44.member.logout().catch(() => {});
    sessionStorage.removeItem('panchayat_auth');
    sessionStorage.removeItem('panchayat_name');
    sessionStorage.removeItem('panchayat_email');
    sessionStorage.removeItem('member_token');
    sessionStorage.removeItem('member_name');
    navigate('/');
  };

  const handleResolutionPhotoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setResolutionPhoto(file);
    setResolutionPreview(URL.createObjectURL(file));
  };

  // Resolution needs photo proof, which prevents false "completed" marks.
  const resolveWithPhoto = async () => {
    if (!resolutionPhoto || !selectedReport) return;
    setUpdating(true);
    setActionError('');
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file: resolutionPhoto });
      const history = [...(selectedReport.status_history || []), `${new Date().toISOString()} — resolved — panchayat_official — Marked resolved with photo proof. Awaiting citizen confirmation (48h).`];
      await base44.entities.Report.update(selectedReport.id, {
        status: 'resolved',
        resolved_at: new Date().toISOString(),
        resolution_photo_url: file_url,
        closing_photo_url: file_url,
        resolved_by: 'panchayat',
        final_message: finalMessage.trim(),
        resident_confirmed: false,
        status_history: history,
      });
      setShowResolveModal(false);
      setResolutionPhoto(null);
      setResolutionPreview(null);
      await loadReports();
      setSelectedReport(prev => prev ? { ...prev, status: 'resolved', resolution_photo_url: file_url } : null);
    } catch (e) {
      setActionError(`Failed to resolve: ${e.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const updateReport = async (id, updates) => {
    setUpdating(true);
    setActionError('');
    try {
      const report = reports.find(r => r.id === id);
      if (updates.status && updates.status !== report?.status) {
        updates.status_history = [...(report?.status_history || []), `${new Date().toISOString()} — ${updates.status} — panchayat_official — Status changed from ${report?.status}`];
      }
      await base44.entities.Report.update(id, updates);

      if (updates.status && updates.status !== report?.status) {
        try {
          await base44.integrations.Core.SendEmail({
            to: sessionStorage.getItem('panchayat_email') || 'panchayat.officer@modernvillage.gov.in',
            subject: `[ModernVillage] Report Status Updated → ${updates.status}`,
            body: `A report status has been updated.\n\nReport: ${report?.title}\nCategory: ${report?.category}\nOld Status: ${report?.status}\nNew Status: ${updates.status}\nLocation: ${report?.location || 'N/A'}\nReporter: ${report?.reporter_name || 'Anonymous'} | ${report?.reporter_phone || 'N/A'}\n\nView the dashboard for details.`,
          });
        } catch { /* best-effort */ }
      }

      await loadReports();
      setSelectedReport(prev => (prev ? { ...prev, ...updates } : null));
    } catch (e) {
      setActionError(`Update failed: ${e.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const filtered = reports
    .filter(r => statusFilter === 'all' || r.status === statusFilter)
    .filter(r => priorityFilter === 'all' || r.priority === priorityFilter)
    .filter(r => categoryFilter === 'all' || r.category === categoryFilter)
    .sort((a, b) => (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2));

  const officeDistance = (() => {
    if (!selectedReport || !panchayatRecord) return null;
    if (selectedReport.latitude == null || panchayatRecord.latitude == null) return null;
    const dist = haversineMeters(selectedReport.latitude, selectedReport.longitude, panchayatRecord.latitude, panchayatRecord.longitude);
    return { dist, within: dist <= (panchayatRecord.radius_meters || 5000) };
  })();

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-40 flex items-center justify-between bg-primary px-6 py-4 text-primary-foreground shadow-lg">
        <div>
          <h1 className="text-xl font-bold">🏛️ {panchayatName || 'Panchayat'} Dashboard</h1>
          <p className="text-xs text-primary-foreground/70">ಪಂಚಾಯತ್ ನಿಯಂತ್ರಣ ಕಕ್ಷ · Reports in your jurisdiction</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" onClick={() => setShowManagers(v => !v)} className="gap-2 text-primary-foreground hover:bg-white/10">
            <Users className="h-4 w-4" /> Managers
          </Button>
          <Button variant="ghost" onClick={logout} className="gap-2 text-primary-foreground hover:bg-white/10">
          <LogOut className="h-4 w-4" /> Logout
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : (
          <>
            <DashboardStats reports={reports} />

            {showManagers && (
              <div className="mb-6 mt-6 grid grid-cols-1 gap-6 rounded-2xl border border-border bg-card p-5 md:grid-cols-2">
                <div>
                  <h3 className="mb-3 font-semibold">Managers in {panchayatName}</h3>
                  {managers.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No managers yet. Add one with the form.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {managers.map(m => (
                        <li key={m.id} className="rounded-lg border border-border p-3">
                          <p className="font-medium">{m.name}</p>
                          <p className="text-xs text-muted-foreground">Login username: {m.username}{m.phone ? ` · ${m.phone}` : ''}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <form onSubmit={createManager} className="space-y-3">
                  <h3 className="font-semibold">Add a manager</h3>
                  <input required placeholder="Full name" value={newManager.name} onChange={e => setNewManager({ ...newManager, name: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                  <input required placeholder="Username (letters, numbers, . or _)" value={newManager.username} onChange={e => setNewManager({ ...newManager, username: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                  <input required type="password" minLength={6} placeholder="Password (at least 6 characters)" value={newManager.password} onChange={e => setNewManager({ ...newManager, password: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                  <input placeholder="Phone (optional)" value={newManager.phone} onChange={e => setNewManager({ ...newManager, phone: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                  <Button type="submit" className="bg-primary text-primary-foreground">Add manager</Button>
                  {managerMessage && <p className="text-xs text-muted-foreground">{managerMessage}</p>}
                </form>
              </div>
            )}

            <div className="mb-6 mt-6 flex flex-wrap gap-3">
              <div className="w-40"><Select value={statusFilter} onValueChange={setStatusFilter} options={[{ value: 'all', label: 'All Status' }, ...STATUS_OPTIONS.map(o => ({ value: o.value, label: o.label.replace(/^\S+\s/, '') }))]} /></div>
              <div className="w-44"><Select value={priorityFilter} onValueChange={setPriorityFilter} options={[{ value: 'all', label: 'All Priority' }, ...PRIORITY_FILTER_OPTIONS]} /></div>
              <div className="w-48"><Select value={categoryFilter} onValueChange={setCategoryFilter} options={[{ value: 'all', label: 'All Categories' }, ...CATEGORY_FILTER_OPTIONS]} /></div>
              <span className="self-center text-sm text-muted-foreground">{filtered.length} reports</span>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-3 lg:col-span-2">
                {filtered.map(report => (
                  <ReportCard
                    key={report.id}
                    report={report}
                    selected={selectedReport?.id === report.id}
                    onClick={() => { setSelectedReport(report); setNotes(report.panchayat_notes || ''); setActionError(''); }}
                    priorityBadge={PRIORITY_BADGE}
                  />
                ))}
                {filtered.length === 0 && (
                  <div className="py-20 text-center text-muted-foreground">
                    <CheckCircle className="mx-auto mb-3 h-10 w-10 opacity-40" />
                    <p>No reports match the selected filters.</p>
                  </div>
                )}
              </div>

              {selectedReport && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                  className="sticky top-24 h-fit rounded-2xl border border-border bg-card p-5"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-semibold">Report Details</h3>
                    <button onClick={() => setSelectedReport(null)} className="text-xl leading-none text-muted-foreground hover:text-foreground" aria-label="Close">×</button>
                  </div>

                  {selectedReport.photo_url && <ImageZoom src={selectedReport.photo_url} alt="problem" className="mb-4 h-40 w-full rounded-xl object-cover" />}
                  <h4 className="mb-1 font-semibold">{selectedReport.title}</h4>
                  <p className="mb-3 text-sm text-muted-foreground">{selectedReport.description}</p>

                  {selectedReport.ai_analysis && (
                    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                      <p className="mb-1 font-semibold text-amber-800">🤖 AI Safety Notes:</p>
                      <p className="whitespace-pre-line text-amber-700">{selectedReport.ai_analysis}</p>
                    </div>
                  )}

                  <div className="mb-4 space-y-1 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs">
                    {selectedReport.panchayat_name && (
                      <div className="space-y-1 text-blue-800">
                        <p>🏛️ <strong>Panchayat:</strong> {selectedReport.panchayat_name}</p>
                        {panchayatRecord?.area_description && <p className="text-blue-700">📍 <strong>Office covers:</strong> {panchayatRecord.area_description}</p>}
                        {panchayatRecord?.latitude != null && (
                          <a href={`https://www.google.com/maps?q=${panchayatRecord.latitude},${panchayatRecord.longitude}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary hover:underline">
                            🗺️ Office GPS: {panchayatRecord.latitude.toFixed(5)}, {panchayatRecord.longitude.toFixed(5)}, view on map
                          </a>
                        )}
                        {officeDistance && (
                          <p className={officeDistance.within ? 'text-green-700' : 'text-orange-700'}>
                            📏 <strong>Report → Office:</strong> {formatDistance(officeDistance.dist)} {officeDistance.within ? '(within coverage)' : '⚠️ outside coverage radius, may be misrouted'}
                          </p>
                        )}
                      </div>
                    )}
                    {selectedReport.assigned_department && <p className="text-blue-800">📡 <strong>Department:</strong> {selectedReport.assigned_department}</p>}
                    {selectedReport.assigned_manager_name && <p className="text-blue-800">🧰 <strong>Manager:</strong> {selectedReport.assigned_manager_name}</p>}
                    {selectedReport.manager_notes && (
                      <div className="rounded-lg border border-orange-200 bg-orange-50 p-2 text-orange-900">
                        <p className="font-semibold">Manager's note</p>
                        <p className="whitespace-pre-line">{selectedReport.manager_notes}</p>
                      </div>
                    )}
                    {selectedReport.is_duplicate && <p className="text-orange-700">⚠️ <strong>Duplicate</strong> of report #{selectedReport.parent_report_id?.slice(-6)}</p>}
                    {selectedReport.duplicate_count > 0 && <p className="text-orange-700">🔗 <strong>Cluster size:</strong> {selectedReport.duplicate_count + 1} reports merged here</p>}
                    {selectedReport.trust_score != null && (
                      <p className="text-blue-700">🔍 <strong>Trust Score:</strong> {selectedReport.trust_score}/100 {selectedReport.trust_score < 40 && '(⚠️ low, possible fake)'}</p>
                    )}
                    {selectedReport.confirmation_count > 0 && <p className="text-green-700">✅ <strong>Community confirmations:</strong> {selectedReport.confirmation_count}</p>}
                    <EscalationTimer report={selectedReport} />
                    {selectedReport.status === 'resolved' && !selectedReport.resident_confirmed && <p className="text-yellow-700">⏳ <strong>Awaiting citizen confirmation</strong></p>}
                    {selectedReport.status === 'resolved' && selectedReport.resident_confirmed && <p className="text-green-700">✅ <strong>Citizen confirmed resolution</strong></p>}
                    {selectedReport.resolution_photo_url && (
                      <div className="mt-2">
                        <p className="mb-1 text-blue-700">📸 Resolution proof:</p>
                        <ImageZoom src={selectedReport.resolution_photo_url} alt="resolution" className="h-32 w-full rounded-lg object-cover" />
                      </div>
                    )}
                  </div>

                  {selectedReport.status_history?.length > 0 && (
                    <div className="mb-4 rounded-xl border border-border p-3 text-xs">
                      <p className="mb-2 font-semibold">📜 Audit Trail</p>
                      <div className="max-h-32 space-y-1 overflow-y-auto">
                        {selectedReport.status_history.slice().reverse().map((h, i) => (
                          <p key={i} className="text-[11px] text-muted-foreground">{h}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mb-4 space-y-3">
                    <ReporterPanel report={selectedReport} onChanged={loadReports} />
                    <div>
                      <label className="mb-1 block text-xs text-muted-foreground">Forward to manager</label>
                      <Select
                        value={selectedReport.assigned_manager_id || ''}
                        options={managers.map(m => ({ value: m.id, label: m.name }))}
                        placeholder={managers.length ? 'Choose a manager' : 'No managers yet. Add one from the Managers button.'}
                        onValueChange={assignManager}
                      />
                      {selectedReport.assigned_manager_name && (
                        <p className="mt-1 text-xs text-muted-foreground">Currently with: {selectedReport.assigned_manager_name}</p>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-muted-foreground">Update Status</label>
                      <Select
                        value={selectedReport.status}
                        options={STATUS_OPTIONS}
                        onValueChange={(v) => {
                          if (v === 'resolved') setShowResolveModal(true);
                          else updateReport(selectedReport.id, { status: v });
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-muted-foreground">Panchayat Notes</label>
                      <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Add official notes..." />
                    </div>
                    <Button onClick={() => updateReport(selectedReport.id, { panchayat_notes: notes })} disabled={updating} className="w-full bg-primary text-primary-foreground">
                      {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Notes'}
                    </Button>
                    {actionError && <p className="text-sm text-red-600">{actionError}</p>}
                  </div>

                  <div className="space-y-1 border-t pt-3 text-xs text-muted-foreground">
                    {selectedReport.reporter_name && <p>👤 {selectedReport.reporter_name}</p>}
                    {selectedReport.location && <p>📍 {selectedReport.location}</p>}
                    {selectedReport.latitude != null && (
                      <div className="space-y-1">
                        <p>🗺️ GPS: {selectedReport.latitude.toFixed(5)}, {selectedReport.longitude.toFixed(5)}</p>
                        <ReportLocationMap latitude={selectedReport.latitude} longitude={selectedReport.longitude} height={200} label="Report location" />
                      </div>
                    )}
                    {selectedReport.reporter_phone && (
                      <div className="flex gap-2 pt-2">
                        <a href={`tel:${selectedReport.reporter_phone}`}><Button size="sm" variant="outline">📞 Call Reporter</Button></a>
                        <a href={`sms:${selectedReport.reporter_phone}`}><Button size="sm" variant="outline">💬 Message</Button></a>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </div>

            {showResolveModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-2xl">
                  <h3 className="mb-2 text-lg font-semibold">📸 Resolve with Photo Proof</h3>
                  <p className="mb-4 text-sm text-muted-foreground">
                    Upload a photo of the resolved issue. Citizens will be asked to confirm within 48 hours. If not confirmed, the report is flagged for review.
                  </p>
                  <label className="block cursor-pointer">
                    <div className="rounded-xl border-2 border-dashed p-4 text-center transition-colors hover:border-primary/40">
                      {resolutionPreview ? (
                        <img src={resolutionPreview} alt="resolution" className="mx-auto max-h-40 rounded-lg object-cover" />
                      ) : (
                        <p className="text-sm text-muted-foreground">📷 Tap to upload resolution photo</p>
                      )}
                    </div>
                    <input type="file" accept="image/*" capture="environment" onChange={handleResolutionPhotoChange} className="hidden" />
                  </label>
                  <div className="mt-4 space-y-1">
                    <label className="block text-xs font-medium">Final message for the citizen (shown on All Reports)</label>
                    <Textarea value={finalMessage} onChange={e => setFinalMessage(e.target.value)} rows={3} placeholder="e.g. The wire has been repaired and the area is safe." />
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => { setShowResolveModal(false); setResolutionPhoto(null); setResolutionPreview(null); }}>Cancel</Button>
                    <Button className="flex-1 bg-primary text-primary-foreground" onClick={resolveWithPhoto} disabled={updating || !resolutionPhoto}>
                      {updating ? <Loader2 className="h-4 w-4 animate-spin" /> : '✅ Confirm Resolve'}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
