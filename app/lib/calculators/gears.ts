import { defineCalculator } from '~/lib/calculators';
import { number, positive, wholeCount } from '~/lib/calculators/fields';

export const gearsCalculator = defineCalculator({
  id: 'gears',
  path: '/gears',
  fields: {
    gear1Teeth: number(16, { label: 'Gear 1 Teeth', ...wholeCount }),
    gear2Teeth: number(36, { label: 'Gear 2 Teeth', ...wholeCount }),
    gearDP: number(20, {
      label: 'Gear DP',
      agentNote:
        'Diametral pitch (teeth per inch of pitch diameter). FRC gears are usually 20 DP.',
      ...positive,
    }),
  },
  outputs: {
    spacing: { label: 'Center Distance', unit: 'in' },
  },
});
