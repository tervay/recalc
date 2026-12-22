import * as z from 'zod';

import { defineCalculator } from '~/lib/calculators';
import { boundsError, defineField, positive } from '~/lib/calculators/fields';
import { type RatioPair, RatioPairListParam } from '~/lib/types/queryParams';

const DEFAULT_STAGES: RatioPair[] = [
  [18, 72],
  [24, 48],
];

/** Checks one tooth count; the page runs it on each box. */
export const validateTeeth = (teeth: number) => boundsError(teeth, positive);

export const ratioCalculator = defineCalculator({
  id: 'ratio',
  path: '/ratio',
  fields: {
    ratioPairs: defineField(
      {
        label: 'Stages',
        agentNote:
          'Stages in order from the motor, each [driving teeth, driven teeth]. Example: [[12, 60], [18, 36]].',
      },
      RatioPairListParam.withDefault(DEFAULT_STAGES),
      (pairs: RatioPair[]) => pairs.flat().map(validateTeeth).find(Boolean),
      () => {
        const teethSchema = z.number().positive();
        return z
          .array(z.tuple([teethSchema, teethSchema]))
          .min(1)
          .max(20)
          .default(DEFAULT_STAGES);
      },
    ),
  },
  outputs: {},
});
