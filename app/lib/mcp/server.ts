import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

import { TOOLS } from '~/lib/mcp/catalog';
import { ToolInputError } from '~/lib/mcp/tools';

export type ToolCallRecord = { tool: string; ok: boolean; ms: number };

export function createServer(
  onToolCall: (record: ToolCallRecord) => void = () => {},
): McpServer {
  const server = new McpServer(
    { name: 'recalc', title: 'ReCalc', version: '1.0.0' },
    {
      instructions:
        'ReCalc mechanical design calculators for FIRST Robotics. Results are the same as on reca.lc; each result includes a link that opens the calculation there.',
    },
  );

  for (const { name, title, description, inputSchema, run } of TOOLS) {
    server.registerTool(
      name,
      {
        title,
        description,
        inputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      (input: unknown): CallToolResult => {
        const start = performance.now();
        const done = (ok: boolean) =>
          onToolCall({
            tool: name,
            ok,
            ms: Math.round(performance.now() - start),
          });
        try {
          const result = run(input);
          done(true);
          return {
            content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          };
        } catch (error) {
          done(false);
          if (!(error instanceof ToolInputError)) throw error;
          return {
            isError: true,
            content: [{ type: 'text', text: error.message }],
          };
        }
      },
    );
  }

  return server;
}
