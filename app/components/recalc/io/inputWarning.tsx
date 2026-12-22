import TriangleAlertIcon from '~icons/lucide/triangle-alert';

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';

/** The warning icon beside an input, with the reason in its tooltip. */
export function InputWarning({
  message,
  testId,
}: {
  message: string;
  testId: string;
}) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              aria-label={message}
              className="shrink-0 text-destructive"
              data-testid={testId}
            >
              <TriangleAlertIcon className="size-4" />
            </button>
          }
        />
        <TooltipContent>{message}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
