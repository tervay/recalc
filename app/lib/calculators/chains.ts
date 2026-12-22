import { defineCalculator } from '~/lib/calculators';
import Measurement from '~/lib/models/Measurement';
import {
  BooleanParam,
  MeasurementParam,
  NumberParam,
} from '~/lib/types/queryParams';

export const chainsCalculator = defineCalculator({
  id: 'chains',
  path: '/chains',
  params: {
    pitch: MeasurementParam.withDefault(new Measurement(0.25, 'in')),
    p1Teeth: NumberParam.withDefault(16),
    p2Teeth: NumberParam.withDefault(36),
    desiredCenter: MeasurementParam.withDefault(new Measurement(5, 'in')),
    extraCenter: MeasurementParam.withDefault(new Measurement(0, 'in')),
    allowHalfLinks: BooleanParam.withDefault(false),
  },
});
