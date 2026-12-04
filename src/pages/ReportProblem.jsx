import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Upload, Loader2, ArrowLeft, Camera } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import AppNav from '@/components/AppNav';
import PrecautionCard from '@/components/PrecautionCard';
import DuplicateJoinModal from '@/components/DuplicateJoinModal';
import LocationPicker from '@/components/LocationPicker';
import DigiPinLink from '@/components/DigiPinLink';
import PanchayatStatus from '@/components/PanchayatStatus';
import { usePanchayats } from '@/lib/usePanchayats';
import { stampPhotoWithLocation } from '@/lib/photoWatermark';
import { getCitizen, getCitizenToken } from '@/lib/citizenSession';
import { haversineMeters, resolvePanchayat, distanceToOffice, officeCovers, formatDistance } from '@/lib/panchayatRouting';

const CATEGORIES = [
  { value: 'electrical', label: '⚡ Electrical (Wires, Poles, Outage)' },
  { value: 'roads', label: '🛣️ Roads & Infrastructure' },
  { value: 'water', label: '💧 Water Supply & Drainage' },
  { value: 'sanitation', label: '🧹 Sanitation & Waste' },
  { value: 'public_property', label: '🏛️ Public Property Damage' },
  { value: 'other', label: '📋 Other' },
];

const DEPARTMENT_MAP = {
  electrical: { dept: 'Electricity Board (ESCOM)', official: 'eb.je@modernvillage.gov.in' },
  roads: { dept: 'Public Works Department (PWD)', official: 'pwd.je@modernvillage.gov.in' },
  water: { dept: 'Water Supply & Drainage Board', official: 'water.je@modernvillage.gov.in' },
  sanitation: { dept: 'Sanitation & Health Office', official: 'sanitation@modernvillage.gov.in' },
  public_property: { dept: 'Municipal Property Office', official: 'property@modernvillage.gov.in' },
  other: { dept: 'General Panchayat Office', official: 'panchayat.officer@modernvillage.gov.in' },
};

const EMPTY_FORM = { title: '', description: '', category: '', location: '', reporter_name: '', reporter_phone: '' };

// Sends the report to the server. The server asks first when the same problem is already reported nearby.
async function createReport(payload) {
  const token = getCitizenToken();
  const res = await fetch('/api/reports', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 409 && data.code === 'duplicate') return { duplicate: data.duplicate };
  if (!res.ok) throw new Error(data.error || `Could not submit the report (${res.status})`);
  return data;
}

