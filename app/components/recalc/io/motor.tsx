import { Fragment, useEffect, useId, useRef, useState } from 'react';

import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select';
import type { MessageKey } from '~/i18n/i18n';
import { useT } from '~/i18n/react';
import Motor, { ALL_MOTORS, IntendedProgram } from '~/lib/models/Motor';
import type { HasStateHook } from '~/lib/types/common';

const PROGRAM_ORDER: { program: IntendedProgram; labelKey: MessageKey }[] = [
  { program: IntendedProgram.FRC, labelKey: 'FRC' },
  { program: IntendedProgram.FTC, labelKey: 'FTC' },
  { program: IntendedProgram.OTHER, labelKey: 'Other' },
];

// Precomputed once: ALL_MOTORS is static, so there's no need to re-filter on
// every render.
const MOTOR_GROUPS = PROGRAM_ORDER.map(({ program, labelKey }) => ({
  labelKey,
  motors: ALL_MOTORS.filter((m) => m.intendedProgram === program),
})).filter((group) => group.motors.length > 0);

// Motor.eq compares only the name, so it cannot see a quantity change. Both
// sync guards in MotorInput need both fields.
function sameMotor(a: Motor, b: Motor) {
  return a.identifier === b.identifier && a.quantity === b.quantity;
}

// Shared between MotorInput and MotorNameSelect so both selectors present
// the same grouping and stay in sync if the grouping logic changes.
function MotorSelectContent() {
  const t = useT();

  return (
    <>
      {MOTOR_GROUPS.map((group, i) => (
        <Fragment key={group.labelKey}>
          {i > 0 && <SelectSeparator />}
          <SelectGroup>
            <SelectLabel>{t(group.labelKey)}</SelectLabel>
            {group.motors.map((m) => (
              <SelectItem key={m.name} value={m.name}>
                {m.name}
              </SelectItem>
            ))}
          </SelectGroup>
        </Fragment>
      ))}
    </>
  );
}

export function MotorNameSelect({
  stateHook,
  label,
  testId,
  labelAbove,
  triggerClassName,
}: {
  stateHook: [string, (value: string) => void];
  label?: string;
  testId?: string;
  labelAbove?: boolean;
  triggerClassName?: string;
}) {
  const [name, setName] = stateHook;
  const t = useT();

  const resolvedTriggerClassName =
    triggerClassName ?? (labelAbove ? 'w-full' : 'w-[180px]');

  return (
    <div className={labelAbove ? 'flex flex-col' : 'flex flex-row'}>
      {label !== undefined && (
        <Label
          className={
            labelAbove
              ? 'mb-1 text-xs text-muted-foreground'
              : 'mr-2 text-nowrap'
          }
        >
          {label}
        </Label>
      )}
      <Select
        value={name}
        onValueChange={(value) => {
          if (value !== null) setName(value);
        }}
      >
        <SelectTrigger
          className={resolvedTriggerClassName}
          data-testid={testId}
        >
          <SelectValue placeholder={t('Motor')} />
        </SelectTrigger>
        <SelectContent>
          <MotorSelectContent />
        </SelectContent>
      </Select>
    </div>
  );
}

export function MotorInput({
  stateHook,
  testId,
  labelAbove,
}: HasStateHook<Motor> & { testId?: string; labelAbove?: boolean }) {
  const [motor, setMotor] = stateHook;
  const t = useT();
  const inputId = useId();
  const [name, setName] = useState(motor.identifier);
  const [proxyQuantity, setProxyQuantity] = useState(() =>
    motor.quantity.toString(),
  );
  const lastInternalMotor = useRef(motor);

  const quantity =
    proxyQuantity !== '' && proxyQuantity !== '0' ? Number(proxyQuantity) : 0;

  useEffect(() => {
    if (!sameMotor(motor, lastInternalMotor.current)) {
      lastInternalMotor.current = motor;
      setName(motor.identifier);
      setProxyQuantity(motor.quantity.toString());
    }
  }, [motor]);

  useEffect(() => {
    const newMotor = Motor.fromName(name, quantity);
    if (!sameMotor(newMotor, lastInternalMotor.current)) {
      lastInternalMotor.current = newMotor;
      setMotor(newMotor);
    }
  }, [name, quantity, setMotor]);

  return (
    <div className={labelAbove ? 'flex flex-col' : 'flex flex-row'}>
      <Label
        htmlFor={inputId}
        className={
          labelAbove ? 'mb-1 text-xs text-muted-foreground' : 'mr-2 text-nowrap'
        }
      >
        {t('Motor')}
      </Label>
      <div className="flex w-full flex-row">
        <Input
          type="number"
          min={0}
          id={inputId}
          value={proxyQuantity}
          onChange={(e) => {
            if (e.target.value !== '') {
              setProxyQuantity(e.target.value);
            } else {
              setProxyQuantity('');
            }
          }}
          className="rounded-r-none"
          data-testid={testId}
        />
        <Select
          value={name}
          onValueChange={(value) => {
            if (value !== null) setName(value);
          }}
        >
          <SelectTrigger
            className="rounded-l-none"
            data-testid={testId ? `select${testId}` : undefined}
          >
            <SelectValue placeholder={t('Motor')} />
          </SelectTrigger>
          <SelectContent>
            <MotorSelectContent />
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
