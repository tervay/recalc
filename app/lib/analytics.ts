import { type Analytics, createAnalytics } from '@tervay/analytics';
import { isbot } from 'isbot';

export type Events = {
  'copy-link': { calculator: string; motor?: string };
  'copy-mcp-command': { client: string };
};

let instance: Analytics<Events> | null = null;

export function shouldInitAnalytics({
  isDev,
  isServer,
  userAgent,
}: {
  isDev: boolean;
  isServer: boolean;
  userAgent: string;
}): boolean {
  return !isServer && !isDev && !isbot(userAgent);
}

export function initAnalytics(): Analytics<Events> | null {
  if (instance) return instance;
  const shouldInit = shouldInitAnalytics({
    isDev: import.meta.env.DEV,
    isServer: typeof document === 'undefined',
    userAgent: typeof navigator === 'undefined' ? '' : navigator.userAgent,
  });
  if (!shouldInit) return null;
  instance = createAnalytics<Events>({
    site: 'recalc',
    endpoint: 'https://a.reca.lc/api/e',
  });
  return instance;
}

export function getAnalytics(): Analytics<Events> | null {
  return instance;
}
