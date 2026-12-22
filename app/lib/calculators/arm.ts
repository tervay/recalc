import { defineCalculator } from '~/lib/calculators';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import {
  MeasurementParam,
  MotorParam,
  NumberParam,
  RatioParam,
} from '~/lib/types/queryParams';

export const armCalculator = defineCalculator({
  id: 'arm',
  path: '/arm',
  params: {
    motor: MotorParam.withDefault(Motor.KrakenX60sFOC(1)),
    ratio: RatioParam.withDefault(new Ratio(100, RatioType.REDUCTION)),
    statorLimit: MeasurementParam.withDefault(new Measurement(80, 'A')),
    supplyLimit: MeasurementParam.withDefault(new Measurement(60, 'A')),
    supplyVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
    statorVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
    batteryResistance: MeasurementParam.withDefault(
      new Measurement(0.015, 'Ohm'),
    ),
    armLength: MeasurementParam.withDefault(new Measurement(24, 'in')),
    minAngle: MeasurementParam.withDefault(new Measurement(0, 'deg')),
    maxAngle: MeasurementParam.withDefault(new Measurement(90, 'deg')),
    efficiency: NumberParam.withDefault(100),
    load: MeasurementParam.withDefault(new Measurement(5, 'lb')),
    qPosition: MeasurementParam.withDefault(new Measurement(2, 'deg')),
    qVelocity: MeasurementParam.withDefault(new Measurement(40, 'deg/s')),
    rVolts: MeasurementParam.withDefault(new Measurement(12, 'V')),
    sensorDelay: MeasurementParam.withDefault(new Measurement(1, 'ms')),
    feedbackDt: MeasurementParam.withDefault(new Measurement(1, 'ms')),
  },
});
