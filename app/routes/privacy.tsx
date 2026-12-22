import BarChart3 from '~icons/lucide/bar-chart-3';
import Cookie from '~icons/lucide/cookie';
import ExternalLink from '~icons/lucide/external-link';
import FileText from '~icons/lucide/file-text';
import Mail from '~icons/lucide/mail';
import Shield from '~icons/lucide/shield';

import { buildJsonLd, buildWebPage } from '~/lib/jsonld';
import { buildMeta, pageUrl } from '~/lib/seo';

import type { Route } from '.react-router/types/app/routes/+types/privacy';

const PRIVACY_PATH = '/privacy';
const PRIVACY_TITLE = 'Privacy Policy | ReCalc';
const PRIVACY_DESCRIPTION = 'Privacy Policy for ReCalc.';

export function meta(_: Route.MetaArgs) {
  return [
    ...buildMeta({
      path: PRIVACY_PATH,
      title: PRIVACY_TITLE,
      description: PRIVACY_DESCRIPTION,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(PRIVACY_PATH),
          name: PRIVACY_TITLE,
          description: PRIVACY_DESCRIPTION,
          breadcrumbLabel: 'Privacy Policy',
        }),
      ),
    },
  ];
}

export default function Privacy() {
  return (
    <div className="bg-linear-to-b from-background to-muted/20">
      <div className="mx-auto max-w-5xl px-4 py-8">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mb-4 flex items-center justify-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2">
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-balance">
              ReCalc Privacy Policy
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Last updated: December 5, 2026
          </p>
        </div>

        {/* Main Content */}
        <div className="space-y-4">
          {/* Information We Collect */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">Information We Collect</h2>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4">
                <div className="mb-2 flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  <h3 className="text-lg font-semibold">
                    1. Analytics (self-hosted)
                  </h3>
                </div>
                <div className="space-y-2 leading-relaxed text-muted-foreground">
                  <p>
                    We run our own cookieless analytics on Cloudflare. It stores
                    nothing on your device. For each page view we record the
                    page path (never the query string or your calculator
                    inputs), the referring website, UTM campaign tags,
                    approximate location (country, region, and city derived by
                    Cloudflare), browser and operating system names with major
                    versions, device type, screen size, language, color-scheme
                    preference, connection type, time spent and scroll depth,
                    page-load performance, the domains of outbound links you
                    click, and feature usage such as which calculator a copied
                    link belongs to.
                  </p>
                  <p>
                    We never store your IP address, your full browser user-agent
                    string, or any persistent identifier. To count unique
                    visitors, we combine your IP address and user agent with a
                    random value that is deleted every day and keep only a
                    one-way hash, so visits cannot be linked across days or
                    traced back to you.
                  </p>
                  <p>
                    When an AI agent calls ReCalc through its{' '}
                    <a
                      href="/mcp"
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      MCP server
                    </a>
                    , we record which tool was called, the agent&apos;s product
                    name (such as Claude Code), whether the call succeeded, how
                    long it took, and the same approximate location. We do not
                    store the values sent to the tool. Visitors are counted with
                    the same one-way hash.
                  </p>
                </div>
              </div>

              {/* Error Reporting Section */}
              <div className="rounded-lg border bg-muted/30 p-4">
                <div className="mb-2 flex items-center gap-2">
                  <Shield className="h-4 w-4 text-primary" />
                  <h3 className="text-lg font-semibold">
                    2. Error &amp; Crash Reporting (Sentry)
                  </h3>
                </div>
                <p className="leading-relaxed text-muted-foreground">
                  We use{' '}
                  <a
                    href="https://sentry.io"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Sentry
                    <ExternalLink className="h-3 w-3" />
                  </a>{' '}
                  to diagnose and fix runtime errors. Sentry may collect error
                  details, stack traces, browser and device information, the URL
                  where the error occurred, and recent user actions
                  (&quot;breadcrumbs&quot;). Sentry may also receive an IP
                  address, which can be automatically truncated and anonymized
                  depending on configuration. We do not intentionally send
                  personally identifiable information (PII) to Sentry.
                </p>
              </div>
            </div>
          </div>

          {/* How We Use This Information */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <BarChart3 className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">
                How We Use This Information
              </h2>
            </div>
            <p className="leading-relaxed text-muted-foreground">
              We use anonymized analytics and crash reports solely to understand
              how people use ReCalc, improve stability and performance, and
              diagnose bugs. We may share aggregated data with the community for
              educational purposes. Your individual session data is never
              shared.
            </p>
          </div>

          {/* Cookies */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Cookie className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">Cookies</h2>
            </div>
            <p className="leading-relaxed text-muted-foreground">
              ReCalc does not set any tracking cookies, and our analytics stores
              nothing on your device. Sentry may store a lightweight session ID
              only for error grouping.
            </p>
          </div>

          {/* Contact */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Mail className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">Contact</h2>
            </div>
            <p className="leading-relaxed text-muted-foreground">
              If you need support, you can reach me{' '}
              <a
                href="https://www.chiefdelphi.com/u/jtrv"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
              >
                on ChiefDelphi
                <ExternalLink className="h-3 w-3" />
              </a>
              .
            </p>
          </div>

          {/* Third-Party Services */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Shield className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">Third-Party Services</h2>
            </div>
            <div className="space-y-2">
              <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted">
                <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                <p className="text-sm leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Cloudflare
                  </span>{' '}
                  — hosting and analytics infrastructure
                </p>
              </div>
              <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted">
                <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                <p className="text-sm leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">Sentry</span> —
                  crash/error diagnostics
                </p>
              </div>
            </div>
          </div>

          {/* Changes to This Policy */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">Changes to This Policy</h2>
            </div>
            <p className="leading-relaxed text-muted-foreground">
              We may update this privacy policy from time to time. The
              &quot;Last updated&quot; date will always reflect the most recent
              version.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
