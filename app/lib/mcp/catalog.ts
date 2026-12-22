import type * as z from 'zod';

import {
  beltCenters,
  beltCentersInputSchema,
  chainCenters,
  chainCentersInputSchema,
  gearCenterDistance,
  gearCenterDistanceInputSchema,
  ratio,
  ratioInputSchema,
} from '~/lib/mcp/tools';

/**
 * The MCP tool list, shared by the MCP server and the /mcp docs page. It is
 * kept apart from server.ts so the page does not pull the MCP SDK into the
 * site bundle.
 */

export const MCP_URL = 'https://reca.lc/api/mcp';

export type CatalogTool = {
  name: string;
  title: string;
  description: string;
  example: string;
  inputSchema: z.ZodObject;
  /** Validates the raw arguments with inputSchema, then runs the tool. */
  run: (input: unknown) => unknown;
};

export const TOOLS: readonly CatalogTool[] = [
  {
    name: 'ratio',
    title: 'Gear ratio',
    description:
      'Net ratio of a multi-stage gear, belt, or chain reduction from tooth counts.',
    example:
      'What is the total reduction of a 12:60 stage into an 18:36 stage?',
    inputSchema: ratioInputSchema,
    run: (input) => ratio(ratioInputSchema.parse(input)),
  },
  {
    name: 'gear_center_distance',
    title: 'Gear center distance',
    description:
      'Center-to-center distance for two meshing spur gears from tooth counts and diametral pitch.',
    example: 'How far apart should I bore holes for a 14T and 50T 20 DP gear?',
    inputSchema: gearCenterDistanceInputSchema,
    run: (input) =>
      gearCenterDistance(gearCenterDistanceInputSchema.parse(input)),
  },
  {
    name: 'chain_centers',
    title: 'Chain center distance',
    description:
      'Roller chain link counts and center distances closest to a target center for two sprockets.',
    example: 'Which #25 chain fits a 16T and 32T sprocket about 8 in apart?',
    inputSchema: chainCentersInputSchema,
    run: (input) => chainCenters(chainCentersInputSchema.parse(input)),
  },
  {
    name: 'belt_centers',
    title: 'Belt center distance',
    description:
      'Timing belt sizes closest to a target center for two pulleys, or the center distance for a chosen belt, with teeth in mesh.',
    example:
      'Pick an HTD belt for an 18T and 36T pulley near 5 in centers, and check teeth in mesh.',
    inputSchema: beltCentersInputSchema,
    run: (input) => beltCenters(beltCentersInputSchema.parse(input)),
  },
];
