import { defineCalculator } from '~/lib/calculators';
import { number } from '~/lib/calculators/fields';

const teeth = { min: 1, int: true };

export const gearsCalculator = defineCalculator({
  id: 'gears',
  path: '/gears',
  fields: {
    gear1Teeth: number(16, { label: 'Gear 1 Teeth', ...teeth }),
    gear2Teeth: number(36, { label: 'Gear 2 Teeth', ...teeth }),
    gearDP: number(20, {
      label: 'Gear DP',
      agentNote:
        'Diametral pitch (teeth per inch of pitch diameter). FRC gears are usually 20 DP.',
      min: 0,
      minExclusive: true,
    }),
  },
  outputs: {
    spacing: { label: 'Center Distance', unit: 'in' },
  },
});
