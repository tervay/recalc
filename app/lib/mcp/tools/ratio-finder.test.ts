import { describe, expect, it } from 'vitest';
import * as z from 'zod';

import { ratioFinderCalculator } from '~/lib/calculators/ratio-finder';
import { ToolInputError } from '~/lib/mcp/tool';
import {
  ratioFinder,
  ratioFinderInputSchema,
} from '~/lib/mcp/tools/ratio-finder';

const run = async (input: object) =>
  ratioFinder(ratioFinderInputSchema.parse(input));

const NO_VENDORS = {
  enableREV: false,
  enableWCP: false,
  enableAM: false,
  enableTTB: false,
  enableLastAnvil: false,
  enableSDS: false,
  enableSwyft: false,
};

// Claude Code warns above 10,000 tokens of tool output; at roughly four
// characters per token, 40 KB keeps the default answer under that.
const MAX_RESPONSE_BYTES = 40_000;
// Claude Code cuts output off at 25,000 tokens, about 100 KB.
const MAX_ALLOWED_BYTES = 80_000;

describe('ratio_finder tool', () => {
  it('finds solutions within the tolerance for the page defaults', async () => {
    const result = await run({});
    expect(result.totalSolutions).toBeGreaterThan(0);
    expect(result.solutions.length).toBeGreaterThan(0);
    expect(result.solutions.length).toBeLessThanOrEqual(10);
    for (const s of result.solutions) {
      expect(Math.abs(s.reduction - 20)).toBeLessThanOrEqual(0.25 + 1e-9);
      expect(s.errorFromTarget).toBeCloseTo(s.reduction - 20, 3);
      expect(s.stages.length).toBeGreaterThan(0);
    }
  });

  it('keeps the default response small enough for agent clients', async () => {
    const result = await run({});
    expect(JSON.stringify(result).length).toBeLessThan(MAX_RESPONSE_BYTES);
  });

  it('keeps the largest allowed response under the client cutoff', async () => {
    const result = await run({ maxSolutions: 20, maxPartsPerStage: 5 });
    expect(result.solutions).toHaveLength(20);
    expect(JSON.stringify(result).length).toBeLessThan(MAX_ALLOWED_BYTES);
  });

  it('caps the part list per stage side and reports how many were left out', async () => {
    const result = await run({ maxPartsPerStage: 2 });
    for (const s of result.solutions) {
      for (const stage of s.stages) {
        for (const side of [stage.driving, stage.driven]) {
          expect(side.parts.length).toBeLessThanOrEqual(2);
          expect(side.totalParts).toBeGreaterThanOrEqual(side.parts.length);
        }
      }
    }
  });

  it('returns stage ratios whose product is the solution reduction', async () => {
    const [first] = (await run({})).solutions;
    const product = (first?.stages ?? []).reduce(
      (acc, st) => acc * (st.driven.teeth / st.driving.teeth),
      1,
    );
    expect(product).toBeCloseTo(first?.reduction ?? NaN, 3);
  });

  it('uses only the allowed families for each stage', async () => {
    const result = await run({
      targetReduction: 9,
      stageConstraints: [['Belt'], ['Gear']],
    });
    expect(result.solutions.length).toBeGreaterThan(0);
    for (const s of result.solutions) {
      expect(s.stages.map((stage) => stage.families)).toEqual(
        [['Belt'], ['Gear']].slice(0, s.stages.length),
      );
    }
  });

  it('uses only parts from the allowed vendors', async () => {
    const result = await run({ ...NO_VENDORS, enableREV: true });
    expect(result.solutions.length).toBeGreaterThan(0);
    for (const s of result.solutions)
      for (const stage of s.stages)
        for (const part of [...stage.driving.parts, ...stage.driven.parts])
          expect(part.vendor).toBe('REV');
  });

  it('excludes planetaries when their type is not allowed', async () => {
    const result = await run({
      targetReduction: 45,
      enablePlanetaries: false,
    });
    expect(result.solutions.length).toBeGreaterThan(0);
    for (const s of result.solutions)
      for (const stage of s.stages)
        expect(stage.families).not.toContain('Planetary');
  });

  it('explains an empty result', async () => {
    const result = await run(NO_VENDORS);
    expect(result.totalSolutions).toBe(0);
    expect(result.solutions).toEqual([]);
    expect(result.warnings.join(' ')).toContain('No gearbox');
  });

  it('links to the page with the same search', async () => {
    const result = await run({
      targetReduction: 9,
      ...NO_VENDORS,
      enableREV: true,
      enableWCP: true,
      startingBore: ['Falcon'],
    });
    const url = new URL(result.link);
    expect(url.pathname).toBe(ratioFinderCalculator.path);
    expect(url.searchParams.get('targetReduction')).toContain('9');
    expect(url.searchParams.get('enableREV')).toBe('true');
    expect(url.searchParams.get('enableAM')).toBe('false');
    expect(url.searchParams.get('startingBore')).toContain('Falcon');
  });

  it.each([
    ['a zero target', { targetReduction: 0 }],
    ['an unknown bore', { startingBore: ['Square'] }],
    ['four stage constraints', { stageConstraints: [[], [], [], []] }],
    ['too many solutions', { maxSolutions: 21 }],
    ['too many parts per stage', { maxPartsPerStage: 6 }],
  ])('rejects %s', async (_, input) => {
    await expect(run(input)).rejects.toBeInstanceOf(z.ZodError);
  });

  it('rejects min teeth above max', async () => {
    await expect(
      run({ minGearTeeth: 60, maxGearTeeth: 20 }),
    ).rejects.toBeInstanceOf(ToolInputError);
  });
});
