/**
 * Arm calculator: page description, section headings, input labels and
 * tooltips, simulation results, chart labels, and gain readouts.
 */
const messages = {
  'Simulate arm mechanisms for FRC and FTC robots. Model DC motor performance, gear ratios, and arm dynamics using WPILib state-space simulation.':
    '为 FRC 与 FTC 机器人仿真机械臂机构。使用 WPILib 状态空间仿真对直流电机性能、传动比与机械臂动力学建模。',
  // Section heading shared with the intake and linear mechanism calculators.
  'Motor & Gearing': '电机与传动',
  'Arm Geometry': '机械臂几何',
  Limits: '限制',
  'LQR Tuning': 'LQR 调参',
  'Arm Length': '臂长',
  Load: '负载',
  'Min Angle': '最小角度',
  'Max Angle': '最大角度',
  'Stator Limit': '定子电流限制',
  'Supply Limit': '供电电流限制',
  'Stator Voltage': '定子电压',
  'Supply Voltage': '供电电压',
  Efficiency: '效率',
  'Battery Resistance': '电池内阻',
  'Q Position': 'Q 位置权重',
  'Q Velocity': 'Q 速度权重',
  'R (Volts)': 'R（伏特）',
  'Sensor Delay': '传感器延迟',
  'Control Loop Period': '控制环周期',
  'The length of the arm from the motor to the center of the load.':
    '从电机到负载中心的机械臂长度。',
  'The weight of the load.': '负载的重量。',
  'The minimum angle the arm can move to.': '机械臂能到达的最小角度。',
  'The maximum angle the arm can move to.': '机械臂能到达的最大角度。',
  'The current limit applied to the stator.': '施加在定子上的电流限制。',
  'The current limit applied to the supply (battery). This is *not* supported by REVLib, so make sure the supply power limit is higher than the stator power limit for REV motors.':
    '施加在供电（电池）侧的电流限制。REVLib 不支持该设置，因此使用 REV 电机时请确保供电电流限制高于定子电流限制。',
  'The voltage applied to the stator.': '施加在定子上的电压。',
  'The voltage available from the supply (battery) at rest.':
    '静止状态下供电（电池）可提供的电压。',
  'The efficiency of the arm and gearbox. Typically ~92-97% per stage.':
    '机械臂与减速箱的效率。通常每级约 92-97%。',
  'The resistance of the battery.': '电池内阻。',
  "Maximum tolerable position error (Bryson's rule). Smaller values make the controller more aggressive about correcting position error.":
    '可容忍的最大位置误差（布赖森规则）。数值越小，控制器纠正位置误差越激进。',
  "Maximum tolerable velocity error (Bryson's rule). Smaller values make the controller more aggressive about correcting velocity error.":
    '可容忍的最大速度误差（布赖森规则）。数值越小，控制器纠正速度误差越激进。',
  "Maximum tolerable control effort in volts (Bryson's rule). Larger values reduce aggressiveness and limit output voltage.":
    '可容忍的最大控制量，单位为伏特（布赖森规则）。数值越大，控制越保守，输出电压上限越低。',
  'The delay time for the sensor. This is used to compensate for the sensor delay.':
    '传感器的延迟时间，用于补偿传感器延迟。',
  'The period of the control loop that will run the PID controller (e.g. the main robot loop, or a faster onboard motor controller loop). Used to compute the discrete-time Feedback Gains below.':
    '运行 PID 控制器的控制环周期（例如机器人主循环，或电机控制器上更快的板载循环）。用于计算下方的离散时间反馈增益。',
  'Time to Goal (Up)': '到达目标时间（向上）',
  'Time to Goal (Down)': '到达目标时间（向下）',
  'Goal not reached': '未到达目标',
  'The arm could not reach its goal angle within {{seconds}} seconds. Try increasing current limits, changing the ratio, or adding more motors.':
    '机械臂在 {{seconds}} 秒内未能到达目标角度。尝试提高电流限制、改变传动比，或增加电机数量。',
  'Simulation (Going Up)': '仿真（向上运动）',
  'Simulation (Going Down)': '仿真（向下运动）',
  'Time (s)': '时间（s）',
  'Current (A) / Voltage (V)': '电流（A）/ 电压（V）',
  'Motor Speed (RPM)': '电机转速（RPM）',
  'Motor RPM': '电机转速（RPM）',
  'Stator Current (A)': '定子电流（A）',
  'Supply Current (A)': '供电电流（A）',
  'Battery Voltage (V)': '电池电压（V）',
  'Feedback kP': '反馈 kP',
  'Feedback kD': '反馈 kD',
  'Mechanism Optimization': '机构优化',
} satisfies Record<string, string>;

export default messages;
