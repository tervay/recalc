import { cn } from 'cn';
import Moon from '~icons/lucide/moon';
import Sun from '~icons/lucide/sun';

import { Button } from '~/components/ui/button';
import { useTheme } from '~/hooks/useTheme';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={cn('relative', className)}
      aria-label={
        theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
      }
      onClick={toggleTheme}
    >
      <Sun className="size-5 scale-100 rotate-0 motion-safe:transition-[scale,rotate] dark:scale-0 dark:-rotate-90" />
      <Moon className="absolute size-5 scale-0 rotate-90 motion-safe:transition-[scale,rotate] dark:scale-100 dark:rotate-0" />
    </Button>
  );
}