export default function ReportProblem() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [geo, setGeo] = useState(null); // { latitude, longitude, accuracy, method }
  const [step, setStep] = useState('form'); // form | analyzing | result
  const [submitError, setSubmitError] = useState('');
  const [selectedPanchayatId, setSelectedPanchayatId] = useState('');
  const [analysisResult, setAnalysisResult] = useState(null);
  const [duplicateReport, setDuplicateReport] = useState(null);
  const [joining, setJoining] = useState(false);
  const panchayatManuallyChosen = useRef(false);
  const navigate = useNavigate();
  const { panchayats, loading: panchayatsLoading, error: panchayatsError, reload: reloadPanchayats } = usePanchayats();

  // Route to the panchayat that covers the pin, unless the reporter picked one themselves.
  useEffect(() => {
    if (!geo || panchayats.length === 0 || panchayatManuallyChosen.current) return;
    const routed = resolvePanchayat(panchayats, geo);
    if (routed) setSelectedPanchayatId(routed.panchayat.id);
  }, [geo, panchayats]);

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const routedInfo = geo && selectedPanchayatId
    ? (() => {
        const office = panchayats.find(p => p.id === selectedPanchayatId);
        const dist = distanceToOffice(office, geo);
        return office && dist != null ? { office, dist, covers: officeCovers(office, dist) } : null;
      })()
    : null;

  const findNearbyDuplicate = async () => {
    if (!geo) return null;
    try {
      const existing = await base44.entities.Report.filter(
        { category: form.category, status: { $in: ['pending', 'in_progress'] } },
        '-created_date',
        200,
      );
      const nearby = existing.filter(r => r.latitude != null && r.longitude != null && !r.is_duplicate &&
        haversineMeters(geo.latitude, geo.longitude, r.latitude, r.longitude) < 100);
      if (nearby.length > 0) {
        nearby.sort((a, b) => new Date(b.created_date) - new Date(a.created_date));
        return nearby[0];
      }
    } catch { /* duplicate check is best-effort */ }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    await proceedWithSubmission(null);
  };

  const proceedWithSubmission = async (knownDuplicate) => {
    setStep('analyzing');
    setDuplicateReport(null);
    setSubmitError('');

    try {
      let photoUrl = '';
      if (photoFile) {
        const stampedFile = await stampPhotoWithLocation(photoFile, geo);
        const { file_url } = await base44.integrations.Core.UploadFile({ file: stampedFile });
        photoUrl = file_url;
      }

      // 2. AI triage (sees the photo when one was uploaded).
      const analysis = await base44.integrations.Core.AnalyzeReport({
        category: form.category,
        title: form.title,
        description: form.description,
        photo_url: photoUrl,
      });

      if (analysis.photo_match === 'mismatch') {
        setSubmitError('The photo does not match the title and description. It seems to show something else. Upload a photo of the actual problem, or correct the title and description.');
        setStep('form');
        return;
      }

      const isDuplicate = false;
      const parentReportId = null;
      const duplicateCount = 0;

      const finalCategory = analysis.confirmed_category || form.category;
      const routing = DEPARTMENT_MAP[finalCategory] || DEPARTMENT_MAP.other;
      const trustScore = Math.max(0, Math.min(100, 50 + (Number(analysis.trust_adjustment) || 0)));

      // 3. Panchayat routing from the pin, or the reporter's explicit choice.
      const selectedPanchayat = panchayats.find(p => p.id === selectedPanchayatId);
      const routedOffice = selectedPanchayat || resolvePanchayat(panchayats, geo)?.panchayat || null;
      const panchayatName = routedOffice?.name || '';
      const panchayatEmail = routedOffice?.official_email || '';
      let routingNote = '';
      if (routedOffice) {
        const dist = distanceToOffice(routedOffice, geo);
        if (dist != null) routingNote = ` · ${formatDistance(dist)} from report${officeCovers(routedOffice, dist) ? '' : ' (outside office coverage)'}`;
      }
      const assignedOfficial = panchayatEmail || routing.official;

      // 4. Save the report.
      const payload = {
        ...form,
        category: finalCategory,
        photo_url: photoUrl,
        priority: analysis.priority || 'medium',
        ai_analysis: (analysis.precautions || []).join('\n'),
        ai_priority_reason: analysis.priority_reason || '',
        analysis_source: analysis.source || 'ai',
        status: 'pending',
        assigned_department: routing.dept,
        assigned_official: assignedOfficial,
        panchayat_name: panchayatName,
        panchayat_email: panchayatEmail,
        is_duplicate: isDuplicate,
        parent_report_id: parentReportId,
        duplicate_count: 0,
        trust_score: trustScore,
        confirmation_count: 0,
        resident_confirmed: false,
        escalation_level: 0,
        votes: 0,
        status_history: [`${new Date().toISOString()} — pending — system — Created & auto-routed to ${panchayatName || routing.dept}${routingNote}${isDuplicate ? ` (duplicate of ${parentReportId})` : ''}`],
        ...(geo ? { latitude: geo.latitude, longitude: geo.longitude, location_accuracy_m: geo.accuracy ?? null, location_method: geo.method } : {}),
      };
      const created = await createReport(payload);
      if (created.duplicate) {
        setDuplicateReport({ duplicate: created.duplicate, payload });
        setStep('form');
        return;
      }
      if (created.joined) {
        alert('Your report was added to the existing report. The panchayat can now contact you too.');
        navigate('/my-reports');
        return;
      }

      // 5. Alert the routed official for critical or high priority reports.
      if (analysis.priority === 'critical' || analysis.priority === 'high') {
        try {
          await base44.integrations.Core.SendEmail({
            to: assignedOfficial,
            from_name: 'ModernVillage Alert System',
            subject: `🚨 [ModernVillage] ${analysis.priority.toUpperCase()} Priority → ${panchayatName || routing.dept}: ${form.title}`,
            body: [
              `A new ${analysis.priority.toUpperCase()} priority report has been routed to ${panchayatName || routing.dept}.`,
              '',
              `Title: ${form.title}`,
              `Category: ${finalCategory}`,
              `Location: ${form.location || 'Not specified'}`,
              `Reporter: ${form.reporter_name || 'Anonymous'}`,
              `Phone: ${form.reporter_phone || 'N/A'}`,
              geo ? `GPS: ${geo.latitude.toFixed(5)}, ${geo.longitude.toFixed(5)} (${geo.method === 'gps' ? `±${geo.accuracy} m` : 'pin placed manually'})  https://www.google.com/maps?q=${geo.latitude},${geo.longitude}` : '',
              isDuplicate ? `Duplicate of report ${parentReportId} (cluster now ${duplicateCount} reports)` : '',
              `AI priority reason: ${analysis.priority_reason}`,
              `Trust score: ${trustScore}/100`,
              '',
              `Description: ${form.description || 'N/A'}`,
              '',
              'Please log in to the Panchayat Dashboard.',
            ].filter(line => line !== '').join('\n'),
          });
        } catch { /* best-effort */ }
      }

      setAnalysisResult({ ...analysis, routing, panchayatName, assignedOfficial, isDuplicate, parentReportId, duplicateCount, trustScore, finalCategory });
      setStep('result');
    } catch (err) {
      console.error(err);
      setSubmitError(`Could not submit the report: ${err.message || 'unknown error'}. Please try again.`);
      setStep('form');
    }
  };

  const citizen = getCitizen();
  if (!citizen) {
    return (
      <div className="min-h-screen bg-background pb-24 md:pb-6">
        <AppNav />
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <h1 className="mb-3 text-2xl font-bold">Verify your email first</h1>
          <p className="mb-6 text-sm text-muted-foreground">
            To stop fake reports, every report must come from a verified email. Your email and mobile number are attached to the report and cannot be changed afterwards.
          </p>
          <Link to="/citizen-login" state={{ from: '/report' }}>
            <Button className="bg-primary px-6 py-5 text-primary-foreground">Verify my email</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (step === 'result' && analysisResult) {
    return (
      <div className="min-h-screen bg-background pb-24 md:pb-6">
        <AppNav />
        <div className="mx-auto max-w-2xl px-4 py-10">
          <div className="mb-4 space-y-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm">
            <p className="text-base font-semibold text-green-800">
              ✅ Your report has been sent to {analysisResult.panchayatName || analysisResult.routing.dept}
            </p>
            {analysisResult.panchayatName && (
              <p className="text-green-700">🏛️ The panchayat official at {analysisResult.assignedOfficial} has been notified.</p>
            )}
            {analysisResult.isDuplicate && (
              <p className="text-orange-700">⚠️ A similar active report exists nearby. Yours is linked to report #{analysisResult.parentReportId?.slice(-6)} (cluster now {analysisResult.duplicateCount}).</p>
            )}
            <p className="text-blue-600">🔍 Trust score: {analysisResult.trustScore}/100</p>
            {geo && <div><DigiPinLink latitude={geo.latitude} longitude={geo.longitude} /></div>}
            <p className="text-xs text-muted-foreground">
              {analysisResult.source === 'ai'
                ? (analysisResult.photo_match === 'match' ? '🤖 Checked by AI: the photo matches the report' : analysisResult.photo_match === 'unclear' ? '🤖 Checked by AI: the photo is unclear, so the panchayat will review it' : analysisResult.photo_match === 'unchecked' ? '🤖 AI checked the written report, but could not look at the photo' : '🤖 Checked by AI')
                : `🧮 Checked by built-in rules, not AI. The report is still saved.${analysisResult.ai_error ? ` Reason: ${analysisResult.ai_error}` : ''}`}
            </p>
          </div>
          <PrecautionCard analysis={analysisResult} />
          <div className="mt-6 flex gap-3">
            <Link to="/" className="flex-1"><Button variant="outline" className="w-full">🏠 Back to Home</Button></Link>
            <Link to="/my-reports" className="flex-1"><Button className="w-full">View My Reports</Button></Link>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'analyzing') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-20 w-20 animate-pulse items-center justify-center rounded-full bg-primary/10">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Analyzing your report...</h2>
          <p className="text-muted-foreground">Checking the photo, priority and safety steps</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-6">
      <AppNav />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <Link to="/" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <h1 className="mb-2 text-3xl font-bold">Report a Problem</h1>
        <p className="mb-8 text-muted-foreground">ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ · समस्या रिपोर्ट करें</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Location */}
          <div className="space-y-2">
            <Label>Exact location *</Label>
            <LocationPicker
              value={geo}
              onChange={setGeo}
              onAddress={(addr) => setForm(f => (f.location ? f : { ...f, location: addr }))}
            />
            {!geo && <p className="text-xs font-medium text-orange-600">Set the location before submitting so the report reaches the right panchayat.</p>}
            {geo && geo.method === 'gps' && geo.accuracy > 100 && !geo.confirmed && (
              <p className="text-xs font-medium text-orange-600">Confirm the pin above before submitting.</p>
            )}
          </div>

          {/* Photo */}
          <div className="space-y-2">
            <Label>Photo of the problem</Label>
            <label className="block cursor-pointer">
              <div className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${photoPreview ? 'border-primary/40' : 'border-border hover:border-primary/40'}`}>
                {photoPreview ? (
                  <img src={photoPreview} alt="preview" className="mx-auto max-h-48 rounded-xl object-cover" />
                ) : (
                  <div className="space-y-2">
                    <Camera className="mx-auto h-10 w-10 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Tap to take a photo or upload</p>
                    <p className="text-xs text-muted-foreground">📸 ಫೋಟೋ ತೆಗೆಯಿರಿ</p>
                    <p className="text-[11px] text-primary/80">📍 Location and time are stamped on the photo. AI checks the photo against the report.</p>
                  </div>
                )}
              </div>
              <input type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-2">
              <Label>Category *</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })} options={CATEGORIES} placeholder="Select problem type" required />
            </div>

            <div className="space-y-2">
              <Label>Problem Title *</Label>
              <Input placeholder="e.g. Broken electric wire on main road" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea placeholder="Describe the problem in detail..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} />
            </div>

            <div className="space-y-2">
              <Label>Location description</Label>
              <Input placeholder="e.g. Near temple, Main road junction" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} />
            </div>

            <div className="space-y-2">
              <Label>Gram Panchayat *</Label>
              <Select
                value={selectedPanchayatId}
                onValueChange={(v) => { panchayatManuallyChosen.current = true; setSelectedPanchayatId(v); }}
                options={panchayats.map(p => ({ value: p.id, label: p.name }))}
                placeholder={panchayatsLoading ? 'Loading...' : 'Select your panchayat'}
                required
              />
              <PanchayatStatus loading={panchayatsLoading} error={panchayatsError} count={panchayats.length} onRetry={reloadPanchayats} />
              <p className="text-xs text-muted-foreground">
                {routedInfo
                  ? `${routedInfo.covers ? 'The pin is inside this panchayat\'s area' : 'The pin is outside this panchayat\'s area, so check the choice'} (${formatDistance(routedInfo.dist)} from the office)${panchayatManuallyChosen.current ? '. Chosen by you.' : '. Chosen from the pin.'}`
                  : 'Chosen automatically from the pin. You can change it.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Your Name</Label>
                <Input placeholder="Name" value={form.reporter_name} onChange={e => setForm({ ...form, reporter_name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Your phone (fixed for your account)</Label>
                <Input value={citizen.phone_masked || ''} disabled />
              </div>
            </div>
          </div>

          {submitError && <p className="text-sm text-red-600">{submitError}</p>}

          <Button
            type="submit"
            disabled={!form.title || !form.category || !selectedPanchayatId || !geo || (geo.method === 'gps' && geo.accuracy > 100 && !geo.confirmed)}
            className="w-full rounded-xl bg-primary py-6 text-lg font-semibold text-primary-foreground"
          >
            <Upload className="mr-2 h-5 w-5" /> Submit Report
          </Button>
        </form>

        {duplicateReport && (
          <DuplicateJoinModal
            duplicate={duplicateReport.duplicate}
            busy={joining}
            onJoin={async () => {
              setJoining(true);
              try {
                const res = await createReport({ ...duplicateReport.payload, confirm_join: true });
                setDuplicateReport(null);
                if (res.joined) {
                  alert('Your report was added to the existing report. The panchayat can now contact you too.');
                  navigate('/my-reports');
                }
              } catch (err) {
                setSubmitError(err.message);
                setDuplicateReport(null);
              } finally { setJoining(false); }
            }}
            onCancel={() => setDuplicateReport(null)}
          />
        )}
      </div>
    </div>
  );
}
