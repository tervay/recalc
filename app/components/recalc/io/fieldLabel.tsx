import { cn } from 'cn';

import { Label } from '~/components/ui/label';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';

/**
 * The label of a number field, with its help in a tooltip. The label itself is
 * the trigger, not a button around it, so Tab goes straight to the input. Give
 * the input the same text as `aria-description`, since the tooltip only opens
 * on hover.
 */
export function FieldLabel({
  htmlFor,
  label,
  tooltip,
  labelAbove,
  hideLabel,
}: {
  htmlFor: string;
  label: string;
  tooltip?: string;
  labelAbove?: boolean;
  /** Keeps the label for screen readers only, when a heading already shows it. */
  hideLabel?: boolean;
}) {
  const labelEl = (
    <Label
      htmlFor={htmlFor}
      className={cn(
        labelAbove
          ? 'mb-1 w-fit text-xs text-muted-foreground'
          : 'mr-2 text-nowrap',
        hideLabel && 'sr-only',
      )}
    >
      {label}
    </Label>
  );
  if (tooltip === undefined) return labelEl;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger render={labelEl} />
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
