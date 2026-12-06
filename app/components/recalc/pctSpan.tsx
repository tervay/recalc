import { cn } from 'cn';

interface PctSpanProps {
  pct: number;
  decimals?: number;
}

export default function PctSpan({ pct, decimals = 1 }: PctSpanProps) {
  return (
    <span
      className={cn(
        'ml-1.5 text-xs',
        pct < 0
          ? 'text-green-700 dark:text-green-400'
          : 'text-red-600 dark:text-red-400',
      )}
    >
      {pct > 0 ? '+' : ''}
      {pct.toFixed(decimals)}%
    </span>
  );
}
