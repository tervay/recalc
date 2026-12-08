import { Link } from 'react-router';
import AlertCircle from '~icons/lucide/alert-circle';
import Code from '~icons/lucide/code';
import ExternalLink from '~icons/lucide/external-link';
import Heart from '~icons/lucide/heart';
import InfoIcon from '~icons/lucide/info';
import Shield from '~icons/lucide/shield';

import { getT, type MessageKey } from '~/i18n/i18n';
import { useT } from '~/i18n/react';
import { getLocale } from '~/i18n/store';
import { buildJsonLd, buildWebPage } from '~/lib/jsonld';
import { buildMeta, calcTitle, pageUrl } from '~/lib/seo';

import type { Route } from '.react-router/types/app/routes/+types/about';

const ABOUT_PATH = '/about';

export function meta(_: Route.MetaArgs) {
  const locale = getLocale();
  const t = getT(locale);
  const name = t('About');
  const description = t(
    'About ReCalc, a collaboration-focused mechanical design calculator for FIRST Robotics Competition and FIRST Tech Challenge teams.',
  );

  return [
    ...buildMeta({
      path: ABOUT_PATH,
      title: calcTitle(name),
      description,
      locale,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(ABOUT_PATH),
          name,
          description,
          breadcrumbLabel: name,
          locale,
          type: 'AboutPage',
        }),
      ),
    },
  ];
}

interface Credit {
  /** Person or project being credited; proper nouns stay in English. */
  name: string;
  /** Sentence fragment rendered directly after the name, e.g. ", for". */
  descKey: MessageKey;
  link?: string;
  /** Link label that is a proper noun and needs no translation. */
  linkText?: string;
  /** Link label that is prose and must be translated. */
  linkTextKey?: MessageKey;
  /** Optional clause appended after the link. */
  extraKey?: MessageKey;
}

const CREDITS: Credit[] = [
  {
    name: 'pchild',
    descKey: ', for',
    link: 'https://docs.google.com/spreadsheets/d/14EuiVDz4uvvVL2AjZqj3sKWue6_OzR7Nu98l_mk1me8/edit#gid=340525968',
    linkText: '401 Calc',
  },
  {
    name: 'AriMB',
    descKey: ', for',
    link: 'https://ambcalc.com/',
    linkText: 'AMBCalc',
  },
  {
    name: 'dydx',
    descKey: ', for',
    link: 'https://www.chiefdelphi.com/t/flywheel-calculator/372836',
    linkText: 'JuliaDesignCalc',
  },
  {
    name: 'Connor_H',
    descKey: ', for modifications to the DC motor icon',
  },
  {
    name: 'WPILib',
    descKey: ', for the',
    link: 'https://github.com/wpilibsuite/allwpilib',
    linkTextKey: 'WPILib library, documentation, and models',
  },
  {
    name: 'CTRE',
    descKey: ', for the',
    link: 'https://motors.ctr-electronics.com/',
    linkTextKey: 'motor dyno data',
    extraKey: 'and current limit modeling advice',
  },
];

