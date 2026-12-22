import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';

import { createServer, type ToolCallRecord } from '~/lib/mcp/server';

async function connect() {
  const calls: ToolCallRecord[] = [];
  const server = createServer((record) => {
    calls.push(record);
  });
  const client = new Client({ name: 'test', version: '0.0.0' });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return { client, calls };
}

const text = (result: Awaited<ReturnType<Client['callTool']>>) => {
  const [first] = Array.isArray(result.content) ? result.content : [];
  return first?.type === 'text' ? String(first.text) : '';
};

describe('MCP server', () => {
  it('lists one tool per exposed calculator, plus the knowledge library', async () => {
    const { client } = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      'arm',
      'belts',
      'chains',
      'flywheel',
      'gears',
      'intake',
      'knowledge',
      'linear',
      'motors',
      'ratio',
      'ratio_finder',
    ]);
  });

  it('searches the knowledge library', async () => {
    const { client, calls } = await connect();
    const result = await client.callTool({
      name: 'knowledge',
      arguments: { year: 2022, tags: ['turret'] },
    });
    expect(result.isError).toBeFalsy();
    expect(JSON.parse(text(result)).entries[0].team).toBe(254);
    expect(calls).toEqual([{ tool: 'knowledge', ok: true }]);
  });

  it('publishes input descriptions so agents know the units', async () => {
    const { client } = await connect();
    const { tools } = await client.listTools();
    const belt = tools.find((t) => t.name === 'belts');
    expect(JSON.stringify(belt?.inputSchema)).toContain(
      'HTD is 5 mm, GT2 is 3 mm',
    );
  });

  it('runs a tool and records the call', async () => {
    const { client, calls } = await connect();
    const result = await client.callTool({
      name: 'gears',
      arguments: { gear1Teeth: 16, gear2Teeth: 36 },
    });
    expect(result.isError).toBeFalsy();
    expect(JSON.parse(text(result)).centerDistance).toEqual({
      value: 1.3,
      unit: 'in',
    });
    expect(calls).toEqual([{ tool: 'gears', ok: true }]);
  });

  // The SDK parses arguments into models before the tool runs, so a tool must
  // not parse them a second time.
  it('runs a tool whose inputs parse into models', async () => {
    const { client } = await connect();
    const result = await client.callTool({
      name: 'arm',
      arguments: { armLength: { value: 30, unit: 'in' } },
    });
    expect(result.isError).toBeFalsy();
    expect(JSON.parse(text(result)).up.timeToGoal.unit).toBe('s');
  });

  it('returns a tool error for an impossible setup', async () => {
    const { client, calls } = await connect();
    const result = await client.callTool({
      name: 'belts',
      arguments: {
        p1Teeth: 20,
        p2Teeth: 30,
        useCustomBelt: true,
        customBeltTeeth: 20,
      },
    });
    expect(result.isError).toBe(true);
    expect(text(result)).toContain('too short');
    expect(calls).toEqual([{ tool: 'belts', ok: false }]);
  });

  it('rejects zero teeth instead of returning NaN', async () => {
    const { client } = await connect();
    const result = await client.callTool({
      name: 'ratio',
      arguments: { ratioPairs: [[12, 0]] },
    });
    expect(result.isError).toBe(true);
    expect(text(result)).not.toContain('NaN');
  });
});
