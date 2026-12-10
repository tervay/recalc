import { useMemo, useState } from 'react';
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
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';

import IOLine from '~/components/recalc/blocks';
import CalcHeading from '~/components/recalc/calcHeading';
import { MeasurementInput } from '~/components/recalc/io/measurement';
import { MotorNameSelect } from '~/components/recalc/io/motor';
import MotorTable from '~/components/recalc/motorTable';
import { Button } from '~/components/ui/button';
import { ButtonGroup } from '~/components/ui/button-group';
import { type ChartConfig, ChartContainer } from '~/components/ui/chart';
import { useWorkerSimulation } from '~/hooks/use-worker-simulation';
import { getT, type TranslateFn } from '~/i18n/i18n';
import { useT } from '~/i18n/react';
import { getLocale } from '~/i18n/store';
import { useQueryParams, useSerializedState } from '~/lib/hooks';
import { buildCalculatorApp, buildJsonLd, buildWebPage } from '~/lib/jsonld';
import {
  buildComparisonChartData,
  buildMotorChartData,
  gearMotorChartDataToSameSpeed,
} from '~/lib/math/motors';
import type * as MotorsWorker from '~/lib/math/motors.worker';
import Measurement from '~/lib/models/Measurement';
import Motor, { ALL_MOTORS } from '~/lib/models/Motor';
import { buildMeta, calcTitle, pageUrl } from '~/lib/seo';
import {
  MeasurementParam,
  MotorNameParam,
  StringParam,
} from '~/lib/types/queryParams';

import type { Route } from '.react-router/types/app/routes/+types/motors';

const MOTORS_PATH = '/motors';

export function meta(_: Route.MetaArgs) {
  const locale = getLocale();
  const t = getT(locale);
  const name = t('Motors');
  const description = t(
    'Compare FRC motor specifications and performance curves. View stall torque, free speed, efficiency, and power curves for common FRC motors.',
  );

  return [
    ...buildMeta({
      path: MOTORS_PATH,
      title: calcTitle(name),
      description,
      locale,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(MOTORS_PATH),
          name,
          description,
          breadcrumbLabel: name,
          locale,
        }),
        buildCalculatorApp({
          url: pageUrl(MOTORS_PATH),
          name,
          description,
          locale,
        }),
      ),
    },
  ];
}

const DEFAULT_PARAMS = {
  motor: MotorNameParam.withDefault(ALL_MOTORS[0].name),
  motorB: MotorNameParam.withDefault(''),
  xAxisMode: StringParam.withDefault('absolute'),
  statorLimit: MeasurementParam.withDefault(new Measurement(90, 'A')),
  supplyLimit: MeasurementParam.withDefault(new Measurement(60, 'A')),
  supplyVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
  statorVoltage: MeasurementParam.withDefault(new Measurement(12, 'V')),
};

const XAxisModeSchema = z.enum(['absolute', 'relative', 'geared']);
type XAxisMode = z.infer<typeof XAxisModeSchema>;

function lineName(
  metricLabel: string,
  motorName: string,
  disambiguate: boolean,
) {
  return disambiguate ? `${metricLabel} — ${motorName}` : metricLabel;
}

function buildChartConfig(t: TranslateFn): ChartConfig {
  return {
    currentDrawAmps: { label: t('Current (A)'), color: 'var(--chart-1)' },
    torqueNewtonMeters: { label: t('Torque (N·m)'), color: 'var(--chart-2)' },
    efficiencyPercent: { label: t('Efficiency (%)'), color: 'var(--chart-3)' },
  };
}

