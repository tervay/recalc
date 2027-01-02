import { cn } from 'cn';
import type { ComponentProps } from 'react';

/**
 * Wraps calculated output. While `updating`, the last result stays on screen
 * but dims, so it cannot pass for the answer to the new inputs. The short delay
 * keeps quick calculations from flickering on every keystroke.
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
        'transition-opacity duration-150',
        updating && 'opacity-50 delay-100',
        className,
      )}
      {...props}
    />
  );
}
