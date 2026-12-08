/**
 * Form input/output components (`app/components/recalc/io`): labels are passed
 * in by callers, so this fragment covers the built-in wording — unit
 * placeholders, validation warnings, and accessibility text.
 */
const messages = {
  // Placeholder of the unit/type dropdowns (`measurement.tsx`, `ratio.tsx`).
  Unit: '单位',
  Type: '类型',
  // Built-in default labels: `bore.tsx` falls back to its own, as does
  // `ratio.tsx`.
  Bore: '轴孔',
  Ratio: '传动比',
  // `RatioType` members rendered by `ratio.tsx`. The English key keeps the
  // enum's own spelling (`Step-up`), so the English catalog still reads the
  // same; the Chinese matches the drivetrain fragment's `Reduction`/`Step-Up`.
  Reduction: '减速比',
  'Step-up': '增速比',
  // `motor.tsx`: its built-in label and the `IntendedProgram` group headers.
  // FRC/FTC are competition-program names and stay in English.
  Motor: '电机',
  FRC: 'FRC',
  FTC: 'FTC',
  Other: '其他',
} satisfies Record<string, string>;

export default messages;
