import Measurement from '~/lib/models/Measurement';
import type Motor from '~/lib/models/Motor';
import type Ratio from '~/lib/models/Ratio';

/**
 * Flywheel math shared by the flywheel page and its MCP tool, so both report
 * the same numbers for the same setup.
 */

/** Time constant of the battery-voltage filter both simulations use. */
export const BATTERY_VOLTAGE_FILTER_SECONDS = 0.1;

/** MOI of a solid disk: m r^2 / 2. */
export const diskMOI = (weight: Measurement, diameter: Measurement) =>
  weight.mul(diameter.div(2).mul(diameter.div(2))).div(2);

/** MOI of a solid sphere: 2 m r^2 / 5. */
export const sphereMOI = (weight: Measurement, diameter: Measurement) =>
  weight.mul(diameter.div(2).mul(diameter.div(2))).mul(2 / 5);

/** A wheel geared to the shooter. Its MOI is reflected through the ratio. */
export type GearedWheel = { moi: Measurement; ratio: Ratio };

/**
 * Combined MOI of the shooter assembly on the load side, before the motor
 * gearing. FlywheelSim expects this; it applies the motor gearing itself.
 */
export function combinedFlywheelMOI(
  shooterMOI: Measurement,
  geared: readonly GearedWheel[],
): Measurement {
  return geared.reduce((total, { moi, ratio }) => {
    const r = ratio.asNumber();
    return total.add(moi.div(r === 0 ? 1 : r * r));
  }, shooterMOI);
}

/** MOI reflected to the motor shaft. */
export const effectiveFlywheelMOI = (combinedMOI: Measurement, ratio: Ratio) =>
  ratio.asNumber() === 0
    ? new Measurement(0, 'in2*lbs')
    : combinedMOI.div(Math.pow(ratio.asNumber(), 2)).to('in2*lbs');

/** Shooter free speed: the fastest the motors can spin it. */
export const maxShooterSpeed = (motor: Motor, ratio: Ratio) =>
  ratio.asNumber() === 0
    ? new Measurement(0, 'rpm')
    : motor.freeSpeed.div(ratio.asNumber());
