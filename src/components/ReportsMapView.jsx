import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const PRIORITY_COLORS = { critical: '#ef4444', high: '#f97316', medium: '#eab308', low: '#22c55e' };
const CAT_ICONS = { electrical: '⚡', roads: '🛣️', water: '💧', sanitation: '🧹', public_property: '🏛️', other: '📋' };
const UDUPI_CENTER = [13.3409, 74.7421];

// Colored pin drawn with CSS, so no external marker images are needed.
function pinIcon(priority) {
  const color = PRIORITY_COLORS[priority] || '#6b7280';
  return L.divIcon({
    className: '',
    html: `<div style="background:${color};width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -30],
  });
}

export default function ReportsMapView({ reports }) {
  const located = reports.filter(r => r.latitude != null && r.longitude != null);
  const center = located.length ? [located[0].latitude, located[0].longitude] : UDUPI_CENTER;

  if (located.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
        No reports with GPS locations yet.
      </div>
    );
  }

  return (
    <div className="h-[460px] overflow-hidden rounded-2xl border border-border">
      <MapContainer center={center} zoom={14} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {located.map(r => (
          <Marker key={r.id} position={[r.latitude, r.longitude]} icon={pinIcon(r.priority)}>
            <Popup>
              <div className="text-sm">
                <p className="font-semibold">{CAT_ICONS[r.category] || '📋'} {r.title}</p>
                <p className="text-xs">Priority: {r.priority} · Status: {r.status?.replace('_', ' ')}</p>
                {r.location && <p className="text-xs">📍 {r.location}</p>}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
