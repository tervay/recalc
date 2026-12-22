import { defineCalculator } from '~/lib/calculators';
import { boolean, measurement, number } from '~/lib/calculators/fields';
import Measurement from '~/lib/models/Measurement';

const teeth = { min: 1, int: true };
const positive = { min: 0, minExclusive: true };

export const beltsCalculator = defineCalculator({
  id: 'belts',
  path: '/belts',
  fields: {
    customBeltTeeth: number(125, {
      label: 'Custom Belt Teeth',
      agentNote:
        'Teeth on a belt you already chose. Used when useCustomBelt is true.',
      ...teeth,
    }),
    desiredCenter: measurement(new Measurement(5, 'in'), {
      label: 'Target Center',
      agentNote:
        'Desired center-to-center distance. Used when useCustomBelt is false.',
      ...positive,
    }),
    extraCenter: measurement(new Measurement(0, 'mm'), {
      label: 'Extra Center',
      agentNote: 'Extra center distance added for belt tension.',
      min: 0,
    }),
    p1Teeth: number(16, {
      label: 'Teeth',
      agentNote: 'Teeth on the first pulley.',
      ...teeth,
    }),
    p2Teeth: number(24, {
      label: 'Teeth',
      agentNote: 'Teeth on the second pulley.',
      ...teeth,
    }),
    pitch: measurement(new Measurement(5, 'mm'), {
      label: 'Pitch',
      agentNote: 'Belt pitch. HTD is 5 mm, GT2 is 3 mm, RT25 is 0.25 in.',
      ...positive,
    }),
    toothIncrement: number(5, {
      label: 'Tooth Increment',
      agentNote:
        'Belts come in tooth counts that are multiples of this. 5 for HTD and GT2, 8 for RT25.',
      ...teeth,
    }),
    useCustomBelt: boolean(false, {
      label: 'Use Custom Belt',
      agentNote:
        'True to find the center for customBeltTeeth; false to find the belts closest to desiredCenter.',
    }),
  },
  outputs: {
    pitchDiameter: { label: 'Pitch Diameter', unit: 'in' },
    centerDistance: { label: 'Center Distance', unit: 'in' },
    pulleyGap: { label: 'Pulley Clearance', unit: 'in' },
    error: { label: 'Error', unit: 'in' },
  },
});
