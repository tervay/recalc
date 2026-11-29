import Measurement from '~/lib/models/Measurement';
import Model from '~/lib/models/Model';
import type { Bore } from '~/lib/types/common';
import type { JSONSprocket } from '~/lib/types/sprockets';

export function sprocketPitchDiameter(
  pitch: Measurement,
  teeth: number,
): Measurement {
  return teeth === 0 ? pitch.mul(0) : pitch.div(Math.sin(Math.PI / teeth));
}

export class SimpleSprocket extends Model {
  public readonly pitch: Measurement;
  public readonly pitchDiameter: Measurement;

  constructor(
    public readonly teeth: number,
    public readonly chainType: string,
  ) {
    super('SimpleSprocket');
    this.pitch =
      {
        '#25': new Measurement(0.25, 'in'),
        '#35': new Measurement(0.375, 'in'),
        '#40': new Measurement(0.5, 'in'),
      }[chainType] ?? new Measurement(0, 'in');

    this.pitchDiameter = sprocketPitchDiameter(this.pitch, this.teeth);
  }

  public toDict(): Record<string, unknown> {
    return {
      teeth: this.teeth,
      chainType: this.chainType,
    };
  }

  eq(m: Model): boolean {
    return (
      m instanceof SimpleSprocket &&
      m.teeth === this.teeth &&
      m.chainType === this.chainType
    );
  }
}

export default class Sprocket extends SimpleSprocket {
  constructor(
    public readonly teeth: number,
    public readonly bore: Bore,
    public readonly chainType: string,
    public readonly url: string,
    public readonly sku: string | null,
    public readonly vendor: string,
    public readonly variantId: number | null = null,
  ) {
    super(teeth, chainType);
  }

  public static fromJson(json: JSONSprocket): Sprocket {
    return new Sprocket(
      json.teeth,
      json.bore,
      json.chainType,
      json.url,
      json.sku,
      json.vendor,
      json.variantId,
    );
  }

  public toDict(): Record<string, unknown> {
    return super.toDict();
  }

  eq(m: Model): boolean {
    return (
      m instanceof Sprocket &&
      m.teeth === this.teeth &&
      m.chainType === this.chainType &&
      m.bore === this.bore &&
      m.url === this.url &&
      m.sku === this.sku &&
      m.vendor === this.vendor
    );
  }
}
