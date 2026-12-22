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

/** An MCP tool, as the server registers it and the /mcp docs page lists it. */
export type McpTool = {
  name: string;
  title: string;
  description: string;
  /** Sample questions, each a different use, shown on the /mcp docs page. */
  examples: Examples;
  inputSchema: z.ZodObject;
  /**
   * Runs the calculator on arguments the MCP SDK has already parsed with
   * inputSchema. May return a promise; the server awaits it.
   */
  run: (input: unknown) => unknown;
};

/** An MCP tool that runs one calculator page's math. */
export type CalculatorTool = McpTool & {
  /** MCP tool name: the calculator id, with `-` replaced by `_`. */
  name: string;
  calculator: Calculator;
};

/** At least two, so the docs show more than one way to use each tool. */
type Examples = readonly [string, string, ...string[]];

/** A tool that is not tied to a calculator page. */
export function defineTool<S extends z.ZodObject>(definition: {
  name: string;
  title: string;
  description: string;
  examples: Examples;
  inputSchema: S;
  run: (input: z.output<S>) => unknown;
}): McpTool {
  const { run } = definition;
  return {
    ...definition,
    // Not parsed again: the SDK has already parsed it with inputSchema.
    run: (input) => run(input as z.output<S>),
  };
}

export function defineCalculatorTool<
  S extends z.ZodObject,
  M extends ParserMap,
>(definition: {
  calculator: Calculator<M>;
  title: string;
  description: string;
  examples: Examples;
  inputSchema: S;
  run: (input: z.output<S>) => unknown;
}): CalculatorTool {
  const { calculator, run } = definition;
  return {
    ...definition,
    name: calculator.id.replaceAll('-', '_'),
    // Not parsed again: the schemas transform JSON into models, and a model
    // does not parse as the JSON it came from.
    run: (input) => run(input as z.output<S>),
  };
}
