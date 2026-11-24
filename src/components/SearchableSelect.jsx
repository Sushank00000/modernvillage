import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// A dropdown with a search box. Type part of the name to narrow the list.
// Keyboard: Arrow keys move, Enter chooses, Escape closes.
export default function SearchableSelect({ value, onChange, options = [], placeholder = 'Select…', disabled = false, className }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);
  const selected = options.find(o => o.value === value);
  const term = query.trim().toLowerCase();
  const shown = term ? options.filter(o => o.label.toLowerCase().includes(term)) : options;

  useEffect(() => {
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) { setOpen(false); setQuery(''); }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const choose = (opt) => {
    onChange(opt.value);
    setOpen(false);
    setQuery('');
  };

  const onKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) { setOpen(true); e.preventDefault(); return; }
    if (e.key === 'ArrowDown') { setActive(a => Math.min(a + 1, shown.length - 1)); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { setActive(a => Math.max(a - 1, 0)); e.preventDefault(); }
    else if (e.key === 'Enter') { if (shown[active]) { choose(shown[active]); e.preventDefault(); } }
    else if (e.key === 'Escape') { setOpen(false); setQuery(''); }
  };

  return (
    <div ref={boxRef} className={cn('relative', className)}>
      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          disabled={disabled}
          placeholder={placeholder}
          value={open ? query : (selected ? selected.label : '')}
          onFocus={() => { setOpen(true); setActive(0); }}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
          onKeyDown={onKeyDown}
          className="flex h-10 w-full rounded-md border border-input bg-background py-2 pl-3 pr-9 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
        />
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          onClick={() => setOpen(o => !o)}
        />
      </div>

      {open && !disabled && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-md border border-border bg-card shadow-xl">
          <div className="border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
            {shown.length} of {options.length} panchayats {term ? `matching “${query.trim()}”` : ''}
          </div>
          <ul role="listbox" className="max-h-64 overflow-y-auto py-1">
            {shown.length === 0 && (
              <li className="px-3 py-2 text-sm text-muted-foreground">No panchayat matches. Try a different spelling.</li>
            )}
            {shown.map((o, i) => (
              <li
                key={o.value}
                role="option"
                aria-selected={o.value === value}
                onMouseDown={(e) => { e.preventDefault(); choose(o); }}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  'cursor-pointer px-3 py-2 text-sm',
                  i === active ? 'bg-primary/10 text-primary' : 'hover:bg-muted',
                  o.value === value && 'font-semibold',
                )}
              >
                {o.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
