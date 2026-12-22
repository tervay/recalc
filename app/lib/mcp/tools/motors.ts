import * as z from 'zod';

import { motorsCalculator } from '~/lib/calculators/motors';
import { calculatePowerAtCurrent } from '~/lib/math/motors';
import { generateMotorCurve } from '~/lib/math/motors.worker';
import {
  calculatorLink,
  calculatorSchema,
  downsample,
  out,
  round,
} from '~/lib/mcp/io';
import { defineCalculatorTool, ToolInputError } from '~/lib/mcp/tool';
import Measurement from '~/lib/models/Measurement';
import Motor, { ALL_MOTORS, completeMotorSpecs } from '~/lib/models/Motor';

const CURVE_SAMPLES = 20;
// The page's comparison table starts at this current; it is not a page param.
const TABLE_CURRENT_AMPS = 60;

export const motorsInputSchema = calculatorSchema(motorsCalculator)
  .omit({ xAxisMode: true })
  .extend({
    currentDrawAmps: z.number().positive().default(TABLE_CURRENT_AMPS).meta({
      description:
        'Current at which peak power is computed, and the ceiling on current for max efficiency. Separate from the curve limits, as on the page.',
    }),
  });

type Input = z.output<typeof motorsInputSchema>;

async function describeMotor(name: string, input: Input) {
  const motor = Motor.fromName(name, 1);
  const specs = ALL_MOTORS.find((m) => m.name === name);
  if (!specs) throw new ToolInputError(`Unknown motor ${name}.`);
  const { motorWeight, controllerWeight } = completeMotorSpecs(specs);
  const currentDraw = new Measurement(input.currentDrawAmps, 'A');

  const states = await generateMotorCurve({
    motor: motor.toDict(),
    statorLimit: input.statorLimit.toDict(),
    supplyLimit: input.supplyLimit.toDict(),
    statorVoltage: input.statorVoltage.toDict(),
    supplyVoltage: input.supplyVoltage.toDict(),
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

export async function motors({ currentDrawAmps, ...state }: Input) {
  const names = [state.motor, state.motorB].filter(Boolean);
  return {
    motors: await Promise.all(
      names.map((name) => describeMotor(name, { currentDrawAmps, ...state })),
    ),
    link: calculatorLink(motorsCalculator, state),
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
