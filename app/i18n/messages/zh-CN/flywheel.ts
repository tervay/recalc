/**
 * Flywheel (shooter wheel) calculator.
 *
 * Generic instrument-panel copy shared with the linear calculator (current
 * limits, LQR tuning, chart axes, "Mechanism Optimization") lives in
 * `linear.ts`; this fragment holds only the shooter-specific sentences.
 */
const messages = {
  'Simulate flywheel mechanisms for FRC and FTC robots. Model spin-up time, energy storage, and motor performance under load.':
    '仿真 FRC 与 FTC 机器人的飞轮机构。可对加速时间、储能以及负载下的电机性能建模。',
  'Motors & Electrical': '电机与电气',
  'Efficiency (%)': '效率（%）',
  Type: '类型',
  'Single Shooter Wheel + Hood': '单发射轮 + 挡板',
  'Dual Shooter Wheel': '双发射轮',
  'Compound (Single + Dual)': '复合式（单轮 + 双轮）',
  'Shooter Wheel': '发射轮',
  'Shooter Diameter': '发射轮直径',
  'Shooter Target Speed': '发射轮目标转速',
  'Shooter Weight': '发射轮重量',
  'Max Achievable RPM': '可达最高转速',
  'Custom Shooter MOI': '自定义发射轮转动惯量',
  'Shooter MOI': '发射轮转动惯量',
  'Use Custom Shooter MOI': '使用自定义发射轮转动惯量',
  'Secondary Shooter Wheel': '副发射轮',
  'Secondary Shooter Diameter': '副发射轮直径',
  'Secondary Shooter Weight': '副发射轮重量',
  'Secondary to Primary Ratio': '副发射轮与主发射轮传动比',
  'Custom Secondary Shooter MOI': '自定义副发射轮转动惯量',
  'Secondary Shooter MOI': '副发射轮转动惯量',
  'Use Custom Secondary Shooter MOI': '使用自定义副发射轮转动惯量',
  Flywheel: '飞轮',
  Enabled: '启用',
  'Flywheel Diameter': '飞轮直径',
  'Flywheel Weight': '飞轮重量',
  'Flywheel to Shooter Ratio': '飞轮与发射轮传动比',
  'Custom Flywheel MOI': '自定义飞轮转动惯量',
  'Flywheel MOI': '飞轮转动惯量',
  'Use Custom Flywheel MOI': '使用自定义飞轮转动惯量',
  Projectile: '弹丸',
  'Projectile Diameter': '弹丸直径',
  'Projectile Weight': '弹丸重量',
  'Ball Initial Velocity': '球初速度',
  'Ball Initial Spin': '球初始自旋',
  'Custom Ball MOI': '自定义球转动惯量',
  'Ball MOI': '球转动惯量',
  'Use Custom Ball MOI': '使用自定义球转动惯量',
  'Spinup Time': '加速时间',
  'Recovery Time': '恢复时间',
  'Setpoint not reached': '未达到目标转速',
  'The system could not reach the target speed within {{seconds}} seconds. Try increasing current limits, reducing the target speed, changing the ratios, or adding more motors.':
    '系统未能在 {{seconds}} 秒内达到目标转速。请尝试提高电流限制、降低目标转速、调整传动比或增加电机数量。',
  'Current (A) / Voltage (V)': '电流（A）/ 电压（V）',
  'Angular Velocity (RPM)': '角速度（RPM）',
  'Battery Voltage (V)': '电池电压（V）',
  'Effective MOI': '等效转动惯量',
  'Shot Analysis': '发射分析',
  'Ball Exit Velocity': '球出射速度',
  'Ball Spin Rate': '球自旋速率',
  'Energy to Ball': '传递到球的能量',
  'Speed Drop': '转速跌落',
  'Post-Shot Speed': '射后转速',
} satisfies Record<string, string>;

export default messages;
