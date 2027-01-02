import { cn } from 'cn';
import type { ReactNode } from 'react';

export default function IOLine({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-row flex-wrap gap-x-4 gap-y-3 *:flex-1 md:flex-nowrap',
        className,
      )}
    >
      {children}
    </div>
  );
}
