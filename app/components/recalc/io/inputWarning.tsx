/**
 * Why an input's value is not allowed, shown under the field. Plain text rather
 * than a tooltip, because tooltips never open on touch screens.
 */
export function InputWarning({
  id,
  message,
  testId,
}: {
  /** Point the input's `aria-describedby` here. */
  id: string;
  message: string;
  testId: string;
}) {
  return (
    <p id={id} className="text-xs text-destructive" data-testid={testId}>
      {message}
    </p>
  );
}
