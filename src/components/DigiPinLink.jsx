import { MapPin, ExternalLink } from 'lucide-react';
import { getDigiPin, googleMapsUrl } from '@/lib/digipin';

// DIGIPIN code for a point. Clicking it opens that exact spot in Google Maps.
export default function DigiPinLink({ latitude, longitude, className = '' }) {
  if (latitude == null || longitude == null) return null;
  let code = '';
  try { code = getDigiPin(latitude, longitude); } catch { return null; }
  return (
    <a
      href={googleMapsUrl(latitude, longitude)}
      target="_blank"
      rel="noopener noreferrer"
      title="Open this exact location on Google Maps"
      className={`inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/5 px-2 py-0.5 font-mono text-xs font-semibold text-primary hover:bg-primary/10 ${className}`}
    >
      <MapPin className="h-3 w-3" /> DIGIPIN {code} <ExternalLink className="h-3 w-3" />
    </a>
  );
}