export default function About() {
  const t = useT();

  return (
    <div className="bg-linear-to-b from-background to-muted/20">
      <div className="mx-auto max-w-5xl px-4 py-8">
        {/* Hero Section */}
        <div className="mb-6 text-center">
          <h1 className="mb-2 text-3xl font-bold tracking-tight text-balance">
            {t('About ReCalc')}
          </h1>
        </div>

        {/* Main Content Grid */}
        <div className="space-y-4">
          {/* What is ReCalc */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <InfoIcon className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">{t('What is ReCalc?')}</h2>
            </div>
            <p className="leading-relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">ReCalc</span>{' '}
              {t(
                'is a mechanical design calculator, focused on ease of collaboration and a quality user interface. It focuses primarily on helping teams in the',
              )}{' '}
              <a
                href="https://www.firstinspires.org/programs/frc/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
              >
                {t('FIRST Robotics Competition (FRC)')}
                <ExternalLink className="h-3 w-3" />
              </a>{' '}
              {t('and')}{' '}
              <a
                href="https://www.firstinspires.org/programs/ftc/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
              >
                {t('FIRST Tech Challenge (FTC)')}
                <ExternalLink className="h-3 w-3" />
              </a>
              {t('.')}
            </p>
          </div>

          {/* Thanks & Credits */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Heart className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">{t('Thanks & Credits')}</h2>
            </div>
            <p className="mb-3 leading-relaxed text-muted-foreground">
              {t(
                'My thanks go to many people throughout the FRC community, specifically:',
              )}
            </p>
            <div className="space-y-2">
              {CREDITS.map((credit) => (
                <div
                  key={credit.name}
                  className="flex items-start gap-3 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted"
                >
                  <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                  <p className="text-sm leading-relaxed">
                    <span className="font-medium text-foreground">
                      {credit.name}
                    </span>
                    {t(credit.descKey)}{' '}
                    {credit.link && (
                      <a
                        href={credit.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {credit.linkTextKey
                          ? t(credit.linkTextKey)
                          : credit.linkText}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {credit.extraKey && ' ' + t(credit.extraKey)}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2 border-t pt-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t(
                  'And of course all the people who found bugs and offered feedback & suggestions.',
                )}
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t('Original DC motor icon created by')}{' '}
                <a
                  href="https://iconscout.com/icon/dc-motor-2915251"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                >
                  {t('ic2icon on iconscout')}
                  <ExternalLink className="h-3 w-3" />
                </a>
                {t('.')}
              </p>
            </div>
          </div>

          {/* Accuracy Section */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <AlertCircle className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">
                {t('How accurate are the calculators?')}
              </h2>
            </div>
            <div className="space-y-3 leading-relaxed text-muted-foreground">
              <p>
                {t(
                  'The math behind them is sound "in theory," but of course, everything works in theory. There are lots of variables that go into a robot, and the results of the calculator may not be perfect.',
                )}
              </p>
              <p>
                {t(
                  'If you believe there to be any error in the calculators (major or minor), please feel free to',
                )}{' '}
                <a
                  href="https://www.chiefdelphi.com/u/jtrv/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                >
                  {t('send a message on CD')}
                  <ExternalLink className="h-3 w-3" />
                </a>{' '}
                {t('or')}{' '}
                <a
                  href="https://github.com/tervay/recalc/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                >
                  {t('open an issue on GitHub')}
                  <ExternalLink className="h-3 w-3" />
                </a>
                {t('.')}
              </p>
            </div>
          </div>

          {/* Source Code */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Code className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">{t('Source Code')}</h2>
            </div>
            <div className="space-y-3 leading-relaxed text-muted-foreground">
              <p>
                {t('The source code for')}{' '}
                <span className="font-semibold text-foreground">ReCalc</span>{' '}
                {t('can be found')}{' '}
                <a
                  href="https://github.com/tervay/recalc"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                >
                  {t('on GitHub')}
                  <ExternalLink className="h-3 w-3" />
                </a>
                {t('. Pull requests / issues / suggestions are welcome!')}
              </p>
            </div>
          </div>

          {/* Privacy Policy */}
          <div className="group rounded-xl border bg-card p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Shield className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-xl font-semibold">{t('Privacy Policy')}</h2>
            </div>
            <p className="leading-relaxed text-muted-foreground">
              {t('Our privacy policy is available')}{' '}
              <Link
                to="/privacy"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {t('here')}
              </Link>
              {t('.')}
            </p>
          </div>

          {/* Disclaimer */}
          <div className="rounded-xl border border-muted-foreground/20 bg-muted/30 p-5">
            <h2 className="mb-3 text-lg font-semibold">{t('Disclaimer')}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t(
                'This site is not in any way affiliated or endorsed by FIRST, any previous, current, or future employers of the author, or any previous, current, or future teams of the author. The author is not responsible for any errors or omissions in the calculators.',
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
