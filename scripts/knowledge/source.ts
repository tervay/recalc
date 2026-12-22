import { LineCounter, isNode, isSeq, parseDocument } from 'yaml';

import {
  type KnowledgeSourceEntry,
  KnowledgeSourceEntrySchema,
} from '~/lib/knowledge/schema';

/**
 * Parses and validates `knowledge/teams.yaml`. Throws one error listing every
 * bad entry with its line number, so the whole file can be fixed in one pass.
 */
export function parseKnowledgeSource(text: string): KnowledgeSourceEntry[] {
  const lineCounter = new LineCounter();
  const doc = parseDocument(text, { lineCounter });
  if (doc.errors.length > 0) {
    throw new Error(
      `Invalid YAML:\n${doc.errors.map((e) => e.message).join('\n')}`,
    );
  }

  const root = doc.contents;
  if (root === null) return [];
  if (!isSeq(root)) {
    throw new Error('knowledge/teams.yaml must be a list of team-year entries');
  }

  const plainItems: unknown[] = root.toJSON();
  const problems: string[] = [];
  const entries: KnowledgeSourceEntry[] = [];
  const firstLineByKey = new Map<string, number>();

  root.items.forEach((item, index) => {
    const offset = isNode(item) && item.range ? item.range[0] : 0;
    const line = lineCounter.linePos(offset).line;

    const result = KnowledgeSourceEntrySchema.safeParse(plainItems[index]);
    if (!result.success) {
      const reasons = result.error.issues.map((issue) =>
        issue.path.length > 0
          ? `${issue.path.join('.')}: ${issue.message}`
          : issue.message,
      );
      problems.push(`line ${line}: ${reasons.join('; ')}`);
      return;
    }

    const key = `${result.data.team} ${result.data.year}`;
    const firstLine = firstLineByKey.get(key);
    if (firstLine !== undefined) {
      problems.push(
        `line ${line}: duplicate ${key}, first on line ${firstLine}`,
      );
      return;
    }
    firstLineByKey.set(key, line);
    entries.push(result.data);
  });

  if (problems.length > 0) {
    throw new Error(`knowledge/teams.yaml:\n${problems.join('\n')}`);
  }
  return entries;
}
