import { cn } from 'cn';
import Cat from '~icons/lucide/cat';
import Moon from '~icons/lucide/moon';
import Sparkles from '~icons/lucide/sparkles';
import Sun from '~icons/lucide/sun';

import { buttonVariants } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { useTheme } from '~/hooks/useTheme';
import { type Theme, zThemeSchema } from '~/lib/theme';

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'starry', label: 'Starry', Icon: Sparkles },
  { value: 'catppuccin', label: 'Catppuccin', Icon: Cat },
] satisfies { value: Theme; label: string; Icon: typeof Sun }[];

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const CurrentIcon =
    THEME_OPTIONS.find((option) => option.value === theme)?.Icon ?? Sun;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Change theme"
        className={cn(
          buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
          className,
        )}
      >
        <CurrentIcon className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(value) => {
            const parsed = zThemeSchema.safeParse(value);
            if (parsed.success) setTheme(parsed.data);
          }}
        >
          {THEME_OPTIONS.map(({ value, label, Icon }) => (
            // Base UI keeps radio menus open by default; a theme pick is final.
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              <Icon />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
