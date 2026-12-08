/**
 * Drivetrain calculators: belts, chains, gears, and the ratio calculator.
 */
const messages = {
  // ---------------------------------------------------------------------------
  // Belts
  // ---------------------------------------------------------------------------
  'Calculate optimal belt drive configurations for FRC and FTC robots. Find center-to-center distances, belt lengths, and compatible pulley combinations.':
    '为 FRC 与 FTC 机器人计算最优同步带传动配置，查找中心距、同步带长度与兼容的带轮组合。',
  'Import from Onshape': '从 Onshape 导入',
  'Onshape BeltCTC expression': 'Onshape BeltCTC 表达式',
  'Expected e.g. #BeltCTC_5mm(70, 24, 16). Supported: 3mm, 5mm, RT25.':
    '格式如 #BeltCTC_5mm(70, 24, 16)。支持：3mm、5mm、RT25。',
  'Paste a #BeltCTC expression from the Onshape Origin Cube. See the':
    '从 Onshape Origin Cube 粘贴 #BeltCTC 表达式。用法见',
  'FRCDesign belt guide': 'FRCDesign 同步带指南',
  'for how to use it in Onshape.': '了解如何在 Onshape 中使用。',
  'Copy Onshape': '复制 Onshape',
  'About Onshape export': '关于 Onshape 导出',
  'Copies a #BeltCTC expression for the Onshape Origin Cube. Read the':
    '复制适用于 Onshape Origin Cube 的 #BeltCTC 表达式。阅读',
  'to learn how to use it.': '了解具体用法。',
  'Use Custom Belt': '使用自定义同步带',
  'Tooth Increment': '齿数步进',
  'Custom Belt Teeth': '自定义同步带齿数',
  'Extra Center': '额外中心距',
  'Target Center': '目标中心距',
  'Pulley 1': '带轮 1',
  'Pulley 2': '带轮 2',
  'Custom Belt': '自定义同步带',
  'Smaller Belt': '较小同步带',
  'Larger Belt': '较大同步带',
  'Belt Teeth': '同步带齿数',
  'P1 Teeth in Mesh': 'P1 啮合齿数',
  'P2 Teeth in Mesh': 'P2 啮合齿数',
  'Pulley Clearance': '带轮间隙',

  // ---------------------------------------------------------------------------
  // Chains
  // ---------------------------------------------------------------------------
  'Calculate chain drive configurations for FRC and FTC robots. Find optimal sprocket combinations and center-to-center distances for standard chain sizes.':
    '为 FRC 与 FTC 机器人计算链传动配置，查找标准链号下的最优链轮组合与中心距。',
  'Allow Half Links': '允许半节链',
  'Desired Center': '目标中心距',
  'Sprocket 1': '链轮 1',
  'Sprocket 2': '链轮 2',
  'Smaller Chain': '较小链条',
  'Larger Chain': '较大链条',
  'Chain Links': '链节数',

  // ---------------------------------------------------------------------------
  // Gears
  // ---------------------------------------------------------------------------
  'Calculate gear drive configurations for FRC and FTC robots. Determine gear ratios, center-to-center distances, and mesh compatibility.':
    '为 FRC 与 FTC 机器人计算齿轮传动配置，确定传动比、中心距与啮合兼容性。',
  'Gear 1 Teeth': '齿轮 1 齿数',
  'Gear 2 Teeth': '齿轮 2 齿数',
  'Gear DP': '齿轮 DP',
  'Many smaller gears have a different pitch diameter than their tooth count.':
    '许多小齿轮的节圆直径与其齿数并不对应。',
  'This calculator does not account for this.': '本计算器未考虑这一点。',
  'For example,': '例如，',
  'has 16t but an 18t center distance — use 18t in this calculator.':
    '有 16t，但中心距相当于 18t——请在本计算器中按 18t 输入。',

  // ---------------------------------------------------------------------------
  // Ratio
  // ---------------------------------------------------------------------------
  'Calculate gear, belt, and chain drive ratios for FRC and FTC robot mechanisms. Chain multi-stage reduction calculations.':
    '计算 FRC 与 FTC 机器人机构的齿轮、同步带与链传动比，支持多级减速串联计算。',
  Stages: '传动级',
  Stage: '级',
  Driving: '主动',
  Driven: '从动',
  Ratio: '传动比',
  'Add Stage': '添加传动级',
  Result: '结果',
  Reduction: '减速比',
  'Step-Up': '增速比',
  'Motor Speeds': '电机转速',
  'at {{ratio}}': '在 {{ratio}} 下',

  // ---------------------------------------------------------------------------
  // Shared labels used by more than one drivetrain calculator
  // ---------------------------------------------------------------------------
  Parameters: '参数',
  Pitch: '节距',
  Teeth: '齿数',
  'Pitch Diameter': '节圆直径',
  'Center Distance': '中心距',
  Error: '误差',
} satisfies Record<string, string>;

export default messages;
