import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, FileText, List, Map as MapIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import AppNav from '@/components/AppNav';
import ReportsMapView from '@/components/ReportsMapView';
import EscalationTimer from '@/components/EscalationTimer';
import DigiPinLink from '@/components/DigiPinLink';
import { getCitizen, maskedTail } from '@/lib/citizenSession';
import ImageZoom from '@/components/ImageZoom';
import ContactReporter from '@/components/ContactReporter';
import { Button } from '@/components/ui/button';
import { timeAgo } from '@/lib/dateUtils';
import { PRIORITY_COLORS, STATUS_COLORS, CAT_ICONS } from '@/lib/reportStyles';

// Voting and confirmation state is kept per browser so each person acts once.
const readList = (key) => JSON.parse(localStorage.getItem(key) || '[]');
const isMine = (r) => { const c = getCitizen(); return Boolean(c && r.reporter_citizen_id) && r.reporter_citizen_id === c.id; };
const isClosedByPanchayat = (r) => r.status === 'resolved' && r.resolved_by === 'panchayat';

export default function AllReports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list');
  const [expandedId, setExpandedId] = useState(null);
  const [votedIds, setVotedIds] = useState(() => readList('gramseva_voted'));
  const [confirmedIds, setConfirmedIds] = useState(() => readList('gramseva_confirmed'));

  const handleVote = async (report) => {
    if (votedIds.includes(report.id)) return;
    const newVotes = (report.votes || 0) + 1;
    await base44.entities.Report.update(report.id, { votes: newVotes });
    const updated = [...votedIds, report.id];
    setVotedIds(updated);
    localStorage.setItem('gramseva_voted', JSON.stringify(updated));
  };

  // Community "Confirm Issue": crowd validation that raises the trust score.
  const handleConfirm = async (report) => {
    if (confirmedIds.includes(report.id)) return;
    const newCount = (report.confirmation_count || 0) + 1;
    const newTrust = Math.min(100, (report.trust_score || 50) + 2);
    await base44.entities.Report.update(report.id, { confirmation_count: newCount, trust_score: newTrust });
    const updated = [...confirmedIds, report.id];
    setConfirmedIds(updated);
    localStorage.setItem('gramseva_confirmed', JSON.stringify(updated));
  };

  // Citizen "Confirm Fixed": stops officials from closing a report without proof of the fix.
  const handleConfirmResolution = async (report) => {
    const key = report.id + '_res';
    if (confirmedIds.includes(key)) return;
    const history = [...(report.status_history || []), `${new Date().toISOString()} — resolved — citizen — Citizen confirmed resolution`];
    await base44.citizen.confirm(report.id);
    const updated = [...confirmedIds, key];
    setConfirmedIds(updated);
    localStorage.setItem('gramseva_confirmed', JSON.stringify(updated));
  };

  useEffect(() => {
    base44.entities.Report.list('-created_date', 100).then(data => {
      setReports(data);
      setLoading(false);
    });

    const unsubscribe = base44.entities.Report.subscribe((event) => {
      if (event.type === 'create') {
        setReports(prev => [event.data, ...prev]);
      } else if (event.type === 'update') {
        setReports(prev => prev.map(r => (r.id === event.id ? event.data : r)));
      }
    });
    return () => unsubscribe();
  }, []);

  const toggleBtn = (active) =>
    `flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
      active ? 'bg-card text-foreground shadow' : 'text-muted-foreground hover:text-foreground'
    }`;

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <AppNav />
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">All Reports</h1>
            <p className="mt-1 text-sm text-muted-foreground">ಎಲ್ಲ ವರದಿಗಳು · सभी रिपोर्ट</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg bg-muted p-1">
              <button onClick={() => setViewMode('list')} className={toggleBtn(viewMode === 'list')}><List className="h-3.5 w-3.5" /> List</button>
              <button onClick={() => setViewMode('map')} className={toggleBtn(viewMode === 'map')}><MapIcon className="h-3.5 w-3.5" /> Map</button>
            </div>
            <Link to="/report"><Button className="gap-2 bg-primary text-primary-foreground">+ New Report</Button></Link>
          </div>
        </div>

        {viewMode === 'map' && !loading && <ReportsMapView reports={reports} />}

        {viewMode === 'list' && loading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : viewMode === 'list' && reports.length === 0 ? (
          <div className="py-20 text-center text-muted-foreground">
            <FileText className="mx-auto mb-4 h-12 w-12 opacity-30" />
            <p className="mb-2 text-lg font-medium">No reports yet</p>
            <p className="mb-6 text-sm">Be the first to report a village problem</p>
            <Link to="/report"><Button className="bg-primary text-primary-foreground">Report a Problem</Button></Link>
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-4">
            {reports.map((report, i) => {
              const voted = votedIds.includes(report.id);
              const confirmed = confirmedIds.includes(report.id);
              const resConfirmed = confirmedIds.includes(report.id + '_res');
              return (
                <motion.div
                  key={report.id}
                  initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                  className="cursor-pointer rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
                  onClick={() => setExpandedId(expandedId === report.id ? null : report.id)}
                >
                  <div className="flex items-start gap-4">
                    {report.photo_url && <ImageZoom src={report.photo_url} alt="Problem photo" className="h-16 w-16 flex-shrink-0 rounded-xl object-cover" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{CAT_ICONS[report.category] || '📋'}</span>
                          <h3 className="truncate font-semibold">{report.title}</h3>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_COLORS[report.priority]}`}>{report.priority}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[report.status]}`}>{report.status?.replace('_', ' ')}</span>
                          {report.is_duplicate && (
                            <span className="rounded-full border border-orange-200 bg-orange-100 px-2 py-0.5 text-xs text-orange-700">Duplicate</span>
                          )}
                          {report.escalation_level > 0 && (
                            <span className="rounded-full border border-red-200 bg-red-100 px-2 py-0.5 text-xs text-red-700">⏫ Escalated L{report.escalation_level}</span>
                          )}
                          {isMine(report) && report.status === 'resolved' && !report.resident_confirmed && (
                            <span className="rounded-full border border-yellow-200 bg-yellow-100 px-2 py-0.5 text-xs text-yellow-700">⏳ Awaiting your confirmation</span>
                          )}
                        </div>
                      </div>
                      {report.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{report.description}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                        {report.location && <span>📍 {report.location}</span>}
                        {report.panchayat_name && <span className="font-medium text-blue-700">🏛️ {report.panchayat_name}</span>}
                        {report.reporter_name && <span>👤 {report.reporter_name}</span>}
                        <ContactReporter phone={report.reporter_phone} />
                        {(report.co_reporters || []).length > 0 && (
                          <div className="mt-1 space-y-1 text-xs">
                            <p className="font-medium">👥 {1 + report.co_reporters.length} people reported this problem:</p>
                            {report.co_reporters.map((c, i) => <ContactReporter key={i} name={c.name} phone={c.phone} />)}
                          </div>
                        )}
                        <span>🕐 {report.created_date ? timeAgo(report.created_date) : '-'}</span>
                      </div>
                      {isClosedByPanchayat(report) && (
                        <div className="mt-3 space-y-1 rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-green-800">
                          <p className="font-semibold">✅ Work completed{report.resolved_at ? ` on ${new Date(report.resolved_at).toLocaleDateString('en-IN')}` : ''}</p>
                          {report.final_message && <p>{report.final_message}</p>}
                        {report.resident_confirmed && <p className="font-semibold text-green-800">✅ Confirmed by the reporter</p>}
                        {(report.closing_photo_url || report.resolution_photo_url) && (
                          <ImageZoom src={report.closing_photo_url || report.resolution_photo_url} alt="Work completed" className="mt-2 h-44 w-full rounded-lg object-cover" />
                        )}
                        </div>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleVote(report); }}
                          disabled={voted}
                          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                            voted ? 'cursor-default border-primary/20 bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/20 hover:bg-primary/10 hover:text-primary'
                          }`}
                        >
                          👍 {voted ? 'Voted' : 'Upvote'} · {report.votes || 0}
                        </button>
                        {report.status !== 'resolved' && !report.is_duplicate && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleConfirm(report); }}
                            disabled={confirmed}
                            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                              confirmed ? 'cursor-default border-green-200 bg-green-50 text-green-700' : 'border-border text-muted-foreground hover:border-green-200 hover:bg-green-50 hover:text-green-700'
                            }`}
                          >
                            ✅ {confirmed ? 'Confirmed' : 'Confirm Issue'} · {report.confirmation_count || 0}
                          </button>
                        )}
                        {isMine(report) && report.status === 'resolved' && !report.resident_confirmed && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleConfirmResolution(report); }}
                            disabled={resConfirmed}
                            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                              resConfirmed ? 'cursor-default border-green-200 bg-green-50 text-green-700' : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                            }`}
                          >
                            ✅ {resConfirmed ? 'Work done ✓' : 'Work done'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {expandedId === report.id && (
                    <div className="mt-4 space-y-3 border-t border-border pt-4" onClick={e => e.stopPropagation()}>
                      {report.ai_analysis && (
                        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800">
                          <p className="mb-1 font-medium">{report.analysis_source === 'ai' ? '🤖 AI Safety Analysis:' : '🧮 Built-in safety tips (AI not used for this report):'}</p>
                          <p className="whitespace-pre-line">{report.ai_analysis}</p>
                          {report.ai_priority_reason && <p className="mt-1 italic">{report.ai_priority_reason}</p>}
                        </div>
                      )}
                      <EscalationTimer report={report} />
                      <div className="space-y-1 text-xs text-muted-foreground">
                        {report.latitude != null && report.longitude != null && (
                          <div className="flex flex-wrap items-center gap-2">
                            <DigiPinLink latitude={report.latitude} longitude={report.longitude} />
                            <span>GPS {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}{report.location_accuracy_m ? ` (±${report.location_accuracy_m} m)` : ''}</span>
                          </div>
                        )}
                        
                      </div>

                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
