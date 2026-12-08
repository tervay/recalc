/**
 * Ratio finder (optimal gearbox search) calculator: page description, filter
 * sections, per-stage transmission type controls, and the gearbox solution
 * list.
 */
const messages = {
  'Find optimal gear, belt, and chain drive ratios for FRC and FTC robots. Search through combinations of sprockets, pulleys, and gears to hit a target reduction.':
    '为 FRC 与 FTC 机器人寻找最优的齿轮、同步带与链条传动比。在链轮、带轮与齿轮的组合中搜索，以命中目标减速比。',
  'Target Settings': '目标设置',
  'Starting Bore': '起始轴孔',
  'Target Error Threshold': '目标误差阈值',
  'Tooth Ranges': '齿数范围',
  'Min Gear Teeth': '最小齿轮齿数',
  'Max Gear Teeth': '最大齿轮齿数',
  'Min Pulley Teeth': '最小带轮齿数',
  'Max Pulley Teeth': '最大带轮齿数',
  'Min Sprocket Teeth': '最小链轮齿数',
  'Max Sprocket Teeth': '最大链轮齿数',
  Filters: '筛选条件',
  Gears: '齿轮',
  Pulleys: '同步带轮',
  Sprockets: '链轮',
  Vendors: '厂商',
  Bores: '轴孔',
  Other: '其他',
  Planetaries: '行星减速箱',
  'Custom Gears': '自定义齿轮',
  'Custom Pulleys': '自定义同步带轮',
  'Custom Sprockets': '自定义链轮',
  'Transmission Type Per Stage': '各级传动类型',
  'Restrict which power transmission types each stage may use. The finder searches one or two stages and only adds a third stage when nothing else reaches the target, so the Stage 3 filter applies only in that case.':
    '限制每一级可用的动力传动类型。搜索会先尝试一级或两级，只有在其他方案都达不到目标时才加入第三级，因此第三级筛选仅在该情况下生效。',
  'Stage {{index}}': '第 {{index}} 级',
  '{{count}} Solutions Found': '找到 {{count}} 个方案',
  'No one or two-stage gearbox reaches this ratio with the current filters — showing three-stage options.':
    '在当前筛选条件下，没有一级或两级减速箱能达到该传动比——以下显示三级方案。',
  'No solutions found': '没有找到方案',
  // Also used as a column header by the gearbox list; the ratio calculator
  // defines this generic label.
  Stages: '传动级',
  Components: '零件',
  'Gearbox solution {{index}}: {{ratio}}:1':
    '减速箱方案 {{index}}：{{ratio}}:1',
  '({{families}})': '（{{families}}）',
  // Enumerator between the families listed for one gearbox stage.
  ', ': '、',
  '{{stage}} {{family}}': '{{stage}} {{family}}',
  '- {{pitch}} {{family}} ({{bore}})': '- {{pitch}} {{family}}（{{bore}}）',
  // Transmission family names shown on gearbox solutions; the worker's enum
  // values themselves stay untranslated because they are query data.
  Gear: '齿轮',
  Belt: '同步带',
  Chain: '链条',
  Planetary: '行星减速箱',
  Pulley: '同步带轮',
  Sprocket: '链轮',
} satisfies Record<string, string>;

export default messages;
