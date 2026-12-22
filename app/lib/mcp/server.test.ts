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
  it('lists the calculator tools', async () => {
    const { client } = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      'belt_centers',
      'chain_centers',
      'gear_center_distance',
      'ratio',
    ]);
  });

  it('publishes input descriptions so agents know the units', async () => {
    const { client } = await connect();
    const { tools } = await client.listTools();
    const belt = tools.find((t) => t.name === 'belt_centers');
    expect(JSON.stringify(belt?.inputSchema)).toContain(
      'HTD is 5 mm, GT2 is 3 mm',
    );
  });

  it('runs a tool and records the call', async () => {
    const { client, calls } = await connect();
    const result = await client.callTool({
      name: 'gear_center_distance',
      arguments: { gear1Teeth: 16, gear2Teeth: 36 },
    });
    expect(result.isError).toBeFalsy();
    expect(JSON.parse(text(result)).centerDistance).toEqual({
      value: 1.3,
      unit: 'in',
    });
    expect(calls).toEqual([
      { tool: 'gear_center_distance', ok: true, ms: expect.any(Number) },
    ]);
  });

  it('returns a tool error for an impossible setup', async () => {
    const { client, calls } = await connect();
    const result = await client.callTool({
      name: 'belt_centers',
      arguments: { pulley1Teeth: 20, pulley2Teeth: 30, beltTeeth: 20 },
    });
    expect(result.isError).toBe(true);
    expect(text(result)).toContain('too short');
    expect(calls).toEqual([
      { tool: 'belt_centers', ok: false, ms: expect.any(Number) },
    ]);
  });

  it('rejects zero teeth instead of returning NaN', async () => {
    const { client } = await connect();
    const result = await client.callTool({
      name: 'ratio',
      arguments: { stages: [[12, 0]] },
    });
    expect(result.isError).toBe(true);
    expect(text(result)).not.toContain('NaN');
  });
});
