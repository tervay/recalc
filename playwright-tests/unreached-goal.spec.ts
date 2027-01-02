import { expect, test } from 'playwright-tests/helpers';

const current = (amps: number) =>
  encodeURIComponent(JSON.stringify({ s: amps, u: 'A' }));
const weight = (pounds: number) =>
  encodeURIComponent(JSON.stringify({ s: pounds, u: 'lbs' }));

/** Setups too weak or too heavy to get where they are asked to go. */
for (const { url, output } of [
  {
    url: `/arm?statorLimit=${current(1)}&load=${weight(50)}`,
    output: 'goingUpTimeToGoal',
  },
  {
    url: `/linear?statorLimit=${current(1)}&load=${weight(200)}`,
    output: 'timeToGoal',
  },
  {
    url: `/flywheel?statorLimit=${current(1)}&shooterWeight=${weight(50)}`,
    output: 'spinupTime',
  },
]) {
  test(`${url.split('?')[0]} shows no time for a goal it never reaches`, async ({
    page,
  }) => {
    await page.goto(url);
    await expect(page.getByTestId(output)).toHaveText('Not reached', {
      timeout: 20_000,
    });
  });
}
