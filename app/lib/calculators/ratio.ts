import { defineCalculator } from '~/lib/calculators';
import { type RatioPair, RatioPairListParam } from '~/lib/types/queryParams';

const DEFAULT_STAGES: RatioPair[] = [
  [18, 72],
  [24, 48],
];

export const ratioCalculator = defineCalculator({
  id: 'ratio',
  path: '/ratio',
  params: {
    ratioPairs: RatioPairListParam.withDefault(DEFAULT_STAGES),
  },
});
