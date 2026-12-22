import type { CalculatorId } from '~/lib/calculators';
import type { CalculatorTool, McpTool } from '~/lib/mcp/tool';
import { armTool } from '~/lib/mcp/tools/arm';
import { beltsTool } from '~/lib/mcp/tools/belts';
import { chainsTool } from '~/lib/mcp/tools/chains';
import { flywheelTool } from '~/lib/mcp/tools/flywheel';
import { gearsTool } from '~/lib/mcp/tools/gears';
import { intakeTool } from '~/lib/mcp/tools/intake';
import { knowledgeTool } from '~/lib/mcp/tools/knowledge';
import { linearTool } from '~/lib/mcp/tools/linear';
import { motorsTool } from '~/lib/mcp/tools/motors';
import { ratioTool } from '~/lib/mcp/tools/ratio';
import { ratioFinderTool } from '~/lib/mcp/tools/ratio-finder';

export const MCP_URL = 'https://reca.lc/api/mcp';

/**
 * The MCP tool for each calculator page, or null where agents cannot use that
 * calculator yet. Keyed by every calculator id, so adding a calculator fails
 * typecheck until it is listed here.
 *
 * This module does not import the MCP SDK, so the /mcp docs page can use it
 * without adding the SDK to the site bundle.
 */
const TOOL_FOR_CALCULATOR: Record<CalculatorId, CalculatorTool | null> = {
  arm: armTool,
  belts: beltsTool,
  chains: chainsTool,
  flywheel: flywheelTool,
  gears: gearsTool,
  intake: intakeTool,
  linear: linearTool,
  motors: motorsTool,
  ratio: ratioTool,
  'ratio-finder': ratioFinderTool,
};

/** Tools that search ReCalc's reference data rather than run a calculator. */
const OTHER_TOOLS: readonly McpTool[] = [knowledgeTool];

const entries = Object.entries(TOOL_FOR_CALCULATOR);

export const TOOLS: readonly McpTool[] = [
  ...entries.flatMap(([, tool]) => (tool ? [tool] : [])),
  ...OTHER_TOOLS,
];

export const CALCULATORS_WITHOUT_TOOLS: readonly string[] = entries.flatMap(
  ([id, tool]) => (tool ? [] : [id]),
);
