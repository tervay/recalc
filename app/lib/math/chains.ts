import Measurement from '~/lib/models/Measurement';
import { sprocketPitchDiameter } from '~/lib/models/Sprocket';
import { snapToInteger } from '~/lib/utils';

export function calculateCenterDistance(
  pitch: Measurement,
  p1Teeth: number,
  p2Teeth: number,
  links: number,
): Measurement {
  const P = pitch;
  const N = Math.max(p1Teeth, p2Teeth);
  const n = Math.min(p1Teeth, p2Teeth);
  const t1_ = 2 * links - N - n;
  const t2_ = t1_ * t1_ - (8 / Math.PI ** 2) * (N - n) * (N - n);
  const c = P.div(8).mul(t1_ + Math.sqrt(t2_));
  return c.to('in');
}

type Result = {
  links: number;
  distance: Measurement;
  differenceFromTarget: Measurement;
};
export type ChainClosestCentersResult = {
  smaller: Result;
  larger: Result;
};
export function calculateCenters(
  pitch: Measurement,
  p1Teeth: number,
  p2Teeth: number,
  desiredCenter: Measurement,
  extraCenter: Measurement,
  allowHalfLinks: boolean,
): ChainClosestCentersResult {
  const minimumCenter = sprocketPitchDiameter(pitch, p1Teeth)
    .add(sprocketPitchDiameter(pitch, p2Teeth))
    .div(2);
  const noChain = (): Result => ({
    links: 0,
    distance: new Measurement(0, 'in'),
    differenceFromTarget: new Measurement(0, 'in'),
  });

  if (
    [desiredCenter.scalar, p1Teeth, p2Teeth, pitch.scalar].includes(0) ||
    minimumCenter.gt(desiredCenter)
  ) {
    return { smaller: noChain(), larger: noChain() };
  }

  const z1 = p1Teeth;
  const z2 = p2Teeth;
  const c0 = desiredCenter;
  const p = pitch;
  const t1 = c0.mul(2).div(p);
  const t2 = (z1 + z2) / 2;
  const t3 = p.mul(Math.pow(Math.abs(z2 - z1) / (2 * Math.PI), 2)).div(c0);
  const x0 = t1.scalar + t2 + t3.scalar;

  const linkStep = allowHalfLinks ? 1 : 2;
  const smallerLinks = Math.floor(snapToInteger(x0 / linkStep)) * linkStep;
  const largerLinks = smallerLinks + linkStep;

  const solve = (links: number): Result => {
    const solvedDistance = calculateCenterDistance(pitch, z1, z2, links);
    if (solvedDistance.lt(minimumCenter)) {
      return noChain();
    }

    return {
      links,
      distance: solvedDistance.add(extraCenter),
      differenceFromTarget: solvedDistance.sub(desiredCenter),
    };
  };

  return {
    smaller: solve(smallerLinks),
    larger: solve(largerLinks),
  };
}

export function isSmallerChainSuggested({
  smaller,
  larger,
}: ChainClosestCentersResult): boolean {
  return (
    smaller.links > 0 &&
    smaller.differenceFromTarget.abs().lte(larger.differenceFromTarget.abs())
  );
}
