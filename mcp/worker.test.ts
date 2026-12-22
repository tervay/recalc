import worker, { type Env, type ServerEvent } from 'mcp/worker';
import { describe, expect, it } from 'vitest';

const MCP_URL = 'https://reca.lc/api/mcp';

function harness({ allow = true, failTracking = false } = {}) {
  const tracked: ServerEvent[] = [];
  const pending: Promise<unknown>[] = [];
  const env: Env = {
    LIMITER: { limit: async () => ({ success: allow }) },
    ANALYTICS: {
      track: async (event) => {
        if (failTracking) throw new Error('analytics down');
        tracked.push(event);
      },
    },
  };
  const ctx = { waitUntil: (p: Promise<unknown>) => void pending.push(p) };
  const fetch = (request: Request) => worker.fetch(request, env, ctx);
  const settle = () => Promise.allSettled(pending);
  return { fetch, tracked, settle };
}

const rpc = (
  method: string,
  params: unknown,
  headers: Record<string, string> = {},
) =>
  new Request(MCP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'User-Agent': 'claude-code/2.1.0 (cli)',
      'CF-Connecting-IP': '203.0.113.7',
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });

const callGear = () =>
  rpc('tools/call', {
    name: 'gears',
    arguments: { gear1Teeth: 16, gear2Teeth: 36 },
  });

describe('MCP worker', () => {
  it('answers initialize', async () => {
    const { fetch } = harness();
    const res = await fetch(
      rpc('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '0' },
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.result.serverInfo.name).toBe('recalc');
  });

  it('runs a tool call statelessly and tracks it', async () => {
    const { fetch, tracked, settle } = harness();
    const res = await fetch(callGear());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(JSON.parse(body.result.content[0].text).centerDistance).toEqual({
      value: 1.3,
      unit: 'in',
    });
    await settle();
    expect(tracked).toEqual([
      {
        site: 'recalc-mcp',
        name: 'tool-call',
        path: '/api/mcp',
        props: {
          tool: 'gears',
          client: 'claude-code',
          ok: true,
        },
        ip: '203.0.113.7',
        ua: 'claude-code/2.1.0 (cli)',
        geo: {},
      },
    ]);
  });

  it('runs the WASM-backed flywheel tool and tracks it', async () => {
    const { fetch, tracked, settle } = harness();
    const res = await fetch(
      rpc('tools/call', { name: 'flywheel', arguments: {} }),
    );
    const body = await res.json();
    expect(body.result.isError).toBeFalsy();
    expect(JSON.parse(body.result.content[0].text).spinUp.reachedTarget).toBe(
      true,
    );
    await settle();
    expect(tracked.map((e) => e.props)).toEqual([
      { tool: 'flywheel', client: 'claude-code', ok: true },
    ]);
  });

  it('runs the WASM-backed linear tool and tracks it', async () => {
    const { fetch, tracked, settle } = harness();
    const res = await fetch(
      rpc('tools/call', { name: 'linear', arguments: {} }),
    );
    const body = await res.json();
    expect(body.result.isError).toBeFalsy();
    expect(JSON.parse(body.result.content[0].text).reachedGoal).toBe(true);
    await settle();
    expect(tracked.map((e) => e.props)).toEqual([
      { tool: 'linear', client: 'claude-code', ok: true },
    ]);
  });

  it('runs the ratio finder tool and tracks it', async () => {
    const { fetch, tracked, settle } = harness();
    const res = await fetch(
      rpc('tools/call', {
        name: 'ratio_finder',
        arguments: {
          targetReduction: 20,
          startingBore: ['SplineXS'],
          enableREV: true,
          enableWCP: true,
          enablePlanetaries: true,
        },
      }),
    );
    const body = await res.json();
    // Asserting on the whole result puts the error text in the failure message.
    expect(body.result).not.toHaveProperty('isError', true);
    expect(
      JSON.parse(body.result.content[0].text).totalSolutions,
    ).toBeGreaterThan(0);
    await settle();
    expect(tracked.map((e) => e.props)).toEqual([
      { tool: 'ratio_finder', client: 'claude-code', ok: true },
    ]);
  });

  it('still answers when analytics fails', async () => {
    const { fetch, settle } = harness({ failTracking: true });
    const res = await fetch(callGear());
    expect(res.status).toBe(200);
    const results = await settle();
    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
  });

  it('rate limits by IP', async () => {
    const { fetch } = harness({ allow: false });
    const res = await fetch(callGear());
    expect(res.status).toBe(429);
  });

  it('sends browsers to the setup docs', async () => {
    const { fetch } = harness();
    const res = await fetch(
      new Request(MCP_URL, { headers: { Accept: 'text/html' } }),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://reca.lc/mcp');
  });

  it('ignores other paths', async () => {
    const { fetch } = harness();
    const res = await fetch(new Request('https://reca.lc/api/mcpx'));
    expect(res.status).toBe(404);
  });
});
