import { useQueryStates } from 'nuqs';
import { lazy, Suspense, useMemo } from 'react';
import BookOpen from '~icons/lucide/book-open';
import Box from '~icons/lucide/box';
import Clapperboard from '~icons/lucide/clapperboard';
import Code from '~icons/lucide/code';
import MessagesSquare from '~icons/lucide/messages-square';
import Video from '~icons/lucide/video';

import { Badge } from '~/components/ui/badge';
import { Button, buttonVariants } from '~/components/ui/button';
import { ButtonGroup } from '~/components/ui/button-group';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '~/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import teamsJson from '~/genData/knowledge/teams.json';
import { buildJsonLd, buildWebPage } from '~/lib/jsonld';
import {
  type KnowledgeEntry,
  KnowledgeFileSchema,
} from '~/lib/knowledge/schema';
import {
  ALL_KNOWLEDGE_TAGS,
  KNOWLEDGE_TAG_CATEGORIES,
  KNOWLEDGE_TAG_CATEGORY,
  KNOWLEDGE_TAG_LABELS,
  KnowledgeTagSchema,
} from '~/lib/knowledge/tags';
import {
  filterEntries,
  KNOWLEDGE_QUERY_PARSERS,
  knowledgeYears,
} from '~/lib/knowledge/view';
import { buildMeta, pageUrl } from '~/lib/seo';

const KNOWLEDGE_PATH = '/knowledge';
const KNOWLEDGE_TITLE = 'FRC Code, CAD & Technical Binders | ReCalc';
const KNOWLEDGE_NAME = 'Knowledge';
const KNOWLEDGE_DESCRIPTION =
  'Public code releases, CAD releases, and technical binders from FRC teams, organized by season, ranked by Match13 normalized XP, and tagged by mechanism.';

export function meta() {
  return [
    ...buildMeta({
      path: KNOWLEDGE_PATH,
      title: KNOWLEDGE_TITLE,
      description: KNOWLEDGE_DESCRIPTION,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(KNOWLEDGE_PATH),
          name: KNOWLEDGE_NAME,
          description: KNOWLEDGE_DESCRIPTION,
          breadcrumbLabel: KNOWLEDGE_NAME,
        }),
      ),
    },
  ];
}

const ENTRIES = KnowledgeFileSchema.parse(teamsJson);
const YEARS = knowledgeYears(ENTRIES);

const KnowledgeEditor = import.meta.env.DEV
  ? lazy(() =>
      import('~/components/recalc/knowledgeEditor').then((module) => ({
        default: module.KnowledgeEditor,
      })),
    )
  : null;

