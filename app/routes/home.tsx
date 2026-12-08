import { cn } from 'cn';
import { type ReactNode } from 'react';
import { Link } from 'react-router';
import CarbonTimingBelt from '~icons/carbon/timing-belt';
import EmojioneMonotoneChains from '~icons/emojione-monotone/chains';
import Fa7SolidGears from '~icons/fa7-solid/gears';
import ArrowRight from '~icons/lucide/arrow-right';
import ArrowUpRight from '~icons/lucide/arrow-up-right';
import Disc3Icon from '~icons/lucide/disc-3';
import InfoIcon from '~icons/lucide/info';
import MoveVerticalIcon from '~icons/lucide/move-vertical';
import RatioIcon from '~icons/lucide/ratio';
import RotateCwIcon from '~icons/lucide/rotate-cw';
import SearchIcon from '~icons/lucide/search';
import ZapIcon from '~icons/lucide/zap';
import StreamlineUltimateFactoryIndustrialRobotArm1 from '~icons/streamline-ultimate/factory-industrial-robot-arm-1';

import { getT } from '~/i18n/i18n';
import { useT } from '~/i18n/react';
import { getLocale } from '~/i18n/store';
import { buildJsonLd, buildWebPage, buildWebSite } from '~/lib/jsonld';
import { buildMeta, pageUrl } from '~/lib/seo';

import type { Route } from '.react-router/types/app/routes/+types/home';

const YEAR = new Date().getFullYear();

export function meta(_: Route.MetaArgs) {
  const locale = getLocale();
  const t = getT(locale);
  const description = t(
    'Free FRC and FTC robotics calculators and simulators. Design belt, chain, gear, arm, flywheel, and linear mechanisms for FIRST Robotics Competition and FIRST Tech Challenge teams.',
  );

  return [
    ...buildMeta({
      path: '/',
      title: t('ReCalc – FRC & FTC Robotics Design Calculator & Simulator'),
      description,
      locale,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebSite(locale),
        buildWebPage({
          url: pageUrl('/'),
          name: 'ReCalc',
          description,
          locale,
        }),
      ),
    },
  ];
}

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------

