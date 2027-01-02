import { useEffect, useMemo, useState, useTransition } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import * as z from 'zod';
import ChevronDownIcon from '~icons/lucide/chevron-down';
import TriangleAlertIcon from '~icons/lucide/triangle-alert';

import IOLine from '~/components/recalc/blocks';
import CalcHeading from '~/components/recalc/calcHeading';
import BooleanInput from '~/components/recalc/io/boolean';
import {
  MeasurementDisplayOutput,
  MeasurementInput,
  MeasurementOutput,
} from '~/components/recalc/io/measurement';
import { MotorInput } from '~/components/recalc/io/motor';
import NumberInput from '~/components/recalc/io/number';
import { RatioInput } from '~/components/recalc/io/ratio';
import { StringSelectInput } from '~/components/recalc/io/stringSelect';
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
import { flywheelCalculator, SHOOTER_MODES } from '~/lib/calculators/flywheel';
import { useQueryParams, useSerializedState } from '~/lib/hooks';
import { buildCalculatorApp, buildJsonLd, buildWebPage } from '~/lib/jsonld';
import { computeShotResult, type ShooterMode } from '~/lib/math/ballShot';
import { FLYWHEEL_SIMULATION_TIMEOUT_SECONDS } from '~/lib/math/flywheel.worker';
import type * as FlywheelWorker from '~/lib/math/flywheel.worker';
import {
  BATTERY_VOLTAGE_FILTER_SECONDS,
  combinedFlywheelMOI,
  diskMOI,
  effectiveFlywheelMOI,
  maxShooterSpeed,
  sphereMOI,
} from '~/lib/math/flywheelModel';
import type * as FlywheelOptimizerWorker from '~/lib/math/flywheelOptimizer.worker';
import type { ConfigOptResult } from '~/lib/math/flywheelOptimizer.worker';
import optimizerWorkerUrl from '~/lib/math/flywheelOptimizer.worker?worker&url';
import Measurement from '~/lib/models/Measurement';
import { nominalVoltage } from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import { getPool } from '~/lib/pool';
import { buildMeta, calcTitle, pageUrl } from '~/lib/seo';
import { NO_RESULT, unavailableTime } from '~/lib/unavailable';

const F = flywheelCalculator.fields;
const OUT = flywheelCalculator.outputs;

const FLYWHEEL_PATH = flywheelCalculator.path;
const FLYWHEEL_TITLE = calcTitle('Flywheel Simulator');
const FLYWHEEL_NAME = 'Flywheel Calculator';
const FLYWHEEL_DESCRIPTION =
  'Simulate flywheel mechanisms for FRC and FTC robots. Model spin-up time, energy storage, and motor performance under load.';

export function meta() {
  return [
    ...buildMeta({
      path: FLYWHEEL_PATH,
      title: FLYWHEEL_TITLE,
      description: FLYWHEEL_DESCRIPTION,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(FLYWHEEL_PATH),
          name: FLYWHEEL_NAME,
          description: FLYWHEEL_DESCRIPTION,
          breadcrumbLabel: FLYWHEEL_NAME,
        }),
        buildCalculatorApp({
          url: pageUrl(FLYWHEEL_PATH),
          name: FLYWHEEL_NAME,
          description: FLYWHEEL_DESCRIPTION,
        }),
      ),
    },
  ];
}

const DEFAULT_PARAMS = flywheelCalculator.params;

const ShooterModeSchema = z.enum(SHOOTER_MODES);

const CHART_CONFIG = {} as const;

function formatChartNumber(value: number): string {
  return value.toFixed(2);
}

function formatChartAxisNumber(value: number): string {
  return value.toFixed(0);
}

