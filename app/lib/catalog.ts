import { zJSONBeltSchema } from '~/lib/types/belts';
import { zJSONGearSchema } from '~/lib/types/gears';
import { zJSONPulleySchema } from '~/lib/types/pulleys';
import { zJSONSprocketSchema } from '~/lib/types/sprockets';
import { zJSONWheelSchema } from '~/lib/types/wheels';

export async function loadGears() {
  const byVendor = await Promise.all([
    import('~/genData/WCP/gears.json').then((m) => m.default),
    import('~/genData/REV/gears.json').then((m) => m.default),
    import('~/genData/SDS/gears.json').then((m) => m.default),
    import('~/genData/AndyMark/gears.json').then((m) => m.default),
    import('~/genData/Swyft/gears.json').then((m) => m.default),
    import('~/genData/LastAnvil/gears.json').then((m) => m.default),
  ]);
  return zJSONGearSchema.array().parse(byVendor.flat());
}

export async function loadPulleys() {
  const byVendor = await Promise.all([
    import('~/genData/WCP/pulleys.json').then((m) => m.default),
    import('~/genData/REV/pulleys.json').then((m) => m.default),
    import('~/genData/AndyMark/pulleys.json').then((m) => m.default),
    import('~/genData/Thrifty/pulleys.json').then((m) => m.default),
    import('~/genData/LastAnvil/pulleys.json').then((m) => m.default),
    import('~/genData/Swyft/pulleys.json').then((m) => m.default),
  ]);
  return zJSONPulleySchema.array().parse(byVendor.flat());
}

export async function loadSprockets() {
  const byVendor = await Promise.all([
    import('~/genData/WCP/sprockets.json').then((m) => m.default),
    import('~/genData/REV/sprockets.json').then((m) => m.default),
    import('~/genData/Thrifty/sprockets.json').then((m) => m.default),
    import('~/genData/AndyMark/sprockets.json').then((m) => m.default),
    import('~/genData/LastAnvil/sprockets.json').then((m) => m.default),
  ]);
  return zJSONSprocketSchema.array().parse(byVendor.flat());
}

export async function loadBelts() {
  const byVendor = await Promise.all([
    import('~/genData/WCP/belts.json').then((m) => m.default),
    import('~/genData/Swyft/belts.json').then((m) => m.default),
    import('~/genData/VBeltGuys/belts.json').then((m) => m.default),
    import('~/genData/REV/belts.json').then((m) => m.default),
    import('~/genData/AndyMark/belts.json').then((m) => m.default),
    import('~/genData/LastAnvil/belts.json').then((m) => m.default),
    import('~/genData/SDS/belts.json').then((m) => m.default),
    import('~/genData/Thrifty/belts.json').then((m) => m.default),
  ]);
  return zJSONBeltSchema.array().parse(byVendor.flat());
}

export async function loadWheels() {
  const byVendor = await Promise.all([
    import('~/genData/WCP/wheels.json').then((m) => m.default),
    import('~/genData/AndyMark/wheels.json').then((m) => m.default),
    import('~/genData/REV/wheels.json').then((m) => m.default),
    import('~/genData/Thrifty/wheels.json').then((m) => m.default),
    import('~/genData/Swyft/wheels.json').then((m) => m.default),
  ]);
  return zJSONWheelSchema.array().parse(byVendor.flat());
}
