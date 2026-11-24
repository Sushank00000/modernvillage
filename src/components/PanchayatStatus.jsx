import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Shown under the panchayat dropdown when the list is loading, empty, or failed.
export default function PanchayatStatus({ loading, error, count, onRetry }) {
  if (loading) {
    return <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Loading panchayats...</p>;
  }
  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-red-600">
        <span>Could not load panchayats: {error}. Is the server running (npm run dev)?</span>
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>Retry</Button>
      </div>
    );
  }
  if (count === 0) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-orange-600">
        <span>No panchayats in the database. Run npm run db:check to confirm the connection.</span>
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>Retry</Button>
      </div>
    );
  }
  return null;
}
