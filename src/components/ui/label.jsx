import { cn } from '@/lib/utils';

export function Label({ className, ...props }) {
  return <label className={cn('block text-sm font-medium leading-none', className)} {...props} />;
}
