import { defineCalculator } from '~/lib/calculators';
import { choice, measurement, motorName } from '~/lib/calculators/fields';
import Measurement from '~/lib/models/Measurement';
import { ALL_MOTORS } from '~/lib/models/Motor';

const positive = { min: 0, minExclusive: true };

export const motorsCalculator = defineCalculator({
  id: 'motors',
  path: '/motors',
  fields: {
    motor: motorName(ALL_MOTORS[0].name, { label: 'Motor' }),
    motorB: motorName('', {
      label: 'Compare To',
      agentNote:
        'A second motor to report alongside the first. Empty for none.',
      noneAllowed: true,
    }),
    xAxisMode: choice(['absolute', 'relative', 'geared'], 'absolute', {
      label: 'X Axis',
    }),
    statorLimit: measurement(new Measurement(90, 'A'), {
      label: 'Stator Limit',
      agentNote: 'Stator current limit for the curve.',
      ...positive,
    }),
    supplyLimit: measurement(new Measurement(60, 'A'), {
      label: 'Supply Limit',
      agentNote: 'Supply current limit for the curve.',
      ...positive,
    }),
    supplyVoltage: measurement(new Measurement(12, 'V'), {
      label: 'Supply Voltage',
      agentNote: 'Battery voltage.',
      ...positive,
    }),
    statorVoltage: measurement(new Measurement(12, 'V'), {
      label: 'Stator Voltage',
      agentNote: 'Voltage the motor controller commands.',
      ...positive,
    }),
  },
  outputs: {},
});
