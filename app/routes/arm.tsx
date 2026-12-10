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
import { SelectedConfig } from '~/components/recalc/selectedConfig';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { ChartContainer } from '~/components/ui/chart';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { useWorkerSimulation } from '~/hooks/use-worker-simulation';
import { getT } from '~/i18n/i18n';
import { useT } from '~/i18n/react';
import { getLocale } from '~/i18n/store';
import { useQueryParams, useSerializedState } from '~/lib/hooks';
import { buildCalculatorApp, buildJsonLd, buildWebPage } from '~/lib/jsonld';
import { ARM_SIMULATION_TIMEOUT_SECONDS } from '~/lib/math/arm.worker';
import type * as ArmWorker from '~/lib/math/arm.worker';
import type * as ArmOptimizerWorker from '~/lib/math/armOptimizer.worker';
import type { ConfigOptResult } from '~/lib/math/armOptimizer.worker';
import optimizerWorkerUrl from '~/lib/math/armOptimizer.worker?worker&url';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import { getPool } from '~/lib/pool';
import { buildMeta, calcTitle, pageUrl } from '~/lib/seo';
import {
  MeasurementParam,
  MotorParam,
  NumberParam,
  RatioParam,
} from '~/lib/types/queryParams';

const ARM_PATH = '/arm';

export function meta() {
  const locale = getLocale();
  const t = getT(locale);
  const name = t('Arm Calculator');
  const description = t(
    'Simulate arm mechanisms for FRC and FTC robots. Model DC motor performance, gear ratios, and arm dynamics using WPILib state-space simulation.',
  );

  return [
    ...buildMeta({
      path: ARM_PATH,
      title: calcTitle(name),
      description,
      locale,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(ARM_PATH),
          name,
          description,
          breadcrumbLabel: name,
          locale,
        }),
        buildCalculatorApp({
          url: pageUrl(ARM_PATH),
          name,
          description,
          locale,
        }),
      ),
    },
  ];
}

