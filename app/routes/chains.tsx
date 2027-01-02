import { cn } from 'cn';
import { useMemo, useState } from 'react';
import CheckIcon from '~icons/lucide/check';

import CalcHeading from '~/components/recalc/calcHeading';
import BooleanInput from '~/components/recalc/io/boolean';
import {
  MeasurementDisplayOutput,
  MeasurementInput,
} from '~/components/recalc/io/measurement';
import NumberInput, {
  NumberDisplayOutput,
} from '~/components/recalc/io/number';
import { Results, StaleResultsNotice } from '~/components/recalc/results';
import { SprocketTable } from '~/components/recalc/sprocketTable';
import { Button } from '~/components/ui/button';
import { ButtonGroup } from '~/components/ui/button-group';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { fieldProps, outputProps } from '~/lib/calculators';
import { chainsCalculator } from '~/lib/calculators/chains';
import { useQueryParams, useSerializedState } from '~/lib/hooks';
import { buildCalculatorApp, buildJsonLd, buildWebPage } from '~/lib/jsonld';
import {
  calculateCenters,
  type ChainClosestCentersResult,
  isSmallerChainSuggested,
} from '~/lib/math/chains';
import Measurement from '~/lib/models/Measurement';
import { sprocketPitchDiameter } from '~/lib/models/Sprocket';
import { noFitReason } from '~/lib/noFit';
import { buildMeta, calcTitle, pageUrl } from '~/lib/seo';
import type { StateHook } from '~/lib/types/common';

type ChainResult = ChainClosestCentersResult['smaller'];

const CHAINS_PATH = chainsCalculator.path;
const CHAINS_TITLE = calcTitle('Chain Calculator');
const CHAINS_NAME = 'Chain Calculator';
const CHAINS_DESCRIPTION =
  'Calculate chain drive configurations for FRC and FTC robots. Find optimal sprocket combinations and center-to-center distances for standard chain sizes.';

function SuggestedBadge() {
  return (
    <span className="flex items-center gap-1 rounded border border-green-500/20 bg-green-500/10 px-1.5 py-0.5 text-xs text-green-800 dark:text-green-400">
      <CheckIcon className="size-3" />
      Suggested
    </span>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
      {children}
    </p>
  );
}

export function meta() {
  return [
    ...buildMeta({
      path: CHAINS_PATH,
      title: CHAINS_TITLE,
      description: CHAINS_DESCRIPTION,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(CHAINS_PATH),
          name: CHAINS_NAME,
          description: CHAINS_DESCRIPTION,
          breadcrumbLabel: CHAINS_NAME,
        }),
        buildCalculatorApp({
          url: pageUrl(CHAINS_PATH),
          name: CHAINS_NAME,
          description: CHAINS_DESCRIPTION,
        }),
      ),
    },
  ];
}

const DEFAULT_PARAMS = chainsCalculator.params;

