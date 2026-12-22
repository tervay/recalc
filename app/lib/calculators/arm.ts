import { defineCalculator } from '~/lib/calculators';
import { measurement, motor, number, ratio } from '~/lib/calculators/fields';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';

const positive = { min: 0, minExclusive: true };
const nonNegative = { min: 0 };

export const armCalculator = defineCalculator({
  id: 'arm',
  path: '/arm',
  fields: {
    motor: motor(Motor.KrakenX60sFOC(1), {
      label: 'Motor',
      description: 'Motor model and how many drive the arm.',
    }),
    ratio: ratio(new Ratio(100, RatioType.REDUCTION), {
      label: 'Ratio',
      description: 'Gear ratio from the motor to the arm.',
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
    statorVoltage: measurement(new Measurement(12, 'V'), {
      label: 'Stator Voltage',
      description: 'The voltage applied to the stator.',
      agentNote: 'This is what the motor controller commands during the move.',
      ...positive,
    }),
    batteryResistance: measurement(new Measurement(0.015, 'Ohm'), {
      label: 'Battery Resistance',
      description: 'The resistance of the battery.',
      ...nonNegative,
    }),
    armLength: measurement(new Measurement(24, 'in'), {
      label: 'Arm Length',
      description:
        'The length of the arm from the motor to the center of the load.',
      agentNote: 'The load is modeled as a point mass at this distance.',
      ...positive,
    }),
    minAngle: measurement(new Measurement(0, 'deg'), {
      label: 'Min Angle',
      description: 'The minimum angle the arm can move to.',
      agentNote:
        'Measured from horizontal (0 is horizontal, 90 deg straight up). The up move starts here.',
    }),
    maxAngle: measurement(new Measurement(90, 'deg'), {
      label: 'Max Angle',
      description: 'The maximum angle the arm can move to.',
      agentNote: 'Measured from horizontal. The down move starts here.',
    }),
    efficiency: number(100, {
      label: 'Efficiency',
      description:
        'The efficiency of the arm and gearbox. Typically ~92-97% per stage.',
      agentNote: 'In percent.',
      ...positive,
      max: 100,
    }),
    load: measurement(new Measurement(5, 'lb'), {
      label: 'Load',
      description: 'The weight of the load.',
      agentNote:
        'Moment of inertia is load times arm length squared; the arm structure itself is not modeled separately.',
      ...positive,
    }),
    qPosition: measurement(new Measurement(2, 'deg'), {
      label: 'Q Position',
      description:
        "Maximum tolerable position error (Bryson's rule). Smaller values make the controller more aggressive about correcting position error.",
      ...positive,
    }),
    qVelocity: measurement(new Measurement(40, 'deg/s'), {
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
  },
  outputs: {
    goingUpTimeToGoal: { label: 'Time to Goal (Up)', unit: 's' },
    goingDownTimeToGoal: { label: 'Time to Goal (Down)', unit: 's' },
    kV: { label: 'kV', unit: 'V*s/rad' },
    kA: { label: 'kA', unit: 'V*s^2/rad' },
    kG: { label: 'kG', unit: 'V' },
    feedbackKP: { label: 'Feedback kP', unit: 'V/rad' },
    feedbackKD: { label: 'Feedback kD', unit: 'V*s/rad' },
  },
});
