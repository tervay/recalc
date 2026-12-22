import type { ParserMap } from 'nuqs';

/**
 * Every calculator page. Each one should have an MCP tool; the registry in
 * `~/lib/mcp/registry` is keyed by this list so a new calculator cannot be
 * added without deciding whether agents can use it.
 */
export const CALCULATOR_IDS = [
  'arm',
  'belts',
  'chains',
  'flywheel',
  'gears',
  'intake',
  'linear',
  'motors',
  'ratio',
  'ratio-finder',
] as const;

export type CalculatorId = (typeof CALCULATOR_IDS)[number];

/**
 * What a calculator page and its MCP tool share: the page path and the query
 * parameters the page reads, so a tool can build a link that opens the same
 * calculation.
 */
export type Calculator<M extends ParserMap = ParserMap> = {
  id: CalculatorId;
  path: `/${string}`;
  params: M;
};

export const defineCalculator = <M extends ParserMap>(
  calculator: Calculator<M>,
) => calculator;
