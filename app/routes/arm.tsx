import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ChevronDownIcon from '~icons/lucide/chevron-down';
import TriangleAlertIcon from '~icons/lucide/triangle-alert';

import IOLine from '~/components/recalc/blocks';
import CalcHeading from '~/components/recalc/calcHeading';
import BooleanInput from '~/components/recalc/io/boolean';
import {
  MeasurementDisplayOutput,
  MeasurementInput,
} from '~/components/recalc/io/measurement';
import { MotorInput } from '~/components/recalc/io/motor';
import NumberInput from '~/components/recalc/io/number';
import { RatioInput } from '~/components/recalc/io/ratio';
import { OptimalConfigGrid } from '~/components/recalc/optimalConfigGrid';
import { Results, StaleResultsNotice } from '~/components/recalc/results';
import { SelectedConfig } from '~/components/recalc/selectedConfig';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { ChartContainer } from '~/components/ui/chart';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { useIsMobile } from '~/hooks/use-mobile';
import { useWorkerSimulation } from '~/hooks/use-worker-simulation';
import { fieldProps, outputProps } from '~/lib/calculators';
import { armCalculator } from '~/lib/calculators/arm';
import { useQueryParams, useSerializedState } from '~/lib/hooks';
import { buildCalculatorApp, buildJsonLd, buildWebPage } from '~/lib/jsonld';
import { ARM_SIMULATION_TIMEOUT_SECONDS } from '~/lib/math/arm.worker';
import type * as ArmWorker from '~/lib/math/arm.worker';
import type * as ArmOptimizerWorker from '~/lib/math/armOptimizer.worker';
import type { ConfigOptResult } from '~/lib/math/armOptimizer.worker';
import optimizerWorkerUrl from '~/lib/math/armOptimizer.worker?worker&url';
import Measurement from '~/lib/models/Measurement';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import { getPool } from '~/lib/pool';
import { buildMeta, calcTitle, pageUrl } from '~/lib/seo';
import { NO_RESULT, unavailableTime } from '~/lib/unavailable';

const ARM_PATH = armCalculator.path;
const ARM_TITLE = calcTitle('Arm Calculator & Simulator');
const ARM_NAME = 'Arm Calculator';
const ARM_DESCRIPTION =
  'Simulate arm mechanisms for FRC and FTC robots. Model DC motor performance, gear ratios, and arm dynamics using WPILib state-space simulation.';

export function meta() {
  return [
    ...buildMeta({
      path: ARM_PATH,
      title: ARM_TITLE,
      description: ARM_DESCRIPTION,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(ARM_PATH),
          name: ARM_NAME,
          description: ARM_DESCRIPTION,
          breadcrumbLabel: ARM_NAME,
        }),
        buildCalculatorApp({
          url: pageUrl(ARM_PATH),
          name: ARM_NAME,
          description: ARM_DESCRIPTION,
        }),
      ),
    },
  ];
}

const DEFAULT_PARAMS = armCalculator.params;
const OUT = armCalculator.outputs;

const CHART_CONFIG = {} as const;

// Constructed lazily (not at module scope) so importing this route module
// never touches the `Worker` global — required for prerendering, where the
// route component is rendered in Node and `Worker` does not exist. Every
// call site below is inside a useEffect, so the getter is only ever invoked
// client-side.
function createWorker() {
  return new ComlinkWorker<typeof ArmWorker>(
    new URL('../lib/math/arm.worker', import.meta.url),
    {
      type: 'module',
    },
  );
}

let workerInstance: ReturnType<typeof createWorker> | undefined;

function getWorker() {
  workerInstance ??= createWorker();
  return workerInstance;
}

const optimizerPool = getPool<typeof ArmOptimizerWorker>(optimizerWorkerUrl);

type WpilibArmSimState = ArmWorker.WpilibArmSimState;

const EMPTY_ARM_STATES: WpilibArmSimState[] = [];

