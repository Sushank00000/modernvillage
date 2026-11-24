// Panchayat routing helpers, shared by the report form and the panchayat dashboard.

export function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

const hasCoords = (lat, lng) => lat != null && lng != null;

// Distance from a report's GPS point to a panchayat office, or null when either is missing.
export function distanceToOffice(office, coords) {
  if (!coords || !office || !hasCoords(coords.latitude, coords.longitude) || !hasCoords(office.latitude, office.longitude)) return null;
  return haversineMeters(coords.latitude, coords.longitude, office.latitude, office.longitude);
}

// Does the office's coverage radius contain a report at that distance?
export function officeCovers(office, distanceMeters) {
  if (distanceMeters == null || !office) return null;
  return distanceMeters <= (office.radius_meters || 5000);
}

// Pick the panchayat for a report. Prefers the nearest office whose own coverage radius
// contains the point; falls back to the nearest office overall.
export function resolvePanchayat(panchayats = [], coords) {
  if (!coords || !hasCoords(coords.latitude, coords.longitude)) return null;

  let coveredOffice = null;
  let coveredDistance = Infinity;
  let nearestOffice = null;
  let nearestDistance = Infinity;

  for (const p of panchayats) {
    const dist = distanceToOffice(p, coords);
    if (dist == null) continue;
    if (dist < nearestDistance) { nearestOffice = p; nearestDistance = dist; }
    if (officeCovers(p, dist) && dist < coveredDistance) { coveredOffice = p; coveredDistance = dist; }
  }

  if (coveredOffice) return { panchayat: coveredOffice, distanceMeters: coveredDistance, withinCoverage: true };
  if (nearestOffice) return { panchayat: nearestOffice, distanceMeters: nearestDistance, withinCoverage: false };
  return null;
}