function Hero() {
  const t = useT();

  return (
    <div className="relative overflow-hidden px-4 pt-12 pb-12 text-center md:pt-12 md:pb-12">
      {/* Dot grid */}
      <div
        className="absolute inset-0 opacity-[0.045] dark:opacity-[0.07]"
        style={{
          backgroundImage:
            'radial-gradient(circle, currentColor 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      />
      {/* Top glow */}
      <div
        className="pointer-events-none absolute inset-x-0 -top-16 h-96"
        style={{
          background:
            'radial-gradient(ellipse 75% 55% at 50% 0%, rgb(0 110 182 / 0.1), transparent)',
        }}
      />
      <div className="relative">
        {/* Heading */}
        <h1 className="mb-5 text-6xl font-bold tracking-tight text-foreground md:text-8xl">
          ReCalc
        </h1>
        {/* Tagline */}
        <p className="mx-auto max-w-lg text-base text-muted-foreground md:text-lg">
          {t(
            'A collaboration-focused mechanical design calculator for FIRST Robotics.',
          )}
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section header
// ---------------------------------------------------------------------------

interface SectionHeaderProps {
  label: string;
  className?: string;
}

function SectionHeader({ label, className }: SectionHeaderProps) {
  return (
    <div className={cn('mb-6 flex items-center gap-3', className)}>
      <span className="text-xs font-semibold tracking-widest text-primary uppercase">
        {label}
      </span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Calculator card
// ---------------------------------------------------------------------------

interface CalcCardProps {
  to: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  className?: string;
}

function CalcCard({ to, title, icon: Icon, className }: CalcCardProps) {
  return (
    <Link to={to} className="group block">
      <div
        className={cn(
          'relative flex h-full items-center gap-3 rounded-xl border bg-card p-5 shadow-sm',
          'transition-[border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md active:scale-[0.98] motion-safe:transition-[border-color,box-shadow,translate,scale]',
          className,
        )}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 transition-colors duration-200 group-hover:bg-primary/15">
          <Icon className="h-4.5 w-4.5 text-primary" />
        </div>
        <h3 className="flex-1 font-semibold text-foreground transition-colors duration-200 group-hover:text-primary">
          {title}
        </h3>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/40 transition-colors duration-200 group-hover:translate-x-0.5 group-hover:text-primary motion-safe:transition-[color,translate]" />
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Info card (lighter treatment for non-calculator pages)
// ---------------------------------------------------------------------------

interface InfoCardProps {
  to: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}

function InfoCard({ to, title, icon: Icon }: InfoCardProps) {
  return (
    <Link to={to} className="group block">
      <div className="flex items-center gap-3 rounded-xl border bg-card p-5 shadow-sm transition-[border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md active:scale-[0.98] motion-safe:transition-[border-color,box-shadow,translate,scale]">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted transition-colors duration-200 group-hover:bg-primary/10">
          <Icon className="h-4 w-4 text-muted-foreground transition-colors duration-200 group-hover:text-primary" />
        </div>
        <p className="flex-1 font-medium text-foreground transition-colors duration-200 group-hover:text-primary">
          {title}
        </p>
        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/40 transition-colors duration-200 group-hover:translate-x-0.5 group-hover:text-primary motion-safe:transition-[color,translate]" />
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Shortcut link
// ---------------------------------------------------------------------------

interface ShortcutProps {
  name: string;
  url: string;
}

function Shortcut({ name, url }: ShortcutProps) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center justify-between rounded-lg border bg-card px-4 py-3 text-sm shadow-sm transition-[border-color,background-color] duration-150 hover:border-primary/40 hover:bg-accent active:scale-[0.98] motion-safe:transition-[border-color,background-color,scale]"
    >
      <span className="text-foreground transition-colors duration-150 group-hover:text-primary">
        {name}
      </span>
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-colors duration-150 group-hover:text-primary" />
    </a>
  );
}

interface ShortcutGroupProps {
  label: string;
  children: ReactNode;
}

function ShortcutGroup({ label, children }: ShortcutGroupProps) {
  return (
    <div>
      <p className="mb-2.5 text-xs font-medium text-muted-foreground">
        {label}
      </p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-2">
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function Home() {
  const t = useT();

  return (
    <div className="pb-16">
      <Hero />

      <div className="space-y-14">
        {/* Calculators */}
        <section>
          <SectionHeader label={t('Calculators')} />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(18rem,(100%-1.5rem)/3)),1fr))] gap-3">
            <CalcCard
              to="/belts"
              title={t('Belt Calculator')}
              icon={CarbonTimingBelt}
            />
            <CalcCard
              to="/chains"
              title={t('Chain Calculator')}
              icon={EmojioneMonotoneChains}
            />
            <CalcCard
              to="/gears"
              title={t('Gears Calculator')}
              icon={Fa7SolidGears}
            />
            <CalcCard
              to="/linear"
              title={t('Linear Mechanism')}
              icon={MoveVerticalIcon}
            />
            <CalcCard
              to="/flywheel"
              title={t('Flywheel Calculator')}
              icon={Disc3Icon}
            />
            <CalcCard
              to="/arm"
              title={t('Arm Calculator')}
              icon={StreamlineUltimateFactoryIndustrialRobotArm1}
            />
            <CalcCard
              to="/intake"
              title={t('Intake Calculator')}
              icon={RotateCwIcon}
            />
            <CalcCard
              to="/ratio-finder"
              title={t('Ratio Finder')}
              icon={SearchIcon}
            />
            <CalcCard
              to="/ratio"
              title={t('Ratio Calculator')}
              icon={RatioIcon}
            />
          </div>
        </section>

        {/* Information */}
        <section>
          <SectionHeader label={t('Information')} />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-3">
            <InfoCard to="/motors" title={t('Motors')} icon={ZapIcon} />
            <InfoCard to="/about" title={t('About')} icon={InfoIcon} />
          </div>
        </section>

        {/* Shortcuts */}
        <section>
          <SectionHeader label={t('Shortcuts')} />
          <div className="space-y-6">
            <ShortcutGroup
              label={t('{{year}} Rules & Manuals', { year: YEAR })}
            >
              <Shortcut
                name={t('{{year}} Official PDF Manual', { year: YEAR })}
                url={`https://firstfrc.blob.core.windows.net/frc${YEAR}/Manual/${YEAR}GameManual.pdf`}
              />
              <Shortcut
                name={t('{{year}} Unofficial Web Manual', { year: YEAR })}
                url={`https://www.frcmanual.com/${YEAR}/introduction`}
              />
              <Shortcut
                name={t('{{year}} Q&A', { year: YEAR })}
                url="https://frc-qa.firstinspires.org/"
              />
            </ShortcutGroup>

            <ShortcutGroup label={t('{{year}} Events & Teams', { year: YEAR })}>
              <Shortcut
                name={t('Team / Event Search')}
                url={`https://www.firstinspires.org/team-event-search#type=teams&sort=name&programs=FRC&year=${YEAR}`}
              />
              <Shortcut
                name="FRC-Events"
                url={`https://frc-events.firstinspires.org/${YEAR}/Events/EventList`}
              />
              <Shortcut
                name="TheBlueAlliance"
                url={`https://www.thebluealliance.com/events/${YEAR}`}
              />
            </ShortcutGroup>

            <ShortcutGroup label={t('Community & Resources')}>
              <Shortcut name="frc.sh" url="https://frc.sh" />
              <Shortcut
                name={t('FRC Technical Resources')}
                url="https://www.firstinspires.org/resource-library/frc/technical-resources"
              />
              <Shortcut
                name={t('Open Alliance')}
                url="https://www.chiefdelphi.com/c/first/open-alliance/89"
              />
            </ShortcutGroup>
          </div>
        </section>
      </div>
    </div>
  );
}
