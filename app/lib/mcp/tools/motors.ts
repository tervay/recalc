import * as z from 'zod';

import { motorsCalculator } from '~/lib/calculators/motors';
import { calculatePowerAtCurrent } from '~/lib/math/motors';
import { generateMotorCurve } from '~/lib/math/motors.worker';
import { calculatorLink, downsample } from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import Measurement from '~/lib/models/Measurement';
import Motor, { ALL_MOTORS, completeMotorSpecs } from '~/lib/models/Motor';

const MOTOR_NAMES = ALL_MOTORS.map((m) => m.name);
const CURVE_SAMPLES = 20;
const DECIMALS = 4;
const PAGE = motorsCalculator.params;
// The page's comparison table starts at this current; it is not a page param.
const TABLE_CURRENT_AMPS = 60;

const motorNameSchema = z.enum(MOTOR_NAMES);

export const motorsInputSchema = z.object({
  motor: motorNameSchema.default(PAGE.motor.defaultValue),
  compareWith: motorNameSchema.optional().meta({
    description: 'A second motor to report alongside the first',
  }),
  statorLimitAmps: z
    .number()
    .positive()
    .default(PAGE.statorLimit.defaultValue.to('A').scalar)
    .meta({ description: 'Stator current limit for the curve' }),
  supplyLimitAmps: z
    .number()
    .positive()
    .default(PAGE.supplyLimit.defaultValue.to('A').scalar)
    .meta({ description: 'Supply current limit for the curve' }),
  statorVoltage: z
    .number()
    .positive()
    .default(PAGE.statorVoltage.defaultValue.to('V').scalar)
    .meta({ description: 'Voltage the motor controller commands' }),
  supplyVoltage: z
    .number()
    .positive()
    .default(PAGE.supplyVoltage.defaultValue.to('V').scalar)
    .meta({ description: 'Battery voltage, in volts' }),
  currentDrawAmps: z.number().positive().default(TABLE_CURRENT_AMPS).meta({
    description:
      'Current at which peak power is computed, and the ceiling on current for max efficiency. Separate from the curve limits, as on the page.',
  }),
});

type Input = z.output<typeof motorsInputSchema>;

const round = (value: number) => Number(value.toFixed(DECIMALS));

function out(m: Measurement, unit: string) {
  const value = round(m.to(unit).scalar);
  if (!Number.isFinite(value)) {
    throw new ToolInputError(
      'The inputs produced an undefined result; check for zero or extreme values.',
    );
  }
  return { value, unit };
}

async function describeMotor(name: string, input: Input) {
  const motor = Motor.fromName(name, 1);
  const specs = ALL_MOTORS.find((m) => m.name === name);
  if (!specs) throw new ToolInputError(`Unknown motor ${name}.`);
  const { motorWeight, controllerWeight } = completeMotorSpecs(specs);
  const currentDraw = new Measurement(input.currentDrawAmps, 'A');

  const states = await generateMotorCurve({
    motor: motor.toDict(),
    statorLimit: new Measurement(input.statorLimitAmps, 'A').toDict(),
    supplyLimit: new Measurement(input.supplyLimitAmps, 'A').toDict(),
    statorVoltage: new Measurement(input.statorVoltage, 'V').toDict(),
    supplyVoltage: new Measurement(input.supplyVoltage, 'V').toDict(),
  });

  return {
    name,
    freeSpeed: out(motor.freeSpeed, 'rpm'),
    stallTorque: out(motor.stallTorque, 'N*m'),
    stallCurrent: out(motor.stallCurrent, 'A'),
    freeCurrent: out(motor.freeCurrent, 'A'),
    kT: out(motor.kT, 'N*m/A'),
    weightWithController: out(motorWeight.add(controllerWeight), 'lb'),
    peakPower: out(
      calculatePowerAtCurrent(
        Measurement.min(motor.stallCurrent, currentDraw),
        motor,
      ),
      'W',
    ),
    maxEfficiencyPercent: round(
      motor.maxEfficiencyAtCurrentLimit(currentDraw) * 100,
    ),
    curve: downsample(states, CURVE_SAMPLES).map((s) => ({
      rpm: round(s.angularVelocityRPM),
      currentAmps: round(s.currentDrawAmps),
      torqueNm: round(s.torqueNewtonMeters),
      efficiencyPercent: round(s.efficiency * 100),
    })),
  };
}

export async function motors(input: Input) {
  const names = input.compareWith
    ? [input.motor, input.compareWith]
    : [input.motor];
  const link = calculatorLink(motorsCalculator, {
    motor: input.motor,
    motorB: input.compareWith ?? '',
    statorLimit: new Measurement(input.statorLimitAmps, 'A'),
    supplyLimit: new Measurement(input.supplyLimitAmps, 'A'),
    statorVoltage: new Measurement(input.statorVoltage, 'V'),
    supplyVoltage: new Measurement(input.supplyVoltage, 'V'),
  });
  return {
    motors: await Promise.all(names.map((name) => describeMotor(name, input))),
    link,
  };
}

export const motorsTool = defineCalculatorTool({
  calculator: motorsCalculator,
  title: 'Motor reference',
  description:
    'Spec sheet values for one FRC motor, or two side by side: free speed, stall torque and current, free current, kT, weight with controller, peak power and max efficiency at a given current, and the WPILib torque, current, and efficiency curve under the given current limits and voltage. Values are per motor.',
  examples: [
    'Compare a Kraken X60 and a NEO Vortex with a 60 A stator limit.',
    'What are the free speed and stall torque of a Kraken X44?',
    'How efficient is a CIM at 10 A compared with 60 A?',
  ],
  inputSchema: motorsInputSchema,
  run: motors,
});
