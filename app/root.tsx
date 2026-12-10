import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
import { useEffect } from 'react';
import {
  Links,
  Meta,
  Outlet,
  ScrollRestoration,
  Scripts,
  useRevalidator,
} from 'react-router';

import '~/app.css';
import motorIcon from '~/assets/motor.svg';
import { AppSidebar } from '~/components/recalc/appSidebar';
import { ErrorDisplay } from '~/components/recalc/errorDisplay';
import Nav from '~/components/recalc/nav';
import { SidebarInset, SidebarProvider } from '~/components/ui/sidebar';
import { Warning } from '~/components/ui/warning';
import { DEFAULT_LOCALE } from '~/i18n/locale';
import { applyLocalePreference } from '~/i18n/store';
import { THEME_COLORS, themeInitScript } from '~/lib/theme';

import type { Route } from '.react-router/types/app/+types/root';

function AnalyticsScript() {
  useEffect(() => {
    void import('~/lib/analytics').then(({ initAnalytics }) => {
      initAnalytics();
    });
  }, []);

  return null;
}

/**
 * Re-apply a saved language choice after hydration. The prerendered HTML is
 * always in the default locale, so this must run as an effect rather than at
 * render time to keep hydration identical. A changed locale also revalidates
 * the route so its `meta()` title/description are recomputed in that language
 * (the prerendered head is Chinese until then).
 */
function LocalePreference() {
  const revalidator = useRevalidator();

  useEffect(() => {
    if (applyLocalePreference()) {
      void revalidator.revalidate();
    }
  }, [revalidator]);

  return null;
}

export const links: Route.LinksFunction = () => [
  { rel: 'icon', type: 'image/svg+xml', href: motorIcon },
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  {
    rel: 'preconnect',
    href: 'https://fonts.gstatic.com',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap',
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={DEFAULT_LOCALE} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content={THEME_COLORS.light} />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <AnalyticsScript />
        <LocalePreference />
        <Meta />
        <Links />
      </head>
      <body>
        <SidebarProvider defaultOpen={false}>
          <AppSidebar />
          <SidebarInset>
            <Nav />
            <div
              className="mx-auto w-[min(100%-2rem,96rem)]"
              data-testid="entrypoint"
            >
              {children}
              <footer className="mt-16 border-t py-8">
                <Warning />
              </footer>
            </div>
          </SidebarInset>
          <ScrollRestoration />
          <Scripts />
        </SidebarProvider>
      </body>
    </html>
  );
}

export default function App() {
  return (
    <NuqsAdapter>
      <Outlet />
    </NuqsAdapter>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <ErrorDisplay error={error} />;
}
