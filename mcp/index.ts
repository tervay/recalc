// Entry point Wrangler deploys. Workers cannot compile WASM from bytes at
// runtime, so Wrangler bundles the .wasm as a precompiled module and the
// flywheel tool's WPILib simulation instantiates it from here. worker.ts stays
// free of the .wasm import so Vitest, which runs in Node, can load it; there
// WPILib fetches the file itself.

import worker from 'mcp/worker';

import wasm from '~/lib/generated/wpilibc/wpilibc_wasm.wasm';
import { provideWpilibcWasm } from '~/lib/wpilib/wpilibc';

provideWpilibcWasm(wasm);

export default worker;
