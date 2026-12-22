import { defineCalculator } from '~/lib/calculators';
import Measurement from '~/lib/models/Measurement';
import { ALL_MOTORS } from '~/lib/models/Motor';
import {
  MeasurementParam,
  MotorNameParam,
  StringParam,
} from '~/lib/types/queryParams';

export const motorsCalculator = defineCalculator({
  id: 'motors',
  path: '/motors',
  params: {
    motor: MotorNameParam.withDefault(ALL_MOTORS[0].name),
    motorB: MotorNameParam.withDefault(''),
    xAxisMode: StringParam.withDefault('absolute'),
    statorLimit: MeasurementParam.withDefault(new Measurement(90, 'A')),
    supplyLimit: MeasurementParam.withDefault(new Measurement(60, 'A')),
    supplyVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
    statorVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
  },
});
