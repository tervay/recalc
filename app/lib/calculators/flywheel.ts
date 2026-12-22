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

export const SHOOTER_MODES = [
  'single-hooded',
  'dual-shooter',
  'compound',
] as const;

const positive = { min: 0, minExclusive: true };
const MOI_NOTE = 'Moment of inertia from CAD.';
const DISK_NOTE = 'instead of the solid-disk estimate from diameter and weight';
const SECONDARY_NOTE = 'Used in dual-shooter and compound modes.';

export const flywheelCalculator = defineCalculator({
  id: 'flywheel',
  path: '/flywheel',
  fields: {
    motor: motor(Motor.KrakenX60sFOC(2), {
      label: 'Motor',
      agentNote: 'Motor model and how many drive the shooter.',
    }),
    ratio: ratio(new Ratio(1, RatioType.REDUCTION), {
      label: 'Ratio',
      agentNote: 'From the motor to the shooter wheel.',
    }),
    statorLimit: measurement(new Measurement(80, 'A'), {
      label: 'Stator Limit',
      agentNote: 'Per motor.',
      ...positive,
    }),
    supplyLimit: measurement(new Measurement(60, 'A'), {
      label: 'Supply Limit',
      agentNote: 'Per motor.',
      ...positive,
    }),
    supplyVoltage: measurement(new Measurement(12.6, 'V'), {
      label: 'Supply Voltage',
      agentNote: 'Battery voltage at rest.',
      ...positive,
    }),
    batteryResistance: measurement(new Measurement(0.015, 'Ohm'), {
      label: 'Battery Resistance',
      min: 0,
    }),
    shooterDiameter: measurement(new Measurement(4, 'in'), {
      label: 'Shooter Diameter',
      agentNote: 'The wheel that touches the ball.',
      ...positive,
    }),
    shooterWeight: measurement(new Measurement(1, 'lb'), {
      label: 'Shooter Weight',
      ...positive,
    }),
    shooterTargetSpeed: measurement(new Measurement(3000, 'rpm'), {
      label: 'Shooter Target Speed',
      agentNote: 'Shooter-wheel speed to spin up to.',
      ...positive,
    }),
    customShooterMoi: measurement(new Measurement(4.5, 'in2*lbs'), {
      label: 'Custom Shooter MOI',
      agentNote: `${MOI_NOTE} Used when useCustomShooterMoi is true.`,
      ...positive,
    }),
    useCustomShooterMoi: boolean(false, {
      label: 'Use Custom Shooter MOI',
      agentNote: `Use customShooterMoi ${DISK_NOTE}.`,
    }),
    flywheelDiameter: measurement(new Measurement(4, 'in'), {
      label: 'Flywheel Diameter',
      ...positive,
    }),
    flywheelWeight: measurement(new Measurement(1.5, 'lb'), {
      label: 'Flywheel Weight',
      ...positive,
    }),
    customFlywheelMoi: measurement(new Measurement(3, 'in2*lbs'), {
      label: 'Custom Flywheel MOI',
      agentNote: `${MOI_NOTE} Used when useCustomFlywheelMoi is true.`,
      ...positive,
    }),
    useCustomFlywheelMoi: boolean(false, {
      label: 'Use Custom Flywheel MOI',
      agentNote: `Use customFlywheelMoi ${DISK_NOTE}.`,
    }),
    flywheelEnabled: boolean(false, {
      label: 'Enabled',
      agentNote: 'Add extra flywheel mass geared to the shooter.',
    }),
    flywheelToShooterRatio: ratio(new Ratio(1, RatioType.REDUCTION), {
      label: 'Flywheel to Shooter Ratio',
      agentNote: 'Shooter-wheel turns per flywheel turn.',
    }),
    projectileDiameter: measurement(new Measurement(5, 'in'), {
      label: 'Projectile Diameter',
      ...positive,
    }),
    projectileWeight: measurement(new Measurement(0.5, 'lb'), {
      label: 'Projectile Weight',
      ...positive,
    }),
    ballInitialVelocity: measurement(new Measurement(0, 'ft/s'), {
      label: 'Ball Initial Velocity',
    }),
    ballInitialSpin: measurement(new Measurement(0, 'rpm'), {
      label: 'Ball Initial Spin',
    }),
    shooterMode: choice(SHOOTER_MODES, 'single-hooded', {
      label: 'Type',
      agentNote:
        'single-hooded: one wheel and a hood. dual-shooter: two wheels on opposite sides of the ball. compound: two wheels on the same side.',
    }),
    useCustomBallMoi: boolean(false, {
      label: 'Use Custom Ball MOI',
      agentNote:
        'Use customBallMoi instead of the solid-sphere estimate from diameter and weight.',
    }),
    customBallMoi: measurement(new Measurement(2.5, 'in2*lbs'), {
      label: 'Custom Ball MOI',
      agentNote: `${MOI_NOTE} Used when useCustomBallMoi is true.`,
      ...positive,
    }),
    secondaryShooterDiameter: measurement(new Measurement(4, 'in'), {
      label: 'Secondary Shooter Diameter',
      agentNote: SECONDARY_NOTE,
      ...positive,
    }),
    secondaryShooterWeight: measurement(new Measurement(1, 'lb'), {
      label: 'Secondary Shooter Weight',
      agentNote: SECONDARY_NOTE,
      ...positive,
    }),
    secondaryShooterToShooterRatio: ratio(new Ratio(1, RatioType.REDUCTION), {
      label: 'Secondary to Primary Ratio',
      agentNote: `Shooter-wheel turns per secondary-wheel turn. ${SECONDARY_NOTE}`,
    }),
    useCustomSecondaryShooterMoi: boolean(false, {
      label: 'Use Custom Secondary Shooter MOI',
      agentNote: `Use customSecondaryShooterMoi ${DISK_NOTE}.`,
    }),
    customSecondaryShooterMoi: measurement(new Measurement(4.5, 'in2*lbs'), {
      label: 'Custom Secondary Shooter MOI',
      agentNote: `${MOI_NOTE} Used when useCustomSecondaryShooterMoi is true.`,
      ...positive,
    }),
    efficiency: number(100, {
      label: 'Efficiency (%)',
      ...positive,
      max: 100,
    }),
    qVelocity: measurement(new Measurement(50, 'rpm'), {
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
      min: 0,
    }),
    feedbackDt: measurement(new Measurement(1, 'ms'), {
      label: 'Control Loop Period',
      description:
        'The period of the control loop that will run the PID controller (e.g. the main robot loop, or a faster onboard motor controller loop). Used to compute the discrete-time Feedback Gains below.',
      ...positive,
    }),
  },
  outputs: {
    maxAchievableShooterRpm: { label: 'Max Achievable RPM', unit: 'rpm' },
    derivedShooterMoi: { label: 'Shooter MOI', unit: 'in2*lbs' },
    derivedSecondaryShooterMoi: {
      label: 'Secondary Shooter MOI',
      unit: 'in2*lbs',
    },
    derivedFlywheelMoi: { label: 'Flywheel MOI', unit: 'in2*lbs' },
    derivedBallMoi: { label: 'Ball MOI', unit: 'in2*lbs' },
    spinupTime: { label: 'Spinup Time', unit: 's' },
    recoveryTime: { label: 'Recovery Time', unit: 's' },
    kV: { label: 'kV', unit: 'V*s/rad' },
    kA: { label: 'kA', unit: 'V*s^2/rad' },
    effectiveMoi: { label: 'Effective MOI', unit: 'in2*lbs' },
    feedbackKP: { label: 'Feedback kP', unit: 'V*s/rad' },
    ballExitVelocity: { label: 'Ball Exit Velocity', unit: 'ft/s' },
    ballSpinRate: { label: 'Ball Spin Rate', unit: 'rpm' },
    energyToBall: { label: 'Energy to Ball', unit: 'J' },
    speedDrop: { label: 'Speed Drop', unit: 'rpm' },
    postShotSpeed: { label: 'Post-Shot Speed', unit: 'rpm' },
  },
});