const DEFAULT_PARAMS = {
  motor: MotorParam.withDefault(Motor.KrakenX60sFOC(1)),
  ratio: RatioParam.withDefault(new Ratio(100, RatioType.REDUCTION)),
  statorLimit: MeasurementParam.withDefault(new Measurement(80, 'A')),
  supplyLimit: MeasurementParam.withDefault(new Measurement(60, 'A')),
  supplyVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
  statorVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
  batteryResistance: MeasurementParam.withDefault(
    new Measurement(0.015, 'Ohm'),
  ),
  armLength: MeasurementParam.withDefault(new Measurement(24, 'in')),
  minAngle: MeasurementParam.withDefault(new Measurement(0, 'deg')),
  maxAngle: MeasurementParam.withDefault(new Measurement(90, 'deg')),
  efficiency: NumberParam.withDefault(100),
  load: MeasurementParam.withDefault(new Measurement(5, 'lb')),
  qPosition: MeasurementParam.withDefault(new Measurement(2, 'deg')),
  qVelocity: MeasurementParam.withDefault(new Measurement(40, 'deg/s')),
  rVolts: MeasurementParam.withDefault(new Measurement(12, 'V')),
  sensorDelay: MeasurementParam.withDefault(new Measurement(1, 'ms')),
  feedbackDt: MeasurementParam.withDefault(new Measurement(1, 'ms')),
};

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
  const t = useT();
  const queryParams = useQueryParams(DEFAULT_PARAMS);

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

  const armSimKey = useMemo(
    () =>
      JSON.stringify([
        motor.toDict(),
        ratio.toDict(),
        momentOfInertia.toDict(),
        armLength.toDict(),
        minAngle.toDict(),
        maxAngle.toDict(),
        supplyVoltage.toDict(),
        supplyLimit.toDict(),
        statorLimit.toDict(),
        batteryResistance.toDict(),
        statorVoltage.toDict(),
        efficiency,
      ]),
    [
      motor,
      ratio,
      momentOfInertia,
      armLength,
      minAngle,
      maxAngle,
      supplyVoltage,
      supplyLimit,
      statorLimit,
      batteryResistance,
      statorVoltage,
      efficiency,
    ],
  );

  const { data: armSim, isLoading: isCalculating } = useWorkerSimulation(
    armSimKey,
    async () => {
      const [up, down] = await Promise.allSettled([
        getWorker().simulateArmWpilib(
          motor.toDict(),
          ratio.toDict(),
          momentOfInertia.toDict(),
          armLength.toDict(),
          minAngle.toDict(),
          maxAngle.toDict(),
          minAngle.toDict(),
          statorVoltage.toDict(),
          supplyVoltage.toDict(),
          statorLimit.toDict(),
          supplyLimit.toDict(),
          batteryResistance.toDict(),
          'up',
          efficiency / 100,
          0.1,
        ),
        getWorker().simulateArmWpilib(
          motor.toDict(),
          ratio.toDict(),
          momentOfInertia.toDict(),
          armLength.toDict(),
          minAngle.toDict(),
          maxAngle.toDict(),
          maxAngle.toDict(),
          statorVoltage.toDict(),
          supplyVoltage.toDict(),
          statorLimit.toDict(),
          supplyLimit.toDict(),
          batteryResistance.toDict(),
          'down',
          efficiency / 100,
          0.1,
        ),
      ]);
      if (up.status === 'rejected') console.error(up.reason);
      if (down.status === 'rejected') console.error(down.reason);
      return {
        up: up.status === 'fulfilled' ? up.value : EMPTY_ARM_STATES,
        down: down.status === 'fulfilled' ? down.value : EMPTY_ARM_STATES,
      };
    },
  );

  const goingUpStates = armSim?.up ?? EMPTY_ARM_STATES;
  const goingDownStates = armSim?.down ?? EMPTY_ARM_STATES;

  const goingUpTimeToGoal = useMemo(() => {
    return new Measurement(
      goingUpStates.length > 0
        ? goingUpStates[goingUpStates.length - 1].timeSeconds
        : 0,
      's',
    );
  }, [goingUpStates]);

  const goingDownTimeToGoal = useMemo(() => {
    return new Measurement(
      goingDownStates.length > 0
        ? goingDownStates[goingDownStates.length - 1].timeSeconds
        : 0,
      's',
    );
  }, [goingDownStates]);

  const goalNotReached = useMemo(
    () =>
      [goingUpStates, goingDownStates].some(
        (states) => states.length > 0 && !states[states.length - 1].success,
      ),
    [goingUpStates, goingDownStates],
  );

  const [feedforwardGains, setFeedforwardGains] = useState({
    kV: new Measurement(0, 'V*s/rad'),
    kA: new Measurement(0, 'V*s^2/rad'),
    kG: new Measurement(0, 'V'),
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
          kV: new Measurement(kV, 'V*s/rad'),
          kA: new Measurement(kA, 'V*s^2/rad'),
          kG: new Measurement(kG, 'V'),
        });
      })
      .catch((error: unknown) => {
        console.error(error);
      });
  }, [motor, ratio, momentOfInertia, efficiency, load, armLength]);

  const [feedbackGains, setFeedbackGains] = useState({
    kP: new Measurement(0, 'V/rad'),
    kD: new Measurement(0, 'V*s/rad'),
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
          kP: new Measurement(kP, 'V/rad'),
          kD: new Measurement(kD, 'V*s/rad'),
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

  const configOptKey = useMemo(
    () =>
      optimizationEnabled
        ? JSON.stringify([
            motor.toDict(),
            momentOfInertia.toDict(),
            armLength.toDict(),
            minAngle.toDict(),
            maxAngle.toDict(),
            statorVoltage.toDict(),
            batteryResistance.toDict(),
            supplyVoltage.toDict(),
            statorLimit.toDict(),
            supplyLimit.toDict(),
            efficiency,
          ])
        : 'disabled',
    [
      optimizationEnabled,
      motor,
      momentOfInertia,
      armLength,
      minAngle,
      maxAngle,
      statorVoltage,
      batteryResistance,
      supplyVoltage,
      statorLimit,
      supplyLimit,
      efficiency,
    ],
  );

  const { data: configOptResult } = useWorkerSimulation(
    configOptKey,
    async () => {
      if (!optimizationEnabled) return null;
      return optimizerPool.exec('optimizeConfiguration', [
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
      ]);
    },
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
          titleKey="Arm Calculator"
          getSerializedState={() => serializedState}
        />
        <div className="flex flex-row flex-wrap gap-6 px-1">
          <div className="flex min-w-75 flex-1 flex-col">
            <section className="flex flex-col rounded-lg border">
              {/* Motor & Gearing section */}
              <div className="flex flex-col gap-3 p-4">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t('Motor & Gearing')}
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
                  {t('Arm Geometry')}
                </h2>
                <IOLine>
                  <MeasurementInput
                    stateHook={[armLength, setArmLength]}
                    label={t('Arm Length')}
                    tooltip={t(
                      'The length of the arm from the motor to the center of the load.',
                    )}
                    testId="armLength"
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[load, setLoad]}
                    label={t('Load')}
                    tooltip={t('The weight of the load.')}
                    testId="load"
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <MeasurementInput
                    stateHook={[minAngle, setMinAngle]}
                    label={t('Min Angle')}
                    tooltip={t('The minimum angle the arm can move to.')}
                    testId="minAngle"
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[maxAngle, setMaxAngle]}
                    label={t('Max Angle')}
                    tooltip={t('The maximum angle the arm can move to.')}
                    testId="maxAngle"
                    labelAbove
                  />
                </IOLine>
              </div>
              <div className="border-t" />

              {/* Limits section */}
              <div className="flex flex-col gap-3 p-4">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t('Limits')}
                </h2>
                <IOLine>
                  <MeasurementInput
                    stateHook={[statorLimit, setStatorLimit]}
                    label={t('Stator Limit')}
                    tooltip={t('The current limit applied to the stator.')}
                    testId="statorLimit"
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[supplyLimit, setSupplyLimit]}
                    label={t('Supply Limit')}
                    tooltip={t(
                      'The current limit applied to the supply (battery). This is *not* supported by REVLib, so make sure the supply power limit is higher than the stator power limit for REV motors.',
                    )}
                    testId="supplyLimit"
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <MeasurementInput
                    stateHook={[statorVoltage, setStatorVoltage]}
                    label={t('Stator Voltage')}
                    tooltip={t('The voltage applied to the stator.')}
                    testId="statorVoltage"
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[supplyVoltage, setSupplyVoltage]}
                    label={t('Supply Voltage')}
                    tooltip={t(
                      'The voltage available from the supply (battery) at rest.',
                    )}
                    testId="supplyVoltage"
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <NumberInput
                    stateHook={[efficiency, setEfficiency]}
                    label={t('Efficiency')}
                    tooltip={t(
                      'The efficiency of the arm and gearbox. Typically ~92-97% per stage.',
                    )}
                    testId="efficiency"
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[batteryResistance, setBatteryResistance]}
                    label={t('Battery Resistance')}
                    tooltip={t('The resistance of the battery.')}
                    testId="batteryResistance"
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
                    {t('LQR Tuning')}
                  </h2>
                </CollapsibleTrigger>
                <CollapsibleContent className="overflow-hidden data-open:animate-collapsible-down data-closed:animate-collapsible-up">
                  <div className="flex flex-col gap-3 pt-3">
                    <IOLine>
                      <MeasurementInput
                        stateHook={[qPosition, setQPosition]}
                        label={t('Q Position')}
                        tooltip={t(
                          "Maximum tolerable position error (Bryson's rule). Smaller values make the controller more aggressive about correcting position error.",
                        )}
                        testId="qPosition"
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[qVelocity, setQVelocity]}
                        label={t('Q Velocity')}
                        tooltip={t(
                          "Maximum tolerable velocity error (Bryson's rule). Smaller values make the controller more aggressive about correcting velocity error.",
                        )}
                        testId="qVelocity"
                        labelAbove
                      />
                    </IOLine>
                    <IOLine>
                      <MeasurementInput
                        stateHook={[rVolts, setRVolts]}
                        label={t('R (Volts)')}
                        tooltip={t(
                          "Maximum tolerable control effort in volts (Bryson's rule). Larger values reduce aggressiveness and limit output voltage.",
                        )}
                        testId="rVolts"
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[sensorDelay, setSensorDelay]}
                        label={t('Sensor Delay')}
                        tooltip={t(
                          'The delay time for the sensor. This is used to compensate for the sensor delay.',
                        )}
                        testId="sensorDelay"
                        labelAbove
                      />
                    </IOLine>
                    <IOLine>
                      <MeasurementInput
                        stateHook={[feedbackDt, setFeedbackDt]}
                        label={t('Control Loop Period')}
                        tooltip={t(
                          'The period of the control loop that will run the PID controller (e.g. the main robot loop, or a faster onboard motor controller loop). Used to compute the discrete-time Feedback Gains below.',
                        )}
                        testId="feedbackDt"
                        labelAbove
                      />
                    </IOLine>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </section>
          </div>
          <div className="flex min-w-75 flex-1 flex-col gap-4">
            <section className="flex flex-col rounded-lg border">
              {/* Results */}
              <div className="grid grid-cols-2 gap-2 p-4">
                <MeasurementDisplayOutput
                  state={goingUpTimeToGoal}
                  label={t('Time to Goal (Up)')}
                  defaultUnit="s"
                  testId="goingUpTimeToGoal"
                />
                <MeasurementDisplayOutput
                  state={goingDownTimeToGoal}
                  label={t('Time to Goal (Down)')}
                  defaultUnit="s"
                  testId="goingDownTimeToGoal"
                />
              </div>
              {goalNotReached && (
                <div className="px-4 pb-4">
                  <Alert variant="destructive">
                    <TriangleAlertIcon />
                    <AlertTitle>{t('Goal not reached')}</AlertTitle>
                    <AlertDescription>
                      {t(
                        'The arm could not reach its goal angle within {{seconds}} seconds. Try increasing current limits, changing the ratio, or adding more motors.',
                        { seconds: ARM_SIMULATION_TIMEOUT_SECONDS },
                      )}
                    </AlertDescription>
                  </Alert>
                </div>
              )}
              <div className="border-t" />

              {/* Going Up chart */}
              <div className="p-4 pb-2">
                <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t('Simulation (Going Up)')}
                </h2>
                <ChartContainer
                  config={CHART_CONFIG}
                  className="min-h-50 w-full"
                >
                  <LineChart
                    data={goingUpChartData}
                    margin={{ top: 5, right: 20, bottom: 30, left: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="timeSeconds"
                      tickFormatter={(v: number) =>
                        parseFloat(v.toPrecision(3)).toString()
                      }
                      label={{
                        value: t('Time (s)'),
                        position: 'insideBottom',
                        offset: -15,
                      }}
                    />
                    <YAxis
                      yAxisId="left"
                      label={{
                        value: t('Current (A) / Voltage (V)'),
                        angle: -90,
                        position: 'insideLeft',
                        offset: 15,
                        style: { textAnchor: 'middle' },
                      }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      label={{
                        value: t('Motor Speed (RPM)'),
                        angle: 90,
                        position: 'insideRight',
                        offset: 15,
                        style: { textAnchor: 'middle' },
                      }}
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
                      name={t('Motor RPM')}
                      dataKey="motorRpmDisplay"
                      yAxisId="right"
                      dot={false}
                      stroke="var(--chart-1)"
                    />
                    <Line
                      name={t('Stator Current (A)')}
                      dataKey="statorCurrentDrawAmps"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-4)"
                    />
                    <Line
                      name={t('Supply Current (A)')}
                      dataKey="supplyCurrentDrawAmps"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-5)"
                    />
                    <Line
                      name={t('Battery Voltage (V)')}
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
                  {t('Simulation (Going Down)')}
                </h2>
                <ChartContainer
                  config={CHART_CONFIG}
                  className="min-h-50 w-full"
                >
                  <LineChart
                    data={goingDownChartData}
                    margin={{ top: 5, right: 20, bottom: 30, left: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="timeSeconds"
                      tickFormatter={(v: number) =>
                        parseFloat(v.toPrecision(3)).toString()
                      }
                      label={{
                        value: t('Time (s)'),
                        position: 'insideBottom',
                        offset: -15,
                      }}
                    />
                    <YAxis
                      yAxisId="left"
                      label={{
                        value: t('Current (A) / Voltage (V)'),
                        angle: -90,
                        position: 'insideLeft',
                        offset: 15,
                        style: { textAnchor: 'middle' },
                      }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      label={{
                        value: t('Motor Speed (RPM)'),
                        angle: 90,
                        position: 'insideRight',
                        offset: 15,
                        style: { textAnchor: 'middle' },
                      }}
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
                      name={t('Motor RPM')}
                      dataKey="motorRpmDisplay"
                      yAxisId="right"
                      dot={false}
                      stroke="var(--chart-1)"
                    />
                    <Line
                      name={t('Stator Current (A)')}
                      dataKey="statorCurrentDrawAmps"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-4)"
                    />
                    <Line
                      name={t('Supply Current (A)')}
                      dataKey="supplyCurrentDrawAmps"
                      yAxisId="left"
                      dot={false}
                      stroke="var(--chart-5)"
                    />
                    <Line
                      name={t('Battery Voltage (V)')}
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
                  label="kV"
                  defaultUnit="V*s/rad"
                  roundTo={3}
                  testId="kV"
                />
                <MeasurementDisplayOutput
                  state={feedforwardGains.kA}
                  label="kA"
                  defaultUnit="V*s^2/rad"
                  roundTo={3}
                  testId="kA"
                />
                <MeasurementDisplayOutput
                  state={feedforwardGains.kG}
                  label="kG"
                  defaultUnit="V"
                  roundTo={3}
                  testId="kG"
                />
              </div>
              <div className="border-t" />

              {/* Feedback Gains */}
              <div className="grid grid-cols-2 gap-2 p-4">
                <MeasurementDisplayOutput
                  state={feedbackGains.kP}
                  label={t('Feedback kP')}
                  defaultUnit="V/rad"
                  roundTo={3}
                  testId="feedbackKP"
                />
                <MeasurementDisplayOutput
                  state={feedbackGains.kD}
                  label={t('Feedback kD')}
                  defaultUnit="V*s/rad"
                  roundTo={3}
                  testId="feedbackKD"
                />
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Mechanism Optimization divider + toggle */}
      <div className="my-6 flex items-center gap-4 px-1">
        <div className="flex-1 border-t" />
        <BooleanInput
          stateHook={[optimizationEnabled, setOptimizationEnabled]}
          label={t('Mechanism Optimization')}
          testId="optimizationEnabled"
        />
        <div className="flex-1 border-t" />
      </div>

      {optimizationEnabled && (
        <div className="flex flex-col gap-4 px-1">
          <div className="flex flex-wrap gap-4">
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
          </div>
        </div>
      )}
    </div>
  );
}
