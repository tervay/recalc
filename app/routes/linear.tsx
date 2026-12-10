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
import * as z from 'zod';
import ChevronDownIcon from '~icons/lucide/chevron-down';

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
import { SelectedConfig } from '~/components/recalc/selectedConfig';
import { ChartContainer } from '~/components/ui/chart';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { Skeleton } from '~/components/ui/skeleton';
import { useIsMobile } from '~/hooks/use-mobile';
import { useWorkerSimulation } from '~/hooks/use-worker-simulation';
import { getT, type MessageKey } from '~/i18n/i18n';
import { useT } from '~/i18n/react';
import { getLocale } from '~/i18n/store';
import { useQueryParams, useSerializedState } from '~/lib/hooks';
import { buildCalculatorApp, buildJsonLd, buildWebPage } from '~/lib/jsonld';
import {
  calculateGuessedLimits,
  calculateStallLoad,
  carriageSpoolDiameter,
  inclinedStallLoad,
} from '~/lib/math/linear';
import type * as LinearWorker from '~/lib/math/linear.worker';
import { orchestrateConfigOptimization } from '~/lib/math/linearConfigOrchestrator';
import type * as LinearOptimizerWorker from '~/lib/math/linearOptimizer.worker';
import type {
  ConfigOptResult,
  OptimizeConfigurationParams,
} from '~/lib/math/linearOptimizer.worker';
import optimizerWorkerUrl from '~/lib/math/linearOptimizer.worker?worker&url';
import {
  ACCELERATION_UNITS,
  KA_UNITS,
  KP_UNITS,
  KV_UNITS,
  convertAcrossDomains,
  metersPerMotorRotation,
  toLinear,
  VELOCITY_UNITS,
} from '~/lib/math/motorRotations';
import Measurement from '~/lib/models/Measurement';
import Motor from '~/lib/models/Motor';
import Ratio, { RatioType } from '~/lib/models/Ratio';
import { getPool } from '~/lib/pool';
import { buildMeta, calcTitle, pageUrl } from '~/lib/seo';
import { spoolPitchDiameter } from '~/lib/spoolPitchDiameter';
import { zBeltProfileSchema } from '~/lib/types/pulleys';
import {
  BooleanParam,
  MeasurementParam,
  MotorParam,
  NumberParam,
  RatioParam,
  StringParam,
} from '~/lib/types/queryParams';
import { zChainTypeSchema } from '~/lib/types/sprockets';

const LINEAR_PATH = '/linear';

export function meta() {
  const locale = getLocale();
  const t = getT(locale);
  const name = t('Linear Motion Calculator');
  const description = t(
    'Calculate linear mechanism performance for FRC and FTC robots. Model elevator and linear slide mechanisms with motor and gearbox selection.',
  );

  return [
    ...buildMeta({
      path: LINEAR_PATH,
      title: calcTitle(name),
      description,
      locale,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(LINEAR_PATH),
          name,
          description,
          breadcrumbLabel: name,
          locale,
        }),
        buildCalculatorApp({
          url: pageUrl(LINEAR_PATH),
          name,
          description,
          locale,
        }),
      ),
    },
  ];
}

const BATTERY_VOLTAGE_FILTER_TC_S = 0.1;
const MOTOR_ROTATION_TOOLTIP: MessageKey =
  'Rotation units are per motor shaft rotation, not per spool rotation.';

type WpilibElevatorSimState = LinearWorker.WpilibElevatorSimState;

const EMPTY_ELEVATOR_STATES: WpilibElevatorSimState[] = [];

const zSpoolTypeSchema = z.union([
  z.literal('custom'),
  zBeltProfileSchema,
  zChainTypeSchema,
]);

