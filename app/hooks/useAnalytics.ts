import type { Analytics } from '@tervay/analytics';

import { type Events, getAnalytics } from '~/lib/analytics';

const track: Analytics<Events>['track'] = (...args) => {
  getAnalytics()?.track(...args);
};

export function useAnalytics() {
  return { track };
}
