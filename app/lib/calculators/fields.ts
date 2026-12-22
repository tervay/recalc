import type { ParserMap } from 'nuqs';
import * as z from 'zod';

import Measurement from '~/lib/models/Measurement';
import Motor, { ALL_MOTORS } from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import {
  BooleanParam,
  MeasurementParam,
  MotorNameParam,
  MotorParam,
  NumberParam,
  RatioParam,
  StringParam,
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
  int?: boolean;
};

export const positive: Bounds = { min: 0, minExclusive: true };
export const nonNegative: Bounds = { min: 0 };
/** A count of teeth, links, or parts. */
export const wholeCount: Bounds = { min: 1, int: true };

export type FieldMeta = Bounds & {
  label: string;
  /** Shown to people as a tooltip and to agents as the field description. */
  description?: string;
  /** Appended to the description for agents only. */
  agentNote?: string;
};

export function boundsError(
  value: number,
  { min, minExclusive, max, int }: Bounds,
  unit?: string,
): string | undefined {
  const suffix = unit ? ` ${unit}` : '';
  if (!Number.isFinite(value)) return 'Must be a number.';
  if (int && !Number.isInteger(value)) return 'Must be a whole number.';
  if (min !== undefined && (minExclusive ? value <= min : value < min)) {
    return `Must be ${minExclusive ? 'greater than' : 'at least'} ${min}${suffix}.`;
  }
  if (max !== undefined && value > max) {
    return `Must be at most ${max}${suffix}.`;
  }
  return undefined;
}

/** A number schema with the bounds in it, so agents see them up front. */
function boundedNumber({ min, minExclusive, max, int }: Bounds) {
  let schema = int ? z.int() : z.number();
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

/**
 * A field of any other type: give its query parser and the schema agents use.
 * The schema's output must be the page's value.
 */
export function defineField<T, P>(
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
  // A unit of another kind -- motor rotations for a linear speed, which the
  // page converts on its own -- has no reading here to check.
  const validate = (m: Measurement) =>
    m.isCompatible(unit)
      ? boundsError(m.to(unit).scalar, meta, unit)
      : undefined;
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
    () => boundedNumber(meta).default(defaultValue),
  );
}

const MOTOR_NAMES = ALL_MOTORS.map((m) => m.name);
const MOTOR_QUANTITY: Bounds = { min: 1, max: 12, int: true };

/** Agents send `{ name, quantity }`. */
export function motor(defaultValue: Motor, meta: FieldMeta) {
  const validate = (m: Motor) => boundsError(m.quantity, MOTOR_QUANTITY);
  return defineField(meta, MotorParam.withDefault(defaultValue), validate, () =>
    z
      .object({
        name: z.enum(MOTOR_NAMES),
        quantity: boundedNumber(MOTOR_QUANTITY),
      })
      .transform(({ name, quantity }) => Motor.fromName(name, quantity))
      .prefault({
        name: defaultValue.identifier,
        quantity: defaultValue.quantity,
      }),
  );
}

/** A motor model by name. With `noneAllowed`, an empty string means none. */
export function motorName(
  defaultValue: string,
  meta: FieldMeta & { noneAllowed?: boolean },
) {
  const options = meta.noneAllowed ? ['', ...MOTOR_NAMES] : MOTOR_NAMES;
  return defineField(
    meta,
    MotorNameParam.withDefault(defaultValue),
    (name: string) =>
      options.includes(name) ? undefined : `Unknown motor ${name}.`,
    (): z.ZodType<string> => z.enum(options).default(defaultValue),
  );
}

/**
 * Agents send one number: input turns per output turn, so above 1 is a
 * reduction and below 1 a step-up.
 */
export function ratio(defaultValue: Ratio, meta: FieldMeta) {
  const validate = (r: Ratio) => boundsError(r.asNumber(), positive);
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
      boundedNumber(positive)
        .transform((turns) =>
          turns >= 1
            ? new Ratio(turns, RatioType.REDUCTION)
            : new Ratio(1 / turns, RatioType.STEP_UP),
        )
        .prefault(defaultValue.asNumber()),
  );
}

export function boolean(defaultValue: boolean, meta: FieldMeta) {
  return defineField(
    meta,
    BooleanParam.withDefault(defaultValue),
    () => undefined,
    () => z.boolean().default(defaultValue),
  );
}

/** One of a fixed list of strings. */
export function choice<const C extends string>(
  options: readonly [C, ...C[]],
  defaultValue: NoInfer<C>,
  meta: FieldMeta,
) {
  return defineField(
    meta,
    StringParam.withDefault(defaultValue),
    (value: string) =>
      options.some((option) => option === value)
        ? undefined
        : `Must be one of ${options.join(', ')}.`,
    (): z.ZodType<C> => z.enum(options).default(defaultValue),
  );
}

/** Any field. `never` lets a field of any value type fit. */
export type Field = FieldMeta & {
  parser: ParserMap[string];
  validate: (value: never) => string | undefined;
  schema: () => z.ZodType;
};