const DEFAULT_PARAMS = {
  motor: MotorParam.withDefault(Motor.KrakenX60sFOC(1)),
  travelDistance: MeasurementParam.withDefault(new Measurement(60, 'in')),
  spoolDiameter: MeasurementParam.withDefault(new Measurement(1, 'in')),
  spoolType: StringParam.withDefault('custom'),
  spoolTeeth: NumberParam.withDefault(18),
  load: MeasurementParam.withDefault(new Measurement(5, 'lb')),
  ratio: RatioParam.withDefault(new Ratio(2, RatioType.REDUCTION)),
  efficiency: NumberParam.withDefault(100),
  statorLimit: MeasurementParam.withDefault(new Measurement(80, 'A')),
  supplyLimit: MeasurementParam.withDefault(new Measurement(60, 'A')),
  supplyVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
  angle: MeasurementParam.withDefault(new Measurement(90, 'deg')),
  batteryResistance: MeasurementParam.withDefault(
    new Measurement(0.015, 'Ohm'),
  ),
  cascade: BooleanParam.withDefault(false),
  enableCustomMaxVelocity: BooleanParam.withDefault(false),
  maxVelocity: MeasurementParam.withDefault(new Measurement(2, 'm/s')),
  enableCustomMaxAcceleration: BooleanParam.withDefault(false),
  maxAcceleration: MeasurementParam.withDefault(new Measurement(10, 'm/s^2')),
  qPosition: MeasurementParam.withDefault(new Measurement(0.02, 'm')),
  qVelocity: MeasurementParam.withDefault(new Measurement(0.4, 'm/s')),
  rVolts: MeasurementParam.withDefault(new Measurement(12, 'V')),
  sensorDelay: MeasurementParam.withDefault(new Measurement(1, 'ms')),
  feedbackDt: MeasurementParam.withDefault(new Measurement(1, 'ms')),
  kalmanFilterPositionStdDev: MeasurementParam.withDefault(
    new Measurement(2, 'in'),
  ),
  kalmanFilterVelocityStdDev: MeasurementParam.withDefault(
    new Measurement(40, 'in/s'),
  ),
  kalmanFilterEncoderPositionStdDev: MeasurementParam.withDefault(
    new Measurement(0.001, 'in'),
  ),
};

