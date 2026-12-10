import { ErrorDisplay } from '~/components/recalc/errorDisplay';
import { getT } from '~/i18n/i18n';
import { useT } from '~/i18n/react';
import { getLocale } from '~/i18n/store';

import type { Route } from '.react-router/types/app/routes/+types/dev.error';

export function meta(_: Route.MetaArgs) {
  const t = getT(getLocale());
  return [
    { title: t('Dev Error Page') },
    { name: 'robots', content: 'noindex, nofollow' },
  ];
}

export default function DevErrorPage() {
  const t = useT();
  const message = t(
    'Something went terribly wrong while computing gear ratios.',
  );

  const fakeError = new Error(message);
  fakeError.name = 'ExampleError';
  fakeError.stack = [
    `ExampleError: ${message}`,
    '    at computeGearRatio (~/lib/math/gears.ts:42:7)',
    '    at GearCalculator (~/routes/gears.tsx:88:3)',
    '    at renderWithHooks (react-dom.development.js:14985:18)',
    '    at mountIndeterminateComponent (react-dom.development.js:17811:13)',
    '    at beginWork (react-dom.development.js:19049:20)',
  ].join('\n');

  return <ErrorDisplay error={fakeError} />;
}
