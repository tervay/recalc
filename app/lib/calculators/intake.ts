import { defineCalculator } from '~/lib/calculators';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import {
  MeasurementParam,
  MotorParam,
  RatioParam,
} from '~/lib/types/queryParams';

export const intakeCalculator = defineCalculator({
  id: 'intake',
  path: '/intake',
  params: {
    motor: MotorParam.withDefault(Motor.KrakenX60sFOC(1)),
    ratio: RatioParam.withDefault(new Ratio(1.5, RatioType.REDUCTION)),
    driveMotor: MotorParam.withDefault(Motor.KrakenX60(1)),
    rollerDiameter: MeasurementParam.withDefault(new Measurement(2, 'in')),
    travelDistance: MeasurementParam.withDefault(new Measurement(15, 'in')),
    drivetrainSpeed: MeasurementParam.withDefault(
      new Measurement(17.6, 'ft/s'),
    ),
    statorCurrentLimit: MeasurementParam.withDefault(new Measurement(30, 'A')),
  },
});