// Constructed lazily (not at module scope) so importing this route module
// never touches the `Worker` global — required for prerendering, where the
// route component is rendered in Node and `Worker` does not exist. Every
// call site below is inside a useEffect, so the getter is only ever invoked
// client-side.
function createWorker() {
  return new ComlinkWorker<typeof LinearWorker>(
    new URL('../lib/math/linear.worker', import.meta.url),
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

function exceedsAchievableLimit(
  requested: Measurement,
  achievable: Measurement,
  unit: string,
) {
  const requestedValue = requested.to(unit).scalar;
  const achievableValue = achievable.to(unit).scalar;

  return (
    Number.isFinite(requestedValue) &&
    Number.isFinite(achievableValue) &&
    requestedValue > achievableValue
  );
}

function formatAchievableLimit(
  limit: Measurement,
  unit: string,
  conversionFactor: Measurement | null,
) {
  const display =
    limit.isCompatible(unit) || conversionFactor === null
      ? limit.to(limit.isCompatible(unit) ? unit : limit.units())
      : convertAcrossDomains(limit, unit, conversionFactor);

  return `${display.scalar.toFixed(2)} ${display.units()}`;
}

const optimizerPool = getPool<typeof LinearOptimizerWorker>(optimizerWorkerUrl);

export default function Linear() {
  const t = useT();
  const queryParams = useQueryParams(DEFAULT_PARAMS);
  const isMobile = useIsMobile();

  // Spool options: the belt/chain profile codes are proper names, so they stay
  // in English; only the custom-diameter and chain labels are translated.
  const spoolTypeChoices = [
    { label: t('Custom Diameter'), value: 'custom' },
    { label: 'GT2 (3mm)', value: 'GT2' },
    { label: 'HTD (5mm)', value: 'HTD' },
    { label: 'RT25 (0.25in)', value: 'RT25' },
    { label: t('#25 Chain'), value: '#25' },
    { label: t('#35 Chain'), value: '#35' },
  ];

  const [motor, setMotor] = useState(queryParams.motor);
  const [travelDistance, setTravelDistance] = useState(
    queryParams.travelDistance,
  );
  const [customSpoolDiameter, setCustomSpoolDiameter] = useState(
    queryParams.spoolDiameter,
  );
  const [spoolType, setSpoolType] = useState(
    zSpoolTypeSchema.catch('custom').parse(queryParams.spoolType),
  );
  const [spoolTeeth, setSpoolTeeth] = useState(queryParams.spoolTeeth);
  const spoolDiameter = useMemo(
    () =>
      spoolType === 'custom'
        ? customSpoolDiameter
        : spoolPitchDiameter(spoolType, spoolTeeth),
    [spoolType, customSpoolDiameter, spoolTeeth],
  );
  const [load, setLoad] = useState(queryParams.load);
  const [ratio, setRatio] = useState(queryParams.ratio);
  const [efficiency, setEfficiency] = useState(queryParams.efficiency);
  const [statorLimit, setStatorLimit] = useState(queryParams.statorLimit);
  const [supplyLimit, setSupplyLimit] = useState(queryParams.supplyLimit);
  const [supplyVoltage, setSupplyVoltage] = useState(queryParams.supplyVoltage);
  const [angle, setAngle] = useState(queryParams.angle);
  const [batteryResistance, setBatteryResistance] = useState(
    queryParams.batteryResistance,
  );
  const [cascade, setCascade] = useState(queryParams.cascade);
  const drivenSpoolDiameter = useMemo(
    () => carriageSpoolDiameter(spoolDiameter, cascade),
    [spoolDiameter, cascade],
  );
  const [optimizationEnabled, setOptimizationEnabled] = useState(true);

  const [enableCustomMaxVelocity, setEnableCustomMaxVelocity] = useState(
    queryParams.enableCustomMaxVelocity,
  );
  const [maxVelocity, setMaxVelocity] = useState(queryParams.maxVelocity);

  const [enableCustomMaxAcceleration, setEnableCustomMaxAcceleration] =
    useState(queryParams.enableCustomMaxAcceleration);
  const [maxAcceleration, setMaxAcceleration] = useState(
    queryParams.maxAcceleration,
  );
  const [sensorDelay, setSensorDelay] = useState(queryParams.sensorDelay);

  const [qPosition, setQPosition] = useState(queryParams.qPosition);
  const [qVelocity, setQVelocity] = useState(queryParams.qVelocity);
  const [rVolts, setRVolts] = useState(queryParams.rVolts);
  const [feedbackDt, setFeedbackDt] = useState(queryParams.feedbackDt);
  const [kalmanFilterPositionStdDev, setKalmanFilterPositionStdDev] = useState(
    queryParams.kalmanFilterPositionStdDev,
  );
  const [kalmanFilterVelocityStdDev, setKalmanFilterVelocityStdDev] = useState(
    queryParams.kalmanFilterVelocityStdDev,
  );
  const [
    kalmanFilterEncoderPositionStdDev,
    setKalmanFilterEncoderPositionStdDev,
  ] = useState(queryParams.kalmanFilterEncoderPositionStdDev);

  const { v_max_guessed, a_max_guessed, v_max_achievable, a_max_achievable } =
    useMemo(
      () =>
        calculateGuessedLimits(
          motor,
          ratio,
          load,
          drivenSpoolDiameter,
          statorLimit,
          supplyLimit,
          supplyVoltage,
          angle,
          efficiency,
          rVolts,
          travelDistance,
        ),
      [
        motor,
        ratio,
        load,
        drivenSpoolDiameter,
        statorLimit,
        supplyLimit,
        supplyVoltage,
        angle,
        efficiency,
        rVolts,
        travelDistance,
      ],
    );

  const rotationFactor = useMemo(
    () => metersPerMotorRotation(drivenSpoolDiameter, ratio),
    [drivenSpoolDiameter, ratio],
  );

  const effectiveMaxVelocity = useMemo(
    () =>
      enableCustomMaxVelocity
        ? toLinear(maxVelocity, 'm/s', rotationFactor)
        : v_max_guessed,
    [enableCustomMaxVelocity, maxVelocity, v_max_guessed, rotationFactor],
  );

  const effectiveMaxAcceleration = useMemo(
    () =>
      enableCustomMaxAcceleration
        ? toLinear(maxAcceleration, 'm/s^2', rotationFactor)
        : a_max_guessed,
    [
      enableCustomMaxAcceleration,
      maxAcceleration,
      a_max_guessed,
      rotationFactor,
    ],
  );

  const maxVelocityError =
    enableCustomMaxVelocity &&
    exceedsAchievableLimit(effectiveMaxVelocity, v_max_achievable, 'm/s')
      ? t(
          'This custom maximum velocity is higher than the system can achieve with the current motor, gearing, load, and limits. Current achievable limit: {{limit}}.',
          {
            limit: formatAchievableLimit(
              v_max_achievable,
              maxVelocity.units(),
              rotationFactor,
            ),
          },
        )
      : undefined;
  const maxAccelerationError =
    enableCustomMaxAcceleration &&
    exceedsAchievableLimit(effectiveMaxAcceleration, a_max_achievable, 'm/s^2')
      ? t(
          'This custom maximum acceleration is higher than the system can achieve with the current motor, gearing, load, and limits. Current achievable limit: {{limit}}.',
          {
            limit: formatAchievableLimit(
              a_max_achievable,
              maxAcceleration.units(),
              rotationFactor,
            ),
          },
        )
      : undefined;

  const stallLoad = useMemo(() => {
    return inclinedStallLoad(
      calculateStallLoad(
        motor,
        statorLimit,
        drivenSpoolDiameter,
        ratio,
        efficiency,
        supplyVoltage,
      ),
      angle,
    );
  }, [
    motor,
    statorLimit,
    drivenSpoolDiameter,
    ratio,
    efficiency,
    supplyVoltage,
    angle,
  ]);

  const linearSimKey = useMemo(
    () =>
      JSON.stringify([
        motor.toDict(),
        ratio.toDict(),
        load.toDict(),
        drivenSpoolDiameter.toDict(),
        travelDistance.toDict(),
        statorLimit.toDict(),
        supplyLimit.toDict(),
        batteryResistance.toDict(),
        supplyVoltage.toDict(),
        angle.toDict(),
        efficiency,
        effectiveMaxVelocity.toDict(),
        effectiveMaxAcceleration.toDict(),
        qPosition.toDict(),
        qVelocity.toDict(),
        rVolts.toDict(),
        sensorDelay.toDict(),
        feedbackDt.toDict(),
        kalmanFilterPositionStdDev.toDict(),
        kalmanFilterVelocityStdDev.toDict(),
        kalmanFilterEncoderPositionStdDev.toDict(),
      ]),
    [
      motor,
      ratio,
      load,
      drivenSpoolDiameter,
      travelDistance,
      statorLimit,
      supplyLimit,
      batteryResistance,
      supplyVoltage,
      angle,
      efficiency,
      effectiveMaxVelocity,
      effectiveMaxAcceleration,
      qPosition,
      qVelocity,
      rVolts,
      sensorDelay,
      feedbackDt,
      kalmanFilterPositionStdDev,
      kalmanFilterVelocityStdDev,
      kalmanFilterEncoderPositionStdDev,
    ],
  );

  const { data: linearSim, isLoading: isSimulating } = useWorkerSimulation(
    linearSimKey,
    async () =>
      getWorker().simulateElevatorWpilib({
        motorDict: motor.toDict(),
        ratio: ratio.toDict(),
        load: load.toDict(),
        spoolDiameter: drivenSpoolDiameter.toDict(),
        travelDistance: travelDistance.toDict(),
        statorLimitDict: statorLimit.toDict(),
        supplyLimitDict: supplyLimit.toDict(),
        batteryResistance: batteryResistance.toDict(),
        batteryVoltage: supplyVoltage.toDict(),
        angle: angle.toDict(),
        efficiency: efficiency / 100,
        batteryVoltageFilterTimeConstantSeconds: BATTERY_VOLTAGE_FILTER_TC_S,
        maxVelocityDict: effectiveMaxVelocity.toDict(),
        maxAccelerationDict: effectiveMaxAcceleration.toDict(),
        qPositionMeters: qPosition.to('m').scalar,
        qVelocityMPS: qVelocity.to('m/s').scalar,
        rVolts: rVolts.to('V').scalar,
        sensorDelaySeconds: sensorDelay.to('s').scalar,
        controlPeriodSeconds: feedbackDt.to('s').scalar,
        kalmanFilterPositionStdDev: kalmanFilterPositionStdDev.toDict(),
        kalmanFilterVelocityStdDev: kalmanFilterVelocityStdDev.toDict(),
        kalmanFilterEncoderPositionStdDev:
          kalmanFilterEncoderPositionStdDev.toDict(),
      }),
  );

  const workerWpilibSimStates = linearSim ?? EMPTY_ELEVATOR_STATES;

  const chartData = useMemo(() => {
    const travelUnit = travelDistance.units();
    const velocityUnit = `${travelUnit}/s`;

    return workerWpilibSimStates.map((state) => ({
      ...state,
      positionConverted: new Measurement(state.positionMeters, 'm').to(
        travelUnit,
      ).scalar,
      velocityConverted: new Measurement(
        state.velocityMetersPerSecond,
        'm/s',
      ).to(velocityUnit).scalar,
    }));
  }, [workerWpilibSimStates, travelDistance]);

  const timeToGoal = useMemo(() => {
    return new Measurement(
      workerWpilibSimStates.length > 0
        ? workerWpilibSimStates[workerWpilibSimStates.length - 1]
            .timeToGoalSeconds
        : 0,
      's',
    );
  }, [workerWpilibSimStates]);

  const endError = useMemo(() => {
    if (workerWpilibSimStates.length === 0) return new Measurement(0, 'm');
    const lastPos = new Measurement(
      workerWpilibSimStates[workerWpilibSimStates.length - 1].positionMeters,
      'm',
    );
    return travelDistance.sub(lastPos);
  }, [workerWpilibSimStates, travelDistance]);

  const [feedforwardGains, setFeedforwardGains] = useState({
    kV: new Measurement(0, 'V*s/m'),
    kA: new Measurement(0, 'V*s^2/m'),
    kG: new Measurement(0, 'V'),
  });

  useEffect(() => {
    getWorker()
      .computeElevatorFeedforwardGains({
        motorDict: motor.toDict(),
        ratio: ratio.toDict(),
        load: load.toDict(),
        spoolDiameter: drivenSpoolDiameter.toDict(),
        efficiency: efficiency / 100,
        angle: angle.toDict(),
      })
      .then(({ kV, kA, kG }) => {
        setFeedforwardGains({
          kV: new Measurement(kV, 'V*s/m'),
          kA: new Measurement(kA, 'V*s^2/m'),
          kG: new Measurement(kG, 'V'),
        });
      })
      .catch((error: unknown) => {
        console.error(error);
      });
  }, [motor, ratio, load, drivenSpoolDiameter, efficiency, angle]);

  const { kV, kA, kG } = feedforwardGains;

  const [feedbackGains, setFeedbackGains] = useState({
    kP: new Measurement(0, 'V/m'),
    kD: new Measurement(0, 'V*s/m'),
  });

  useEffect(() => {
    getWorker()
      .computeElevatorFeedbackGains({
        motorDict: motor.toDict(),
        ratio: ratio.toDict(),
        load: load.toDict(),
        spoolDiameter: drivenSpoolDiameter.toDict(),
        efficiency: efficiency / 100,
        qPosition: qPosition.toDict(),
        qVelocity: qVelocity.toDict(),
        rVolts: rVolts.toDict(),
        feedbackDt: feedbackDt.toDict(),
        sensorDelay: sensorDelay.toDict(),
      })
      .then(({ kP, kD }) => {
        setFeedbackGains({
          kP: new Measurement(kP, 'V/m'),
          kD: new Measurement(kD, 'V*s/m'),
        });
      })
      .catch((error: unknown) => {
        console.error(error);
      });
  }, [
    motor,
    ratio,
    load,
    drivenSpoolDiameter,
    efficiency,
    qPosition,
    qVelocity,
    rVolts,
    feedbackDt,
    sensorDelay,
  ]);

  const userStatorAmps = statorLimit.to('A').scalar;
  const userSupplyAmps = supplyLimit.to('A').scalar;

  const configOptParams: OptimizeConfigurationParams = {
    motorDict: motor.toDict(),
    loadDict: load.toDict(),
    spoolDiameterDict: drivenSpoolDiameter.toDict(),
    travelDistanceDict: travelDistance.toDict(),
    batteryResistanceDict: batteryResistance.toDict(),
    batteryVoltageDict: supplyVoltage.toDict(),
    statorInputAmps: userStatorAmps,
    supplyInputAmps: userSupplyAmps,
    angleDict: angle.toDict(),
    efficiency: efficiency / 100,
    batteryVoltageFilterTimeConstantSeconds: BATTERY_VOLTAGE_FILTER_TC_S,
    maxVelocityMPS: enableCustomMaxVelocity
      ? toLinear(maxVelocity, 'm/s', rotationFactor).scalar
      : null,
    maxAccelerationMPS2: enableCustomMaxAcceleration
      ? toLinear(maxAcceleration, 'm/s^2', rotationFactor).scalar
      : null,
    qPositionMeters: qPosition.to('m').scalar,
    qVelocityMPS: qVelocity.to('m/s').scalar,
    rVolts: rVolts.to('V').scalar,
    sensorDelaySeconds: sensorDelay.to('s').scalar,
    controlPeriodSeconds: feedbackDt.to('s').scalar,
    kalmanFilterPositionStdDevDict: kalmanFilterPositionStdDev.toDict(),
    kalmanFilterVelocityStdDevDict: kalmanFilterVelocityStdDev.toDict(),
    kalmanFilterEncoderPositionStdDevDict:
      kalmanFilterEncoderPositionStdDev.toDict(),
  };

  const configOptKey = optimizationEnabled
    ? JSON.stringify(configOptParams)
    : 'disabled';

  const { data: configOptResult } = useWorkerSimulation(
    configOptKey,
    async () => {
      if (!optimizationEnabled) return null;
      return orchestrateConfigOptimization(
        configOptParams,
        (statorAmps, supplyAmps) =>
          optimizerPool.exec('optimizeConfigurationCell', [
            { ...configOptParams, statorAmps, supplyAmps },
          ]),
      );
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
    load,
    spoolDiameter: customSpoolDiameter,
    spoolType,
    spoolTeeth,
    travelDistance,
    efficiency,
    statorLimit,
    supplyLimit,
    supplyVoltage,
    angle,
    batteryResistance,
    cascade,
    enableCustomMaxVelocity,
    maxVelocity,
    enableCustomMaxAcceleration,
    maxAcceleration,
    qPosition,
    qVelocity,
    rVolts,
    sensorDelay,
    feedbackDt,
    kalmanFilterPositionStdDev,
    kalmanFilterVelocityStdDev,
    kalmanFilterEncoderPositionStdDev,
  });

  return (
    <div>
      <div data-testid="linear-main" data-calculating={String(isSimulating)}>
        <CalcHeading
          titleKey="Linear Motion Calculator"
          getSerializedState={() => serializedState}
        />
        <div className="flex flex-row flex-wrap gap-6 px-1">
          {/* Left column: inputs */}
          <div className="flex min-w-72 flex-1 flex-col">
            <section className="flex flex-col rounded-lg border">
              {/* Motor & Gearing section */}
              <div className="flex flex-col gap-3 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {t('Motor & Gearing')}
                  </h2>
                  <BooleanInput
                    stateHook={[cascade, setCascade]}
                    label={t('Cascade')}
                    testId="cascade"
                    tooltip={t(
                      'Enable for a two-stage cascade elevator, where the carriage moves twice as far and twice as fast as the driven first stage. Load and outputs are for the carriage. Stage weight, three-stage cascades, and continuous rigging are not modeled.',
                    )}
                  />
                </div>
                {/* Motor gets its own full-width row on mobile; pairs with
                    Efficiency at md+. */}
                <div className="flex flex-wrap gap-x-4 gap-y-3 *:grow *:basis-48">
                  <MotorInput
                    stateHook={[motor, setMotor]}
                    testId="motor"
                    labelAbove
                  />
                  <NumberInput
                    stateHook={[efficiency, setEfficiency]}
                    label={t('Efficiency %')}
                    tooltip={t(
                      'The efficiency of the motor and gearbox. Typically ~92-97% per stage.',
                    )}
                    testId="efficiency"
                    labelAbove
                  />
                </div>
                <IOLine>
                  <RatioInput
                    stateHook={[ratio, setRatio]}
                    testId="ratio"
                    labelAbove
                  />
                  <StringSelectInput
                    stateHook={[
                      spoolType,
                      (v) =>
                        setSpoolType(zSpoolTypeSchema.catch('custom').parse(v)),
                    ]}
                    label={t('Spool')}
                    choices={spoolTypeChoices}
                    testId="spoolType"
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  {spoolType === 'custom' ? (
                    <MeasurementInput
                      stateHook={[customSpoolDiameter, setCustomSpoolDiameter]}
                      label={t('Spool Diameter')}
                      tooltip={t(
                        'The diameter of the spool or wheel that the elevator rigging is wrapped around.',
                      )}
                      testId="spoolDiameter"
                      labelAbove
                    />
                  ) : (
                    <>
                      <NumberInput
                        stateHook={[spoolTeeth, setSpoolTeeth]}
                        label={t('Teeth')}
                        testId="spoolTeeth"
                        labelAbove
                      />
                      <MeasurementOutput
                        state={spoolDiameter}
                        label={t('Pitch Diameter')}
                        defaultUnit="in"
                        testId="spoolPitchDiameter"
                        labelAbove
                      />
                    </>
                  )}
                </IOLine>
              </div>
              <div className="border-t" />

              {/* Load & Travel section */}
              <div className="flex flex-col gap-3 p-4">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t('Load & Travel')}
                </h2>
                <IOLine>
                  <MeasurementInput
                    stateHook={[load, setLoad]}
                    label={t('Load')}
                    testId="load"
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[angle, setAngle]}
                    label={t('Angle')}
                    testId="angle"
                    labelAbove
                  />
                </IOLine>
                <IOLine>
                  <MeasurementInput
                    stateHook={[travelDistance, setTravelDistance]}
                    label={t('Travel Distance')}
                    tooltip={t(
                      'The distance the elevator will travel. This is the distance from the starting position to the end position.',
                    )}
                    testId="travelDistance"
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
                    stateHook={[supplyVoltage, setSupplyVoltage]}
                    label={t('Supply Voltage')}
                    tooltip={t(
                      'The voltage available from the supply (battery) at rest.',
                    )}
                    testId="supplyVoltage"
                    labelAbove
                  />
                  <MeasurementInput
                    stateHook={[batteryResistance, setBatteryResistance]}
                    label={t('Battery Resistance')}
                    tooltip={t(
                      'The effective resistance of the battery. Includes wire runs.',
                    )}
                    testId="batteryResistance"
                    labelAbove
                  />
                </IOLine>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      {t('Max Velocity')}
                    </span>
                    <BooleanInput
                      stateHook={[
                        enableCustomMaxVelocity,
                        setEnableCustomMaxVelocity,
                      ]}
                      label={t('Custom')}
                      testId="enableCustomMaxVelocity"
                    />
                  </div>
                  {enableCustomMaxVelocity ? (
                    <MeasurementInput
                      stateHook={[maxVelocity, setMaxVelocity]}
                      label={t('Custom')}
                      tooltip={t(
                        'Maximum trapezoidal profile velocity. Choose motor rotations per second to enter it in rotor units.',
                      )}
                      error={maxVelocityError}
                      testId="maxVelocity"
                      units={VELOCITY_UNITS}
                    />
                  ) : (
                    <MeasurementDisplayOutput
                      state={effectiveMaxVelocity}
                      label={t('Guessed')}
                      defaultUnit="in/s"
                      units={VELOCITY_UNITS}
                      conversionFactor={rotationFactor}
                    />
                  )}
                </div>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      {t('Max Acceleration')}
                    </span>
                    <BooleanInput
                      stateHook={[
                        enableCustomMaxAcceleration,
                        setEnableCustomMaxAcceleration,
                      ]}
                      label={t('Custom')}
                      testId="enableCustomMaxAcceleration"
                    />
                  </div>
                  {enableCustomMaxAcceleration ? (
                    <MeasurementInput
                      stateHook={[maxAcceleration, setMaxAcceleration]}
                      label={t('Custom')}
                      tooltip={t(
                        'Maximum trapezoidal profile acceleration. Choose motor rotations per second squared to enter it in rotor units.',
                      )}
                      error={maxAccelerationError}
                      testId="maxAcceleration"
                      units={ACCELERATION_UNITS}
                    />
                  ) : (
                    <MeasurementDisplayOutput
                      state={effectiveMaxAcceleration}
                      label={t('Guessed')}
                      defaultUnit="in/s2"
                      units={ACCELERATION_UNITS}
                      conversionFactor={rotationFactor}
                    />
                  )}
                </div>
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
                    {/* Kalman inputs stack onto their own rows on mobile;
                        three across at md+. */}
                    <div className="flex flex-wrap gap-x-4 gap-y-3 *:grow *:basis-48">
                      <MeasurementInput
                        stateHook={[
                          kalmanFilterPositionStdDev,
                          setKalmanFilterPositionStdDev,
                        ]}
                        label={t('Kalman Filter Position Std Dev')}
                        tooltip={t(
                          'The standard deviation of the position error for the Kalman filter.',
                        )}
                        testId="kalmanFilterPositionStdDev"
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[
                          kalmanFilterVelocityStdDev,
                          setKalmanFilterVelocityStdDev,
                        ]}
                        label={t('Kalman Filter Velocity Std Dev')}
                        tooltip={t(
                          'The standard deviation of the velocity error for the Kalman filter.',
                        )}
                        testId="kalmanFilterVelocityStdDev"
                        labelAbove
                      />
                      <MeasurementInput
                        stateHook={[
                          kalmanFilterEncoderPositionStdDev,
                          setKalmanFilterEncoderPositionStdDev,
                        ]}
                        label={t('Kalman Filter Encoder Position Std Dev')}
                        tooltip={t(
                          'The standard deviation of the encoder position error for the Kalman filter.',
                        )}
                        testId="kalmanFilterEncoderPositionStdDev"
                        labelAbove
                      />
                    </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </section>
          </div>

          {/* Right column: outputs + chart */}
          <div className="flex min-w-72 flex-1 flex-col gap-4">
            {/* Results + Chart + Feedforward as one card */}
            <section className="flex flex-col rounded-lg border">
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2 p-4">
                {isSimulating ? (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-6 w-24" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-6 w-20" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-6 w-20" />
                    </div>
                  </>
                ) : (
                  <>
                    <MeasurementDisplayOutput
                      state={timeToGoal}
                      label={t('Time to Goal')}
                      defaultUnit="s"
                      testId="timeToGoal"
                    />
                    {stallLoad && (
                      <MeasurementDisplayOutput
                        state={stallLoad}
                        label={t('Stall Load')}
                        defaultUnit="lbs"
                        testId="stallLoad"
                      />
                    )}
                    <MeasurementDisplayOutput
                      state={endError}
                      label={t('End Error')}
                      defaultUnit="in"
                      testId="endError"
                    />
                  </>
                )}
              </div>
              <div className="border-t" />
              <div className="p-4 pb-2">
                <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t('Simulation')}
                </h2>
                {isSimulating ? (
                  <Skeleton className="min-h-50 w-full rounded-md" />
                ) : (
                  <ChartContainer config={{}} className="min-h-50 w-full">
                    <LineChart
                      data={chartData}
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
                        label={
                          isMobile
                            ? undefined
                            : {
                                value: t(
                                  'Velocity ({{unit}}/s) / Current (A)',
                                  { unit: travelDistance.units() },
                                ),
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
                                value: t('Position ({{unit}})', {
                                  unit: travelDistance.units(),
                                }),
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
                        name={t('Position ({{unit}})', {
                          unit: travelDistance.units(),
                        })}
                        dataKey="positionConverted"
                        yAxisId="right"
                        stroke="var(--chart-2)"
                        dot={false}
                      />
                      <Line
                        name={t('Velocity ({{unit}}/s)', {
                          unit: travelDistance.units(),
                        })}
                        dataKey="velocityConverted"
                        yAxisId="left"
                        stroke="var(--chart-3)"
                        dot={false}
                      />
                      <Line
                        name={t('Stator Current (A)')}
                        dataKey="statorCurrentDrawAmps"
                        yAxisId="left"
                        stroke="var(--chart-4)"
                        dot={false}
                      />
                      <Line
                        name={t('Supply Current (A)')}
                        dataKey="supplyCurrentDrawAmps"
                        yAxisId="left"
                        stroke="var(--chart-5)"
                        dot={false}
                      />
                      <Line
                        name={t('Motor Applied Voltage (V)')}
                        dataKey="motorAppliedVoltageVolts"
                        yAxisId="left"
                        stroke="var(--chart-1)"
                        dot={false}
                      />
                    </LineChart>
                  </ChartContainer>
                )}
              </div>

              <div className="border-t" />
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-2 p-4">
                <MeasurementDisplayOutput
                  state={kA}
                  label="kA"
                  defaultUnit="V*s^2/m"
                  roundTo={3}
                  testId="kA"
                  units={KA_UNITS}
                  conversionFactor={rotationFactor}
                  tooltip={t(MOTOR_ROTATION_TOOLTIP)}
                />
                <MeasurementDisplayOutput
                  state={kV}
                  label="kV"
                  defaultUnit="V*s/m"
                  roundTo={3}
                  testId="kV"
                  units={KV_UNITS}
                  conversionFactor={rotationFactor}
                  tooltip={t(MOTOR_ROTATION_TOOLTIP)}
                />
                <MeasurementDisplayOutput
                  state={kG}
                  label="kG"
                  defaultUnit="V"
                  roundTo={3}
                  testId="kG"
                />
              </div>
              <div className="border-t" />
              <div className="grid grid-cols-2 gap-2 p-4">
                <MeasurementDisplayOutput
                  state={feedbackGains.kP}
                  label={t('Feedback kP')}
                  defaultUnit="V/m"
                  roundTo={3}
                  testId="feedbackKP"
                  units={KP_UNITS}
                  conversionFactor={rotationFactor}
                  tooltip={t(MOTOR_ROTATION_TOOLTIP)}
                />
                <MeasurementDisplayOutput
                  state={feedbackGains.kD}
                  label={t('Feedback kD')}
                  defaultUnit="V*s/m"
                  roundTo={3}
                  testId="feedbackKD"
                  units={KV_UNITS}
                  conversionFactor={rotationFactor}
                  tooltip={t(MOTOR_ROTATION_TOOLTIP)}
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