export default function Arm() {
  const queryParams = useQueryParams(DEFAULT_PARAMS);
  const isMobile = useIsMobile();

  const [motor, setMotor] = useState(queryParams.motor);
  const [ratio, setRatio] = useState(queryParams.ratio);
  const [statorLimit, setStatorLimit] = useState(queryParams.statorLimit);
  const [supplyLimit, setSupplyLimit] = useState(queryParams.supplyLimit);
  const [supplyVoltage, setSupplyVoltage] = useState(queryParams.supplyVoltage);
  const [statorVoltage, setStatorVoltage] = useState(queryParams.statorVoltage);
  const [batteryResistance, setBatteryResistance] = useState(
    queryParams.batteryResistance,
  );
  const [armLength, setArmLength] = useState(queryParams.armLength);
  const [minAngle, setMinAngle] = useState(queryParams.minAngle);
  const [maxAngle, setMaxAngle] = useState(queryParams.maxAngle);
  const [efficiency, setEfficiency] = useState(queryParams.efficiency);
  const [load, setLoad] = useState(queryParams.load);
  const [qPosition, setQPosition] = useState(queryParams.qPosition);
  const [qVelocity, setQVelocity] = useState(queryParams.qVelocity);
  const [rVolts, setRVolts] = useState(queryParams.rVolts);
  const [sensorDelay, setSensorDelay] = useState(queryParams.sensorDelay);
  const [feedbackDt, setFeedbackDt] = useState(queryParams.feedbackDt);

  const momentOfInertia = useMemo(() => {
    return load.mul(armLength.mul(armLength));
  }, [load, armLength]);

  const armSimArgs = (
    direction: 'up' | 'down',
  ): Parameters<typeof ArmWorker.simulateArmWpilib> => [
    motor.toDict(),
    ratio.toDict(),
    momentOfInertia.toDict(),
    armLength.toDict(),
    minAngle.toDict(),
    maxAngle.toDict(),
    (direction === 'up' ? minAngle : maxAngle).toDict(),
    statorVoltage.toDict(),
    supplyVoltage.toDict(),
    statorLimit.toDict(),
    supplyLimit.toDict(),
    batteryResistance.toDict(),
    direction,
    efficiency / 100,
    0.1,
  ];
  const upArgs = armSimArgs('up');
  const downArgs = armSimArgs('down');
  const {
    data: armSim,
    isLoading: isCalculating,
    isStale,
  } = useWorkerSimulation(JSON.stringify([upArgs, downArgs]), async () => {
    const [up, down] = await Promise.allSettled([
      getWorker().simulateArmWpilib(...upArgs),
      getWorker().simulateArmWpilib(...downArgs),
    ]);
    if (up.status === 'rejected') console.error(up.reason);
    if (down.status === 'rejected') console.error(down.reason);
    return {
      up: up.status === 'fulfilled' ? up.value : EMPTY_ARM_STATES,
      down: down.status === 'fulfilled' ? down.value : EMPTY_ARM_STATES,
    };
  });

  const goingUpStates = armSim?.up ?? EMPTY_ARM_STATES;
  const goingDownStates = armSim?.down ?? EMPTY_ARM_STATES;

  const goingUpTimeToGoal = new Measurement(
    goingUpStates.at(-1)?.timeSeconds ?? 0,
    OUT.goingUpTimeToGoal.unit,
  );
  const goingDownTimeToGoal = new Measurement(
    goingDownStates.at(-1)?.timeSeconds ?? 0,
    OUT.goingDownTimeToGoal.unit,
  );

  const pending = armSim === null ? NO_RESULT : undefined;

  const goalNotReached = useMemo(
    () =>
      [goingUpStates, goingDownStates].some(
        (states) => states.length > 0 && !states[states.length - 1].success,
      ),
    [goingUpStates, goingDownStates],
  );

  const [feedforwardGains, setFeedforwardGains] = useState({
    kV: new Measurement(0, OUT.kV.unit),
    kA: new Measurement(0, OUT.kA.unit),
    kG: new Measurement(0, OUT.kG.unit),
  });

  useEffect(() => {
    getWorker()
      .computeArmFeedforwardGains(
        motor.toDict(),
        ratio.toDict(),
        momentOfInertia.toDict(),
        efficiency / 100,
        load.toDict(),
        armLength.toDict(),
      )
      .then(({ kV, kA, kG }) => {
        setFeedforwardGains({
          kV: new Measurement(kV, OUT.kV.unit),
          kA: new Measurement(kA, OUT.kA.unit),
          kG: new Measurement(kG, OUT.kG.unit),
        });
      })
      .catch((error: unknown) => {
        console.error(error);
      });
  }, [motor, ratio, momentOfInertia, efficiency, load, armLength]);

  const [feedbackGains, setFeedbackGains] = useState({
    kP: new Measurement(0, OUT.feedbackKP.unit),
    kD: new Measurement(0, OUT.feedbackKD.unit),
  });

  useEffect(() => {
    getWorker()
      .computeArmFeedbackGains(
        motor.toDict(),
        ratio.toDict(),
        momentOfInertia.toDict(),
        efficiency / 100,
        qPosition.toDict(),
        qVelocity.toDict(),
        rVolts.toDict(),
        feedbackDt.toDict(),
        sensorDelay.toDict(),
      )
      .then(({ kP, kD }) => {
        setFeedbackGains({
          kP: new Measurement(kP, OUT.feedbackKP.unit),
          kD: new Measurement(kD, OUT.feedbackKD.unit),
        });
      })
      .catch((error: unknown) => {
        console.error(error);
      });
  }, [
    motor,
    ratio,
    momentOfInertia,
    efficiency,
    qPosition,
    qVelocity,
    rVolts,
    feedbackDt,
    sensorDelay,
  ]);

  // Convert angularVelocityRadPerSec to RPM for chart display
  const goingUpChartData = useMemo(
    () =>
      goingUpStates.map((s) => ({
        ...s,
        motorRpmDisplay: s.motorRpm,
      })),
    [goingUpStates],
  );

  const goingDownChartData = useMemo(
    () =>
      goingDownStates.map((s) => ({
        ...s,
        motorRpmDisplay: s.motorRpm,
      })),
    [goingDownStates],
  );

  // Optimizer
  const [optimizationEnabled, setOptimizationEnabled] = useState(true);

  const userStatorAmps = statorLimit.to('A').scalar;
  const userSupplyAmps = supplyLimit.to('A').scalar;

  const configOptArgs: Parameters<
    typeof ArmOptimizerWorker.optimizeConfiguration
  > = [
    motor.toDict(),
    momentOfInertia.toDict(),
    armLength.toDict(),
    minAngle.toDict(),
    maxAngle.toDict(),
    statorVoltage.toDict(),
    batteryResistance.toDict(),
    supplyVoltage.toDict(),
    userStatorAmps,
    userSupplyAmps,
    efficiency / 100,
  ];
  const configOptKey = optimizationEnabled
    ? JSON.stringify(configOptArgs)
    : 'disabled';
  const { data: configOptResult, isStale: isGridStale } = useWorkerSimulation(
    configOptKey,
    async () =>
      optimizationEnabled
        ? optimizerPool.exec('optimizeConfiguration', configOptArgs)
        : null,
  );

  const [selectedCellState, setSelectedCellState] = useState<{
    key: string;
    cell: ConfigOptResult | null;
  } | null>(null);

  const selectedConfigCell =
    selectedCellState?.key === configOptKey
      ? selectedCellState.cell
      : (configOptResult?.recommended ?? null);

  const setSelectedConfigCell = (cell: ConfigOptResult | null) => {
    setSelectedCellState({ key: configOptKey, cell });
  };

  const setSelectedConfig = (config: ConfigOptResult) => {
    setRatio(
      new Ratio(Number(config.optimalRatio.toFixed(2)), RatioType.REDUCTION),
    );
    setStatorLimit(new Measurement(config.statorLimitAmps, 'A'));
    setSupplyLimit(new Measurement(config.supplyLimitAmps, 'A'));
  };

  const serializedState = useSerializedState(DEFAULT_PARAMS, {
    motor,
    ratio,
    statorLimit,
    supplyLimit,
    supplyVoltage,
    statorVoltage,
    batteryResistance,
    armLength,
    minAngle,
    maxAngle,
    efficiency,
    load,
    qPosition,
    qVelocity,
    rVolts,
    sensorDelay,
    feedbackDt,
  });

  return (
    <div>
      <div data-testid="arm-main" data-calculating={String(isCalculating)}>
        <CalcHeading
          title="Arm Calculator"
          getSerializedState={() => serializedState}
        />
        <div className="flex flex-row flex-wrap gap-6 px-1">
          <div className="flex min-w-75 flex-1 flex-col">
            <section className="flex flex-col rounded-lg border starry:bg-card/75 starry:backdrop-blur-md">
              {/* Motor & Gearing section */}
              <div className="flex flex-col gap-3 p-4">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Motor &amp; Gearing
                </h2>
                {/* Motor and Ratio each get their own row on mobile; paired
                    at md+. */}
                <div className="flex flex-wrap gap-x-4 gap-y-3 *:grow *:basis-48">
                  <MotorInput
                    stateHook={[motor, setMotor]}
                    testId="motor"
                    labelAbove
                  />
                  <RatioInput
                    stateHook={[ratio, setRatio]}
                    testId="ratio"
                    labelAbove
                  />
                </div>
              </div>
              <div className="border-t" />

              {/* Arm Geometry section */}
              <div className="flex flex-col gap-3 p-4">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Arm Geometry
                </h2>
                <IOLine>
                  <MeasurementInput
                    stateHook={[armLength, setArmLength]}
                    {...fieldProps(armCalculator, 'armLength')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[load, setLoad]}
                    {...fieldProps(armCalculator, 'load')}
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <MeasurementInput
                    stateHook={[minAngle, setMinAngle]}
                    {...fieldProps(armCalculator, 'minAngle')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[maxAngle, setMaxAngle]}
                    {...fieldProps(armCalculator, 'maxAngle')}
                    labelAbove
                  />
                </IOLine>
              </div>
              <div className="border-t" />

              {/* Limits section */}
              <div className="flex flex-col gap-3 p-4">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Limits
                </h2>
                <IOLine>
                  <MeasurementInput
                    stateHook={[statorLimit, setStatorLimit]}
                    {...fieldProps(armCalculator, 'statorLimit')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[supplyLimit, setSupplyLimit]}
                    {...fieldProps(armCalculator, 'supplyLimit')}
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <MeasurementInput
                    stateHook={[statorVoltage, setStatorVoltage]}
                    {...fieldProps(armCalculator, 'statorVoltage')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[supplyVoltage, setSupplyVoltage]}
                    {...fieldProps(armCalculator, 'supplyVoltage')}
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <NumberInput
                    stateHook={[efficiency, setEfficiency]}
                    {...fieldProps(armCalculator, 'efficiency')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[batteryResistance, setBatteryResistance]}
                    {...fieldProps(armCalculator, 'batteryResistance')}
                    labelAbove
                  />
                </IOLine>
              </div>
              <div className="border-t" />

              {/* LQR Tuning section */}
              <Collapsible defaultOpen={false} className="flex flex-col p-4">
                <CollapsibleTrigger className="group flex cursor-pointer items-center gap-1">
                  <ChevronDownIcon className="size-3.5 -rotate-90 text-muted-foreground transition-transform duration-200 group-data-panel-open:rotate-0" />
                  <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    LQR Tuning
                  </h2>
                </CollapsibleTrigger>
                <CollapsibleContent className="overflow-hidden data-open:animate-collapsible-down data-closed:animate-collapsible-up">
                  <div className="flex flex-col gap-3 pt-3">
                    <IOLine>
                      <MeasurementInput
                        stateHook={[qPosition, setQPosition]}
                        {...fieldProps(armCalculator, 'qPosition')}
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[qVelocity, setQVelocity]}
                        {...fieldProps(armCalculator, 'qVelocity')}
                        labelAbove
                      />
                    </IOLine>
                    <IOLine>
                      <MeasurementInput
                        stateHook={[rVolts, setRVolts]}
                        {...fieldProps(armCalculator, 'rVolts')}
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[sensorDelay, setSensorDelay]}
                        {...fieldProps(armCalculator, 'sensorDelay')}
                        labelAbove
                      />
                    </IOLine>
                    <IOLine>
                      <MeasurementInput
                        stateHook={[feedbackDt, setFeedbackDt]}
                        {...fieldProps(armCalculator, 'feedbackDt')}
                        labelAbove
                      />
                    </IOLine>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </section>
          </div>
          <div className="flex min-w-75 flex-1 flex-col gap-4">
            <StaleResultsNotice />
            <Results
              updating={isStale}
              className="flex flex-col rounded-lg border starry:bg-card/75 starry:backdrop-blur-md"
            >
              {/* Results */}
              <div className="grid grid-cols-2 gap-2 p-4">
                <MeasurementDisplayOutput
                  state={goingUpTimeToGoal}
                  {...outputProps(armCalculator, 'goingUpTimeToGoal')}
                  unavailable={unavailableTime(goingUpStates)}
                />
                <MeasurementDisplayOutput
                  state={goingDownTimeToGoal}
                  {...outputProps(armCalculator, 'goingDownTimeToGoal')}
                  unavailable={unavailableTime(goingDownStates)}
                />
              </div>
              {goalNotReached && (
                <div className="px-4 pb-4">
                  <Alert variant="destructive">
                    <TriangleAlertIcon />
                    <AlertTitle>Goal not reached</AlertTitle>
                    <AlertDescription>
                      The arm could not reach its goal angle within{' '}
                      {ARM_SIMULATION_TIMEOUT_SECONDS} seconds. Try increasing
                      current limits, changing the ratio, or adding more motors.
                    </AlertDescription>
                  </Alert>
                </div>
              )}
              <div className="border-t" />

              {/* Going Up chart */}
              <div className="p-4 pb-2">
                <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Simulation (Going Up)
                </h2>
                <ChartContainer
                  config={CHART_CONFIG}
                  className="aspect-auto h-80 w-full sm:aspect-video sm:h-auto"
                >
                  <LineChart
                    data={goingUpChartData}
                    margin={{
                      top: 5,
                      right: isMobile ? 5 : 20,
                      bottom: 30,
                      left: isMobile ? 0 : 20,
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="timeSeconds"
                      type="number"
                      domain={[0, 'dataMax']}
                      tickFormatter={(v: number) =>
                        parseFloat(v.toPrecision(3)).toString()
                      }
                      label={{
                        value: 'Time (s)',
                        position: 'insideBottom',
                        offset: -15,
                      }}
                    />
                    <YAxis
                      yAxisId="left"
                      label={
                        isMobile
                          ? undefined
                          : {
                              value: 'Current (A) / Voltage (V)',
                              angle: -90,
                              position: 'insideLeft',
                              offset: 15,
                              style: { textAnchor: 'middle' },
                            }
                      }
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      label={
                        isMobile
                          ? undefined
                          : {
                              value: 'Motor Speed (RPM)',
                              angle: 90,
                              position: 'insideRight',
                              offset: 15,
                              style: { textAnchor: 'middle' },
                            }
                      }
                    />
                    <Tooltip
                      formatter={(value) =>
                        typeof value === 'number' && Number.isFinite(value)
                          ? value.toFixed(3)
                          : String(value)
                      }
                      labelFormatter={(label) =>
                        typeof label === 'number' && Number.isFinite(label)
                          ? label.toFixed(3)
                          : label
                      }
                    />
                    <Legend
                      verticalAlign="top"
                      wrapperStyle={{ paddingBottom: 20 }}
                    />
                    <Line
                      isAnimationActive={false}
                      name="Motor RPM"
                      dataKey="motorRpmDisplay"
                      yAxisId="right"
                      dot={false}
                      stroke="var(--chart-1)"
                    />
                    <Line
                      isAnimationActive={false}
                      name="Stator Current (A)"
                      dataKey="statorCurrentDrawAmps"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-4)"
                    />
                    <Line
                      isAnimationActive={false}
                      name="Supply Current (A)"
                      dataKey="supplyCurrentDrawAmps"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-5)"
                    />
                    <Line
                      isAnimationActive={false}
                      name="Battery Voltage (V)"
                      dataKey="batteryVoltageVolts"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-2)"
                    />
                  </LineChart>
                </ChartContainer>
              </div>
              <div className="border-t" />

              {/* Going Down chart */}
              <div className="p-4 pb-2">
                <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Simulation (Going Down)
                </h2>
                <ChartContainer
                  config={CHART_CONFIG}
                  className="aspect-auto h-80 w-full sm:aspect-video sm:h-auto"
                >
                  <LineChart
                    data={goingDownChartData}
                    margin={{
                      top: 5,
                      right: isMobile ? 5 : 20,
                      bottom: 30,
                      left: isMobile ? 0 : 20,
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="timeSeconds"
                      type="number"
                      domain={[0, 'dataMax']}
                      tickFormatter={(v: number) =>
                        parseFloat(v.toPrecision(3)).toString()
                      }
                      label={{
                        value: 'Time (s)',
                        position: 'insideBottom',
                        offset: -15,
                      }}
                    />
                    <YAxis
                      yAxisId="left"
                      label={
                        isMobile
                          ? undefined
                          : {
                              value: 'Current (A) / Voltage (V)',
                              angle: -90,
                              position: 'insideLeft',
                              offset: 15,
                              style: { textAnchor: 'middle' },
                            }
                      }
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      label={
                        isMobile
                          ? undefined
                          : {
                              value: 'Motor Speed (RPM)',
                              angle: 90,
                              position: 'insideRight',
                              offset: 15,
                              style: { textAnchor: 'middle' },
                            }
                      }
                    />
                    <Tooltip
                      formatter={(value) =>
                        typeof value === 'number' && Number.isFinite(value)
                          ? value.toFixed(3)
                          : String(value)
                      }
                      labelFormatter={(label) =>
                        typeof label === 'number' && Number.isFinite(label)
                          ? label.toFixed(3)
                          : label
                      }
                    />
                    <Legend
                      verticalAlign="top"
                      wrapperStyle={{ paddingBottom: 20 }}
                    />
                    <Line
                      isAnimationActive={false}
                      name="Motor RPM"
                      dataKey="motorRpmDisplay"
                      yAxisId="right"
                      dot={false}
                      stroke="var(--chart-1)"
                    />
                    <Line
                      isAnimationActive={false}
                      name="Stator Current (A)"
                      dataKey="statorCurrentDrawAmps"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-4)"
                    />
                    <Line
                      isAnimationActive={false}
                      name="Supply Current (A)"
                      dataKey="supplyCurrentDrawAmps"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-5)"
                    />
                    <Line
                      isAnimationActive={false}
                      name="Battery Voltage (V)"
                      dataKey="batteryVoltageVolts"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-2)"
                    />
                  </LineChart>
                </ChartContainer>
              </div>
              <div className="border-t" />

              {/* Feedforward */}
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2 p-4">
                <MeasurementDisplayOutput
                  state={feedforwardGains.kV}
                  {...outputProps(armCalculator, 'kV')}
                  unavailable={pending}
                  roundTo={3}
                />
                <MeasurementDisplayOutput
                  state={feedforwardGains.kA}
                  {...outputProps(armCalculator, 'kA')}
                  unavailable={pending}
                  roundTo={3}
                />
                <MeasurementDisplayOutput
                  state={feedforwardGains.kG}
                  {...outputProps(armCalculator, 'kG')}
                  unavailable={pending}
                  roundTo={3}
                />
              </div>
              <div className="border-t" />

              {/* Feedback Gains */}
              <div className="grid grid-cols-2 gap-2 p-4">
                <MeasurementDisplayOutput
                  state={feedbackGains.kP}
                  {...outputProps(armCalculator, 'feedbackKP')}
                  unavailable={pending}
                  roundTo={3}
                />
                <MeasurementDisplayOutput
                  state={feedbackGains.kD}
                  {...outputProps(armCalculator, 'feedbackKD')}
                  unavailable={pending}
                  roundTo={3}
                />
              </div>
            </Results>
          </div>
        </div>
      </div>

      {/* Mechanism Optimization divider + toggle */}
      <div className="my-6 flex items-center gap-4 px-1">
        <div className="flex-1 border-t" />
        <BooleanInput
          stateHook={[optimizationEnabled, setOptimizationEnabled]}
          label="Mechanism Optimization"
          testId="optimizationEnabled"
        />
        <div className="flex-1 border-t" />
      </div>

      {optimizationEnabled && (
        <div className="flex flex-col gap-4 px-1">
          <Results
            updating={isGridStale}
            // A stale grid must not set limits for the new inputs.
            inert={isGridStale}
            className="flex flex-wrap gap-4"
          >
            {/* Optimal configuration grid */}
            <div className="min-w-[66%] grow-999 basis-0">
              <OptimalConfigGrid
                configOptResult={configOptResult}
                userStatorAmps={userStatorAmps}
                userSupplyAmps={userSupplyAmps}
                selectedCell={selectedConfigCell}
                onSelectCell={setSelectedConfigCell}
              />
            </div>

            {/* Right column: selected config */}
            <div className="flex grow basis-64 flex-col gap-3">
              {selectedConfigCell?.success && (
                <SelectedConfig
                  config={selectedConfigCell}
                  onSetConfig={setSelectedConfig}
                />
              )}
            </div>
          </Results>
        </div>
      )}
    </div>
  );
}
