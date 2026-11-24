import { useEffect, useState } from 'react';
import { X, ExternalLink, ZoomIn, ZoomOut } from 'lucide-react';

// A photo that opens full-screen when clicked. Use the zoom buttons, press Esc, or click outside to close.
export default function ImageZoom({ src, alt = '', className = '' }) {
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const stop = (e) => e.stopPropagation();

  return (
    <>
      <img
        src={src}
        alt={alt}
        title="Click to enlarge"
        onClick={(e) => { stop(e); setZoom(1); setOpen(true); }}
        className={`cursor-zoom-in ${className}`}
      />
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setOpen(false)}
        >
          <div className="absolute right-4 top-4 flex gap-2" onClick={stop}>
            <button onClick={() => setZoom(z => Math.max(1, +(z - 0.5).toFixed(1)))} className="rounded-full bg-white/90 p-2" aria-label="Zoom out" title="Zoom out">
              <ZoomOut className="h-5 w-5" />
            </button>
            <button onClick={() => setZoom(z => Math.min(4, +(z + 0.5).toFixed(1)))} className="rounded-full bg-white/90 p-2" aria-label="Zoom in" title="Zoom in">
              <ZoomIn className="h-5 w-5" />
            </button>
            <a href={src} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/90 p-2" aria-label="Open original" title="Open original">
              <ExternalLink className="h-5 w-5" />
            </a>
            <button onClick={() => setOpen(false)} className="rounded-full bg-white/90 p-2" aria-label="Close" title="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="max-h-full max-w-full overflow-auto" onClick={stop}>
            <img
              src={src}
              alt={alt}
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }}
              className="max-h-[85vh] max-w-[95vw] rounded-lg object-contain transition-transform"
            />
          </div>
          <p className="absolute bottom-4 left-0 right-0 text-center text-xs text-white/70">
            Zoom {Math.round(zoom * 100)}% · press Esc or click outside to close
          </p>
        </div>
      )}
    </>
  );
}
