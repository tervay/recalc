import { cn } from 'cn';
import type { ComponentProps } from 'react';

/**
 * Wraps calculated output. While `updating`, the last result stays on screen
 * but dims, so it cannot pass for the answer to the new inputs. The short delay
 * keeps quick calculations from flickering on every keystroke.
 *
 * It also dims while any input on the page holds a value it rejected, since the
 * result then belongs to that input's last valid value.
 */
export function Results({
  updating = false,
  className,
  ...props
}: ComponentProps<'div'> & { updating?: boolean }) {
  return (
    <div
      aria-busy={updating}
      className={cn(
        'transition-opacity duration-150 group-has-data-rejected/page:opacity-50',
        updating && 'opacity-50 delay-100',
        className,
      )}
      {...props}
    />
  );
}

/** Explains dimmed results. Hidden unless an input on the page is rejected. */
export function StaleResultsNotice() {
  return (
    <output className="hidden text-sm text-destructive group-has-data-rejected/page:block">
      Fix the highlighted input. These results use its last valid value.
    </output>
  );
}
