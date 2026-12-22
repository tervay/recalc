# ReCalc

![ReCalc – FRC & FTC Robotics Design Calculator & Simulator](public/og-image.png)

A design calculator website for FIRST Robotics Competition (FRC) and FIRST Tech Challenge (FTC).

## Use ReCalc from an AI agent

```sh
claude mcp add --transport http recalc https://reca.lc/api/mcp   # Claude Code
codex mcp add recalc --url https://reca.lc/api/mcp               # Codex
```

See [reca.lc/mcp](https://reca.lc/mcp) for the tool list and other clients.

The MCP server is its own Worker (`mcp/worker.ts`, config in `mcp/wrangler.jsonc`) on the route `reca.lc/api/mcp*`, so the static site deploy is unchanged. Run it locally with `pnpm dev:mcp` and deploy with `pnpm deploy:mcp`; tool calls are recorded through a service binding to the analytics Worker's `ServerEvents` entrypoint, so deploy analytics first.

Each calculator gets one MCP tool, named after its page. To expose a calculator:

1. Move the page's query-param map into `app/lib/calculators/<id>.ts` and import it in the route, so the page and the tool share it.
2. Add `app/lib/mcp/tools/<id>.ts` with `defineCalculatorTool`, calling the same math the page uses, plus a test beside it. Take input defaults from the calculator's params (`params.<name>.defaultValue`, with `quantityDefault` and `motorDefault` from `~/lib/mcp/io`) rather than repeating the values.
3. Replace `null` with the tool in `app/lib/mcp/registry.ts`. The `/mcp` page and the server pick it up from there.

## Quick Start

Install [mise](https://mise.jdx.dev/) to manage Node.js, pnpm, and other tools automatically.

```sh
mise install   # installs Node.js, pnpm, jq, clang-format from mise.toml
pnpm install
pnpm run dev
```

## Commands

### pnpm scripts

- `pnpm run dev` - Start development server
- `pnpm run build` - Build for production
- `pnpm run build:wpi` - Build WASM bindings from wpilib (requires Docker)
- `pnpm run start` - Preview production build
- `pnpm run lint` - Run linter
- `pnpm run lint:fix` - Fix linting issues
- `pnpm run format:fix` - Fix web formatting (oxfmt)
- `pnpm run format:wpi` - Fix C++ formatting (clang-format via mise)
- `pnpm run typecheck` - Type check TypeScript

## Testing

- `pnpm run test` - Run unit tests (Vitest)
- `pnpm run test -u` - Update snapshot tests (use when snapshot output changes)
- `pnpm exec playwright test` - Run Playwright UI tests (requires build first: `pnpm run build`)

## Tech Stack

- React Router v7 (framework mode)
- TypeScript
- Shadcn UI + Tailwind CSS
- Comlink (for background workers)
- Vitest + Playwright (testing)
- Icons: https://icon-sets.iconify.design/
