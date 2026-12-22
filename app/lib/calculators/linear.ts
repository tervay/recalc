import * as z from 'zod';

import { defineCalculator } from '~/lib/calculators';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import { zBeltProfileSchema } from '~/lib/types/pulleys';
import {
  BooleanParam,
  MeasurementParam,
  MotorParam,
  NumberParam,
  RatioParam,
  StringParam,
} from '~/lib/types/queryParams';
import { zChainTypeSchema } from '~/lib/types/sprockets';

/** A custom diameter, or the pitch diameter of a pulley or sprocket. */
export const zSpoolTypeSchema = z.union([
  z.literal('custom'),
  zBeltProfileSchema,
  zChainTypeSchema,
]);

export const linearCalculator = defineCalculator({
  id: 'linear',
  path: '/linear',
  params: {
    motor: MotorParam.withDefault(Motor.KrakenX60sFOC(1)),
    travelDistance: MeasurementParam.withDefault(new Measurement(60, 'in')),
    spoolDiameter: MeasurementParam.withDefault(new Measurement(1, 'in')),
    spoolType: StringParam.withDefault('custom'),
    spoolTeeth: NumberParam.withDefault(18),
    load: MeasurementParam.withDefault(new Measurement(5, 'lb')),
    ratio: RatioParam.withDefault(new Ratio(2, RatioType.REDUCTION)),
    efficiency: NumberParam.withDefault(100),
    statorLimit: MeasurementParam.withDefault(new Measurement(80, 'A')),
    supplyLimit: MeasurementParam.withDefault(new Measurement(60, 'A')),
    supplyVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
    angle: MeasurementParam.withDefault(new Measurement(90, 'deg')),
    batteryResistance: MeasurementParam.withDefault(
      new Measurement(0.015, 'Ohm'),
    ),
    cascade: BooleanParam.withDefault(false),
    enableCustomMaxVelocity: BooleanParam.withDefault(false),
    maxVelocity: MeasurementParam.withDefault(new Measurement(2, 'm/s')),
    enableCustomMaxAcceleration: BooleanParam.withDefault(false),
    maxAcceleration: MeasurementParam.withDefault(new Measurement(10, 'm/s^2')),
    qPosition: MeasurementParam.withDefault(new Measurement(0.02, 'm')),
    qVelocity: MeasurementParam.withDefault(new Measurement(0.4, 'm/s')),
    rVolts: MeasurementParam.withDefault(new Measurement(12, 'V')),
    sensorDelay: MeasurementParam.withDefault(new Measurement(1, 'ms')),
    feedbackDt: MeasurementParam.withDefault(new Measurement(1, 'ms')),
    kalmanFilterPositionStdDev: MeasurementParam.withDefault(
      new Measurement(2, 'in'),
    ),
    kalmanFilterVelocityStdDev: MeasurementParam.withDefault(
      new Measurement(40, 'in/s'),
    ),
    kalmanFilterEncoderPositionStdDev: MeasurementParam.withDefault(
      new Measurement(0.001, 'in'),
    ),
  },
});