export default function Chains() {
  const queryParams = useQueryParams(DEFAULT_PARAMS);

  const [pitch, setPitch] = useState(queryParams.pitch);
  const [p1Teeth, setP1Teeth] = useState(queryParams.p1Teeth);
  const [p2Teeth, setP2Teeth] = useState(queryParams.p2Teeth);
  const [desiredCenter, setDesiredCenter] = useState(queryParams.desiredCenter);
  const [extraCenter, setExtraCenter] = useState(queryParams.extraCenter);
  const [allowHalfLinks, setAllowHalfLinks] = useState(
    queryParams.allowHalfLinks,
  );

  const activeChainType = useMemo(() => {
    if (pitch.eq(new Measurement(0.25, 'in'))) return '#25';
    if (pitch.eq(new Measurement(0.375, 'in'))) return '#35';
    if (pitch.eq(new Measurement(8, 'mm'))) return '8mm';
    return null;
  }, [pitch]);

  const p1PitchDiameter = useMemo(
    () => sprocketPitchDiameter(pitch, p1Teeth),
    [p1Teeth, pitch],
  );

  const p2PitchDiameter = useMemo(
    () => sprocketPitchDiameter(pitch, p2Teeth),
    [p2Teeth, pitch],
  );

  const results = useMemo(
    () =>
      calculateCenters(
        pitch,
        p1Teeth,
        p2Teeth,
        desiredCenter,
        extraCenter,
        allowHalfLinks,
      ),
    [pitch, p1Teeth, p2Teeth, desiredCenter, extraCenter, allowHalfLinks],
  );

  const smallerChainSuggested = useMemo(
    () => isSmallerChainSuggested(results),
    [results],
  );

  const noFit = noFitReason({
    target: desiredCenter,
    pitchDiameters: [p1PitchDiameter, p2PitchDiameter],
    wheels: 'sprockets',
    loop: 'chain',
  });

  const serializedState = useSerializedState(DEFAULT_PARAMS, {
    pitch,
    p1Teeth,
    p2Teeth,
    desiredCenter,
    extraCenter,
    allowHalfLinks,
  });

  return (
    <div>
      <CalcHeading
        title="Chain Calculator"
        getSerializedState={() => serializedState}
      />

      <div className="flex flex-wrap gap-6 px-1">
        <div className="flex min-w-0 grow basis-md flex-col gap-y-4">
          <div className="rounded-xl border bg-muted/20 p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <SectionLabel>Parameters</SectionLabel>
              <BooleanInput
                stateHook={[allowHalfLinks, setAllowHalfLinks]}
                label={chainsCalculator.fields.allowHalfLinks.label}
              />
            </div>
            <div className="flex flex-col gap-y-3">
              <div className="flex flex-wrap gap-y-2">
                <ButtonGroup>
                  <Button
                    variant={activeChainType === '#25' ? 'default' : 'outline'}
                    onClick={() => setPitch(new Measurement(0.25, 'in'))}
                  >
                    #25
                  </Button>
                  <Button
                    variant={activeChainType === '#35' ? 'default' : 'outline'}
                    onClick={() => setPitch(new Measurement(0.375, 'in'))}
                  >
                    #35
                  </Button>
                  <Button
                    variant={activeChainType === '8mm' ? 'default' : 'outline'}
                    onClick={() => setPitch(new Measurement(8, 'mm'))}
                  >
                    8mm
                  </Button>
                </ButtonGroup>
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-x-4 gap-y-3">
                <MeasurementInput
                  stateHook={[pitch, setPitch]}
                  {...fieldProps(chainsCalculator, 'pitch')}
                  labelAbove
                />
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-x-4 gap-y-3">
                <MeasurementInput
                  stateHook={[desiredCenter, setDesiredCenter]}
                  {...fieldProps(chainsCalculator, 'desiredCenter')}
                  labelAbove
                />
                <MeasurementInput
                  stateHook={[extraCenter, setExtraCenter]}
                  {...fieldProps(chainsCalculator, 'extraCenter')}
                  labelAbove
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <SprocketCard
              title="Sprocket 1"
              teethHook={[p1Teeth, setP1Teeth]}
              teethField="p1Teeth"
              pitchDiameter={p1PitchDiameter}
              testPrefix="p1"
            />
            <SprocketCard
              title="Sprocket 2"
              teethHook={[p2Teeth, setP2Teeth]}
              teethField="p2Teeth"
              pitchDiameter={p2PitchDiameter}
              testPrefix="p2"
            />
          </div>

          <StaleResultsNotice />
          <Results className="flex flex-col gap-y-4">
            <ChainResultCard
              title="Smaller Chain"
              isSuggested={smallerChainSuggested}
              result={results.smaller}
              testPrefix="smaller"
              noFit={noFit}
            />
            <ChainResultCard
              title="Larger Chain"
              isSuggested={!smallerChainSuggested && results.larger.links > 0}
              result={results.larger}
              testPrefix="larger"
              noFit={noFit}
            />
          </Results>
        </div>

        <Results className="flex min-w-0 grow basis-md flex-col gap-y-4">
          <SprocketTable
            filterFn={(sprocket) =>
              sprocket.pitch.eq(pitch) &&
              (sprocket.teeth === p1Teeth || sprocket.teeth === p2Teeth)
            }
          />
        </Results>
      </div>
    </div>
  );
}

function SprocketCard({
  title,
  teethHook,
  teethField,
  pitchDiameter,
  testPrefix,
}: {
  title: string;
  teethHook: StateHook<number>;
  teethField: 'p1Teeth' | 'p2Teeth';
  pitchDiameter: Measurement;
  testPrefix: string;
}) {
  return (
    <Card className="grow basis-64 gap-3 py-4 shadow-sm">
      <CardHeader className="px-4">
        <CardTitle className="border-l-2 border-primary/50 pl-3">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-y-2 px-4">
        <NumberInput
          stateHook={teethHook}
          {...fieldProps(chainsCalculator, teethField)}
          min={1}
          labelAbove
        />
        <Results>
          <MeasurementDisplayOutput
            state={pitchDiameter}
            {...outputProps(chainsCalculator, 'pitchDiameter')}
            testId={`${testPrefix}PitchDiameter`}
          />
        </Results>
      </CardContent>
    </Card>
  );
}

function ChainResultCard({
  title,
  isSuggested,
  result,
  testPrefix,
  noFit,
}: {
  title: string;
  isSuggested: boolean;
  result: ChainResult;
  testPrefix: string;
  /** Shown in place of the numbers when the chain has no valid center. */
  noFit: string;
}) {
  return (
    <Card
      className={cn(
        'gap-3 py-4 shadow-sm transition-colors',
        isSuggested && 'border-primary/40 ring-1 ring-primary/20',
      )}
    >
      <CardHeader className="px-4">
        <CardTitle className="flex min-h-7 items-center gap-2">
          {title}
          {isSuggested && <SuggestedBadge />}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-4">
        {result.links > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <NumberDisplayOutput
                state={result.links}
                label="Chain Links"
                roundTo={0}
                testId={`${testPrefix}Center`}
              />
              <MeasurementDisplayOutput
                state={result.distance}
                {...outputProps(chainsCalculator, 'centerDistance')}
                testId={`${testPrefix}Distance`}
              />
            </div>
            <div className="grid grid-cols-2 items-baseline gap-x-2 gap-y-1 px-3">
              <MeasurementDisplayOutput
                state={result.differenceFromTarget}
                {...outputProps(chainsCalculator, 'error')}
                testId={`${testPrefix}DiffFromTarget`}
                compact
              />
            </div>
          </>
        ) : (
          <p
            className="text-sm text-muted-foreground"
            data-testid={`${testPrefix}NoFit`}
          >
            {noFit}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
