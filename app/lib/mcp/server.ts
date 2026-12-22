import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

import { TOOLS } from '~/lib/mcp/registry';
import { ToolInputError } from '~/lib/mcp/tool';

export type ToolCallRecord = { tool: string; ok: boolean };

export function createServer(
  onToolCall: (record: ToolCallRecord) => void = () => {},
): McpServer {
  const server = new McpServer(
    { name: 'recalc', title: 'ReCalc', version: '1.0.0' },
    {
      instructions:
        'ReCalc mechanical design calculators for FIRST Robotics, and a library of FRC teams’ public code, CAD, and technical binder releases. Results are the same as on reca.lc; each result includes a link that opens it there.',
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
      async (input: unknown): Promise<CallToolResult> => {
        const done = (ok: boolean) => onToolCall({ tool: name, ok });
        try {
          // Await so tools backed by the WPILib WASM can be async.
          const result = await run(input);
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
