import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, MapPin, Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { timeAgo } from '@/lib/dateUtils';

const CAT_ICONS = { electrical: '⚡', roads: '🛣️', water: '💧', sanitation: '🧹', public_property: '🏛️', other: '📋' };
const STATUS_LABELS = { pending: 'Pending', in_progress: 'In Progress', resolved: 'Resolved' };

export default function DuplicateReportModal({ report, onView, onSubmitAnyway, onClose }) {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      >
        <motion.div
          initial={{ scale: 0.95, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 10 }}
          className="w-full max-w-md overflow-hidden rounded-2xl bg-card shadow-2xl"
        >
          <div className="flex items-start gap-3 border-b border-orange-200 bg-orange-50 px-5 py-4">
            <AlertTriangle className="mt-0.5 h-6 w-6 flex-shrink-0 text-orange-600" />
            <div className="flex-1">
              <h3 className="font-semibold text-orange-800">Already Reported Nearby</h3>
              <p className="mt-0.5 text-sm text-orange-700">
                This issue has already been reported at this location. You can view and upvote the existing report instead of submitting again.
              </p>
            </div>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground" aria-label="Close"><X className="h-5 w-5" /></button>
          </div>

          <div className="p-5">
            <div className="flex items-start gap-3">
              {report.photo_url && <img src={report.photo_url} alt="" className="h-16 w-16 flex-shrink-0 rounded-xl object-cover" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{CAT_ICONS[report.category] || '📋'}</span>
                  <h4 className="truncate font-semibold">{report.title}</h4>
                </div>
                {report.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{report.description}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  {report.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{report.location}</span>}
                  <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{timeAgo(report.created_date)}</span>
                  <span className="rounded-full bg-muted px-2 py-0.5">{STATUS_LABELS[report.status] || report.status}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={onView}>View Existing Report</Button>
              <Button className="flex-1" onClick={onSubmitAnyway}>Submit Anyway</Button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
