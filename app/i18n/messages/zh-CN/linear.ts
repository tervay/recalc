/**
 * Linear mechanism (elevator / linear slide) calculator.
 *
 * Keys shared with the flywheel calculator's generic instrument panel
 * (limits, LQR tuning, chart axes) are defined here once; see `flywheel.ts`
 * for the shooter-specific copy.
 */
const messages = {
  'Linear Motion Calculator': '直线机构计算器',
  'Calculate linear mechanism performance for FRC and FTC robots. Model elevator and linear slide mechanisms with motor and gearbox selection.':
    '计算 FRC 与 FTC 机器人的直线机构性能。可对升降机构与直线滑轨建模，并选择电机与减速箱。',
  'Rotation units are per motor shaft rotation, not per spool rotation.':
    '旋转类单位以电机轴每转为基准，而不是卷筒每转。',
  'Custom Diameter': '自定义直径',
  '#25 Chain': '#25 链条',
  '#35 Chain': '#35 链条',
  'This custom maximum velocity is higher than the system can achieve with the current motor, gearing, load, and limits. Current achievable limit: {{limit}}.':
    '该自定义最大速度超出当前电机、传动比、负载与限制条件下系统可达到的范围。当前可达上限：{{limit}}。',
  'This custom maximum acceleration is higher than the system can achieve with the current motor, gearing, load, and limits. Current achievable limit: {{limit}}.':
    '该自定义最大加速度超出当前电机、传动比、负载与限制条件下系统可达到的范围。当前可达上限：{{limit}}。',
  'Motor & Gearing': '电机与传动',
  Cascade: '复绕式',
  'Enable for a two-stage cascade elevator, where the carriage moves twice as far and twice as fast as the driven first stage. Load and outputs are for the carriage. Stage weight, three-stage cascades, and continuous rigging are not modeled.':
    '启用后按两级复绕式升降机构计算：滑台的行程与速度均为被驱动的第一级的两倍。负载与输出结果均针对滑台。不建模级间重量、三级复绕与连续绕绳。',
  'Efficiency %': '效率 %',
  'The efficiency of the motor and gearbox. Typically ~92-97% per stage.':
    '电机与减速箱的效率，通常每级约为 92-97%。',
  Spool: '卷筒',
  'Spool Diameter': '卷筒直径',
  'The diameter of the spool or wheel that the elevator rigging is wrapped around.':
    '升降机构绕绳所缠绕的卷筒或轮子的直径。',
  Teeth: '齿数',
  'Pitch Diameter': '节圆直径',
  'Load & Travel': '负载与行程',
  Load: '负载',
  Angle: '角度',
  'Travel Distance': '行程',
  'The distance the elevator will travel. This is the distance from the starting position to the end position.':
    '升降机构的行程，即从起始位置到终点位置的距离。',
  Limits: '限制',
  'Stator Limit': '定子电流限制',
  'The current limit applied to the stator.': '施加在定子上的电流限制。',
  'Supply Limit': '供电电流限制',
  'The current limit applied to the supply (battery). This is *not* supported by REVLib, so make sure the supply power limit is higher than the stator power limit for REV motors.':
    '施加在供电（电池）侧的电流限制。REVLib 不支持该设置，因此使用 REV 电机时请确保供电电流限制高于定子电流限制。',
  'Supply Voltage': '供电电压',
  'The voltage available from the supply (battery) at rest.':
    '静止状态下供电（电池）可提供的电压。',
  'Battery Resistance': '电池内阻',
  'The effective resistance of the battery. Includes wire runs.':
    '电池的等效内阻，包含线缆走线。',
  'Max Velocity': '最大速度',
  Custom: '自定义',
  'Maximum trapezoidal profile velocity. Choose motor rotations per second to enter it in rotor units.':
    '梯形速度曲线的最大速度。单位选择“电机转速/秒”即可按转子侧单位输入。',
  Guessed: '估算值',
  'Max Acceleration': '最大加速度',
  'Maximum trapezoidal profile acceleration. Choose motor rotations per second squared to enter it in rotor units.':
    '梯形速度曲线的最大加速度。单位选择“电机转速/秒²”即可按转子侧单位输入。',
  'LQR Tuning': 'LQR 调参',
  'Q Position': 'Q 位置权重',
  "Maximum tolerable position error (Bryson's rule). Smaller values make the controller more aggressive about correcting position error.":
    '可容忍的最大位置误差（布赖森规则）。数值越小，控制器纠正位置误差越激进。',
  'Q Velocity': 'Q 速度权重',
  "Maximum tolerable velocity error (Bryson's rule). Smaller values make the controller more aggressive about correcting velocity error.":
    '可容忍的最大速度误差（布赖森规则）。数值越小，控制器纠正速度误差越激进。',
  'R (Volts)': 'R（伏特）',
  "Maximum tolerable control effort in volts (Bryson's rule). Larger values reduce aggressiveness and limit output voltage.":
    '可容忍的最大控制量，单位为伏特（布赖森规则）。数值越大，控制越保守，输出电压上限越低。',
  'Sensor Delay': '传感器延迟',
  'The delay time for the sensor. This is used to compensate for the sensor delay.':
    '传感器的延迟时间，用于补偿传感器延迟。',
  'Control Loop Period': '控制环周期',
  'The period of the control loop that will run the PID controller (e.g. the main robot loop, or a faster onboard motor controller loop). Used to compute the discrete-time Feedback Gains below.':
    '运行 PID 控制器的控制环周期（例如机器人主循环，或电机控制器上更快的板载循环）。用于计算下方的离散时间反馈增益。',
  'Kalman Filter Position Std Dev': '卡尔曼滤波位置标准差',
  'The standard deviation of the position error for the Kalman filter.':
    '卡尔曼滤波中位置误差的标准差。',
  'Kalman Filter Velocity Std Dev': '卡尔曼滤波速度标准差',
  'The standard deviation of the velocity error for the Kalman filter.':
    '卡尔曼滤波中速度误差的标准差。',
  'Kalman Filter Encoder Position Std Dev': '卡尔曼滤波编码器位置标准差',
  'The standard deviation of the encoder position error for the Kalman filter.':
    '卡尔曼滤波中编码器位置误差的标准差。',
  'Time to Goal': '到达目标时间',
  'Stall Load': '堵转负载',
  'End Error': '终点误差',
  Simulation: '仿真',
  'Time (s)': '时间（s）',
  'Velocity ({{unit}}/s) / Current (A)': '速度（{{unit}}/s）/ 电流（A）',
  'Position ({{unit}})': '位置（{{unit}}）',
  'Velocity ({{unit}}/s)': '速度（{{unit}}/s）',
  'Stator Current (A)': '定子电流（A）',
  'Supply Current (A)': '供电电流（A）',
  'Motor Applied Voltage (V)': '电机施加电压（V）',
  'Feedback kP': '反馈 kP',
  'Feedback kD': '反馈 kD',
  'Mechanism Optimization': '机构优化',
} satisfies Record<string, string>;

export default messages;
