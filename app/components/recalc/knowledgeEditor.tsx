import teamsSource from '/knowledge/teams.yaml?raw';
import { useMemo, useState } from 'react';
import { parseKnowledgeSource } from 'scripts/knowledge/source';
import { isMap, isSeq, type Node, parseDocument } from 'yaml';

import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '~/components/ui/toggle-group';
import {
  type KnowledgeSourceEntry,
  KnowledgeSourceEntrySchema,
} from '~/lib/knowledge/schema';
import {
  ALL_KNOWLEDGE_TAGS,
  KNOWLEDGE_TAG_LABELS,
  type KnowledgeTag,
  KnowledgeTagSchema,
} from '~/lib/knowledge/tags';

const LINK_FIELDS = [
  ['code', 'Code URL'],
  ['cad', 'CAD URL'],
  ['binder', 'Binder URL'],
  ['reveal', 'Reveal Video URL'],
  ['behindTheBumpers', 'Behind the Bumpers URL'],
] as const;

const TAG_CATEGORIES = [
  'Elevator',
  'Arm',
  'Intake',
  'Hopper',
  'Shooter',
] as const;

const TAG_CATEGORY: Record<KnowledgeTag, (typeof TAG_CATEGORIES)[number]> = {
  'two-stage-elevator': 'Elevator',
  'three-stage-elevator': 'Elevator',
  'cascade-elevator': 'Elevator',
  'continuous-elevator': 'Elevator',
  'single-jointed-arm': 'Arm',
  'double-jointed-arm': 'Arm',
  telescope: 'Arm',
  wrist: 'Arm',
  'four-bar': 'Intake',
  'through-bumper-intake': 'Intake',
  'over-bumper-intake': 'Intake',
  'under-bumper-intake': 'Intake',
  'slap-down': 'Intake',
  'rack-and-pinion': 'Intake',
  spindexer: 'Hopper',
  'dye-rotor': 'Hopper',
  'belt-floor': 'Hopper',
  'roller-floor': 'Hopper',
  hood: 'Shooter',
  turret: 'Shooter',
};

function makeDraft(entry?: KnowledgeSourceEntry) {
  return {
    team: entry ? String(entry.team) : '',
    year: String(entry?.year ?? new Date().getFullYear()),
    code: entry?.code ?? '',
    cad: entry?.cad ?? '',
    binder: entry?.binder ?? '',
    reveal: entry?.reveal ?? '',
    behindTheBumpers: entry?.behindTheBumpers ?? '',
    discussion: entry?.discussion?.join('\n') ?? '',
    tags: entry?.tags ?? [],
  };
}

export function KnowledgeEditor({ source = teamsSource }: { source?: string }) {
  // A source-file hot update must replace the in-memory draft.
  return <KnowledgeEditorForm key={source} source={source} />;
}

