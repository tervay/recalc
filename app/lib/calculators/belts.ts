import { defineCalculator } from '~/lib/calculators';
import Measurement from '~/lib/models/Measurement';
import {
  BooleanParam,
  MeasurementParam,
  NumberParam,
} from '~/lib/types/queryParams';

export const beltsCalculator = defineCalculator({
  id: 'belts',
  path: '/belts',
  params: {
    customBeltTeeth: NumberParam.withDefault(125),
    desiredCenter: MeasurementParam.withDefault(new Measurement(5, 'in')),
    extraCenter: MeasurementParam.withDefault(new Measurement(0, 'mm')),
    p1Teeth: NumberParam.withDefault(16),
    p2Teeth: NumberParam.withDefault(24),
    pitch: MeasurementParam.withDefault(new Measurement(5, 'mm')),
    toothIncrement: NumberParam.withDefault(5),
    useCustomBelt: BooleanParam.withDefault(false),
  },
});
