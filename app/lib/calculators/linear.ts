import * as z from 'zod';

import { defineCalculator } from '~/lib/calculators';
import {
  boolean,
  choice,
  measurement,
  motor,
  number,
  ratio,
} from '~/lib/calculators/fields';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import { zBeltProfileSchema } from '~/lib/types/pulleys';
import { zChainTypeSchema } from '~/lib/types/sprockets';

/** A custom diameter, or the pitch diameter of a pulley or sprocket. */
const SPOOL_TYPES = [
  'custom',
  ...zBeltProfileSchema.options,
  ...zChainTypeSchema.options,
] as const;
export const zSpoolTypeSchema = z.enum(SPOOL_TYPES);

const positive = { min: 0, minExclusive: true };
const nonNegative = { min: 0 };

export const linearCalculator = defineCalculator({
  id: 'linear',
  path: '/linear',
  fields: {
    motor: motor(Motor.KrakenX60sFOC(1), {
      label: 'Motor',
      agentNote: 'Motor model and how many drive the mechanism.',
    }),
    travelDistance: measurement(new Measurement(60, 'in'), {
      label: 'Travel Distance',
      description:
        'The distance the elevator will travel. This is the distance from the starting position to the end position.',
      ...positive,
    }),
    spoolDiameter: measurement(new Measurement(1, 'in'), {
      label: 'Spool Diameter',
      description:
        'The diameter of the spool or wheel that the elevator rigging is wrapped around.',
      agentNote: 'Used when spoolType is custom.',
      ...positive,
    }),
    spoolType: choice(SPOOL_TYPES, 'custom', {
      label: 'Spool',
      agentNote:
        'The drum, pulley, or sprocket that pulls the carriage. custom uses spoolDiameter; the belt and chain types use the pitch diameter for spoolTeeth.',
    }),
    spoolTeeth: number(18, {
      label: 'Teeth',
      agentNote:
        'Pulley or sprocket tooth count, used when spoolType is not custom.',
      min: 1,
      int: true,
    }),
    load: measurement(new Measurement(5, 'lb'), {
      label: 'Load',
      agentNote: 'Mass of the carriage and everything it carries.',
      ...positive,
    }),
    ratio: ratio(new Ratio(2, RatioType.REDUCTION), {
      label: 'Ratio',
      agentNote: 'From the motor to the spool.',
    }),
    efficiency: number(100, {
      label: 'Efficiency %',
      description:
        'The efficiency of the motor and gearbox. Typically ~92-97% per stage.',
      ...positive,
      max: 100,
    }),
    statorLimit: measurement(new Measurement(80, 'A'), {
      label: 'Stator Limit',
      description: 'The current limit applied to the stator.',
      agentNote: 'Per motor.',
      ...positive,
    }),
    supplyLimit: measurement(new Measurement(60, 'A'), {
      label: 'Supply Limit',
      description:
        'The current limit applied to the supply (battery). This is *not* supported by REVLib, so make sure the supply power limit is higher than the stator power limit for REV motors.',
      agentNote: 'Per motor.',
      ...positive,
    }),
    supplyVoltage: measurement(new Measurement(12, 'V'), {
      label: 'Supply Voltage',
      description: 'The voltage available from the supply (battery) at rest.',
      ...positive,
    }),
    angle: measurement(new Measurement(90, 'deg'), {
      label: 'Angle',
      agentNote:
        'Angle of travel from horizontal: 90 deg is a vertical elevator, 0 a horizontal slide.',
    }),
    batteryResistance: measurement(new Measurement(0.015, 'Ohm'), {
      label: 'Battery Resistance',
      description:
        'The effective resistance of the battery. Includes wire runs.',
      ...nonNegative,
    }),
    cascade: boolean(false, {
      label: 'Cascade',
      description:
        'Enable for a two-stage cascade elevator, where the carriage moves twice as far and twice as fast as the driven first stage. Load and outputs are for the carriage. Stage weight, three-stage cascades, and continuous rigging are not modeled.',
    }),
    enableCustomMaxVelocity: boolean(false, {
      label: 'Custom',
      agentNote:
        'Use maxVelocity as the profile cruise velocity. When false, the fastest velocity the motor can track is used.',
    }),
    maxVelocity: measurement(new Measurement(2, 'm/s'), {
      label: 'Custom',
      description:
        'Maximum trapezoidal profile velocity. Choose motor rotations per second to enter it in rotor units.',
      agentNote: 'Used when enableCustomMaxVelocity is true.',
      ...positive,
    }),
    enableCustomMaxAcceleration: boolean(false, {
      label: 'Custom',
      agentNote:
        'Use maxAcceleration as the profile acceleration. When false, the fastest acceleration the motor can track is used.',
    }),
    maxAcceleration: measurement(new Measurement(10, 'm/s^2'), {
      label: 'Custom',
      description:
        'Maximum trapezoidal profile acceleration. Choose motor rotations per second squared to enter it in rotor units.',
      agentNote: 'Used when enableCustomMaxAcceleration is true.',
      ...positive,
    }),
    qPosition: measurement(new Measurement(0.02, 'm'), {
      label: 'Q Position',
      description:
        "Maximum tolerable position error (Bryson's rule). Smaller values make the controller more aggressive about correcting position error.",
      ...positive,
    }),
    qVelocity: measurement(new Measurement(0.4, 'm/s'), {
      label: 'Q Velocity',
      description:
        "Maximum tolerable velocity error (Bryson's rule). Smaller values make the controller more aggressive about correcting velocity error.",
      ...positive,
    }),
    rVolts: measurement(new Measurement(12, 'V'), {
      label: 'R (Volts)',
      description:
        "Maximum tolerable control effort in volts (Bryson's rule). Larger values reduce aggressiveness and limit output voltage.",
      ...positive,
    }),
    sensorDelay: measurement(new Measurement(1, 'ms'), {
      label: 'Sensor Delay',
      description:
        'The delay time for the sensor. This is used to compensate for the sensor delay.',
      ...nonNegative,
    }),
    feedbackDt: measurement(new Measurement(1, 'ms'), {
      label: 'Control Loop Period',
      description:
        'The period of the control loop that will run the PID controller (e.g. the main robot loop, or a faster onboard motor controller loop). Used to compute the discrete-time Feedback Gains below.',
      ...positive,
    }),
    kalmanFilterPositionStdDev: measurement(new Measurement(2, 'in'), {
      label: 'Kalman Filter Position Std Dev',
      description:
        'The standard deviation of the position error for the Kalman filter.',
      ...positive,
    }),
    kalmanFilterVelocityStdDev: measurement(new Measurement(40, 'in/s'), {
      label: 'Kalman Filter Velocity Std Dev',
      description:
        'The standard deviation of the velocity error for the Kalman filter.',
      ...positive,
    }),
    kalmanFilterEncoderPositionStdDev: measurement(
      new Measurement(0.001, 'in'),
      {
        label: 'Kalman Filter Encoder Position Std Dev',
        description:
          'The standard deviation of the encoder position error for the Kalman filter.',
        ...positive,
      },
    ),
  },
  outputs: {
    spoolPitchDiameter: { label: 'Pitch Diameter', unit: 'in' },
    timeToGoal: { label: 'Time to Goal', unit: 's' },
    stallLoad: { label: 'Stall Load', unit: 'lbs' },
    endError: { label: 'End Error', unit: 'in' },
    guessedMaxVelocity: { label: 'Guessed', unit: 'in/s' },
    guessedMaxAcceleration: { label: 'Guessed', unit: 'in/s2' },
    kV: { label: 'kV', unit: 'V*s/m' },
    kA: { label: 'kA', unit: 'V*s^2/m' },
    kG: { label: 'kG', unit: 'V' },
    feedbackKP: { label: 'Feedback kP', unit: 'V/m' },
    feedbackKD: { label: 'Feedback kD', unit: 'V*s/m' },
  },
});
