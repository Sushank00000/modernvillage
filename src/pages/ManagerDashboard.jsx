import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Loader2, MapPin } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { timeAgo } from '@/lib/dateUtils';
import { PRIORITY_COLORS, STATUS_COLORS, CAT_ICONS } from '@/lib/reportStyles';
import DigiPinLink from '@/components/DigiPinLink';
import ImageZoom from '@/components/ImageZoom';

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In progress' },
];

export default function ManagerDashboard() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem('manager_token');
  const info = JSON.parse(sessionStorage.getItem('manager_info') || 'null');
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('');
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState('open');
  const visible = reports.filter(r => tab === 'all' || (tab === 'resolved' ? r.status === 'resolved' : r.status !== 'resolved'));

  const load = useCallback(async () => {
    try {
      const data = await base44.manager.reports(token);
      setReports(data);
      setSelected(prev => (prev ? data.find(r => r.id === prev.id) || null : null));
    } catch (err) {
      if (err.status === 401) {
        sessionStorage.removeItem('manager_token');
        navigate('/manager-login');
      } else {
        setMessage(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [token, navigate]);

  useEffect(() => {
    if (!token) { navigate('/manager-login'); return; }
    load();
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, [token, navigate, load]);

  useEffect(() => {
    if (selected) {
      setNotes(selected.manager_notes || '');
      setStatus(selected.status);
      setPhoto(null);
      setPhotoPreview(null);
      setMessage('');
    }
  }, [selected?.id]);

  const logout = () => {
    sessionStorage.removeItem('manager_token');
    sessionStorage.removeItem('manager_info');
    navigate('/manager-login');
  };

  const onPhoto = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      let resolution_photo_url;
      if (photo) {
        const up = await base44.integrations.Core.UploadFile({ file: photo });
        resolution_photo_url = up.file_url;
      }
      const updated = await base44.manager.update(token, selected.id, {
        status,
        manager_notes: notes,
        ...(resolution_photo_url ? { resolution_photo_url } : {}),
      });
      setSelected(updated);
      setMessage('Saved.');
      load();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-40 flex items-center justify-between bg-primary px-6 py-4 text-primary-foreground shadow-lg">
        <div>
          <h1 className="text-xl font-bold">Manager · {info?.name || ''}</h1>
          <p className="text-xs text-primary-foreground/70">{info?.panchayat_name} · reports forwarded to you</p>
        </div>
        <Button variant="ghost" onClick={logout} className="gap-2 text-primary-foreground hover:bg-white/10">
          <LogOut className="h-4 w-4" /> Logout
        </Button>
      </div>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="flex gap-2">
            {[['open', 'Open'], ['resolved', 'Resolved'], ['all', 'All']].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
              >
                {label} ({reports.filter(r => key === 'all' || (key === 'resolved' ? r.status === 'resolved' : r.status !== 'resolved')).length})
              </button>
            ))}
          </div>
          {loading && <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}
          {!loading && reports.length === 0 && (
            <p className="py-16 text-center text-muted-foreground">No reports have been forwarded to you yet.</p>
          )}
          {visible.map(r => (
            <div
              key={r.id}
              onClick={() => setSelected(r)}
              className={`cursor-pointer rounded-2xl border-2 bg-card p-4 transition-all hover:shadow-md ${selected?.id === r.id ? 'border-primary' : 'border-border'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="text-2xl">{CAT_ICONS[r.category] || '📋'}</span>
                  <div className="min-w-0">
                    <h4 className="truncate font-semibold">{r.title}</h4>
                    {r.location && <p className="text-xs text-muted-foreground">📍 {r.location}</p>}
                    <p className="text-xs text-muted-foreground">Forwarded {r.assigned_at ? timeAgo(r.assigned_at) : ''}</p>
                    {r.panchayat_notes && <p className="mt-1 text-xs font-medium text-primary">Panchayat note: {r.panchayat_notes}</p>}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_COLORS[r.priority]}`}>{r.priority}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLORS[r.status]}`}>{r.status?.replace('_', ' ')}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {selected && (
          <div className="h-fit space-y-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-24">
            <div className="flex items-start justify-between">
              <h3 className="font-semibold">{selected.title}</h3>
              <button onClick={() => setSelected(null)} className="text-xl leading-none text-muted-foreground" aria-label="Close">×</button>
            </div>
            {selected.photo_url && <ImageZoom src={selected.photo_url} alt="problem" className="h-40 w-full rounded-xl object-cover" />}
            {selected.description && <p className="text-sm text-muted-foreground">{selected.description}</p>}
            {selected.panchayat_notes && (
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs">
                <p className="mb-1 font-semibold text-primary">Note from the panchayat</p>
                <p className="whitespace-pre-line">{selected.panchayat_notes}</p>
              </div>
            )}
            {selected.ai_analysis && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <p className="mb-1 font-semibold">Safety steps</p>
                <p className="whitespace-pre-line">{selected.ai_analysis}</p>
              </div>
            )}
            <div className="space-y-1 text-xs text-muted-foreground">
              {selected.reporter_name && <p>Reporter: {selected.reporter_name}{selected.reporter_phone ? ` · ${selected.reporter_phone}` : ''}</p>}
              {selected.latitude != null && <DigiPinLink latitude={selected.latitude} longitude={selected.longitude} />}
              {selected.location && <p className="flex items-center gap-1"><MapPin className="h-3 w-3" />{selected.location}</p>}
            </div>

            {selected.resolution_photo_url && (
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-green-700">✅ Work completed (photo)</p>
                <ImageZoom src={selected.resolution_photo_url} alt="completed work" className="h-32 w-full rounded-lg object-cover" />
              </div>
            )}
            <div className="space-y-3 border-t border-border pt-4">
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Status</label>
                <Select value={status} onValueChange={setStatus} options={STATUS_OPTIONS} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Notes for the panchayat</label>
                <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="What your team did or found" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Photo of the finished work {selected.resolution_photo_url ? '(already uploaded)' : '(required to resolve)'}</label>
                {photoPreview && <img src={photoPreview} alt="" className="mb-2 h-32 w-full rounded-lg object-cover" />}
                <input type="file" accept="image/*" capture="environment" onChange={onPhoto} className="text-xs" />
              </div>
              {selected.work_finished_at ? (
                <p className="rounded-lg bg-green-50 p-2 text-xs text-green-800">Work marked as finished. Waiting for the panchayat member to close it.</p>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      const updated = await base44.manager.update(token, selected.id, { work_finished: true });
                      setSelected(updated);
                      setMessage('Marked as finished. The panchayat member will close it.');
                      load();
                    } catch (err) {
                      setMessage(err.message);
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  Mark work as finished
                </Button>
              )}
              <Button onClick={save} disabled={saving} className="w-full bg-primary text-primary-foreground">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save update'}
              </Button>
              {message && <p className="text-xs text-muted-foreground">{message}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
