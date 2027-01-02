import AxeBuilder from '@axe-core/playwright';
import { expect, test } from 'playwright-tests/helpers';

const ROUTES = [
  '/arm',
  '/belts',
  '/chains',
  '/flywheel',
  '/gears',
  '/intake',
  '/linear',
  '/motors',
  '/motors?motorB=NEO',
  '/ratio',
  '/ratio-finder',
];

for (const route of ROUTES) {
  test(`every control on ${route} has a name`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    const { violations } = await new AxeBuilder({ page })
      .withRules(['button-name', 'label', 'label-content-name-mismatch'])
      .analyze();
    expect(
      violations.flatMap(({ id, nodes }) =>
        nodes.map((node) => `${id}: ${node.html.slice(0, 200)}`),
      ),
    ).toEqual([]);
  });
}
