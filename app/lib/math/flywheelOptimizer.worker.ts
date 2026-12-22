import workerpool from 'workerpool';

import {
  optimizeConfiguration,
  optimizeRatio,
} from '~/lib/math/flywheelOptimizer';

// The math lives in flywheelOptimizer so the MCP Worker can import it without
// registering a workerpool worker.
export * from '~/lib/math/flywheelOptimizer';

workerpool.worker({ optimizeRatio, optimizeConfiguration });
