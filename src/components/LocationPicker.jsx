import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Loader2, LocateFixed } from 'lucide-react';
import { Button } from '@/components/ui/button';
import DigiPinLink from '@/components/DigiPinLink';
import { googleMapsUrl } from '@/lib/digipin';

const UDUPI = [13.3409, 74.7421];
const GOOD_ACCURACY_M = 30;   // accept immediately at or below this
const OK_ACCURACY_M = 100;    // usable, but the user should check the pin
const WATCH_MS = 20000;       // keep refining the GPS fix for up to 20 s

const pinIcon = L.divIcon({
  className: '',
  html: '<div style="width:22px;height:22px;background:#15803d;border:3px solid #fff;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function ClickToPlace({ onPick }) {
  useMapEvents({ click(e) { onPick(e.latlng.lat, e.latlng.lng); } });
  return null;
}

// Moves the map to the pin when a new GPS fix arrives (tick changes), not on every drag.
function FocusOnFix({ lat, lng, tick }) {
  const map = useMap();
  useEffect(() => {
    if (lat != null && tick > 0) map.setView([lat, lng], 17);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);
  return null;
}

async function addressFor(lat, lng) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=18&lat=${lat}&lon=${lng}`, {
      headers: { 'Accept-Language': 'en' },
    });
    const j = await r.json();
    return j.display_name || '';
  } catch {
    return '';
  }
}

/**
 * value: { latitude, longitude, accuracy, method: 'gps' | 'manual' } or null
 * onChange(value): called with the new pin
 * onAddress(text): called with a human-readable address for the pin (optional)
 */
export default function LocationPicker({ value, onChange, onAddress }) {
  const [status, setStatus] = useState('idle'); // idle | locating | done | error
  const [message, setMessage] = useState('');
  const [tick, setTick] = useState(0);
  const watchId = useRef(null);
  const timer = useRef(null);
  const best = useRef(null);

  const stopWatch = () => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    clearTimeout(timer.current);
    watchId.current = null;
  };

  useEffect(() => stopWatch, []);

  const lookupAddress = async (lat, lng) => {
    if (!onAddress) return;
    const text = await addressFor(lat, lng);
    if (text) onAddress(text);
  };

  const finish = (text, fix) => {
    stopWatch();
    setStatus('done');
    setMessage(text);
    if (fix) lookupAddress(fix.latitude, fix.longitude);
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setStatus('error');
      setMessage('This browser has no location support. Tap the map to place the pin.');
      return;
    }
    stopWatch();
    best.current = null;
    setStatus('locating');
    setMessage('Getting your position. Hold still for a few seconds.');

    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        // Keep the most accurate reading seen so far.
        if (!best.current || accuracy < best.current.accuracy) {
          best.current = { latitude, longitude, accuracy };
          onChange({ latitude, longitude, accuracy: Math.round(accuracy), method: 'gps' });
          setTick(t => t + 1);
        }
        if (accuracy <= GOOD_ACCURACY_M) {
          finish(`Accurate fix obtained (±${Math.round(accuracy)} m).`, best.current);
        }
      },
      (err) => {
        stopWatch();
        setStatus('error');
        setMessage(err.code === 1
          ? 'Location permission was denied. Allow it in the browser (lock icon in the address bar), or tap the map.'
          : 'Could not get your position. Tap the map to place the pin.');
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
    );

    timer.current = setTimeout(() => {
      if (!best.current) {
        stopWatch();
        setStatus('error');
        setMessage('No GPS fix yet. Tap the map to place the pin.');
        return;
      }
      const acc = Math.round(best.current.accuracy);
      finish(
        acc <= OK_ACCURACY_M
          ? `Best available fix (±${acc} m). Drag the pin if it is not exactly where you are.`
          : `This reading is rough (±${acc} m). Drag the pin to the exact spot, or report from a phone outdoors. Laptops use Wi-Fi location, which can be off by hundreds of metres.`,
        best.current,
      );
    }, WATCH_MS);
  };

  // A rough GPS reading (common on laptops, which use Wi-Fi) needs the user to confirm the pin.
  const needsConfirm = value && value.method === 'gps' && value.accuracy > OK_ACCURACY_M && !value.confirmed;
  const confirmPin = () => onChange({ ...value, confirmed: true });

  const pick = (lat, lng) => {
    onChange({ latitude: lat, longitude: lng, accuracy: null, method: 'manual', confirmed: true });
    setStatus('done');
    setMessage('Pin placed manually.');
    lookupAddress(lat, lng);
  };

  const center = value ? [value.latitude, value.longitude] : UDUPI;
  const acc = value?.accuracy;
  const accClass = value?.method !== 'gps' || acc == null
    ? 'text-muted-foreground'
    : acc <= GOOD_ACCURACY_M ? 'text-green-700' : acc <= OK_ACCURACY_M ? 'text-amber-700' : 'text-red-600';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={locate} disabled={status === 'locating'} className="gap-2">
          {status === 'locating' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
          {status === 'locating' ? 'Locating...' : 'Use my GPS location'}
        </Button>
        {value && (
          <span className={`text-xs font-medium ${accClass}`}>
            {value.method === 'manual' ? '📌 Pin placed manually' : `📍 GPS accuracy ±${acc} m`}
          </span>
        )}
      </div>
      {message && <p className="text-xs text-muted-foreground">{message}</p>}
      {needsConfirm && (
        <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <p>
            This is a rough estimate (±{value.accuracy} m). Laptops estimate position from nearby Wi-Fi networks, so it can show the building that owns the network, not where you are. Drag the green pin to the exact spot on the map, or report from a phone with GPS.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={confirmPin}>
            The pin is at the problem location
          </Button>
        </div>
      )}
      {value && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <DigiPinLink latitude={value.latitude} longitude={value.longitude} />
          <a href={googleMapsUrl(value.latitude, value.longitude)} target="_blank" rel="noopener noreferrer" className="text-primary underline">
            Check this pin on Google Maps
          </a>
        </div>
      )}

      <div className="h-64 overflow-hidden rounded-xl border border-border">
        <MapContainer center={center} zoom={value ? 16 : 13} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToPlace onPick={pick} />
          <FocusOnFix lat={value?.latitude} lng={value?.longitude} tick={tick} />
          {value && (
            <Marker
              position={center}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend(e) {
                  const ll = e.target.getLatLng();
                  pick(ll.lat, ll.lng);
                },
              }}
            />
          )}
        </MapContainer>
      </div>
      <p className="text-xs text-muted-foreground">
        Tap the map or drag the green pin to correct the location. The report is sent to the panchayat that covers this point.
      </p>
    </div>
  );
}
