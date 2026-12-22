// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useAnalytics } from '~/hooks/useAnalytics';
import Mcp from '~/routes/mcp';

vi.mock('~/hooks/useAnalytics', () => ({
  useAnalytics: vi.fn<typeof useAnalytics>(),
}));

afterEach(() => {
  vi.resetAllMocks();
});

describe('/mcp page', () => {
  it('tracks which client a setup command was copied for', async () => {
    const track = vi.fn<ReturnType<typeof useAnalytics>['track']>();
    vi.mocked(useAnalytics).mockReturnValue({ track });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: vi.fn<(text: string) => Promise<void>>(async () => {}),
      },
      configurable: true,
    });

    render(<Mcp />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Codex command' }));

    await waitFor(() => {
      expect(track).toHaveBeenCalledWith('copy-mcp-command', {
        client: 'Codex',
      });
    });
  });
});
