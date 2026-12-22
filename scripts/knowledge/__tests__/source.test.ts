import { parseKnowledgeSource } from 'scripts/knowledge/source';
import { describe, expect, it } from 'vitest';

describe('parseKnowledgeSource', () => {
  it('parses entries and defaults tags to an empty list', () => {
    const entries = parseKnowledgeSource(`
- team: 254
  year: 2025
  code: https://github.com/Team254/FRC-2025-Public
- team: 6328
  year: 2025
  cad: https://example.com/cad
  binder: https://example.com/binder.pdf
  tags: [spindexer, over-bumper-intake]
`);

    expect(entries).toEqual([
      {
        team: 254,
        year: 2025,
        code: 'https://github.com/Team254/FRC-2025-Public',
        tags: [],
      },
      {
        team: 6328,
        year: 2025,
        cad: 'https://example.com/cad',
        binder: 'https://example.com/binder.pdf',
        tags: ['spindexer', 'over-bumper-intake'],
      },
    ]);
  });

  it('accepts a discussion link alongside a release link', () => {
    expect(
      parseKnowledgeSource(`
- team: 254
  year: 2025
  code: https://example.com/code
  discussion: https://www.chiefdelphi.com/t/123
`),
    ).toEqual([
      {
        team: 254,
        year: 2025,
        code: 'https://example.com/code',
        discussion: 'https://www.chiefdelphi.com/t/123',
        tags: [],
      },
    ]);
  });

  it('rejects a non-http discussion link', () => {
    expect(() =>
      parseKnowledgeSource(`
- team: 254
  year: 2025
  code: https://example.com/code
  discussion: ftp://example.com/t
`),
    ).toThrow(/line 2.*discussion/s);
  });

  it('rejects an entry whose only link is a discussion', () => {
    expect(() =>
      parseKnowledgeSource(`
- team: 254
  year: 2025
  discussion: https://www.chiefdelphi.com/t/123
`),
    ).toThrow(/line 2.*at least one of code, cad, binder/s);
  });

  it('accepts an empty file', () => {
    expect(parseKnowledgeSource('')).toEqual([]);
  });

  it('rejects an unknown tag and names its line', () => {
    expect(() =>
      parseKnowledgeSource(`
- team: 254
  year: 2025
  code: https://example.com/code
- team: 6328
  year: 2025
  code: https://example.com/code
  tags: [two-stage-elevatr]
`),
    ).toThrow(/line 5.*tags/s);
  });

  it('rejects a link that is not a URL', () => {
    expect(() =>
      parseKnowledgeSource(`
- team: 254
  year: 2025
  code: github.com/Team254
`),
    ).toThrow(/line 2.*code/s);
  });

  it('rejects a non-http URL', () => {
    expect(() =>
      parseKnowledgeSource(`
- team: 254
  year: 2025
  code: javascript:alert(1)
`),
    ).toThrow(/line 2.*code/s);
  });

  it('rejects an entry with no links', () => {
    expect(() =>
      parseKnowledgeSource(`
- team: 254
  year: 2025
  tags: [spindexer]
`),
    ).toThrow(/line 2.*at least one of code, cad, binder/s);
  });

  it('rejects a duplicate team-year and names both lines', () => {
    expect(() =>
      parseKnowledgeSource(`
- team: 254
  year: 2025
  code: https://example.com/a
- team: 254
  year: 2025
  cad: https://example.com/b
`),
    ).toThrow(/line 5.*254 2025.*line 2/s);
  });

  it('rejects a year outside the FRC range', () => {
    expect(() =>
      parseKnowledgeSource(`
- team: 254
  year: 1980
  code: https://example.com/a
`),
    ).toThrow(/line 2.*year/s);
  });

  it('rejects unknown keys so a misspelled link field is not dropped', () => {
    expect(() =>
      parseKnowledgeSource(`
- team: 254
  year: 2025
  code: https://example.com/a
  bindr: https://example.com/b
`),
    ).toThrow(/line 2.*bindr/s);
  });

  it('rejects a file that is not a list', () => {
    expect(() => parseKnowledgeSource('team: 254\n')).toThrow(/list/);
  });
});
