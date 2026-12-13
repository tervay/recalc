// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import BoreMultiInput from '~/components/recalc/io/boreMulti';
import { zBoreSchema, type Bore } from '~/lib/types/common';
import { Stateful, spyStateHook } from '~/testUtils';

// RTL's automatic cleanup does not register because vitest runs without
// `globals: true`, so unmount explicitly (this also removes the portalled menu).
afterEach(cleanup);

function renderBores(initial: Bore[]) {
  const { stateHook, setValue } = spyStateHook(initial);
  render(<BoreMultiInput stateHook={stateHook} label="Starting Bores" />);
  return { setValue, user: userEvent.setup() };
}

const trigger = () => screen.getByRole('button', { name: /Starting Bores/ });

describe('BoreMultiInput', () => {
  it('lists every selected bore in the trigger', () => {
    renderBores(['SplineXS', '1/2" Hex']);
    expect(trigger().textContent).toContain('SplineXS');
    expect(trigger().textContent).toContain('1/2" Hex');
  });

  it('offers every bore in the schema, in schema order', async () => {
    const { user } = renderBores(['SplineXS']);
    await user.click(trigger());
    const items = await screen.findAllByRole('menuitemcheckbox');
    expect(items.map((item) => item.textContent)).toEqual(zBoreSchema.options);
  });

  it('marks only the selected bores as checked', async () => {
    const { user } = renderBores(['SplineXS', 'Custom']);
    await user.click(trigger());
    const items = await screen.findAllByRole('menuitemcheckbox');
    const checked = items
      .filter((item) => item.getAttribute('aria-checked') === 'true')
      .map((item) => item.textContent);
    expect(checked).toEqual(['SplineXS', 'Custom']);
  });

  it('adds a bore when an unchecked bore is chosen', async () => {
    function Harness() {
      return (
        <Stateful<Bore[]>
          initial={['SplineXS']}
          render={(stateHook) => (
            <BoreMultiInput stateHook={stateHook} label="Starting Bores" />
          )}
        />
      );
    }
    render(<Harness />);
    const user = userEvent.setup();
    await user.click(trigger());
    await user.click(
      await screen.findByRole('menuitemcheckbox', { name: '1/2" Hex' }),
    );
    expect(trigger().textContent).toContain('SplineXS');
    expect(trigger().textContent).toContain('1/2" Hex');
  });

  it('removes a bore when a checked bore is chosen and others remain', async () => {
    const { user, setValue } = renderBores(['SplineXS', '1/2" Hex']);
    await user.click(trigger());
    await user.click(
      await screen.findByRole('menuitemcheckbox', { name: '1/2" Hex' }),
    );
    const update = setValue.mock.calls[0][0];
    expect(
      typeof update === 'function' ? update(['SplineXS', '1/2" Hex']) : update,
    ).toEqual(['SplineXS']);
  });

  it('keeps the last remaining bore selected', async () => {
    const { user, setValue } = renderBores(['SplineXS']);
    await user.click(trigger());
    await user.click(
      await screen.findByRole('menuitemcheckbox', { name: 'SplineXS' }),
    );
    const update = setValue.mock.calls[0]?.[0];
    const next =
      typeof update === 'function'
        ? update(['SplineXS'])
        : (update ?? ['SplineXS']);
    expect(next).toEqual(['SplineXS']);
  });
});