// Constructed lazily (not at module scope) so importing this route module
// never touches the `Worker` global — required for prerendering, where the
// route component is rendered in Node and `Worker` does not exist. Every
// call site below runs inside an effect, so the getter is only ever invoked
// client-side.
function createWorker() {
  return new ComlinkWorker<typeof MotorsWorker>(
    new URL('../lib/math/motors.worker', import.meta.url),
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

type WpilibMotorSimState = MotorsWorker.WpilibMotorSimState;

const EMPTY_MOTOR_STATES: WpilibMotorSimState[] = [];

export default function Motors() {
  const t = useT();
  const chartConfig = useMemo(() => buildChartConfig(t), [t]);
  const queryParams = useQueryParams(DEFAULT_PARAMS);

  const [selectedMotor, setSelectedMotor] = useState(queryParams.motor);
  const [selectedMotorB, setSelectedMotorB] = useState(queryParams.motorB);
  const [xAxisMode, setXAxisMode] = useState<XAxisMode>(
    XAxisModeSchema.catch('absolute').parse(queryParams.xAxisMode),
  );
  const [statorLimit, setStatorLimit] = useState(queryParams.statorLimit);
  const [supplyLimit, setSupplyLimit] = useState(queryParams.supplyLimit);
  const [supplyVoltage, setSupplyVoltage] = useState(queryParams.supplyVoltage);
  const [statorVoltage, setStatorVoltage] = useState(queryParams.statorVoltage);

  const hasMotorB = selectedMotorB !== '';

  const serializedState = useSerializedState(DEFAULT_PARAMS, {
    motor: selectedMotor,
    motorB: selectedMotorB,
    xAxisMode,
    statorLimit,
    supplyLimit,
    supplyVoltage,
    statorVoltage,
  });

  const limitsKey = JSON.stringify([
    statorLimit.toDict(),
    supplyLimit.toDict(),
    statorVoltage.toDict(),
    supplyVoltage.toDict(),
  ]);

  const { data: motorAResult } = useWorkerSimulation(
    `${selectedMotor}:${limitsKey}`,
    async () =>
      getWorker().generateMotorCurve({
        motor: Motor.fromName(selectedMotor, 1).toDict(),
        statorLimit: statorLimit.toDict(),
        supplyLimit: supplyLimit.toDict(),
        statorVoltage: statorVoltage.toDict(),
        supplyVoltage: supplyVoltage.toDict(),
      }),
  );

  const { data: motorBResult } = useWorkerSimulation(
    hasMotorB ? `${selectedMotorB}:${limitsKey}` : 'none',
    async () => {
      if (!hasMotorB) return EMPTY_MOTOR_STATES;
      return getWorker().generateMotorCurve({
        motor: Motor.fromName(selectedMotorB, 1).toDict(),
        statorLimit: statorLimit.toDict(),
        supplyLimit: supplyLimit.toDict(),
        statorVoltage: statorVoltage.toDict(),
        supplyVoltage: supplyVoltage.toDict(),
      });
    },
  );

  const motorASimStates = motorAResult ?? EMPTY_MOTOR_STATES;
  const motorBSimStates = motorBResult ?? EMPTY_MOTOR_STATES;

  const motorASpec = useMemo(
    () => Motor.fromName(selectedMotor, 1),
    [selectedMotor],
  );
  const motorBSpec = useMemo(
    () => (hasMotorB ? Motor.fromName(selectedMotorB, 1) : null),
    [hasMotorB, selectedMotorB],
  );

  const chartDataA = useMemo(
    () =>
      buildMotorChartData(
        motorASimStates,
        motorASpec.freeSpeed.to('rpm').scalar,
      ),
    [motorASimStates, motorASpec],
  );
  const chartDataB = useMemo(
    () =>
      motorBSpec
        ? buildMotorChartData(
            motorBSimStates,
            motorBSpec.freeSpeed.to('rpm').scalar,
          )
        : [],
    [motorBSimStates, motorBSpec],
  );

  const comparisonXKey =
    xAxisMode === 'relative' ? 'percentOfFreeSpeed' : 'angularVelocityRPM';
  const comparisonRows = useMemo(() => {
    if (xAxisMode !== 'geared' || !motorBSpec) {
      return { motorARows: chartDataA, motorBRows: chartDataB };
    }

    return gearMotorChartDataToSameSpeed({
      motorARows: chartDataA,
      motorAFreeSpeedRPM: motorASpec.freeSpeed.to('rpm').scalar,
      motorBRows: chartDataB,
      motorBFreeSpeedRPM: motorBSpec.freeSpeed.to('rpm').scalar,
    });
  }, [chartDataA, chartDataB, motorASpec, motorBSpec, xAxisMode]);
  const comparisonData = useMemo(
    () =>
      buildComparisonChartData(
        comparisonRows.motorARows,
        comparisonRows.motorBRows,
        comparisonXKey,
      ),
    [comparisonRows, comparisonXKey],
  );

  function addMotorB() {
    const fallback =
      ALL_MOTORS.find((m) => m.name !== selectedMotor) ?? ALL_MOTORS[0];
    setSelectedMotorB(fallback.name);
  }

  return (
    <div>
      <CalcHeading
        titleKey="Motor Calculator"
        getSerializedState={() => serializedState}
      />

      <div className="flex flex-row flex-wrap gap-6 px-1">
        <div className="flex min-w-75 flex-1 flex-col">
          <section className="flex flex-col rounded-lg border">
            {/* Motor section */}
            <div className="flex flex-col gap-3 p-4">
              <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {t('Motor')}
              </h2>
              <IOLine>
                <MotorNameSelect
                  stateHook={[selectedMotor, setSelectedMotor]}
                  label={t('Motor')}
                  testId="motor"
                  labelAbove
                />
              </IOLine>

              {hasMotorB ? (
                <div className="flex flex-row items-end gap-2">
                  <MotorNameSelect
                    stateHook={[selectedMotorB, setSelectedMotorB]}
                    label={t('Compare To')}
                    testId="motorB"
                    labelAbove
                    triggerClassName="w-full"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedMotorB('')}
                    data-testid="removeMotorB"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={addMotorB}
                  data-testid="addMotorB"
                  className="self-start"
                >
                  <Plus className="h-4 w-4" />
                  {t('Add motor to compare')}
                </Button>
              )}
            </div>
            <div className="border-t" />

            {/* Current Limits section */}
            <div className="flex flex-col gap-3 p-4">
              <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {t('Current Limits')}
              </h2>
              <IOLine>
                <MeasurementInput
                  stateHook={[statorLimit, setStatorLimit]}
                  label={t('Stator Limit')}
                  testId="statorLimit"
                  labelAbove
                />
                <MeasurementInput
                  stateHook={[supplyLimit, setSupplyLimit]}
                  label={t('Supply Limit')}
                  testId="supplyLimit"
                  labelAbove
                />
              </IOLine>
            </div>
            <div className="border-t" />

            {/* Voltage section */}
            <div className="flex flex-col gap-3 p-4">
              <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {t('Voltage')}
              </h2>
              <IOLine>
                <MeasurementInput
                  stateHook={[statorVoltage, setStatorVoltage]}
                  label={t('Stator Voltage')}
                  testId="statorVoltage"
                  labelAbove
                />
                <MeasurementInput
                  stateHook={[supplyVoltage, setSupplyVoltage]}
                  label={t('Supply Voltage')}
                  testId="supplyVoltage"
                  labelAbove
                />
              </IOLine>
            </div>
          </section>
        </div>

        <div className="flex min-w-75 flex-2 flex-col gap-3">
          <div className="flex max-w-full items-center justify-start gap-2 overflow-x-auto pb-1 sm:justify-end">
            <ButtonGroup>
              <Button
                variant={xAxisMode === 'absolute' ? 'default' : 'outline'}
                onClick={() => setXAxisMode('absolute')}
                data-testid="xAxisModeAbsolute"
                aria-pressed={xAxisMode === 'absolute'}
              >
                {t('Absolute Free Speed')}
              </Button>
              <Button
                variant={xAxisMode === 'relative' ? 'default' : 'outline'}
                onClick={() => setXAxisMode('relative')}
                data-testid="xAxisModeRelative"
                aria-pressed={xAxisMode === 'relative'}
              >
                {t('Relative Free Speed')}
              </Button>
              <Button
                variant={xAxisMode === 'geared' ? 'default' : 'outline'}
                onClick={() => setXAxisMode('geared')}
                data-testid="xAxisModeGeared"
                aria-pressed={xAxisMode === 'geared'}
              >
                {t('Geared to Same Speed')}
              </Button>
            </ButtonGroup>
          </div>
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-105 w-full"
          >
            <LineChart
              data={comparisonData}
              margin={{ top: 5, right: 20, bottom: 30, left: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="x"
                type="number"
                domain={xAxisMode === 'relative' ? [0, 100] : [0, 'dataMax']}
                tickFormatter={(v: number) =>
                  xAxisMode === 'relative' ? `${v.toFixed(0)}%` : v.toFixed(0)
                }
                label={{
                  value:
                    xAxisMode === 'relative'
                      ? t('Percent of Free Speed (%)')
                      : t('Angular Velocity (RPM)'),
                  position: 'insideBottom',
                  offset: -15,
                }}
              />
              <YAxis
                yAxisId="current"
                label={{
                  value: t('Current (A)'),
                  angle: -90,
                  position: 'insideLeft',
                  offset: 15,
                  style: { textAnchor: 'middle' },
                }}
              />
              <YAxis
                yAxisId="torque"
                orientation="right"
                label={{
                  value: t('Torque (N·m)'),
                  angle: 90,
                  position: 'insideRight',
                  offset: 15,
                  style: { textAnchor: 'middle' },
                }}
              />
              <YAxis
                yAxisId="efficiency"
                orientation="right"
                domain={[0, 100]}
                width={40}
                tickFormatter={(v: number) => `${v}%`}
                label={{
                  value: t('Efficiency (%)'),
                  angle: 90,
                  position: 'insideRight',
                  offset: 15,
                  style: { textAnchor: 'middle' },
                }}
              />
              <Tooltip
                labelFormatter={(label) =>
                  typeof label === 'number' && Number.isFinite(label)
                    ? xAxisMode === 'relative'
                      ? `${label.toFixed(0)}%`
                      : `${label.toFixed(0)} RPM`
                    : ''
                }
                formatter={(value) =>
                  typeof value === 'number' && Number.isFinite(value)
                    ? value.toFixed(2)
                    : '—'
                }
              />
              <Legend
                verticalAlign="top"
                wrapperStyle={{ paddingBottom: 20 }}
              />
              <Line
                name={lineName(t('Current (A)'), selectedMotor, hasMotorB)}
                dataKey="aCurrentDrawAmps"
                yAxisId="current"
                dot={false}
                stroke="var(--color-currentDrawAmps)"
                legendType="plainline"
                connectNulls={false}
              />
              <Line
                name={lineName(t('Torque (N·m)'), selectedMotor, hasMotorB)}
                dataKey="aTorqueNewtonMeters"
                yAxisId="torque"
                dot={false}
                stroke="var(--color-torqueNewtonMeters)"
                legendType="plainline"
                connectNulls={false}
              />
              <Line
                name={lineName(t('Efficiency (%)'), selectedMotor, hasMotorB)}
                dataKey="aEfficiencyPercent"
                yAxisId="efficiency"
                dot={false}
                stroke="var(--color-efficiencyPercent)"
                legendType="plainline"
                connectNulls={false}
              />
              {hasMotorB && motorBSpec && (
                <>
                  <Line
                    name={lineName(t('Current (A)'), selectedMotorB, true)}
                    dataKey="bCurrentDrawAmps"
                    yAxisId="current"
                    dot={false}
                    stroke="var(--color-currentDrawAmps)"
                    strokeDasharray="6 4"
                    legendType="plainline"
                    connectNulls={false}
                  />
                  <Line
                    name={lineName(t('Torque (N·m)'), selectedMotorB, true)}
                    dataKey="bTorqueNewtonMeters"
                    yAxisId="torque"
                    dot={false}
                    stroke="var(--color-torqueNewtonMeters)"
                    strokeDasharray="6 4"
                    legendType="plainline"
                    connectNulls={false}
                  />
                  <Line
                    name={lineName(t('Efficiency (%)'), selectedMotorB, true)}
                    dataKey="bEfficiencyPercent"
                    yAxisId="efficiency"
                    dot={false}
                    stroke="var(--color-efficiencyPercent)"
                    strokeDasharray="6 4"
                    legendType="plainline"
                    connectNulls={false}
                  />
                </>
              )}
            </LineChart>
          </ChartContainer>
        </div>
      </div>

      <div className="my-6 border-t" />

      <MotorTable />
    </div>
  );
}
