import * as z from 'zod';

import { defineCalculator } from '~/lib/calculators';
import {
  boolean,
  defineField,
  nonNegative,
  number,
  ratio,
  wholeCount,
} from '~/lib/calculators/fields';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import {
  type Bore,
  type StageFamily,
  zBoreSchema,
  zStageFamilySchema,
} from '~/lib/types/common';
import {
  BoreListParam,
  StageConstraintListParam,
} from '~/lib/types/queryParams';

const MAX_STAGES = 3;

const allow = (label: string, defaultValue: boolean, what = label) =>
  boolean(defaultValue, { label, agentNote: `Allow ${what}.` });

const teeth = (label: string, defaultValue: number) =>
  number(defaultValue, { label, ...wholeCount, max: 200 });

const DEFAULT_BORES: Bore[] = ['1/2" Hex', 'SplineXS'];

export const ratioFinderCalculator = defineCalculator({
  id: 'ratio-finder',
  path: '/ratio-finder',
  fields: {
    minGearTeeth: teeth('Min Gear Teeth', 6),
    maxGearTeeth: teeth('Max Gear Teeth', 84),
    minPulleyTeeth: teeth('Min Pulley Teeth', 8),
    maxPulleyTeeth: teeth('Max Pulley Teeth', 84),
    minSprocketTeeth: teeth('Min Sprocket Teeth', 8),
    maxSprocketTeeth: teeth('Max Sprocket Teeth', 84),
    enableREV: allow('REV', true, 'REV parts'),
    enableWCP: allow('WCP', true, 'WCP parts'),
    enableAM: allow('AndyMark', true, 'AndyMark parts'),
    enableTTB: allow('Thrifty', true, 'Thrifty parts'),
    enableLastAnvil: allow('LastAnvil', true, 'LastAnvil parts'),
    enableSDS: allow('SDS', true, 'SDS parts'),
    enableSwyft: allow('Swyft', true, 'Swyft parts'),
    enablePlanetaries: allow('Planetaries', true, 'planetary gearboxes'),
    enable20DP: allow('20DP', true, '20DP gears'),
    enable32DP: allow('32DP', false, '32DP gears'),
    enableGT2: allow('GT2', false, 'GT2 belts'),
    enableHTD: allow('HTD', true, 'HTD belts'),
    enableRT25: allow('RT25', true, 'RT25 belts'),
    enable25Chain: allow('#25', true, '#25 chain'),
    enable35Chain: allow('#35', true, '#35 chain'),
    enableBore12Hex: allow('1/2" Hex', true, '1/2" Hex bores after the motor'),
    enableBore38Hex: allow('3/8" Hex', false, '3/8" Hex bores after the motor'),
    enableBore1125: allow(
      '1.125" Round',
      false,
      '1.125" Round bores after the motor',
    ),
    enableBoreMAXSpline: allow(
      'MAXSpline',
      true,
      'MAXSpline bores after the motor',
    ),
    enableBoreSplineXL: allow(
      'SplineXL',
      true,
      'SplineXL bores after the motor',
    ),
    enableBore5mmHex: allow('5mm Hex', false, '5mm Hex bores after the motor'),
    enableBore14Round: allow(
      '1/4" Round',
      false,
      '1/4" Round bores after the motor',
    ),
    enableBoreHXL: allow('HXL', true, 'HXL bores after the motor'),
    targetReduction: ratio(new Ratio(20, RatioType.REDUCTION), {
      label: 'Ratio',
    }),
    targetReductionErrorThreshold: number(0.25, {
      label: 'Target Error Threshold',
      agentNote:
        'Largest accepted difference between a solution and the target, in ratio units (0.25 accepts 19.75:1 to 20.25:1 for a 20:1 target).',
      ...nonNegative,
    }),
    enableCustomGears: allow(
      'Custom Gears',
      false,
      'gear tooth counts no vendor sells',
    ),
    enableCustomPulleys: allow(
      'Custom Pulleys',
      false,
      'pulley tooth counts no vendor sells',
    ),
    enableCustomSprockets: allow(
      'Custom Sprockets',
      false,
      'sprocket tooth counts no vendor sells',
    ),
    startingBore: defineField(
      {
        label: 'Starting Bores',
        agentNote:
          'Bores the first stage can mount on: the motor shaft (such as SplineXS, Falcon, Vortex) or an input shaft such as 1/2" Hex.',
      },
      BoreListParam.withDefault(DEFAULT_BORES),
      (bores: Bore[]) =>
        bores.length > 0 ? undefined : 'Pick at least one bore.',
      () =>
        z
          .array(zBoreSchema)
          .min(1)
          .refine((b) => new Set(b).size === b.length, 'Bores must not repeat.')
          .default(DEFAULT_BORES),
    ),
    // Empty array == "Auto" (unconstrained stage count and per-stage type).
    stageConstraints: defineField(
      {
        label: 'Transmission Type Per Stage',
        agentNote:
          'Families allowed in each stage, in order from the motor, such as [["Belt"], ["Gear"]]. An empty entry allows any family. The search uses one or two stages, and three only when nothing shorter reaches the target.',
      },
      StageConstraintListParam.withDefault([]),
      (stages: StageFamily[][]) =>
        stages.length <= MAX_STAGES
          ? undefined
          : `At most ${MAX_STAGES} stages.`,
      () => z.array(z.array(zStageFamilySchema)).max(MAX_STAGES).default([]),
    ),
  },
  outputs: {},
});