function KnowledgeEditorForm({ source }: { source: string }) {
  const [yaml, setYaml] = useState(source);
  const entries = useMemo(() => parseKnowledgeSource(yaml), [yaml]);
  const [selected, setSelected] = useState<number | null>(null);
  const [draft, setDraft] = useState(() => makeDraft());
  const [dirty, setDirty] = useState(false);
  const [copyStatus, setCopyStatus] = useState('Copy YAML');

  // Keep the original entry intact while the user types potentially invalid values.
  const preview = useMemo(() => {
    if (!dirty) return { yaml, error: '', insertedIndex: null };
    const discussion = draft.discussion
      .split('\n')
      .map((link) => link.trim())
      .filter(Boolean);
    const result = KnowledgeSourceEntrySchema.safeParse({
      team: Number(draft.team),
      year: Number(draft.year),
      code: draft.code.trim() || undefined,
      cad: draft.cad.trim() || undefined,
      binder: draft.binder.trim() || undefined,
      reveal: draft.reveal.trim() || undefined,
      behindTheBumpers: draft.behindTheBumpers.trim() || undefined,
      discussion: discussion.length > 0 ? discussion : undefined,
      tags: draft.tags,
    });
    if (!result.success) {
      return {
        yaml,
        error: result.error.issues
          .map((issue) => `${issue.path.join(' ')} ${issue.message}`.trim())
          .join('. '),
        insertedIndex: null,
      };
    }
    const entry = result.data;
    if (
      entries.some(
        (e, i) =>
          i !== selected && e.team === entry.team && e.year === entry.year,
      )
    ) {
      return {
        yaml,
        error: `Team ${entry.team} already exists for ${entry.year}.`,
        insertedIndex: null,
      };
    }

    // Edit the YAML document itself to retain source comments and entry order.
    const doc = parseDocument<Node>(yaml);
    doc.contents ??= doc.createNode([]);
    const tags = doc.createNode(entry.tags);
    tags.flow = true;
    const lastOfYear = entries.findLastIndex((e) => e.year === entry.year);
    const index =
      selected ?? (lastOfYear === -1 ? entries.length : lastOfYear + 1);
    const existing =
      selected === null ? undefined : doc.getIn([selected], true);
    const node = isMap(existing) ? existing : doc.createNode(entry);
    for (const [key] of LINK_FIELDS) {
      if (entry[key] === undefined) node.delete(key);
      else node.set(key, entry[key]);
    }
    if (entry.discussion === undefined) node.delete('discussion');
    else node.set('discussion', entry.discussion);
    node.set('team', entry.team);
    node.set('year', entry.year);
    node.set('tags', tags);
    if (selected === null && isSeq(doc.contents)) {
      node.spaceBefore = index > 0;
      doc.contents.items.splice(index, 0, node);
    }
    return {
      yaml: doc.toString({ lineWidth: 0, flowCollectionPadding: false }),
      error: '',
      insertedIndex: selected === null ? index : null,
    };
  }, [dirty, draft, entries, selected, yaml]);

  function selectEntry(index: number | null) {
    setYaml(preview.yaml);
    setSelected(
      index !== null &&
        preview.insertedIndex !== null &&
        index >= preview.insertedIndex
        ? index + 1
        : index,
    );
    setDraft(makeDraft(index === null ? undefined : entries[index]));
    setDirty(false);
  }

  function updateDraft(next: typeof draft) {
    setDraft(next);
    setDirty(true);
    setCopyStatus('Copy YAML');
  }

  return (
    <div className="mt-4 flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Valid edits update the YAML preview automatically. Copy it into
        knowledge/teams.yaml and run <code>pnpm ingest:knowledge</code>.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="knowledge-editor-entry">Entry</Label>
          <select
            id="knowledge-editor-entry"
            className="h-9 rounded-lg border border-input bg-background px-2 text-sm"
            value={selected ?? ''}
            onChange={(e) =>
              selectEntry(e.target.value === '' ? null : Number(e.target.value))
            }
          >
            <option value="">New entry</option>
            {entries.map((entry, index) => (
              <option key={`${entry.team}-${entry.year}`} value={index}>
                {entry.team} ({entry.year})
              </option>
            ))}
          </select>
        </div>
        <Button variant="outline" onClick={() => selectEntry(null)}>
          Add entry
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="knowledge-editor-team">Team number</Label>
            <Input
              id="knowledge-editor-team"
              type="number"
              value={draft.team}
              onChange={(e) => updateDraft({ ...draft, team: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="knowledge-editor-year">Year</Label>
            <Input
              id="knowledge-editor-year"
              type="number"
              value={draft.year}
              onChange={(e) => updateDraft({ ...draft, year: e.target.value })}
            />
          </div>
        </div>
        {LINK_FIELDS.map(([key, label]) => (
          <div key={key} className="flex flex-col gap-1">
            <Label htmlFor={`knowledge-editor-${key}`}>{label}</Label>
            <Input
              id={`knowledge-editor-${key}`}
              type="url"
              value={draft[key]}
              onChange={(e) => updateDraft({ ...draft, [key]: e.target.value })}
            />
          </div>
        ))}
        <div className="flex flex-col gap-1">
          <Label htmlFor="knowledge-editor-discussion">
            Discussion URLs (one per line)
          </Label>
          <textarea
            id="knowledge-editor-discussion"
            rows={3}
            value={draft.discussion}
            onChange={(e) =>
              updateDraft({ ...draft, discussion: e.target.value })
            }
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-hidden focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </div>
        <span id="knowledge-editor-tags" className="text-sm font-medium">
          Mechanisms
        </span>
        <ToggleGroup
          multiple
          size="sm"
          variant="outline"
          aria-labelledby="knowledge-editor-tags"
          className="w-full flex-col items-start gap-3"
          value={draft.tags}
          onValueChange={(tags) =>
            updateDraft({
              ...draft,
              tags: KnowledgeTagSchema.array().parse(tags),
            })
          }
        >
          {TAG_CATEGORIES.map((category) => (
            <fieldset key={category} className="flex min-w-0 flex-col gap-1">
              <legend className="mb-1 text-sm text-muted-foreground">
                {category}
              </legend>
              <div className="flex flex-wrap gap-2">
                {ALL_KNOWLEDGE_TAGS.filter(
                  (tag) => TAG_CATEGORY[tag] === category,
                ).map((tag) => (
                  <ToggleGroupItem key={tag} value={tag}>
                    {KNOWLEDGE_TAG_LABELS[tag]}
                  </ToggleGroupItem>
                ))}
              </div>
            </fieldset>
          ))}
        </ToggleGroup>
        {preview.error && (
          <p role="alert" className="text-sm text-destructive">
            {preview.error} Correct this entry to include its changes in the
            YAML preview.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="knowledge-editor-output">knowledge/teams.yaml</Label>
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(preview.yaml).then(
                () => setCopyStatus('Copied!'),
                () => setCopyStatus('Copy failed. Select YAML manually.'),
              );
            }}
          >
            {copyStatus}
          </Button>
        </div>
        <textarea
          id="knowledge-editor-output"
          readOnly
          value={preview.yaml}
          rows={16}
          spellCheck={false}
          wrap="off"
          className="w-full rounded-lg border bg-muted p-3 font-mono text-sm"
        />
      </div>
    </div>
  );
}
