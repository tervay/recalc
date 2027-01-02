// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import {
  MeasurementInput,
  MeasurementOutput,
} from '~/components/recalc/io/measurement';
import NumberInput from '~/components/recalc/io/number';
import Measurement from '~/lib/models/Measurement';
import { numberField, spyStateHook } from '~/testUtils';

afterEach(cleanup);

const HELP = 'How much the arm lifts.';

describe('a field with help text', () => {
  it('takes one Tab to reach a number input', async () => {
    const { stateHook } = spyStateHook(5);
    render(<NumberInput stateHook={stateHook} label="Load" tooltip={HELP} />);
    await userEvent.setup().tab();
    expect(document.activeElement).toBe(numberField('Load'));
  });

  it('takes one Tab to reach a measurement input', async () => {
    const { stateHook } = spyStateHook(new Measurement(5, 'lbs'));
    render(
      <MeasurementInput stateHook={stateHook} label="Load" tooltip={HELP} />,
    );
    await userEvent.setup().tab();
    expect(document.activeElement).toBe(numberField('Load'));
  });

  it('gives the help to screen readers without a hover', () => {
    const { stateHook } = spyStateHook(new Measurement(5, 'lbs'));
    render(
      <>
        <MeasurementInput stateHook={stateHook} label="Load" tooltip={HELP} />
        <MeasurementOutput
          state={new Measurement(5, 'lbs')}
          label="Stall Load"
          tooltip={HELP}
        />
      </>,
    );
    for (const name of ['Load', 'Stall Load']) {
      // Testing Library does not compute descriptions from aria-description.
      expect(numberField(name).getAttribute('aria-description')).toBe(HELP);
    }
  });
});
