import type { CalculatorId } from '~/lib/calculators';
import type { CalculatorTool } from '~/lib/mcp/tool';
import { beltsTool } from '~/lib/mcp/tools/belts';
import { chainsTool } from '~/lib/mcp/tools/chains';
import { gearsTool } from '~/lib/mcp/tools/gears';
import { ratioTool } from '~/lib/mcp/tools/ratio';

export const MCP_URL = 'https://reca.lc/api/mcp';

/**
 * The MCP tool for each calculator page, or null where agents cannot use that
 * calculator yet. Keyed by every calculator id, so adding a calculator fails
 * typecheck until it is listed here.
 *
 * The motor-based calculators (arm, flywheel, intake, linear, motors,
 * ratio-finder) depend on the WPILib WASM bundle, which the MCP Worker does
 * not load yet.
 *
 * This module does not import the MCP SDK, so the /mcp docs page can use it
 * without adding the SDK to the site bundle.
 */
const TOOL_FOR_CALCULATOR: Record<CalculatorId, CalculatorTool | null> = {
  arm: null,
  belts: beltsTool,
  chains: chainsTool,
  flywheel: null,
  gears: gearsTool,
  intake: null,
  linear: null,
  motors: null,
  ratio: ratioTool,
  'ratio-finder': null,
};

const entries = Object.entries(TOOL_FOR_CALCULATOR);

export const TOOLS: readonly CalculatorTool[] = entries.flatMap(([, tool]) =>
  tool ? [tool] : [],
);

export const CALCULATORS_WITHOUT_TOOLS: readonly string[] = entries.flatMap(
  ([id, tool]) => (tool ? [] : [id]),
);
