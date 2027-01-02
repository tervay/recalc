import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
import { type ReactNode, useEffect } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';

import '~/app.css';
import motorIcon from '~/assets/motor.svg';
import { AppSidebar } from '~/components/recalc/appSidebar';
import { ErrorDisplay } from '~/components/recalc/errorDisplay';
import Nav from '~/components/recalc/nav';
import { Starfield } from '~/components/recalc/starfield';
import { SidebarInset, SidebarProvider } from '~/components/ui/sidebar';
import { Warning } from '~/components/ui/warning';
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
    href: 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400..700&display=swap',
  },
];

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content={THEME_COLORS.light} />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <AnalyticsScript />
        <Meta />
        <Links />
      </head>
      <body>
        <Starfield />
        <SidebarProvider defaultOpen={false}>
          <AppSidebar />
          <SidebarInset className="starry:bg-transparent">
            <Nav />
            <div
              className="group/page mx-auto w-[min(100%-2rem,96rem)]"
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
