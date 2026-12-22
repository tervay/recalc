import type { MainModule } from '~/lib/generated/wpilibc/wpilibc_wasm';
import wpilibcModuleFactory from '~/lib/generated/wpilibc/wpilibc_wasm.js';

export type ElevatorSimRow = ReturnType<MainModule['simulateElevator']>[number];
export type ArmSimRow = ReturnType<MainModule['simulateArm']>[number];
export type FlywheelSimRow = ReturnType<MainModule['simulateFlywheel']>[number];
export type MotorCurveRow = ReturnType<
  MainModule['simulateMotorCurve']
>[number];
export type FeedbackGains = ReturnType<
  MainModule['computeElevatorFeedbackGains']
>;
export type FeedforwardGains = ReturnType<
  MainModule['computeLinearFeedforwardGains']
>;

let moduleInstance: MainModule | null = null;
let modulePromise: Promise<MainModule> | null = null;
let compiledWasm: WebAssembly.Module | null = null;

/**
 * Use an already compiled WASM module instead of fetching the .wasm file.
 * Cloudflare Workers cannot compile WASM from bytes at runtime, so the MCP
 * Worker imports the .wasm as a module and passes it here before the first
 * initWpilibc call.
 */
export function provideWpilibcWasm(module: WebAssembly.Module): void {
  compiledWasm = module;
}

/**
 * Initialize the wpilibc WASM module
 */
export async function initWpilibc(): Promise<MainModule> {
  if (moduleInstance) {
    return moduleInstance;
  }

  if (modulePromise) {
    return modulePromise;
  }

  const wasm = compiledWasm;
  // Emscripten's instantiateWasm callback can only succeed, so a failed
  // instantiation rejects through this promise instead of hanging.
  const { promise: instantiateFailed, reject } = Promise.withResolvers<never>();
  const factoryPromise: Promise<MainModule> = wpilibcModuleFactory(
    wasm
      ? {
          instantiateWasm: (
            imports: WebAssembly.Imports,
            receive: (instance: WebAssembly.Instance) => void,
          ) => {
            WebAssembly.instantiate(wasm, imports).then(receive, reject);
            return {};
          },
        }
      : {
          locateFile: (path: string) => {
            // Resolve WASM file path relative to the generated directory
            if (path.endsWith('.wasm')) {
              // Use URL constructor which works in both browser and Node.js
              return new URL(`../../generated/wpilibc/${path}`, import.meta.url)
                .href;
            }
            return path;
          },
        },
  );
  modulePromise = Promise.race([factoryPromise, instantiateFailed]);

  moduleInstance = await modulePromise;
  // Module is ready to use - no explicit initialization needed
  return moduleInstance;
}

/**
 * Get the wpilibc module instance (initializes if needed)
 */
export function getWpilibcModule(): Promise<MainModule> {
  return initWpilibc();
}

/**
 * Get the wpilibc module instance synchronously (throws if not initialized)
 * Use this after calling initWpilibc() to avoid promisifying everything
 */
export function getWpilibcModuleSync(): MainModule {
  if (!moduleInstance) {
    throw new Error(
      'wpilibc module not initialized. Call initWpilibc() first or await getWpilibcModule()',
    );
  }
  return moduleInstance;
}

// Re-export types
export type { MainModule };
