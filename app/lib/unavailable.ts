/** Stands in for a number the page has not calculated. */
export const NO_RESULT = '—';

/**
 * What to show instead of a simulation's time when it has none. A run that
 * never gets there still reports the moment it gave up, which reads as a real
 * time to goal.
 */
export function unavailableTime(
  states: readonly { success: boolean }[],
): string | undefined {
  const last = states.at(-1);
  if (last === undefined) return NO_RESULT;
  return last.success ? undefined : 'Not reached';
}
