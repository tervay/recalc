import type { ParserMap } from 'nuqs';

import type { Field } from '~/lib/calculators/fields';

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

/** A result the page shows and the tool returns, in the unit both report. */
export type Output = { label: string; unit: string; description?: string };

type Fields = Record<string, Field>;
type ParamsOf<F extends Fields> = { [K in keyof F]: F[K]['parser'] };

export type FieldCalculator<
  F extends Fields = Fields,
  O extends Record<string, Output> = Record<string, Output>,
> = Calculator<ParamsOf<F>> & { fields: F; outputs: O };

export function defineCalculator<M extends ParserMap>(
  calculator: Calculator<M>,
): Calculator<M>;
export function defineCalculator<
  F extends Fields,
  const O extends Record<string, Output>,
>(calculator: {
  id: CalculatorId;
  path: `/${string}`;
  fields: F;
  outputs: O;
}): FieldCalculator<F, O>;
export function defineCalculator(
  calculator: Calculator | Omit<FieldCalculator, 'params'>,
) {
  if (!('fields' in calculator)) return calculator;
  const params = Object.fromEntries(
    Object.entries(calculator.fields).map(([key, f]) => [key, f.parser]),
  );
  return { ...calculator, params };
}

/** Props an io input takes from its field: label, tooltip, test id, limits. */
export function fieldProps<F extends Fields, K extends keyof F & string>(
  calculator: { fields: F },
  key: K,
): {
  label: string;
  tooltip?: string;
  testId: K;
  validate: F[K]['validate'];
} {
  const field = calculator.fields[key];
  return {
    label: field.label,
    tooltip: field.description,
    testId: key,
    validate: field.validate,
  };
}

/** Props an io output takes from the calculator's output list. */
export function outputProps<
  O extends Record<string, Output>,
  K extends keyof O & string,
>(calculator: { outputs: O }, key: K) {
  const { label, unit, description } = calculator.outputs[key];
  return { label, defaultUnit: unit, tooltip: description, testId: key };
}
