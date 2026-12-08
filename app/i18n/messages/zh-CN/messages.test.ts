import { describe, expect, it } from 'vitest';

import { messageFragments, zhCN } from '~/i18n/messages/zh-CN';

function placeholders(text: string): string {
  return [...text.matchAll(/\{\{(\w+)\}\}/g)]
    .map((match) => match[1])
    .sort()
    .join(',');
}

describe('zh-CN message catalog', () => {
  it('has no conflicting duplicate keys across fragments', () => {
    const seen = new Map<string, { fragment: string; value: string }>();
    const conflicts: string[] = [];

    for (const [fragment, messages] of messageFragments) {
      for (const [key, value] of Object.entries(messages)) {
        const previous = seen.get(key);
        if (previous !== undefined && previous.value !== value) {
          conflicts.push(`${key} (${previous.fragment} / ${fragment})`);
        }
        seen.set(key, { fragment, value });
      }
    }

    expect(conflicts).toEqual([]);
  });

  it('translates every key to non-empty copy', () => {
    const empty = Object.entries(zhCN).filter(
      ([, value]) => value.trim() === '',
    );
    expect(empty).toEqual([]);
  });

  it('keeps interpolation placeholders identical to the source key', () => {
    const mismatched = Object.entries(zhCN).filter(
      ([key, value]) => placeholders(key) !== placeholders(value),
    );
    expect(mismatched).toEqual([]);
  });
});