// Constructed lazily (not at module scope) so importing this route module
// never touches the `Worker` global — required for prerendering, where the
// route component is rendered in Node and `Worker` does not exist. Every
// call site below is inside a useEffect, so the getter is only ever invoked
// client-side.
function createWorker() {
  return new ComlinkWorker<typeof FlywheelWorker>(
    new URL('../lib/math/flywheel.worker', import.meta.url),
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

const optimizerPool =
  getPool<typeof FlywheelOptimizerWorker>(optimizerWorkerUrl);

type WpilibFlywheelSimState = FlywheelWorker.WpilibFlywheelSimState;

const EMPTY_FLYWHEEL_STATES: WpilibFlywheelSimState[] = [];

export default function Flywheel() {
  const queryParams = useQueryParams(DEFAULT_PARAMS);
  const isMobile = useIsMobile();

  const [motor, setMotor] = useState(queryParams.motor);
  const [ratio, setRatio] = useState(queryParams.ratio);
  const [statorLimit, setStatorLimit] = useState(queryParams.statorLimit);
  const [supplyLimit, setSupplyLimit] = useState(queryParams.supplyLimit);
  const [supplyVoltage, setSupplyVoltage] = useState(queryParams.supplyVoltage);
  const [batteryResistance, setBatteryResistance] = useState(
    queryParams.batteryResistance,
  );
  const [shooterDiameter, setShooterDiameter] = useState(
    queryParams.shooterDiameter,
  );
  const [shooterWeight, setShooterWeight] = useState(queryParams.shooterWeight);
  const [shooterTargetSpeed, setShooterTargetSpeed] = useState(
    queryParams.shooterTargetSpeed,
  );
  const [customShooterMoi, setCustomShooterMoi] = useState(
    queryParams.customShooterMoi,
  );
  const [useCustomShooterMoi, setUseCustomShooterMoi] = useState(
    queryParams.useCustomShooterMoi,
  );
  const [flywheelEnabled, setFlywheelEnabled] = useState(
    queryParams.flywheelEnabled,
  );
  const [flywheelDiameter, setFlywheelDiameter] = useState(
    queryParams.flywheelDiameter,
  );
  const [flywheelWeight, setFlywheelWeight] = useState(
    queryParams.flywheelWeight,
  );
  const [customFlywheelMoi, setCustomFlywheelMoi] = useState(
    queryParams.customFlywheelMoi,
  );
  const [useCustomFlywheelMoi, setUseCustomFlywheelMoi] = useState(
    queryParams.useCustomFlywheelMoi,
  );
  const [flywheelToShooterRatio, setflywheelToShooterRatio] = useState(
    queryParams.flywheelToShooterRatio,
  );
  const [projectileDiameter, setProjectileDiameter] = useState(
    queryParams.projectileDiameter,
  );
  const [projectileWeight, setProjectileWeight] = useState(
    queryParams.projectileWeight,
  );
  const [efficiency, setEfficiency] = useState(queryParams.efficiency);
  const [qVelocity, setQVelocity] = useState(queryParams.qVelocity);
  const [rVolts, setRVolts] = useState(queryParams.rVolts);
  const [sensorDelay, setSensorDelay] = useState(queryParams.sensorDelay);
  const [feedbackDt, setFeedbackDt] = useState(queryParams.feedbackDt);

  const [shooterMode, setShooterMode] = useState<ShooterMode>(
    ShooterModeSchema.catch('single-hooded').parse(queryParams.shooterMode),
  );
  const [useCustomBallMoi, setUseCustomBallMoi] = useState(
    queryParams.useCustomBallMoi,
  );
  const [customBallMoi, setCustomBallMoi] = useState(queryParams.customBallMoi);
  const [ballInitialVelocity, setBallInitialVelocity] = useState(
    queryParams.ballInitialVelocity,
  );
  const [ballInitialSpin, setBallInitialSpin] = useState(
    queryParams.ballInitialSpin,
  );
  const [secondaryShooterDiameter, setSecondaryShooterDiameter] = useState(
    queryParams.secondaryShooterDiameter,
  );
  const [secondaryShooterWeight, setSecondaryShooterWeight] = useState(
    queryParams.secondaryShooterWeight,
  );
  const [secondaryShooterToShooterRatio, setSecondaryShooterToShooterRatio] =
    useState(queryParams.secondaryShooterToShooterRatio);
  const [useCustomSecondaryShooterMoi, setUseCustomSecondaryShooterMoi] =
    useState(queryParams.useCustomSecondaryShooterMoi);
  const [customSecondaryShooterMoi, setCustomSecondaryShooterMoi] = useState(
    queryParams.customSecondaryShooterMoi,
  );

  const derivedShooterMOI = useMemo(
    () => diskMOI(shooterWeight, shooterDiameter),
    [shooterWeight, shooterDiameter],
  );

  const derivedFlywheelMOI = useMemo(
    () => diskMOI(flywheelWeight, flywheelDiameter),
    [flywheelWeight, flywheelDiameter],
  );

  const usableShooterMOI = useMemo(
    () => (useCustomShooterMoi ? customShooterMoi : derivedShooterMOI),
    [useCustomShooterMoi, customShooterMoi, derivedShooterMOI],
  );

  const usableFlywheelMOI = useMemo(
    () => (useCustomFlywheelMoi ? customFlywheelMoi : derivedFlywheelMOI),
    [useCustomFlywheelMoi, customFlywheelMoi, derivedFlywheelMOI],
  );

  const derivedBallMOI = useMemo(
    () => sphereMOI(projectileWeight, projectileDiameter),
    [projectileWeight, projectileDiameter],
  );

  const usableBallMOI = useMemo(
    () => (useCustomBallMoi ? customBallMoi : derivedBallMOI),
    [useCustomBallMoi, customBallMoi, derivedBallMOI],
  );

  const derivedSecondaryShooterMOI = useMemo(
    () => diskMOI(secondaryShooterWeight, secondaryShooterDiameter),
    [secondaryShooterWeight, secondaryShooterDiameter],
  );

  const usableSecondaryShooterMOI = useMemo(
    () =>
      useCustomSecondaryShooterMoi
        ? customSecondaryShooterMoi
        : derivedSecondaryShooterMOI,
    [
      useCustomSecondaryShooterMoi,
      customSecondaryShooterMoi,
      derivedSecondaryShooterMOI,
    ],
  );

  // Combined MOI of the shooter + flywheel assembly (load-side, before gearing).
  // This is what FlywheelSim expects — it handles the motor-to-load gearing
  // internally via its plant model.
  const combinedMOI = useMemo(
    () =>
      combinedFlywheelMOI(usableShooterMOI, [
        ...(flywheelEnabled
          ? [{ moi: usableFlywheelMOI, ratio: flywheelToShooterRatio }]
          : []),
        ...(shooterMode === 'dual-shooter' || shooterMode === 'compound'
          ? [
              {
                moi: usableSecondaryShooterMOI,
                ratio: secondaryShooterToShooterRatio,
              },
            ]
          : []),
      ]),
    [
      usableShooterMOI,
      flywheelEnabled,
      usableFlywheelMOI,
      flywheelToShooterRatio,
      shooterMode,
      usableSecondaryShooterMOI,
      secondaryShooterToShooterRatio,
    ],
  );

  // Effective MOI reflected to the motor shaft (for display only).
  const effectiveMOI = useMemo(
    () => effectiveFlywheelMOI(combinedMOI, ratio),
    [combinedMOI, ratio],
  );

  const [feedforwardGains, setFeedforwardGains] = useState({
    kV: new Measurement(0, OUT.kV.unit),
    kA: new Measurement(0, OUT.kA.unit),
  });

  useEffect(() => {
    getWorker()
      .computeFlywheelFeedforwardGains(
        motor.toDict(),
        ratio.toDict(),
        combinedMOI.toDict(),
        efficiency / 100,
      )
      .then(({ kV, kA }) => {
        setFeedforwardGains({
          kV: new Measurement(kV, OUT.kV.unit),
          kA: new Measurement(kA, OUT.kA.unit),
        });
      })
      .catch((error: unknown) => {
        console.error(error);
      });
  }, [motor, ratio, combinedMOI, efficiency]);

  const [feedbackGains, setFeedbackGains] = useState({
    kP: new Measurement(0, OUT.feedbackKP.unit),
  });

  useEffect(() => {
    getWorker()
      .computeFlywheelFeedbackGains(
        motor.toDict(),
        ratio.toDict(),
        combinedMOI.toDict(),
        efficiency / 100,
        qVelocity.toDict(),
        rVolts.toDict(),
        feedbackDt.toDict(),
        sensorDelay.toDict(),
      )
      .then(({ kP }) => {
        setFeedbackGains({ kP: new Measurement(kP, OUT.feedbackKP.unit) });
      })
      .catch((error: unknown) => {
        console.error(error);
      });
  }, [
    motor,
    ratio,
    combinedMOI,
    efficiency,
    qVelocity,
    rVolts,
    feedbackDt,
    sensorDelay,
  ]);

  const maxAchievableShooterRPM = useMemo(
    () => maxShooterSpeed(motor, ratio),
    [motor, ratio],
  );

  const clampedShooterTargetSpeed = useMemo(() => {
    return Measurement.min(shooterTargetSpeed, maxAchievableShooterRPM);
  }, [shooterTargetSpeed, maxAchievableShooterRPM]);

  const [workerWpilibSimStates, setWorkerWpilibSimStates] = useState<
    WpilibFlywheelSimState[]
  >([]);
  const [isCalculating, startCalculating] = useTransition();

  const shotAnalysis = useMemo(() => {
    if (workerWpilibSimStates.length === 0) return null;

    const needsSecondary =
      shooterMode === 'dual-shooter' || shooterMode === 'compound';
    return computeShotResult({
      mode: shooterMode,
      flywheelOmega: clampedShooterTargetSpeed,
      shooterRadius: shooterDiameter.div(2),
      combinedMOI,
      ballMass: projectileWeight,
      ballRadius: projectileDiameter.div(2),
      ballMOI: usableBallMOI,
      ballInitialVelocity,
      ballInitialSpin,
      secondaryRadius: needsSecondary
        ? secondaryShooterDiameter.div(2)
        : undefined,
      secondaryToShooterRatio: needsSecondary
        ? secondaryShooterToShooterRatio.inverse().asNumber()
        : undefined,
    });
  }, [
    workerWpilibSimStates,
    shooterMode,
    clampedShooterTargetSpeed,
    shooterDiameter,
    projectileDiameter,
    projectileWeight,
    combinedMOI,
    usableBallMOI,
    ballInitialVelocity,
    ballInitialSpin,
    secondaryShooterDiameter,
    secondaryShooterToShooterRatio,
  ]);

  const postShotOmegaRadPerSec = useMemo(
    () => shotAnalysis?.postShotOmega.to('rad/s').scalar ?? null,
    [shotAnalysis],
  );

  const [recoverySimStatesRaw, setRecoverySimStatesRaw] = useState<
    WpilibFlywheelSimState[]
  >([]);
  const [isRecoveryCalculating, startRecoveryCalculating] = useTransition();

  const recoverySimStates =
    postShotOmegaRadPerSec === null
      ? EMPTY_FLYWHEEL_STATES
      : recoverySimStatesRaw;

  const spinupTime = useMemo(() => {
    return workerWpilibSimStates.length > 0
      ? new Measurement(
          workerWpilibSimStates[workerWpilibSimStates.length - 1].timeSeconds,
          's',
        )
      : new Measurement(0, 's');
  }, [workerWpilibSimStates]);

  const pending = workerWpilibSimStates.length === 0 ? NO_RESULT : undefined;

  const spinupTimedOut = useMemo(() => {
    if (workerWpilibSimStates.length === 0) return false;
    const last = workerWpilibSimStates[workerWpilibSimStates.length - 1];
    return !last.success;
  }, [workerWpilibSimStates]);

  const flywheelSimArgs = useMemo(
    () =>
      [
        motor.toDict(),
        ratio.toDict(),
        statorLimit.toDict(),
        supplyLimit.toDict(),
        nominalVoltage.toDict(),
        batteryResistance.toDict(),
        supplyVoltage.toDict(),
        combinedMOI.toDict(),
        clampedShooterTargetSpeed.toDict(),
        efficiency / 100,
        BATTERY_VOLTAGE_FILTER_SECONDS,
      ] satisfies Parameters<typeof FlywheelWorker.simulateFlywheelWpilib>,
    [
      motor,
      ratio,
      statorLimit,
      supplyLimit,
      supplyVoltage,
      batteryResistance,
      combinedMOI,
      clampedShooterTargetSpeed,
      efficiency,
    ],
  );
  useEffect(() => {
    let cancelled = false;
    startCalculating(async () => {
      try {
        const states = await getWorker().simulateFlywheelWpilib(
          ...flywheelSimArgs,
        );
        if (!cancelled) setWorkerWpilibSimStates(states);
      } catch (error) {
        console.error(error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [flywheelSimArgs]);

  // Recovery simulation: runs from post-shot speed back to target speed.
  useEffect(() => {
    if (postShotOmegaRadPerSec === null) {
      return undefined;
    }
    let cancelled = false;
    startRecoveryCalculating(async () => {
      try {
        const states = await getWorker().simulateFlywheelWpilib(
          ...flywheelSimArgs,
          postShotOmegaRadPerSec,
        );
        if (!cancelled) setRecoverySimStatesRaw(states);
      } catch (error) {
        console.error(error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [postShotOmegaRadPerSec, flywheelSimArgs]);

  const recoveryTime = useMemo(() => {
    if (recoverySimStates.length === 0) return new Measurement(0, 's');
    return new Measurement(
      recoverySimStates[recoverySimStates.length - 1].timeSeconds,
      's',
    );
  }, [recoverySimStates]);

  // Chart data: convert angular velocity from rad/s to RPM for display
  const chartData = useMemo(
    () =>
      workerWpilibSimStates.map((s) => ({
        ...s,
        angularVelocityRpm: (s.angularVelocityRadPerSec * 60) / (2 * Math.PI),
      })),
    [workerWpilibSimStates],
  );

  // Optimizer
  const [optimizationEnabled, setOptimizationEnabled] = useState(true);

  const userStatorAmps = statorLimit.to('A').scalar;
  const userSupplyAmps = supplyLimit.to('A').scalar;

  const configOptArgs: Parameters<
    typeof FlywheelOptimizerWorker.optimizeConfiguration
  > = [
    motor.toDict(),
    combinedMOI.toDict(),
    shooterTargetSpeed.toDict(),
    nominalVoltage.toDict(),
    batteryResistance.toDict(),
    supplyVoltage.toDict(),
    userStatorAmps,
    userSupplyAmps,
    efficiency / 100,
    BATTERY_VOLTAGE_FILTER_SECONDS,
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
    batteryResistance,
    shooterDiameter,
    shooterWeight,
    shooterTargetSpeed,
    customShooterMoi,
    useCustomShooterMoi,
    flywheelEnabled,
    flywheelDiameter,
    flywheelWeight,
    customFlywheelMoi,
    useCustomFlywheelMoi,
    flywheelToShooterRatio,
    projectileDiameter,
    projectileWeight,
    ballInitialVelocity,
    ballInitialSpin,
    shooterMode,
    useCustomBallMoi,
    customBallMoi,
    secondaryShooterDiameter,
    secondaryShooterWeight,
    secondaryShooterToShooterRatio,
    useCustomSecondaryShooterMoi,
    customSecondaryShooterMoi,
    efficiency,
    qVelocity,
    rVolts,
    sensorDelay,
    feedbackDt,
  });

  return (
    <div>
      <div
        data-testid="flywheel-main"
        data-calculating={String(isCalculating || isRecoveryCalculating)}
      >
        <CalcHeading
          title="Flywheel Calculator"
          getSerializedState={() => serializedState}
        />
        <div className="flex flex-row flex-wrap gap-6 px-1">
          {/* Left column: inputs */}
          <div className="flex min-w-75 flex-1 flex-col">
            <section className="flex flex-col rounded-lg border starry:bg-card/75 starry:backdrop-blur-md">
              {/* Motors & Electrical */}
              <div className="flex flex-col gap-3 p-4">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Motors &amp; Electrical
                </h2>
                {/* Motor and Efficiency each get their own row on mobile;
                    paired at md+. */}
                <div className="flex flex-wrap gap-x-4 gap-y-3 *:grow *:basis-48">
                  <MotorInput
                    stateHook={[motor, setMotor]}
                    testId="motor"
                    labelAbove
                  />
                  <NumberInput
                    stateHook={[efficiency, setEfficiency]}
                    {...fieldProps(flywheelCalculator, 'efficiency')}
                    labelAbove
                  />
                </div>
                <IOLine>
                  <RatioInput
                    stateHook={[ratio, setRatio]}
                    testId="ratio"
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <MeasurementInput
                    stateHook={[statorLimit, setStatorLimit]}
                    {...fieldProps(flywheelCalculator, 'statorLimit')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[supplyLimit, setSupplyLimit]}
                    {...fieldProps(flywheelCalculator, 'supplyLimit')}
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <MeasurementInput
                    stateHook={[supplyVoltage, setSupplyVoltage]}
                    {...fieldProps(flywheelCalculator, 'supplyVoltage')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[batteryResistance, setBatteryResistance]}
                    {...fieldProps(flywheelCalculator, 'batteryResistance')}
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
                        stateHook={[qVelocity, setQVelocity]}
                        {...fieldProps(flywheelCalculator, 'qVelocity')}
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[rVolts, setRVolts]}
                        {...fieldProps(flywheelCalculator, 'rVolts')}
                        labelAbove
                      />
                    </IOLine>
                    <IOLine>
                      <MeasurementInput
                        stateHook={[sensorDelay, setSensorDelay]}
                        {...fieldProps(flywheelCalculator, 'sensorDelay')}
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[feedbackDt, setFeedbackDt]}
                        {...fieldProps(flywheelCalculator, 'feedbackDt')}
                        labelAbove
                      />
                    </IOLine>
                  </div>
                </CollapsibleContent>
              </Collapsible>
              <div className="border-t" />

              {/* Shooter Wheel */}
              <div className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Shooter Wheel
                  </h2>
                  <StringSelectInput
                    stateHook={[
                      shooterMode,
                      (v) =>
                        setShooterMode(
                          ShooterModeSchema.catch('single-hooded').parse(v),
                        ),
                    ]}
                    label={F.shooterMode.label}
                    choices={[
                      {
                        label: 'Single Shooter Wheel + Hood',
                        value: 'single-hooded',
                      },
                      { label: 'Dual Shooter Wheel', value: 'dual-shooter' },
                      {
                        label: 'Compound (Single + Dual)',
                        value: 'compound',
                      },
                    ]}
                    testId="shooterMode"
                    triggerClassName="w-auto"
                  />
                </div>
                <IOLine>
                  <MeasurementInput
                    stateHook={[shooterDiameter, setShooterDiameter]}
                    {...fieldProps(flywheelCalculator, 'shooterDiameter')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[shooterTargetSpeed, setShooterTargetSpeed]}
                    {...fieldProps(flywheelCalculator, 'shooterTargetSpeed')}
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <MeasurementInput
                    stateHook={[shooterWeight, setShooterWeight]}
                    {...fieldProps(flywheelCalculator, 'shooterWeight')}
                    labelAbove
                  />
                  <MeasurementOutput
                    state={maxAchievableShooterRPM}
                    {...outputProps(
                      flywheelCalculator,
                      'maxAchievableShooterRpm',
                    )}
                    roundTo={0}
                    testId="maxAchievableShooterRpm"
                    labelAbove
                  />
                </IOLine>
                <div className="flex flex-wrap items-end gap-x-4 gap-y-3 *:grow *:basis-48">
                  <div>
                    {useCustomShooterMoi ? (
                      <MeasurementInput
                        stateHook={[customShooterMoi, setCustomShooterMoi]}
                        {...fieldProps(flywheelCalculator, 'customShooterMoi')}
                        disabled={() => !useCustomShooterMoi}
                        labelAbove
                      />
                    ) : (
                      <MeasurementOutput
                        state={derivedShooterMOI}
                        {...outputProps(
                          flywheelCalculator,
                          'derivedShooterMoi',
                        )}
                        testId="derivedShooterMoi"
                        labelAbove
                      />
                    )}
                  </div>
                  <div className="flex h-9 items-center">
                    <BooleanInput
                      stateHook={[useCustomShooterMoi, setUseCustomShooterMoi]}
                      label={F.useCustomShooterMoi.label}
                      testId="useCustomShooterMoi"
                    />
                  </div>
                </div>
              </div>
              <div className="border-t" />

              {/* Secondary Shooter Wheel */}
              {shooterMode === 'dual-shooter' || shooterMode === 'compound' ? (
                <>
                  <div className="flex flex-col gap-3 p-4">
                    <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Secondary Shooter Wheel
                    </h2>
                    <IOLine>
                      <MeasurementInput
                        stateHook={[
                          secondaryShooterDiameter,
                          setSecondaryShooterDiameter,
                        ]}
                        {...fieldProps(
                          flywheelCalculator,
                          'secondaryShooterDiameter',
                        )}
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[
                          secondaryShooterWeight,
                          setSecondaryShooterWeight,
                        ]}
                        {...fieldProps(
                          flywheelCalculator,
                          'secondaryShooterWeight',
                        )}
                        labelAbove
                      />
                    </IOLine>
                    <IOLine>
                      <RatioInput
                        label={F.secondaryShooterToShooterRatio.label}
                        stateHook={[
                          secondaryShooterToShooterRatio,
                          setSecondaryShooterToShooterRatio,
                        ]}
                        testId="secondaryShooterToShooterRatio"
                        labelAbove
                      />
                    </IOLine>
                    <div className="flex flex-wrap items-end gap-x-4 gap-y-3 *:grow *:basis-48">
                      <div>
                        {useCustomSecondaryShooterMoi ? (
                          <MeasurementInput
                            stateHook={[
                              customSecondaryShooterMoi,
                              setCustomSecondaryShooterMoi,
                            ]}
                            {...fieldProps(
                              flywheelCalculator,
                              'customSecondaryShooterMoi',
                            )}
                            disabled={() => !useCustomSecondaryShooterMoi}
                            labelAbove
                          />
                        ) : (
                          <MeasurementOutput
                            state={derivedSecondaryShooterMOI}
                            {...outputProps(
                              flywheelCalculator,
                              'derivedSecondaryShooterMoi',
                            )}
                            testId="derivedSecondaryShooterMoi"
                            labelAbove
                          />
                        )}
                      </div>
                      <div className="flex h-9 items-center">
                        <BooleanInput
                          stateHook={[
                            useCustomSecondaryShooterMoi,
                            setUseCustomSecondaryShooterMoi,
                          ]}
                          label={F.useCustomSecondaryShooterMoi.label}
                          testId="useCustomSecondaryShooterMoi"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="border-t" />
                </>
              ) : null}

              {/* Flywheel */}
              <div className="flex flex-col gap-3 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Flywheel
                  </h2>
                  <BooleanInput
                    stateHook={[flywheelEnabled, setFlywheelEnabled]}
                    label={F.flywheelEnabled.label}
                    testId="flywheelEnabled"
                  />
                </div>
                {flywheelEnabled ? (
                  <>
                    <IOLine>
                      <MeasurementInput
                        stateHook={[flywheelDiameter, setFlywheelDiameter]}
                        {...fieldProps(flywheelCalculator, 'flywheelDiameter')}
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[flywheelWeight, setFlywheelWeight]}
                        {...fieldProps(flywheelCalculator, 'flywheelWeight')}
                        labelAbove
                      />
                    </IOLine>
                    <IOLine>
                      <RatioInput
                        label={F.flywheelToShooterRatio.label}
                        stateHook={[
                          flywheelToShooterRatio,
                          setflywheelToShooterRatio,
                        ]}
                        testId="flywheelToShooterRatio"
                        labelAbove
                      />
                    </IOLine>
                    <div className="flex flex-wrap items-end gap-x-4 gap-y-3 *:grow *:basis-48">
                      <div>
                        {useCustomFlywheelMoi ? (
                          <MeasurementInput
                            stateHook={[
                              customFlywheelMoi,
                              setCustomFlywheelMoi,
                            ]}
                            {...fieldProps(
                              flywheelCalculator,
                              'customFlywheelMoi',
                            )}
                            disabled={() => !useCustomFlywheelMoi}
                            labelAbove
                          />
                        ) : (
                          <MeasurementOutput
                            state={derivedFlywheelMOI}
                            {...outputProps(
                              flywheelCalculator,
                              'derivedFlywheelMoi',
                            )}
                            testId="derivedFlywheelMoi"
                            labelAbove
                          />
                        )}
                      </div>
                      <div className="flex h-9 items-center">
                        <BooleanInput
                          stateHook={[
                            useCustomFlywheelMoi,
                            setUseCustomFlywheelMoi,
                          ]}
                          label={F.useCustomFlywheelMoi.label}
                          testId="useCustomFlywheelMoi"
                        />
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
              <div className="border-t" />

              {/* Projectile */}
              <div className="flex flex-col gap-3 p-4">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Projectile
                </h2>
                <IOLine>
                  <MeasurementInput
                    stateHook={[projectileDiameter, setProjectileDiameter]}
                    {...fieldProps(flywheelCalculator, 'projectileDiameter')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[projectileWeight, setProjectileWeight]}
                    {...fieldProps(flywheelCalculator, 'projectileWeight')}
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <MeasurementInput
                    stateHook={[ballInitialVelocity, setBallInitialVelocity]}
                    {...fieldProps(flywheelCalculator, 'ballInitialVelocity')}
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[ballInitialSpin, setBallInitialSpin]}
                    {...fieldProps(flywheelCalculator, 'ballInitialSpin')}
                    labelAbove
                  />
                </IOLine>
                <div className="flex flex-wrap items-end gap-x-4 gap-y-3 *:grow *:basis-48">
                  <div>
                    {useCustomBallMoi ? (
                      <MeasurementInput
                        stateHook={[customBallMoi, setCustomBallMoi]}
                        {...fieldProps(flywheelCalculator, 'customBallMoi')}
                        disabled={() => !useCustomBallMoi}
                        labelAbove
                      />
                    ) : (
                      <MeasurementOutput
                        state={derivedBallMOI}
                        {...outputProps(flywheelCalculator, 'derivedBallMoi')}
                        testId="derivedBallMoi"
                        labelAbove
                      />
                    )}
                  </div>
                  <div className="flex h-9 items-center">
                    <BooleanInput
                      stateHook={[useCustomBallMoi, setUseCustomBallMoi]}
                      label={F.useCustomBallMoi.label}
                      testId="useCustomBallMoi"
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right column: outputs + chart */}
          <div className="flex min-w-75 flex-1 flex-col gap-4">
            <StaleResultsNotice />
            <Results
              updating={
                pending === undefined &&
                (isCalculating || isRecoveryCalculating)
              }
              className="flex flex-col rounded-lg border starry:bg-card/75 starry:backdrop-blur-md"
            >
              {/* Top KPIs */}
              <div className="grid grid-cols-2 gap-2 p-4">
                <MeasurementDisplayOutput
                  state={spinupTime}
                  {...outputProps(flywheelCalculator, 'spinupTime')}
                  unavailable={unavailableTime(workerWpilibSimStates)}
                  testId="spinupTime"
                />
                <MeasurementDisplayOutput
                  state={recoveryTime}
                  {...outputProps(flywheelCalculator, 'recoveryTime')}
                  unavailable={unavailableTime(recoverySimStates)}
                  testId="recoveryTime"
                />
              </div>
              {spinupTimedOut && (
                <div className="px-4 pb-4">
                  <Alert variant="destructive">
                    <TriangleAlertIcon />
                    <AlertTitle>Setpoint not reached</AlertTitle>
                    <AlertDescription>
                      The system could not reach the target speed within{' '}
                      {FLYWHEEL_SIMULATION_TIMEOUT_SECONDS} seconds. Try
                      increasing current limits, reducing the target speed,
                      changing the ratios, or adding more motors.
                    </AlertDescription>
                  </Alert>
                </div>
              )}
              <div className="border-t" />

              {/* Simulation chart */}
              <div className="p-4 pb-2">
                <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Simulation
                </h2>
                <ChartContainer
                  config={CHART_CONFIG}
                  className="aspect-auto h-80 w-full sm:aspect-video sm:h-auto"
                  data-testid="chart"
                >
                  <LineChart
                    data={chartData}
                    margin={{ top: 5, right: 5, bottom: 20, left: 5 }}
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
                      tickFormatter={(v: number) => formatChartAxisNumber(v)}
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
                      tickFormatter={(v: number) => formatChartAxisNumber(v)}
                      label={
                        isMobile
                          ? undefined
                          : {
                              value: 'Angular Velocity (RPM)',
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
                          ? formatChartNumber(value)
                          : String(value)
                      }
                      labelFormatter={(label) =>
                        typeof label === 'number' && Number.isFinite(label)
                          ? formatChartNumber(label)
                          : label
                      }
                    />
                    <Legend verticalAlign="top" />
                    <Line
                      isAnimationActive={false}
                      name="Angular Velocity (RPM)"
                      dataKey="angularVelocityRpm"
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

              {/* Feedforward constants + Effective MOI */}
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2 p-4">
                <MeasurementDisplayOutput
                  state={feedforwardGains.kV}
                  {...outputProps(flywheelCalculator, 'kV')}
                  unavailable={pending}
                  testId="kV"
                />
                <MeasurementDisplayOutput
                  state={feedforwardGains.kA}
                  {...outputProps(flywheelCalculator, 'kA')}
                  unavailable={pending}
                  testId="kA"
                />
                <MeasurementDisplayOutput
                  state={effectiveMOI}
                  {...outputProps(flywheelCalculator, 'effectiveMoi')}
                  testId="effectiveMoi"
                />
              </div>
              <div className="border-t" />

              {/* Feedback Gain */}
              <div className="grid grid-cols-1 gap-2 p-4">
                <MeasurementDisplayOutput
                  state={feedbackGains.kP}
                  {...outputProps(flywheelCalculator, 'feedbackKP')}
                  unavailable={pending}
                  roundTo={4}
                  testId="feedbackKP"
                />
              </div>
              <div className="border-t" />

              {/* Shot Analysis */}
              <div className="flex flex-col gap-3 p-4">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Shot Analysis
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <MeasurementDisplayOutput
                    state={
                      shotAnalysis?.exitVelocity ?? new Measurement(0, 'ft/s')
                    }
                    {...outputProps(flywheelCalculator, 'ballExitVelocity')}
                    unavailable={pending}
                    testId="ballExitVelocity"
                  />
                  <MeasurementDisplayOutput
                    state={
                      shotAnalysis?.exitSpinRate ?? new Measurement(0, 'rpm')
                    }
                    {...outputProps(flywheelCalculator, 'ballSpinRate')}
                    unavailable={pending}
                    roundTo={0}
                    testId="ballSpinRate"
                  />
                  <MeasurementDisplayOutput
                    state={
                      shotAnalysis?.ballKineticEnergy ?? new Measurement(0, 'J')
                    }
                    {...outputProps(flywheelCalculator, 'energyToBall')}
                    unavailable={pending}
                    testId="energyToBall"
                  />
                  <MeasurementDisplayOutput
                    state={
                      shotAnalysis
                        ? clampedShooterTargetSpeed.sub(
                            shotAnalysis.postShotOmega.to('rpm'),
                          )
                        : new Measurement(0, 'rpm')
                    }
                    {...outputProps(flywheelCalculator, 'speedDrop')}
                    unavailable={pending}
                    roundTo={0}
                    testId="speedDrop"
                  />
                  <MeasurementDisplayOutput
                    state={
                      shotAnalysis?.postShotOmega.to('rpm') ??
                      new Measurement(0, 'rpm')
                    }
                    {...outputProps(flywheelCalculator, 'postShotSpeed')}
                    unavailable={pending}
                    roundTo={0}
                    testId="postShotSpeed"
                  />
                </div>
              </div>
            </Results>
          </div>
        </div>
      </div>

      {/* Mechanism Optimization */}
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
            <div className="min-w-[66%] grow-999 basis-0">
              <OptimalConfigGrid
                configOptResult={configOptResult}
                userStatorAmps={userStatorAmps}
                userSupplyAmps={userSupplyAmps}
                selectedCell={selectedConfigCell}
                onSelectCell={setSelectedConfigCell}
              />
            </div>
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
