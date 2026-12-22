import * as z from 'zod';

import {
  calculateClosestCenters,
  calculateCustomBeltCenter,
} from '~/lib/math/belts';
import { calculateCenters } from '~/lib/math/chains';
import { calculateSpacing } from '~/lib/math/gears';
import { calculateInverseRatio, calculateNetRatio } from '~/lib/math/ratio';
import Measurement from '~/lib/models/Measurement';
import { SimplePulley } from '~/lib/models/Pulley';
import { sprocketPitchDiameter } from '~/lib/models/Sprocket';

/**
 * Agent-facing adapters over the calculator math. Each tool validates its
 * input, calls the same functions the calculator pages use, and returns plain
 * JSON. The math reports impossible setups as zeros, which a page can show as
 * "no result" but an agent could read as a real dimension, so the adapters
 * turn those cases into ToolInputError instead.
 *
 * This module must not import anything that loads the WPILib WASM bundle
 * (such as Motor or queryParams), because it is bundled into the MCP Worker.
 */

const SITE = 'https://reca.lc';
const DECIMALS = 4;

export class ToolInputError extends Error {
  override name = 'ToolInputError';
}

export const LENGTH_UNITS = ['in', 'mm', 'cm', 'm', 'ft'] as const;
const lengthUnitSchema = z.enum(LENGTH_UNITS);
type LengthUnit = z.infer<typeof lengthUnitSchema>;

const lengthSchema = z.object({
  value: z.number().finite(),
  unit: lengthUnitSchema,
});
type Length = z.infer<typeof lengthSchema>;

const teeth = (description: string) =>
  z.int().positive().max(1000).meta({ description });

const toMeasurement = ({ value, unit }: Length) => new Measurement(value, unit);

function toLength(m: Measurement, unit: LengthUnit): Length {
  const value = Number(m.to(unit).scalar.toFixed(DECIMALS));
  if (!Number.isFinite(value)) {
    throw new ToolInputError(
      'The inputs produced an undefined result; check for zero or extreme values.',
    );
  }
  return { value, unit };
}

/** Builds a calculator link in the same query format the pages read. */
function calculatorLink(
  path: string,
  params: Record<string, string | number | boolean | Length>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    search.set(
      key,
      typeof value === 'object'
        ? JSON.stringify(toMeasurement(value).toDict())
        : String(value),
    );
  }
  return `${SITE}${path}?${search.toString()}`;
}

// ratio

export const ratioInputSchema = z.object({
  stages: z
    .array(
      z.tuple([
        z
          .number()
          .positive()
          .meta({ description: 'Driving (input side) teeth' }),
        z
          .number()
          .positive()
          .meta({ description: 'Driven (output side) teeth' }),
      ]),
    )
    .min(1)
    .max(20)
    .meta({
      description:
        'Stages in order from the motor, each [driving teeth, driven teeth]. Example: [[12, 60], [18, 36]].',
    }),
});

export function ratio(input: z.input<typeof ratioInputSchema>) {
  const { stages } = ratioInputSchema.parse(input);
  const netRatio = calculateNetRatio(stages);
  const reduction = calculateInverseRatio(netRatio);
  const label =
    netRatio <= 1
      ? `${reduction.toFixed(3)}:1 reduction`
      : `${netRatio.toFixed(3)}:1 overdrive`;
  return {
    netRatio,
    reduction,
    label,
    link: calculatorLink('/ratio', { ratioPairs: JSON.stringify(stages) }),
  };
}

// gear_center_distance

export const gearCenterDistanceInputSchema = z.object({
  gear1Teeth: teeth('Teeth on the first gear'),
  gear2Teeth: teeth('Teeth on the second gear'),
  diametralPitch: z.number().positive().default(20).meta({
    description:
      'Diametral pitch (teeth per inch of pitch diameter). FRC gears are usually 20 DP.',
  }),
  outputUnit: lengthUnitSchema.default('in'),
});

export function gearCenterDistance(
  input: z.input<typeof gearCenterDistanceInputSchema>,
) {
  const { gear1Teeth, gear2Teeth, diametralPitch, outputUnit } =
    gearCenterDistanceInputSchema.parse(input);
  return {
    centerDistance: toLength(
      calculateSpacing(gear1Teeth, gear2Teeth, diametralPitch),
      outputUnit,
    ),
    link: calculatorLink('/gears', {
      gear1Teeth,
      gear2Teeth,
      gearDP: diametralPitch,
    }),
  };
}

// chain_centers

export const chainCentersInputSchema = z.object({
  pitch: lengthSchema
    .default({ value: 0.25, unit: 'in' })
    .meta({ description: 'Chain pitch. #25 is 0.25 in, #35 is 0.375 in.' }),
  sprocket1Teeth: teeth('Teeth on the first sprocket'),
  sprocket2Teeth: teeth('Teeth on the second sprocket'),
  targetCenter: lengthSchema.meta({
    description: 'Desired center-to-center distance',
  }),
  extraCenter: lengthSchema.optional().meta({
    description: 'Extra center distance added for tensioning or chain stretch',
  }),
  allowHalfLinks: z
    .boolean()
    .default(false)
    .meta({ description: 'Allow odd link counts (needs a half link)' }),
});

