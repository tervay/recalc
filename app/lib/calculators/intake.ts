import { defineCalculator } from '~/lib/calculators';
import { measurement, motor, ratio } from '~/lib/calculators/fields';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';

const positive = { min: 0, minExclusive: true };

export const intakeCalculator = defineCalculator({
  id: 'intake',
  path: '/intake',
  fields: {
    motor: motor(Motor.KrakenX60sFOC(1), {
      label: 'Motor',
      agentNote: 'Motor model and how many drive the rollers.',
    }),
    ratio: ratio(new Ratio(1.5, RatioType.REDUCTION), {
      label: 'Ratio',
      agentNote: 'From the motor to the rollers.',
    }),
    driveMotor: motor(Motor.KrakenX60(1), { label: 'Drive Motor' }),
    rollerDiameter: measurement(new Measurement(2, 'in'), {
      label: 'Roller Diameter',
      description:
        'Diameter of the roller wheels/drum/etc that is moving the game piece.',
      ...positive,
    }),
    travelDistance: measurement(new Measurement(15, 'in'), {
      label: 'Travel Distance',
      description:
        'Distance the game piece is intended to travel across the intake.',
      ...positive,
    }),
    drivetrainSpeed: measurement(new Measurement(17.6, 'ft/s'), {
      label: 'Drivetrain Speed',
      description: 'The floor speed of your drivetrain.',
      agentNote:
        'Recommended ratios spin the roller surface at twice this speed.',
      ...positive,
    }),
    statorCurrentLimit: measurement(new Measurement(30, 'A'), {
      label: 'Stator Current Limit',
      description: 'The maximum current the stator can draw.',
      agentNote: 'Per motor.',
      ...positive,
    }),
  },
  outputs: {
    surfaceSpeed: {
      label: 'Linear Speed',
      unit: 'ft/s',
      description: 'Surface speed of the wheels moving the game piece.',
    },
    timeToGoal: {
      label: 'Time to Goal',
      unit: 's',
      description:
        'Time required for the game piece to travel the distance specified.',
    },
  },
});
