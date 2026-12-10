/**
 * Intake calculator: page description, section headings, input labels and
 * tooltips, recommended-ratio table, and output readouts.
 */
const messages = {
  'Calculate intake roller mechanisms for FRC and FTC robots. Model surface speed, motor requirements, and compression for game piece collection.':
    '为 FRC 与 FTC 机器人计算进料辊机构。对表面速度、电机需求与压缩量建模，用于收集比赛道具。',
  Roller: '进料辊',
  'Roller Diameter': '进料辊直径',
  'Diameter of the roller wheels/drum/etc that is moving the game piece.':
    '带动比赛道具的进料辊轮 / 滚筒等的直径。',
  'Travel Distance': '行程',
  'Distance the game piece is intended to travel across the intake.':
    '比赛道具在进料机构中预期经过的距离。',
  'Stator Current Limit': '定子电流限制',
  'The maximum current the stator can draw.': '定子可抽取的最大电流。',
  'Reverse Calculation': '反向计算',
  'Drivetrain Speed': '底盘速度',
  'The floor speed of your drivetrain.': '底盘的场地行驶速度。',
  'Recommended Ratios per Motor': '各电机推荐传动比',
  'The recommended ratio is the ratio at which the rollers will spin at twice the drivetrain speed.':
    '推荐传动比是让进料辊以两倍底盘速度旋转的传动比。',
  // Generic table copy, also reused by the ratio finder.
  Motor: '电机',
  Ratio: '传动比',
  'Stall Torque': '堵转扭矩',
  Set: '应用',
  'Linear Speed': '线速度',
  'Surface speed of the wheels moving the game piece.':
    '带动比赛道具的车轮的表面速度。',
  'Time to Goal': '到达目标时间',
  'Time required for the game piece to travel the distance specified.':
    '比赛道具走完设定行程所需的时间。',
} satisfies Record<string, string>;

export default messages;
