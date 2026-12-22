import { defineCalculator } from '~/lib/calculators';
import { NumberParam } from '~/lib/types/queryParams';

export const gearsCalculator = defineCalculator({
  id: 'gears',
  path: '/gears',
  params: {
    gear1Teeth: NumberParam.withDefault(16),
    gear2Teeth: NumberParam.withDefault(36),
    gearDP: NumberParam.withDefault(20),
  },
});
