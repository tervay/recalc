import { defineCalculator } from '~/lib/calculators';
import {
  boolean,
  measurement,
  nonNegative,
  number,
  positive,
  wholeCount,
} from '~/lib/calculators/fields';
import Measurement from '~/lib/models/Measurement';

export const chainsCalculator = defineCalculator({
  id: 'chains',
  path: '/chains',
  fields: {
    pitch: measurement(new Measurement(0.25, 'in'), {
      label: 'Pitch',
      agentNote: 'Chain pitch. #25 is 0.25 in, #35 is 0.375 in.',
      ...positive,
    }),
    p1Teeth: number(16, {
      label: 'Teeth',
      agentNote: 'Teeth on the first sprocket.',
      ...wholeCount,
    }),
    p2Teeth: number(36, {
      label: 'Teeth',
      agentNote: 'Teeth on the second sprocket.',
      ...wholeCount,
    }),
    desiredCenter: measurement(new Measurement(5, 'in'), {
      label: 'Desired Center',
      agentNote: 'Desired center-to-center distance. Results use its unit.',
      ...positive,
    }),
    extraCenter: measurement(new Measurement(0, 'in'), {
      label: 'Extra Center',
      agentNote: 'Extra center distance added for tensioning or chain stretch.',
      ...nonNegative,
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
