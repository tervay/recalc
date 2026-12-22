import type { ParserMap } from 'nuqs';
import type * as z from 'zod';

import type { Calculator } from '~/lib/calculators';

/**
 * A setup the calculator cannot solve. The math reports these as zeros, which
 * a page can show as "no result" but an agent could read as a real dimension,
 * so tools throw this instead and the server returns it as a tool error.
 */
export class ToolInputError extends Error {
  override name = 'ToolInputError';
}

/** An MCP tool that runs one calculator page's math. */
export type CalculatorTool = {
  /** MCP tool name: the calculator id, with `-` replaced by `_`. */
  name: string;
  calculator: Calculator;
  title: string;
  description: string;
  /** A sample question, shown on the /mcp docs page. */
  example: string;
  inputSchema: z.ZodObject;
  /** Validates raw arguments against inputSchema, then runs the calculator. */
  run: (input: unknown) => unknown;
};

export function defineCalculatorTool<
  S extends z.ZodObject,
  M extends ParserMap,
>(definition: {
  calculator: Calculator<M>;
  title: string;
  description: string;
  example: string;
  inputSchema: S;
  run: (input: z.output<S>) => unknown;
}): CalculatorTool {
  const { calculator, inputSchema, run } = definition;
  return {
    ...definition,
    name: calculator.id.replaceAll('-', '_'),
    run: (input) => run(inputSchema.parse(input)),
  };
}
