import { defineCalculator } from '~/lib/calculators';
import { boolean, measurement, number } from '~/lib/calculators/fields';
import Measurement from '~/lib/models/Measurement';

const teeth = { min: 1, int: true };

export const chainsCalculator = defineCalculator({
  id: 'chains',
  path: '/chains',
  fields: {
    pitch: measurement(new Measurement(0.25, 'in'), {
      label: 'Pitch',
      agentNote: 'Chain pitch. #25 is 0.25 in, #35 is 0.375 in.',
      min: 0,
      minExclusive: true,
    }),
    p1Teeth: number(16, {
      label: 'Teeth',
      agentNote: 'Teeth on the first sprocket.',
      ...teeth,
    }),
    p2Teeth: number(36, {
      label: 'Teeth',
      agentNote: 'Teeth on the second sprocket.',
      ...teeth,
    }),
    desiredCenter: measurement(new Measurement(5, 'in'), {
      label: 'Desired Center',
      agentNote: 'Desired center-to-center distance. Results use its unit.',
      min: 0,
      minExclusive: true,
    }),
    extraCenter: measurement(new Measurement(0, 'in'), {
      label: 'Extra Center',
      agentNote: 'Extra center distance added for tensioning or chain stretch.',
      min: 0,
    }),
    allowHalfLinks: boolean(false, {
      label: 'Allow Half Links',
      agentNote: 'Allow odd link counts (needs a half link).',
    }),
  },
  outputs: {
    pitchDiameter: { label: 'Pitch Diameter', unit: 'in' },
    centerDistance: { label: 'Center Distance', unit: 'in' },
    error: { label: 'Error', unit: 'in' },
  },
});