export default function Knowledge() {
  const [query, setQuery] = useQueryStates(KNOWLEDGE_QUERY_PARSERS);
  const year = resolveYear(query.year);
  const showAll = year === 'all';

  const rows = useMemo(
    () =>
      year === undefined
        ? []
        : filterEntries(ENTRIES, { year, tags: query.tags, team: query.team }),
    [year, query.tags, query.team],
  );

  return (
    <div className="flex flex-col gap-4 px-1 pt-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Knowledge</h1>
        <p className="text-sm text-muted-foreground">
          Public code, CAD, and technical binder releases.
        </p>
      </div>

      {KnowledgeEditor && (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer font-medium">
            Dev mode · Edit entries
          </summary>
          <Suspense fallback={<p>Loading editor…</p>}>
            <KnowledgeEditor />
          </Suspense>
        </details>
      )}

      <div className="flex flex-col gap-4 rounded-lg border p-3 sm:p-4">
        <div className="flex flex-wrap gap-4">
          {YEARS.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium" id="knowledge-season-label">
                Season
              </span>
              <ButtonGroup aria-labelledby="knowledge-season-label">
                <Button
                  size="sm"
                  className="max-sm:px-2.5"
                  variant={showAll ? 'default' : 'outline'}
                  aria-pressed={showAll}
                  onClick={() => void setQuery({ year: 'all' })}
                >
                  All
                </Button>
                {YEARS.map((y) => (
                  <Button
                    key={y}
                    size="sm"
                    className="max-sm:px-2.5"
                    variant={y === year ? 'default' : 'outline'}
                    aria-pressed={y === year}
                    onClick={() => void setQuery({ year: String(y) })}
                  >
                    {y}
                  </Button>
                ))}
              </ButtonGroup>
            </div>
          )}
          <div className="flex flex-col gap-1">
            <Label htmlFor="knowledge-team">Team</Label>
            <Input
              id="knowledge-team"
              inputMode="numeric"
              placeholder="Team number"
              className="h-8 w-40"
              value={query.team}
              onChange={(e) => void setQuery({ team: e.target.value })}
            />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium" id="knowledge-tags-label">
            Mechanisms (all must match)
          </span>
          <ToggleGroup
            multiple
            size="sm"
            variant="outline"
            aria-labelledby="knowledge-tags-label"
            className="w-full flex-col items-stretch gap-2"
            value={[...query.tags]}
            onValueChange={(value) =>
              void setQuery({ tags: KnowledgeTagSchema.array().parse(value) })
            }
          >
            {KNOWLEDGE_TAG_CATEGORIES.map((category) => (
              // A rendered legend cannot sit beside the chips in a row, so the
              // legend names the group for screen readers and a span shows it.
              <fieldset key={category} className="min-w-0">
                <legend className="sr-only">{category}</legend>
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <span
                    aria-hidden
                    className="text-sm text-muted-foreground sm:w-16 sm:shrink-0"
                  >
                    {category}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_KNOWLEDGE_TAGS.filter(
                      (tag) => KNOWLEDGE_TAG_CATEGORY[tag] === category,
                    ).map((tag) => (
                      <ToggleGroupItem key={tag} value={tag}>
                        {KNOWLEDGE_TAG_LABELS[tag]}
                      </ToggleGroupItem>
                    ))}
                  </div>
                </div>
              </fieldset>
            ))}
          </ToggleGroup>
        </div>
      </div>

      <Table data-testid="knowledge-table">
        <TableHeader>
          <TableRow>
            {showAll && <TableHead className="w-16">Year</TableHead>}
            <TableHead className="w-16">Rank</TableHead>
            <TableHead>Team</TableHead>
            {/* Rank carries the same ordering, so phones drop this column. */}
            <TableHead className="text-right max-sm:hidden">Norm XP</TableHead>
            <TableHead>Mechanisms</TableHead>
            <TableHead>Links</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={showAll ? 6 : 5}
                className="py-6 text-center text-muted-foreground"
              >
                No teams match these filters.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((entry) => (
              <KnowledgeRow
                key={`${entry.team}-${entry.year}`}
                entry={entry}
                showYear={showAll}
              />
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/** A missing or unknown year falls back to the newest season. */
function resolveYear(param: string | null): number | 'all' | undefined {
  if (param === 'all') return 'all';
  const year = Number(param);
  return YEARS.includes(year) ? year : YEARS[0];
}

function KnowledgeRow({
  entry,
  showYear,
}: {
  entry: KnowledgeEntry;
  showYear: boolean;
}) {
  return (
    <TableRow data-team={entry.team} data-year={entry.year}>
      {showYear && <TableCell>{entry.year}</TableCell>}
      <TableCell>{entry.rating ? `#${entry.rating.rank}` : '—'}</TableCell>
      <TableCell className="font-medium">{entry.team}</TableCell>
      <TableCell className="text-right tabular-nums max-sm:hidden">
        {entry.rating ? entry.rating.normXp.toFixed(0) : '—'}
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          {entry.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {KNOWLEDGE_TAG_LABELS[tag]}
            </Badge>
          ))}
        </div>
      </TableCell>
      <TableCell>
        <div className="grid grid-cols-3 gap-1 sm:flex sm:flex-wrap">
          <ReleaseLink
            href={entry.code}
            label="Code"
            owner={`${entry.team} ${entry.year}`}
          >
            <Code />
          </ReleaseLink>
          <ReleaseLink
            href={entry.cad}
            label="CAD"
            owner={`${entry.team} ${entry.year}`}
          >
            <Box />
          </ReleaseLink>
          <ReleaseLink
            href={entry.binder}
            label="Binder"
            owner={`${entry.team} ${entry.year}`}
          >
            <BookOpen />
          </ReleaseLink>
          <ReleaseLink
            href={entry.reveal}
            label="Reveal Video"
            owner={`${entry.team} ${entry.year}`}
          >
            <Video />
          </ReleaseLink>
          <ReleaseLink
            href={entry.behindTheBumpers}
            label="Behind the Bumpers"
            owner={`${entry.team} ${entry.year}`}
          >
            <Clapperboard />
          </ReleaseLink>
          {entry.discussion?.map((href, index) => (
            <ReleaseLink
              key={`${href}-${index}`}
              href={href}
              label={
                entry.discussion?.length === 1
                  ? 'Discussion'
                  : `Discussion ${index + 1}`
              }
              owner={`${entry.team} ${entry.year}`}
            >
              <MessagesSquare />
            </ReleaseLink>
          ))}
        </div>
      </TableCell>
    </TableRow>
  );
}

function ReleaseLink({
  href,
  label,
  owner,
  children,
}: {
  href: string | undefined;
  label: string;
  owner: string;
  children: React.ReactNode;
}) {
  if (href === undefined) return null;
  return (
    // A plain anchor: Base UI's Button gives its render target role="button",
    // which would hide these from screen readers' link lists.
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${owner} ${label}`}
      title={label}
      className={buttonVariants({ variant: 'outline', size: 'sm' })}
    >
      {children}
      {/* Phones show icons only so a row of links fits the screen. */}
      <span className="max-sm:hidden">{label}</span>
    </a>
  );
}
