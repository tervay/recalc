import * as z from 'zod';

import Measurement from '~/lib/models/Measurement';
import Motor, { ALL_MOTORS } from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import {
  MeasurementParam,
  MotorParam,
  NumberParam,
  RatioParam,
} from '~/lib/types/queryParams';

/**
 * One calculator input, described once. The page reads its query parser,
 * label, tooltip, and validation from here, and the MCP tool reads its input
 * schema, so the two cannot disagree about defaults, units, or limits.
 */

/** Limits on a value. A measurement's limits are in the unit of its default. */
export type Bounds = {
  min?: number;
  minExclusive?: boolean;
  max?: number;
};

export type FieldMeta = Bounds & {
  label: string;
  /** Shown to people as a tooltip and to agents as the field description. */
  description?: string;
  /** Appended to the description for agents only. */
  agentNote?: string;
};

export function boundsError(
  value: number,
  { min, minExclusive, max }: Bounds,
  unit?: string,
): string | undefined {
  const suffix = unit ? ` ${unit}` : '';
  if (!Number.isFinite(value)) return 'Must be a number.';
  if (min !== undefined && (minExclusive ? value <= min : value < min)) {
    return `Must be ${minExclusive ? 'greater than' : 'at least'} ${min}${suffix}.`;
  }
  if (max !== undefined && value > max) {
    return `Must be at most ${max}${suffix}.`;
  }
  return undefined;
}

/** A number schema with the bounds in it, so agents see them up front. */
function boundedNumber(base: z.ZodNumber, { min, minExclusive, max }: Bounds) {
  let schema = base;
  if (min !== undefined)
    schema = minExclusive ? schema.gt(min) : schema.min(min);
  if (max !== undefined) schema = schema.max(max);
  return schema;
}

/** Adds a validate function's message as a zod issue. */
const checkWith =
  <T>(validate: (value: T) => string | undefined) =>
  (value: T, ctx: z.RefinementCtx) => {
    const message = validate(value);
    if (message) ctx.addIssue({ code: 'custom', message });
  };

const describe = ({ description, agentNote }: FieldMeta) => {
  const text = [description, agentNote].filter(Boolean).join(' ');
  return text ? { description: text } : {};
};

function defineField<T, P>(
  meta: FieldMeta,
  parser: P,
  validate: (value: T) => string | undefined,
  schema: () => z.ZodType<T>,
) {
  return {
    ...meta,
    parser,
    validate,
    // Built on demand so pages that never talk to agents skip the work.
    schema: () => schema().meta(describe(meta)),
  };
}

/**
 * Agents send `{ value, unit }`, with the same unit choices as the page's
 * dropdown plus the default's own unit.
 */
export function measurement(defaultValue: Measurement, meta: FieldMeta) {
  const unit = defaultValue.units();
  const validate = (m: Measurement) =>
    boundsError(m.to(unit).scalar, meta, unit);
  return defineField(
    meta,
    MeasurementParam.withDefault(defaultValue),
    validate,
    () => {
      const spelling = Measurement.choiceFor(defaultValue);
      const units = [
        ...new Set([...Measurement.choices(defaultValue), spelling]),
      ];
      return z
        .object({ value: z.number(), unit: z.enum(units) })
        .transform(({ value, unit }) => new Measurement(value, unit))
        .superRefine(checkWith(validate))
        .prefault({ value: defaultValue.scalar, unit: spelling });
    },
  );
}

export function number(defaultValue: number, meta: FieldMeta) {
  const validate = (n: number) => boundsError(n, meta);
  return defineField(
    meta,
    NumberParam.withDefault(defaultValue),
    validate,
    () => boundedNumber(z.number(), meta).default(defaultValue),
  );
}

const POSITIVE: Bounds = { min: 0, minExclusive: true };
const MOTOR_NAMES = ALL_MOTORS.map((m) => m.name);
const MOTOR_QUANTITY: Bounds = { min: 1, max: 12 };

/** Agents send `{ name, quantity }`. */
export function motor(defaultValue: Motor, meta: FieldMeta) {
  const validate = (m: Motor) => boundsError(m.quantity, MOTOR_QUANTITY);
  return defineField(meta, MotorParam.withDefault(defaultValue), validate, () =>
    z
      .object({
        name: z.enum(MOTOR_NAMES),
        quantity: boundedNumber(z.int(), MOTOR_QUANTITY),
      })
      .transform(({ name, quantity }) => Motor.fromName(name, quantity))
      .prefault({
        name: defaultValue.identifier,
        quantity: defaultValue.quantity,
      }),
  );
}

/**
 * Agents send one number: input turns per output turn, so above 1 is a
 * reduction and below 1 a step-up.
 */
export function ratio(defaultValue: Ratio, meta: FieldMeta) {
  const validate = (r: Ratio) => boundsError(r.asNumber(), POSITIVE);
  const agentNote = [
    meta.agentNote,
    'Input turns per output turn: above 1 is a reduction, below 1 a step-up.',
  ]
    .filter(Boolean)
    .join(' ');
  return defineField(
    { ...meta, agentNote },
    RatioParam.withDefault(defaultValue),
    validate,
    () =>
      boundedNumber(z.number(), POSITIVE)
        .transform((turns) =>
          turns >= 1
            ? new Ratio(turns, RatioType.REDUCTION)
            : new Ratio(1 / turns, RatioType.STEP_UP),
        )
        .prefault(defaultValue.asNumber()),
  );
}

export type Field = ReturnType<
  typeof measurement | typeof number | typeof motor | typeof ratio
>;
