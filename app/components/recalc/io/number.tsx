import { cn } from 'cn';
import { useId, useState } from 'react';

import { InputWarning } from '~/components/recalc/io/inputWarning';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import type { HasStateHook } from '~/lib/types/common';

/**
 * The text in the box is what the user is editing; the number is what everyone
 * downstream reads. An empty box means zero -- there is no such thing as an
 * absent value here.
 */
function readProxy(text: string) {
  return text === '' ? 0 : Number(text);
}

export default function NumberInput({
  stateHook,
  label,
  tooltip,
  testId,
  labelAbove,
  hideLabel,
  min,
  validate,
}: HasStateHook<number> & {
  label: string;
  tooltip?: string;
  testId?: string;
  labelAbove?: boolean;
  /** Keeps the label for screen readers only, when a heading already shows it. */
  hideLabel?: boolean;
  min?: number;
  /** Returns why a value is not allowed; such a value never reaches the setter. */
  validate?: (value: number) => string | undefined;
}) {
  const [value, setValue] = stateHook;
  const inputId = useId();
  const warningId = useId();
  const [proxyValue, setProxyValue] = useState(value.toString());

  // Adopt a value that changed elsewhere, but leave the text alone when it
  // already means that number: an in-progress edit -- an emptied box, a typed
  // "2." -- would otherwise be rewritten out from under the cursor. Adjusting
  // during render rather than in an effect avoids painting the stale text
  // first.
  //
  // Compared with `Object.is`, matching how React itself decides a value
  // changed. A bare `!==` would call a NaN -- which an upstream divide by zero
  // can produce -- different from itself on every render, and loop forever.
  const [lastValue, setLastValue] = useState(value);
  if (!Object.is(value, lastValue)) {
    setLastValue(value);
    if (!Object.is(value, readProxy(proxyValue))) {
      setProxyValue(value.toString());
    }
  }

  // Writes are driven by edits, not by an effect watching the text, so merely
  // mounting an input reports nothing to the state hook.
  const commit = (text: string) => {
    setProxyValue(text);
    if (validate?.(readProxy(text)) === undefined) setValue(readProxy(text));
  };
  const invalid = validate?.(readProxy(proxyValue));

  return (
    <div className={labelAbove ? 'flex flex-col' : 'flex flex-row'}>
      {tooltip === undefined ? (
        <Label
          htmlFor={inputId}
          className={cn(
            labelAbove
              ? 'mb-1 text-xs text-muted-foreground'
              : 'mr-2 text-nowrap',
            hideLabel && 'sr-only',
          )}
        >
          {label}
        </Label>
      ) : (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <Label
                htmlFor={inputId}
                className={
                  labelAbove
                    ? 'mb-1 text-xs text-muted-foreground'
                    : 'mr-2 text-nowrap'
                }
              >
                {label}
              </Label>
            </TooltipTrigger>
            <TooltipContent>{tooltip}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      <div className="flex w-full min-w-0 flex-col gap-1">
        <Input
          type="number"
          min={min}
          id={inputId}
          value={proxyValue}
          aria-invalid={invalid === undefined ? undefined : true}
          aria-describedby={invalid === undefined ? undefined : warningId}
          data-rejected={invalid === undefined ? undefined : true}
          onChange={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              const currentValue = Number(proxyValue) || 0;
              const step = e.shiftKey ? 10 : 1;
              const newValue =
                e.key === 'ArrowUp' ? currentValue + step : currentValue - step;
              commit(newValue.toString());
              e.preventDefault();
            }
          }}
          data-testid={testId}
        />
        {invalid !== undefined && (
          <InputWarning
            id={warningId}
            message={invalid}
            testId={testId ? `${testId}Warning` : 'number-input-warning'}
          />
        )}
      </div>
    </div>
  );
}

export function NumberOutput({
  state,
  label,
  roundTo = 3,
  testId,
}: {
  state: number;
  label: string;
  roundTo?: number;
  testId?: string;
}) {
  const inputId = useId();
  const stringified = state.toFixed(roundTo);

  return (
    <div className="flex flex-row">
      <Label htmlFor={inputId} className="mr-2 text-nowrap">
        {label}
      </Label>
      <Input
        type="number"
        id={inputId}
        disabled
        placeholder={label}
        value={stringified}
        className="disabled:bg-muted disabled:text-foreground"
        data-testid={testId}
      />
    </div>
  );
}

export function NumberDisplayOutput({
  state,
  label,
  roundTo = 0,
  testId,
  compact = false,
}: {
  state: number;
  label: string;
  roundTo?: number;
  testId?: string;
  compact?: boolean;
}) {
  const stringified = state.toFixed(roundTo);

  return (
    <div
      className={cn(
        'flex',
        compact
          ? 'items-baseline gap-1.5'
          : 'flex-col gap-0.5 rounded-lg border bg-muted/30 px-3 py-2',
      )}
    >
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span
        className={cn(
          'tabular-nums',
          compact ? 'text-sm font-medium' : 'text-xl font-semibold',
        )}
        data-testid={testId}
      >
        {stringified}
      </span>
    </div>
  );
}
