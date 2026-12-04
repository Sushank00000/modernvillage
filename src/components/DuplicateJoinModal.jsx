import { AlertTriangle, MapPin, Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { timeAgo } from '@/lib/dateUtils';

// Shown when the same problem is already reported at the same place.
// The person chooses: add their report to the existing one, or cancel.
export default function DuplicateJoinModal({ duplicate, busy, onJoin, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-card shadow-2xl">
        <div className="flex items-start gap-3 border-b border-orange-200 bg-orange-50 px-5 py-4">
          <AlertTriangle className="mt-0.5 h-6 w-6 flex-shrink-0 text-orange-600" />
          <div className="flex-1">
            <h3 className="font-semibold text-orange-800">Already reported here</h3>
            <p className="mt-0.5 text-sm text-orange-700">
              The same problem is already reported at this place. Is this the same problem?
            </p>
          </div>
          <button onClick={onCancel} className="text-muted-foreground hover:text-foreground" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>

        <div className="p-5">
          <div className="flex items-start gap-3">
            {duplicate.photo_url && <img src={duplicate.photo_url} alt="" className="h-16 w-16 flex-shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1">
              <h4 className="truncate font-semibold">{duplicate.title}</h4>
              {duplicate.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{duplicate.description}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {duplicate.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{duplicate.location}</span>}
                <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{timeAgo(duplicate.created_date)}</span>
                <span className="rounded-full bg-muted px-2 py-0.5">{duplicate.reporter_count} {duplicate.reporter_count === 1 ? 'person' : 'people'} reported</span>
              </div>
            </div>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            If you choose <b>Yes</b>, your name and phone number are added to this report, so the panchayat can contact you too. No new report is created.
          </p>

          <div className="mt-5 flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onCancel} disabled={busy}>No, cancel</Button>
            <Button className="flex-1 bg-primary text-primary-foreground" onClick={onJoin} disabled={busy}>Yes, add my report</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
