import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// Native <select> wrapper with the same value / onValueChange contract as before.
export function Select({ value, onValueChange, options = [], placeholder, required, disabled, className }) {
  return (
    <div className={cn('relative', className)}>
      <select
        value={value ?? ''}
        required={required}
        disabled={disabled}
        onChange={(e) => onValueChange?.(e.target.value)}
        className="flex h-10 w-full appearance-none rounded-md border border-input bg-background py-2 pl-3 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
      >
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}
