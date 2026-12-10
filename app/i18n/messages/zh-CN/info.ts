/**
 * Information pages: about, privacy, the motor reference table, and the
 * developer error page.
 *
 * Keys are the English source sentences (also used as the English catalog);
 * values are Simplified Chinese. Sentences that wrap an inline link are split
 * into fragments at the link boundaries so the surrounding layout is kept.
 */
const messages = {
  // About
  'About ReCalc, a collaboration-focused mechanical design calculator for FIRST Robotics Competition and FIRST Tech Challenge teams.':
    '了解 ReCalc：面向 FIRST 机器人竞赛（FRC）与 FIRST 科技挑战赛（FTC）队伍的协作式机械设计计算器。',
  'About ReCalc': '关于 ReCalc',
  'What is ReCalc?': 'ReCalc 是什么？',
  'is a mechanical design calculator, focused on ease of collaboration and a quality user interface. It focuses primarily on helping teams in the':
    '是侧重于便捷协作与优质界面的机械设计计算器，主要面向',
  'FIRST Robotics Competition (FRC)': 'FIRST 机器人竞赛（FRC）',
  and: '与',
  'FIRST Tech Challenge (FTC)': 'FIRST 科技挑战赛（FTC）',
  '.': '。',
  'Thanks & Credits': '致谢',
  'My thanks go to many people throughout the FRC community, specifically:':
    '感谢 FRC 社区中的许多人，特别是：',
  ', for': '，感谢其提供的',
  ', for the': '，感谢',
  ', for modifications to the DC motor icon': '，感谢其对 DC 电机图标的修改',
  'WPILib library, documentation, and models': 'WPILib 库、文档与模型',
  'motor dyno data': '电机测功数据',
  'and current limit modeling advice': '以及电流限制建模建议',
  'And of course all the people who found bugs and offered feedback & suggestions.':
    '当然还要感谢所有发现 Bug 并提供反馈与建议的人。',
  'Original DC motor icon created by': '原始 DC 电机图标来自',
  'ic2icon on iconscout': 'iconscout 上的 ic2icon',
  'How accurate are the calculators?': '这些计算器有多准确？',
  'The math behind them is sound "in theory," but of course, everything works in theory. There are lots of variables that go into a robot, and the results of the calculator may not be perfect.':
    '这些计算背后的数学“在理论上”是可靠的，但当然，理论上什么都成立。一台机器人涉及大量变量，计算器的结果未必完美。',
  'If you believe there to be any error in the calculators (major or minor), please feel free to':
    '如果发现计算器中有任何错误（无论大小），欢迎',
  'send a message on CD': '在 Chief Delphi 上发消息',
  'open an issue on GitHub': '在 GitHub 上提 Issue',
  'Source Code': '源代码',
  'The source code for': '如需查看',
  'can be found': '的源代码，请前往',
  'on GitHub': 'GitHub',
  '. Pull requests / issues / suggestions are welcome!':
    '。欢迎提交 Pull Request、Issue 或建议！',
  'Privacy Policy': '隐私政策',
  'Our privacy policy is available': '隐私政策详见',
  here: '此处',
  Disclaimer: '免责声明',
  'This site is not in any way affiliated or endorsed by FIRST, any previous, current, or future employers of the author, or any previous, current, or future teams of the author. The author is not responsible for any errors or omissions in the calculators.':
    '本站与 FIRST、作者过去、现在或未来的任何雇主，以及作者过去、现在或未来的任何队伍均无任何关联，也未获得其认可。作者不对计算器中的任何错误或遗漏负责。',

  // Privacy
  'Privacy Policy for ReCalc.': 'ReCalc 隐私政策。',
  'ReCalc Privacy Policy': 'ReCalc 隐私政策',
  'Last updated: December 5, 2026': '最后更新：2026 年 12 月 5 日',
  'Information We Collect': '我们收集的信息',
  '1. Analytics (self-hosted)': '1. 分析数据（自托管）',
  'We run our own cookieless analytics on Cloudflare. It stores nothing on your device. For each page view we record the page path (never the query string or your calculator inputs), the referring website, UTM campaign tags, approximate location (country, region, and city derived by Cloudflare), browser and operating system names with major versions, device type, screen size, language, color-scheme preference, connection type, time spent and scroll depth, page-load performance, the domains of outbound links you click, and feature usage such as which calculator a copied link belongs to.':
    '我们在 Cloudflare 上运行自己的无 Cookie 分析，不会在你的设备上存储任何内容。每次页面浏览，我们记录页面路径（绝不记录查询字符串或你的计算器输入）、来源网站、UTM 活动标签、大致位置（由 Cloudflare 推断的国家、地区与城市）、浏览器与操作系统名称及主版本号、设备类型、屏幕尺寸、语言、配色方案偏好、连接类型、停留时间与滚动深度、页面加载性能、你点击的外链域名，以及功能使用情况，例如复制的链接属于哪个计算器。',
  'We never store your IP address, your full browser user-agent string, or any persistent identifier. To count unique visitors, we combine your IP address and user agent with a random value that is deleted every day and keep only a one-way hash, so visits cannot be linked across days or traced back to you.':
    '我们绝不存储你的 IP 地址、完整的浏览器 User-Agent 字符串或任何持久标识符。为了统计独立访客，我们会把你的 IP 地址与 User-Agent 同每天都会删除的随机值组合，只保留单向哈希，因此访问记录既无法跨天关联，也无法追溯到你。',
  '2. Error & Crash Reporting (Sentry)': '2. 错误与崩溃报告（Sentry）',
  'We use': '我们使用',
  'to diagnose and fix runtime errors. Sentry may collect error details, stack traces, browser and device information, the URL where the error occurred, and recent user actions ("breadcrumbs"). Sentry may also receive an IP address, which can be automatically truncated and anonymized depending on configuration. We do not intentionally send personally identifiable information (PII) to Sentry.':
    '诊断并修复运行时错误。Sentry 可能收集错误详情、堆栈跟踪、浏览器与设备信息、错误发生的 URL，以及最近的用户操作（“面包屑”）。Sentry 还可能收到 IP 地址，该地址是否会自动截断并匿名化取决于配置。我们不会有意向 Sentry 发送个人可识别信息（PII）。',
  'How We Use This Information': '我们如何使用这些信息',
  'We use anonymized analytics and crash reports solely to understand how people use ReCalc, improve stability and performance, and diagnose bugs. We may share aggregated data with the community for educational purposes. Your individual session data is never shared.':
    '我们仅使用匿名化的分析数据与崩溃报告来了解人们如何使用 ReCalc、改进稳定性与性能并诊断 Bug。出于教学目的，我们可能与社区共享汇总数据；你的个人会话数据绝不会被共享。',
  Cookies: 'Cookie',
  'ReCalc does not set any tracking cookies, and our analytics stores nothing on your device. Sentry may store a lightweight session ID only for error grouping.':
    'ReCalc 不设置任何跟踪 Cookie，我们的分析也不会在你的设备上存储任何内容。Sentry 可能仅为了错误分组而存储一个轻量的会话 ID。',
  Contact: '联系方式',
  'If you need support, you can reach me': '如需帮助，可以通过',
  'on ChiefDelphi': 'ChiefDelphi 联系我',
  'Third-Party Services': '第三方服务',
  '— hosting and analytics infrastructure': '— 托管与分析基础设施',
  '— crash/error diagnostics': '— 崩溃与错误诊断',
  'Changes to This Policy': '政策变更',
  'We may update this privacy policy from time to time. The "Last updated" date will always reflect the most recent version.':
    '我们可能不定期更新本隐私政策。“最后更新”日期始终反映最新版本。',

  // Motors
  'Motor Calculator': '电机计算器',
  Motor: '电机',
  'Compare To': '对比',
  'Add motor to compare': '添加对比电机',
  'Current Limits': '电流限制',
  'Stator Limit': '定子电流限制',
  'Supply Limit': '供电电流限制',
  Voltage: '电压',
  'Stator Voltage': '定子电压',
  'Supply Voltage': '供电电压',
  'Absolute Free Speed': '空载转速绝对值',
  'Relative Free Speed': '空载转速百分比',
  'Geared to Same Speed': '按传动比换算到同速',
  'Current (A)': '电流（A）',
  'Torque (N·m)': '扭矩（N·m）',
  'Efficiency (%)': '效率（%）',
  'Percent of Free Speed (%)': '空载转速百分比（%）',
  'Angular Velocity (RPM)': '角速度（RPM）',
  'Compare FRC motor specifications and performance curves. View stall torque, free speed, efficiency, and power curves for common FRC motors.':
    '对比 FRC 电机的规格与性能曲线，查看常见 FRC 电机的堵转扭矩、空载转速、效率与功率曲线。',

  // Developer error page
  'Dev Error Page': '开发用错误页',
  'Something went terribly wrong while computing gear ratios.':
    '在计算齿轮传动比时发生了严重错误。',
} satisfies Record<string, string>;

export default messages;
