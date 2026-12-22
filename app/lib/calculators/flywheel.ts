import { defineCalculator } from '~/lib/calculators';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import {
  BooleanParam,
  MeasurementParam,
  MotorParam,
  NumberParam,
  RatioParam,
  StringParam,
} from '~/lib/types/queryParams';

export const flywheelCalculator = defineCalculator({
  id: 'flywheel',
  path: '/flywheel',
  params: {
    motor: MotorParam.withDefault(Motor.KrakenX60sFOC(2)),
    ratio: RatioParam.withDefault(new Ratio(1, RatioType.REDUCTION)),
    statorLimit: MeasurementParam.withDefault(new Measurement(80, 'A')),
    supplyLimit: MeasurementParam.withDefault(new Measurement(60, 'A')),
    supplyVoltage: MeasurementParam.withDefault(new Measurement(12.6, 'V')),
    batteryResistance: MeasurementParam.withDefault(
      new Measurement(0.015, 'Ohm'),
    ),
    shooterDiameter: MeasurementParam.withDefault(new Measurement(4, 'in')),
    shooterWeight: MeasurementParam.withDefault(new Measurement(1, 'lb')),
    shooterTargetSpeed: MeasurementParam.withDefault(
      new Measurement(3000, 'rpm'),
    ),
    customShooterMoi: MeasurementParam.withDefault(
      new Measurement(4.5, 'in2*lbs'),
    ),
    useCustomShooterMoi: BooleanParam.withDefault(false),
    flywheelDiameter: MeasurementParam.withDefault(new Measurement(4, 'in')),
    flywheelWeight: MeasurementParam.withDefault(new Measurement(1.5, 'lb')),
    customFlywheelMoi: MeasurementParam.withDefault(
      new Measurement(3, 'in2*lbs'),
    ),
    useCustomFlywheelMoi: BooleanParam.withDefault(false),
    flywheelEnabled: BooleanParam.withDefault(false),
    flywheelToShooterRatio: RatioParam.withDefault(
      new Ratio(1, RatioType.REDUCTION),
    ),
    projectileDiameter: MeasurementParam.withDefault(new Measurement(5, 'in')),
    projectileWeight: MeasurementParam.withDefault(new Measurement(0.5, 'lb')),
    ballInitialVelocity: MeasurementParam.withDefault(
      new Measurement(0, 'ft/s'),
    ),
    ballInitialSpin: MeasurementParam.withDefault(new Measurement(0, 'rpm')),
    shooterMode: StringParam.withDefault('single-hooded'),
    useCustomBallMoi: BooleanParam.withDefault(false),
    customBallMoi: MeasurementParam.withDefault(
      new Measurement(2.5, 'in2*lbs'),
    ),
    secondaryShooterDiameter: MeasurementParam.withDefault(
      new Measurement(4, 'in'),
    ),
    secondaryShooterWeight: MeasurementParam.withDefault(
      new Measurement(1, 'lb'),
    ),
    secondaryShooterToShooterRatio: RatioParam.withDefault(
      new Ratio(1, RatioType.REDUCTION),
    ),
    useCustomSecondaryShooterMoi: BooleanParam.withDefault(false),
    customSecondaryShooterMoi: MeasurementParam.withDefault(
      new Measurement(4.5, 'in2*lbs'),
    ),
    efficiency: NumberParam.withDefault(100),
    qVelocity: MeasurementParam.withDefault(new Measurement(50, 'rpm')),
    rVolts: MeasurementParam.withDefault(new Measurement(12, 'V')),
    sensorDelay: MeasurementParam.withDefault(new Measurement(1, 'ms')),
    feedbackDt: MeasurementParam.withDefault(new Measurement(1, 'ms')),
  },
});
