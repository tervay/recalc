import { Link } from 'react-router';

import { LanguageToggle } from '~/components/recalc/languageToggle';
import Logo from '~/components/recalc/logo';
import { ThemeToggle } from '~/components/recalc/themeToggle';
import { SidebarTrigger } from '~/components/ui/sidebar';

const NAV_BUTTON =
  'text-nav-foreground hover:bg-nav-foreground/10 hover:text-nav-foreground dark:hover:bg-nav-foreground/10';

export default function Nav() {
  return (
    <nav className="w-full bg-nav py-4">
      <div className="flex items-center justify-between px-4">
        <div className="flex flex-1 items-center gap-2">
          <SidebarTrigger className={NAV_BUTTON} />
        </div>
        <Link to="/" className="group flex items-center justify-center">
          <Logo color="white" />
        </Link>
        <div className="flex flex-1 items-center justify-end gap-1">
          <LanguageToggle className={NAV_BUTTON} />
          <ThemeToggle className={NAV_BUTTON} />
        </div>
      </div>
    </nav>
  );
}
