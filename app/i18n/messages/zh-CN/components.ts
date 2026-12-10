/**
 * Shared ReCalc components: config tables (motors, gears, belts, pulleys,
 * sprockets, wheels), badges, config grids, and error display.
 *
 * Keys are the English source sentences (also used as the English catalog);
 * values are Simplified Chinese. Enum-like keys (`Flex`, `Soft`, ...) are
 * display-only mappings: the underlying data values stay English.
 */
const messages = {
  // COTS product tables
  'Matching COTS Belts': '匹配的成品同步带',
  'Matching COTS Gears': '匹配的成品齿轮',
  'Matching COTS Pulleys': '匹配的成品带轮',
  'Matching COTS Sprockets': '匹配的成品链轮',
  'Matching COTS Wheels': '匹配的成品车轮',
  'No matching belts found': '未找到匹配的同步带',
  'No matching gears found': '未找到匹配的齿轮',
  'No matching pulleys found': '未找到匹配的带轮',
  'No matching wheels found': '未找到匹配的车轮',
  SKU: '零件号',
  Teeth: '齿数',
  Width: '宽度',
  Stock: '库存',
  Bore: '轴孔',
  Diameter: '直径',
  Wheel: '车轮',
  Type: '类型',
  Durometer: '邵氏硬度',
  'N/A': '暂无',
  'Filter wheels by bore': '按轴孔筛选车轮',
  'In stock only': '仅显示有货',

  // Stock badges
  'In stock': '有货',
  Backorder: '补货中',
  'Out of stock': '缺货',
  'Stock unknown': '库存未知',

  // Vendor badge (brand names stay English; only this generic value shows)
  Custom: '自定义',

  // Wheel types: rendered labels for the serialized enum values
  Flex: '柔性',
  Compliant: '弹性',
  Grip: '抓地',
  Traction: '牵引',
  Omni: '全向',
  Mecanum: '麦克纳姆',
  Pneumatic: '气动',
  Billet: '铝制',

  // Durometer ratings
  Soft: '软',
  Medium: '中',
  Hard: '硬',

  // Motor comparison table
  'Motor Comparison': '电机对比',
  Motor: '电机',
  'Free Speed': '空载转速',
  'Stall Torque': '堵转扭矩',
  'Stall Current': '堵转电流',
  'Peak Power': '峰值功率',
  'Power Density': '功率密度',
  'Max Efficiency': '最高效率',
  'Free Current': '空载电流',
  Weight: '重量',
  'Data From': '数据来源',
  'No motors found.': '未找到电机。',
  'Current Draw': '取用电流',
  'The current used to compute the Peak Power and Power Density columns below, and the ceiling on the current considered for Max Efficiency.':
    '用于计算下方峰值功率与功率密度两列的电流，同时是计算最高效率时考虑的电流上限。',
  'Sets the current at which the Peak Power and Power Density columns below are calculated. Max Efficiency is the best efficiency reachable without drawing more than this.':
    '设定下方峰值功率与功率密度两列所用的电流。最高效率指电流不超过该值时可达的最高效率。',

  // Optimal configuration grid
  'Optimal Configuration Grid': '最优配置网格',
  'Simulating configurations…': '正在仿真各配置……',
  '— configs': '— 种配置',
  '{{count}} configs': '{{count}} 种配置',
  'No successful configurations found. Try adjusting your inputs.':
    '未找到可行配置。请调整输入。',
  'Best gear ratio per current limit combination':
    '各电流限制组合下的最佳传动比',
  'All metrics': '全部指标',
  Stator: '定子',
  Supply: '供电',
  peak: '峰值',
  avg: '平均',

  // Selected configuration panel
  'Selected Config': '已选配置',
  Set: '应用',
  'Optimal Ratio': '最优传动比',
  Time: '用时',
  'Peak Supply': '峰值供电',
  Energy: '能量',
  'Avg Power': '平均功率',

  // Swerve quick set
  'Quick set from a swerve module': '从转向驱动模块快速设定',
  'Drive Motor': '驱动电机',
  Module: '模块',
  'Swerve module': '转向驱动模块',

  // Logo
  'ReCalc Logo': 'ReCalc 标志',
} satisfies Record<string, string>;

export default messages;