export function chainCenters(input: z.input<typeof chainCentersInputSchema>) {
  const parsed = chainCentersInputSchema.parse(input);
  const unit = parsed.targetCenter.unit;
  const extraCenter = parsed.extraCenter ?? { value: 0, unit };
  const pitch = toMeasurement(parsed.pitch);
  const targetCenter = toMeasurement(parsed.targetCenter);

  const minimumCenter = sprocketPitchDiameter(pitch, parsed.sprocket1Teeth)
    .add(sprocketPitchDiameter(pitch, parsed.sprocket2Teeth))
    .div(2);
  if (targetCenter.lt(minimumCenter)) {
    throw new ToolInputError(
      `Target center must be at least ${toLength(minimumCenter, unit).value} ${unit} for these sprockets.`,
    );
  }

  const result = calculateCenters(
    pitch,
    parsed.sprocket1Teeth,
    parsed.sprocket2Teeth,
    targetCenter,
    toMeasurement(extraCenter),
    parsed.allowHalfLinks,
  );
  const options = (['smaller', 'larger'] as const)
    .filter((choice) => result[choice].links > 0)
    .map((choice) => ({
      choice,
      links: result[choice].links,
      centerDistance: toLength(result[choice].distance, unit),
      differenceFromTarget: toLength(result[choice].differenceFromTarget, unit),
    }));
  if (options.length === 0) {
    throw new ToolInputError('No chain fits these sprockets at this center.');
  }

  return {
    options,
    recommended: closest(options),
    link: calculatorLink('/chains', {
      pitch: parsed.pitch,
      p1Teeth: parsed.sprocket1Teeth,
      p2Teeth: parsed.sprocket2Teeth,
      desiredCenter: parsed.targetCenter,
      extraCenter,
      allowHalfLinks: parsed.allowHalfLinks,
    }),
  };
}

// belt_centers

export const beltCentersInputSchema = z.object({
  pitch: lengthSchema.default({ value: 5, unit: 'mm' }).meta({
    description: 'Belt pitch. HTD is 5 mm, GT2 is 3 mm, RT25 is 0.25 in.',
  }),
  toothIncrement: z.int().positive().max(100).default(5).meta({
    description:
      'Belts come in tooth counts that are multiples of this. 5 for HTD and GT2, 8 for RT25.',
  }),
  pulley1Teeth: teeth('Teeth on the first pulley'),
  pulley2Teeth: teeth('Teeth on the second pulley'),
  targetCenter: lengthSchema.optional().meta({
    description: 'Desired center-to-center distance. Give this or beltTeeth.',
  }),
  beltTeeth: teeth(
    'Teeth on a belt you already chose. Give this or targetCenter.',
  ).optional(),
  extraCenter: lengthSchema
    .optional()
    .meta({ description: 'Extra center distance added for belt tension' }),
  outputUnit: lengthUnitSchema.optional().meta({
    description:
      'Unit for results. Defaults to the unit of targetCenter, or in.',
  }),
});

export function beltCenters(input: z.input<typeof beltCentersInputSchema>) {
  const parsed = beltCentersInputSchema.parse(input);
  if (
    (parsed.targetCenter === undefined) ===
    (parsed.beltTeeth === undefined)
  ) {
    throw new ToolInputError('Give exactly one of targetCenter and beltTeeth.');
  }
  const unit = parsed.outputUnit ?? parsed.targetCenter?.unit ?? 'in';
  const extraCenter = parsed.extraCenter ?? { value: 0, unit };
  const pitch = toMeasurement(parsed.pitch);
  const p1 = new SimplePulley(parsed.pulley1Teeth, pitch);
  const p2 = new SimplePulley(parsed.pulley2Teeth, pitch);

  const describe = (
    choice: 'smaller' | 'larger' | 'chosen',
    r: ReturnType<typeof calculateCustomBeltCenter>,
  ) => ({
    choice,
    beltTeeth: r.belt.teeth,
    beltLength: toLength(r.belt.length, unit),
    centerDistance: toLength(r.distance, unit),
    gapBetweenPulleys: toLength(r.gapBetweenPulleys, unit),
    pulley1TeethInMesh: r.p1TeethInMesh,
    pulley2TeethInMesh: r.p2TeethInMesh,
  });

  const link = (extra: Record<string, number | boolean | Length>) =>
    calculatorLink('/belts', {
      pitch: parsed.pitch,
      toothIncrement: parsed.toothIncrement,
      p1Teeth: parsed.pulley1Teeth,
      p2Teeth: parsed.pulley2Teeth,
      extraCenter,
      ...extra,
    });

  if (parsed.beltTeeth !== undefined) {
    const result = calculateCustomBeltCenter(
      p1,
      p2,
      parsed.beltTeeth,
      toMeasurement(extraCenter),
    );
    if (result.distance.scalar <= 0) {
      throw new ToolInputError(
        `A ${parsed.beltTeeth}-tooth belt is too short to wrap these pulleys.`,
      );
    }
    return {
      options: [describe('chosen', result)],
      recommended: 'chosen' as const,
      link: link({ useCustomBelt: true, customBeltTeeth: parsed.beltTeeth }),
    };
  }

  const target = parsed.targetCenter ?? { value: 0, unit };
  const targetCenter = toMeasurement(target);
  const minimumCenter = p1.pitchDiameter.add(p2.pitchDiameter).div(2);
  if (targetCenter.lt(minimumCenter)) {
    throw new ToolInputError(
      `Target center must be at least ${toLength(minimumCenter, unit).value} ${unit} for these pulleys.`,
    );
  }

  const result = calculateClosestCenters(
    p1,
    p2,
    targetCenter,
    toMeasurement(extraCenter),
    parsed.toothIncrement,
  );
  const options = (['smaller', 'larger'] as const)
    .filter((choice) => result[choice].belt.teeth > 0)
    .map((choice) => ({
      ...describe(choice, result[choice]),
      differenceFromTarget: toLength(result[choice].differenceFromTarget, unit),
    }));
  if (options.length === 0) {
    throw new ToolInputError('No belt fits these pulleys at this center.');
  }

  return {
    options,
    recommended: closest(options),
    link: link({ useCustomBelt: false, desiredCenter: target }),
  };
}

function closest<C extends string>(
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
