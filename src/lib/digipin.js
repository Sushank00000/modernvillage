// DIGIPIN encoder: India Post's Digital Postal Index Number.
// Converts latitude/longitude into a 10-character code for roughly a 4m x 4m cell.
// Spec: github.com/INDIAPOST-gov/digipin

const DIGIPIN_GRID = [
  ['F', 'C', '9', '8'],
  ['J', '3', '2', '7'],
  ['K', '4', '5', '6'],
  ['L', 'M', 'P', 'T'],
];

const BOUNDS = { minLat: 2.5, maxLat: 38.5, minLon: 63.5, maxLon: 99.5 };

export function getDigiPin(lat, lon) {
  if (lat < BOUNDS.minLat || lat > BOUNDS.maxLat) throw new Error('Latitude out of DIGIPIN range');
  if (lon < BOUNDS.minLon || lon > BOUNDS.maxLon) throw new Error('Longitude out of DIGIPIN range');

  let minLat = BOUNDS.minLat, maxLat = BOUNDS.maxLat;
  let minLon = BOUNDS.minLon, maxLon = BOUNDS.maxLon;
  let digiPin = '';

  for (let level = 1; level <= 10; level++) {
    const latDiv = (maxLat - minLat) / 4;
    const lonDiv = (maxLon - minLon) / 4;
    let row = 3 - Math.floor((lat - minLat) / latDiv);
    let col = Math.floor((lon - minLon) / lonDiv);
    row = Math.max(0, Math.min(row, 3));
    col = Math.max(0, Math.min(col, 3));
    digiPin += DIGIPIN_GRID[row][col];
    maxLat = minLat + latDiv * (4 - row);
    minLat = minLat + latDiv * (3 - row);
    minLon = minLon + lonDiv * col;
    maxLon = minLon + lonDiv;
  }
  // Official display format: three groups of characters, e.g. 39J-49L-L8T4
  return `${digiPin.slice(0, 3)}-${digiPin.slice(3, 6)}-${digiPin.slice(6, 10)}`;
}

export function googleMapsUrl(lat, lon) {
  return `https://www.google.com/maps?q=${lat},${lon}`;
}
