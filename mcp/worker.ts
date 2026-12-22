import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import * as z from 'zod';

import { createServer } from '~/lib/mcp/server';

/**
 * The recalc-mcp Worker. It runs on the route reca.lc/api/mcp*, ahead of the
 * static-site Worker, so the site's build and deploy are untouched.
 *
 * Each request builds a fresh server and transport with no session id. Every
 * tool is a pure function of its input, so no state needs to live between
 * requests, and no Durable Object is needed.
 */

const PATH = '/api/mcp';
const DOCS_URL = 'https://reca.lc/mcp';

/** Shape of the analytics Worker's ServerEvents.track input. */
export type ServerEvent = {
  site: string;
  name: string;
  path: string;
  props?: Record<string, string | number | boolean>;
  ip: string;
  ua: string;
  geo?: {
    country?: string;
    region?: string;
    city?: string;
    continent?: string;
    timezone?: string;
  };
};

export type Env = {
  LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
  ANALYTICS: { track(event: ServerEvent): Promise<void> };
};

type Context = { waitUntil(promise: Promise<unknown>): void };

const geoSchema = z
  .object({
    country: z.string().optional(),
    region: z.string().optional(),
    city: z.string().optional(),
    continent: z.string().optional(),
    timezone: z.string().optional(),
  })
  .catch({});

/**
 * MCP clients identify themselves in their User-Agent product token, such as
 * "claude-code/2.1.0". Keep only the product name so versions do not split
 * the breakdown.
 */
export const clientName = (ua: string) =>
  (ua.split(/[\s/]/, 1)[0] ?? '').slice(0, 40) || 'unknown';

export default {
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== PATH) return new Response(null, { status: 404 });

    if (
      request.method === 'GET' &&
      request.headers.get('Accept')?.includes('text/html')
    ) {
      return Response.redirect(DOCS_URL, 302);
    }

    const ip = request.headers.get('CF-Connecting-IP') ?? '';
    const { success } = await env.LIMITER.limit({ key: ip });
    if (!success) return new Response('Too many requests', { status: 429 });

    const ua = request.headers.get('User-Agent') ?? '';
    const geo = geoSchema.parse(Reflect.get(request, 'cf') ?? {});
    const server = createServer(({ tool, ok, ms }) => {
      // Analytics must never fail or delay a tool call.
      ctx.waitUntil(
        env.ANALYTICS.track({
          site: 'recalc-mcp',
          name: 'tool-call',
          path: PATH,
          props: { tool, client: clientName(ua), ok, ms },
          ip,
          ua,
          geo,
        }).catch(() => {}),
      );
    });
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    await server.connect(transport);
    return transport.handleRequest(request);
  },
};
