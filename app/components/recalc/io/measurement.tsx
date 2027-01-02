import { cn } from 'cn';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { InputWarning } from '~/components/recalc/io/inputWarning';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '~/components/ui/tooltip';
import { convertAcrossDomains } from '~/lib/math/motorRotations';
import Measurement from '~/lib/models/Measurement';
import type { HasStateHook } from '~/lib/types/common';

/**
 * Two measurements agree here only when the number and the unit both match.
 * `Measurement.eq` compares physical quantity, so it calls `0 in` and `0 ft` --
 * or `12 in` and `1 ft`, or `5 J` and `5 N*m` -- the same. Under that guard a
 * unit change never reaches the parent, and a value arriving in another unit is
 * never adopted. `Object.is` rather than `===` so a scalar that is not equal to
 * itself cannot report a change on every render and loop, matching `number.tsx`.
 */
function sameReading(a: Measurement, b: Measurement) {
  return Object.is(a.scalar, b.scalar) && a.units() === b.units();
}

// A raw `units()` string can name an option the dropdown does not list, which
// leaves the trigger blank and the current unit unreachable.
const selectableUnit = (meas: Measurement, choices: string[]) =>
  Measurement.choiceFor(meas, choices);

export function MeasurementInput({
  stateHook,
  label,
  tooltip,
  disabled,
  error,
  testId,
  labelAbove,
  units,
  validate,
}: HasStateHook<Measurement> & {
  label: string;
  tooltip?: string;
  disabled?: () => boolean;
  error?: string;
  testId?: string;
  labelAbove?: boolean;
  units?: string[];
  /** Returns why a value is not allowed; such a value never reaches the setter. */
  validate?: (value: Measurement) => string | undefined;
}) {
  const [meas, setMeas] = stateHook;
  const inputId = useId();
  const warningId = useId();

  const kinds = useMemo(
    () => units ?? Measurement.choices(meas),
    [meas, units],
  );
  const [unit, setUnit] = useState(() => selectableUnit(meas, kinds));
  const [proxyValue, setProxyValue] = useState(() => meas.scalar.toString());
  const lastInternalMeas = useRef(meas);

  const scalar =
    proxyValue !== '' && proxyValue !== '0' ? Number(proxyValue) : 0;

  const typed = useMemo(() => new Measurement(scalar, unit), [scalar, unit]);
  const invalid = validate?.(typed);
  const shownError = error ?? invalid;

  useEffect(() => {
    if (
      invalid === undefined &&
      !sameReading(typed, lastInternalMeas.current)
    ) {
      lastInternalMeas.current = typed;
      setMeas(typed);
    }
  }, [typed, invalid, setMeas]);

  useEffect(() => {
    if (!sameReading(meas, lastInternalMeas.current)) {
      lastInternalMeas.current = meas;
      setUnit(selectableUnit(meas, kinds));
      setProxyValue(meas.scalar.toString());
    }
  }, [meas, kinds]);

  const labelEl =
    tooltip === undefined ? (
      <Label
        htmlFor={inputId}
        className={
          labelAbove ? 'mb-1 text-xs text-muted-foreground' : 'mr-2 text-nowrap'
        }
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
    );

  const errorEl =
    shownError === undefined ? null : (
      <InputWarning
        id={warningId}
        message={shownError}
        testId={testId ? `${testId}Warning` : 'measurement-input-warning'}
      />
    );

  return (
    <div className={labelAbove ? 'flex flex-col' : 'flex flex-row'}>
      {labelEl}
      <div className="flex w-full min-w-0 flex-col gap-1">
        <div className="flex flex-row">
          <Input
            type="number"
            id={inputId}
            placeholder={label}
            value={proxyValue}
            onChange={(e) => {
              if (e.target.value !== '') {
                setProxyValue(e.target.value);
              } else {
                setProxyValue('');
              }
            }}
            className="rounded-r-none disabled:bg-muted disabled:text-foreground"
            disabled={disabled?.()}
            aria-invalid={shownError === undefined ? undefined : true}
            aria-describedby={shownError === undefined ? undefined : warningId}
            data-rejected={invalid === undefined ? undefined : true}
            data-testid={testId}
          />
          <Select
            value={unit}
            onValueChange={(value) => {
              if (value !== null) setUnit(value);
            }}
          >
            <SelectTrigger
              aria-label={`${label} unit`}
              className="rounded-l-none"
              data-testid={testId ? `select${testId}` : undefined}
            >
              <SelectValue placeholder="Theme" />
            </SelectTrigger>
            <SelectContent>
              {kinds.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  {kind}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {errorEl}
      </div>
    </div>
  );
}

/**
 * The outputs may list units from more than one physical domain -- linear and
 * motor-rotation, say -- when given a `conversionFactor`. This resolves the
 * unit the dropdown actually shows and the value under it:
 *
 *  - a `unit` no longer in `kinds` (the spool shrank the list) falls back to
 *    the default;
 *  - a `unit` in another domain converts through `conversionFactor`;
 *  - a null `conversionFactor` (degenerate geometry) forces a compatible unit.
 */
function resolveDisplay(
  state: Measurement,
  unit: string,
  kinds: string[],
  defaultUnit: string | undefined,
  conversionFactor: Measurement | null | undefined,
) {
  const fallback = defaultUnit ?? selectableUnit(state, kinds);
  let displayUnit = kinds.includes(unit) ? unit : fallback;

  if (
    (conversionFactor === null || conversionFactor === undefined) &&
    !state.isCompatible(displayUnit)
  ) {
    displayUnit = fallback;
  }

  const value =
    conversionFactor != null && !state.isCompatible(displayUnit)
      ? convertAcrossDomains(state, displayUnit, conversionFactor)
      : state.to(displayUnit);

  return { displayUnit, value };
}

export function MeasurementOutput({
  state,
  label,
  defaultUnit,
  tooltip,
  roundTo = 3,
  testId,
  labelAbove,
  units,
  conversionFactor,
}: {
  state: Measurement;
  label: string;
  defaultUnit?: string;
  tooltip?: string;
  roundTo?: number;
  testId?: string;
  labelAbove?: boolean;
  units?: string[];
  conversionFactor?: Measurement | null;
}) {
  const inputId = useId();
  const kinds = useMemo(
    () => units ?? Measurement.choices(state),
    [state, units],
  );
  const [unit, setUnit] = useState(
    () => defaultUnit ?? selectableUnit(state, kinds),
  );
  const { displayUnit, value } = resolveDisplay(
    state,
    unit,
    kinds,
    defaultUnit,
    conversionFactor,
  );
  const stringified = value.scalar.toFixed(roundTo);

  const labelEl =
    tooltip === undefined ? (
      <Label
        htmlFor={inputId}
        className={
          labelAbove ? 'mb-1 text-xs text-muted-foreground' : 'mr-2 text-nowrap'
        }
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
    );

  return (
    <div className={labelAbove ? 'flex flex-col' : 'flex flex-row'}>
      {labelEl}
      <div className="flex w-full flex-row">
        <Input
          type="number"
          id={inputId}
          disabled
          placeholder={label}
          value={stringified}
          className="rounded-r-none disabled:bg-muted disabled:text-foreground"
          data-testid={testId}
        />
        <Select
          value={displayUnit}
          onValueChange={(next) => {
            if (next !== null) setUnit(next);
          }}
        >
          <SelectTrigger
            aria-label={`${label} unit`}
            className="rounded-l-none"
            data-testid={testId ? `select${testId}` : undefined}
          >
            <SelectValue placeholder="Theme" />
          </SelectTrigger>
          <SelectContent>
            {kinds.map((kind) => (
              <SelectItem key={kind} value={kind}>
                {kind}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function MeasurementDisplayOutput({
  state,
  label,
  defaultUnit,
  tooltip,
  roundTo = 3,
  testId,
  units,
  conversionFactor,
  compact = false,
  unavailable,
}: {
  state: Measurement;
  label: string;
  defaultUnit?: string;
  tooltip?: string;
  roundTo?: number;
  testId?: string;
  units?: string[];
  conversionFactor?: Measurement | null;
  compact?: boolean;
  /** Shown in place of the number and unit when there is no result. */
  unavailable?: string;
}) {
  const kinds = useMemo(
    () => units ?? Measurement.choices(state),
    [state, units],
  );
  const [unit, setUnit] = useState(
    () => defaultUnit ?? selectableUnit(state, kinds),
  );
  const { displayUnit, value } = resolveDisplay(
    state,
    unit,
    kinds,
    defaultUnit,
    conversionFactor,
  );
  const stringified = value.scalar.toFixed(roundTo);

  const inner = (
    <div
      className={cn(
        'flex',
        compact
          ? 'items-baseline gap-1.5'
          : 'flex-col gap-0.5 rounded-lg border bg-muted/30 px-3 py-2',
      )}
    >
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex items-baseline gap-1">
        <span
          className={cn(
            'tabular-nums',
            compact ? 'text-sm font-medium' : 'text-xl font-semibold',
          )}
          data-testid={testId}
        >
          {unavailable ?? stringified}
        </span>
        {unavailable === undefined && (
          <Select
            value={displayUnit}
            onValueChange={(next) => {
              if (next !== null) setUnit(next);
            }}
          >
            <SelectTrigger
              aria-label={`${label} unit`}
              className={cn(
                'h-auto w-auto border-none bg-transparent p-0 text-muted-foreground shadow-none focus-visible:ring-0 dark:bg-transparent dark:hover:bg-transparent',
                compact ? 'text-xs' : 'text-sm',
              )}
              data-testid={testId ? `select${testId}` : undefined}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {kinds.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  {kind}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </div>
  );

  if (tooltip) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger render={inner} />
          <TooltipContent>{tooltip}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return inner;
}
