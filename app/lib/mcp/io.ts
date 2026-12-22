import { createSerializer, type inferParserType, type ParserMap } from 'nuqs';
import * as z from 'zod';

import type { Calculator } from '~/lib/calculators';
import { strictlyEncodeQueryString } from '~/lib/copyLink';
import { ToolInputError } from '~/lib/mcp/tool';
import Measurement from '~/lib/models/Measurement';
import type Motor from '~/lib/models/Motor';

/**
 * Conversions between MCP tool JSON and the calculator models. Agents send and
 * receive lengths as `{ value, unit }` with a fixed unit list, which is easier
 * for them to produce correctly than js-quantities strings.
 */

const SITE = 'https://reca.lc';
const DECIMALS = 4;

export const LENGTH_UNITS = ['in', 'mm', 'cm', 'm', 'ft'] as const;
export const lengthUnitSchema = z.enum(LENGTH_UNITS);
export type LengthUnit = z.infer<typeof lengthUnitSchema>;

export const lengthSchema = z.object({
  value: z.number().finite(),
  unit: lengthUnitSchema,
});
export type Length = z.infer<typeof lengthSchema>;

export const teethSchema = (description: string) =>
  z.int().positive().max(1000).meta({ description });

export const toMeasurement = ({ value, unit }: Length) =>
  new Measurement(value, unit);

/**
 * A page param's default as tool JSON, in the unit the tool's schema uses.
 * Tools take their defaults from the page's params this way, so a tool run
 * with no arguments always matches the page as it first opens.
 */
export const quantityDefault = <U extends string>(
  m: Measurement,
  unit: U,
): { value: number; unit: U } => ({ value: m.to(unit).scalar, unit });

export const motorDefault = (motor: Motor) => ({
  name: motor.identifier,
  quantity: motor.quantity,
});

export function toLength(m: Measurement, unit: LengthUnit): Length {
  const value = Number(m.to(unit).scalar.toFixed(DECIMALS));
  if (!Number.isFinite(value)) {
    throw new ToolInputError(
      'The inputs produced an undefined result; check for zero or extreme values.',
    );
  }
  return { value, unit };
}

/**
 * Link that opens the calculator page with this state. It serializes with the
 * page's own parsers, as the page's copy-link button does, so the two cannot
 * drift apart. Params left out open at the page's defaults.
 */
export function calculatorLink<M extends ParserMap>(
  calculator: Calculator<M>,
  state: Partial<inferParserType<M>>,
): string {
  const query = createSerializer(calculator.params, { clearOnDefault: false })(
    state,
  );
  return `${SITE}${calculator.path}?${strictlyEncodeQueryString(query.replace(/^\?/, ''))}`;
}

/** Evenly spaced rows, always keeping the last one. */
export function downsample<T>(rows: readonly T[], count: number): T[] {
  if (rows.length <= count + 1) return [...rows];
  const step = (rows.length - 1) / count;
  return Array.from(
    { length: count + 1 },
    (_, i) => rows[Math.round(i * step)],
  ).filter((row) => row !== undefined);
}

/** Picks the option whose result lands closest to the target. */
export function closestToTarget<C extends string>(
  options: { choice: C; differenceFromTarget: Length }[],
): C {
  const [best] = options.toSorted(
    (a, b) =>
      Math.abs(a.differenceFromTarget.value) -
      Math.abs(b.differenceFromTarget.value),
  );
  if (!best) throw new ToolInputError('No option fits.');
  return best.choice;
}
