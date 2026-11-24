// Stamps GPS coordinates, DIGIPIN and a timestamp onto an image and returns a new File.
// The location is burned into the pixels so officials can verify it even if metadata is stripped.

import { getDigiPin } from '@/lib/digipin';

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

export async function stampPhotoWithLocation(file, coords) {
  if (!coords || !file) return file;
  try {
    const img = await loadImage(file);
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const ts = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    const lat = coords.latitude.toFixed(6);
    const lon = coords.longitude.toFixed(6);
    let digiPin = '';
    try { digiPin = getDigiPin(coords.latitude, coords.longitude); } catch { /* outside India bounds */ }
    const lines = [
      digiPin ? `DIGIPIN: ${digiPin}` : '',
      `📍 ${lat}, ${lon}`,
      `🕒 ${ts}`,
      'ModernVillage Verified Location',
    ].filter(Boolean);

    const fontSize = Math.max(14, Math.round(img.width * 0.028));
    ctx.font = `600 ${fontSize}px Inter, Arial, sans-serif`;
    const padding = Math.round(fontSize * 0.6);
    const lineHeight = Math.round(fontSize * 1.35);
    const barHeight = lineHeight * lines.length + padding * 2;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, img.height - barHeight, img.width, barHeight);

    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'top';
    lines.forEach((line, i) => {
      ctx.fillText(line, padding, img.height - barHeight + padding + i * lineHeight);
    });

    return await new Promise((resolve) => {
      canvas.toBlob((blob) => {
        const name = file.name.replace(/\.(jpe?g|png|webp)$/i, '') + '_verified.jpg';
        resolve(new File([blob], name, { type: 'image/jpeg' }));
      }, 'image/jpeg', 0.92);
    });
  } catch {
    return file;
  }
}
