/**
 * Shared interface copy: page names, buttons, generic labels, validation
 * hints, and the strings used by the document chrome.
 *
 * Keys are the English source sentences (also used as the English catalog);
 * values are Simplified Chinese. Several feature fragments may legitimately
 * repeat a sentence; identical duplicates are merged, conflicting ones are
 * rejected by `messages.test.ts`.
 */
const messages = {
  Home: '首页',
  Calculators: '计算器',
  Information: '信息',
  Shortcuts: '快捷链接',
  'Belt Calculator': '同步带计算器',
  'Chain Calculator': '链传动计算器',
  'Gears Calculator': '齿轮计算器',
  'Linear Mechanism': '直线机构',
  'Linear Mechanism Calculator': '直线机构计算器',
  'Flywheel Calculator': '飞轮计算器',
  'Arm Calculator': '机械臂计算器',
  'Intake Calculator': '进料机构计算器',
  'Ratio Finder': '传动比搜索',
  'Ratio Calculator': '传动比计算器',
  Motors: '电机',
  About: '关于',
  'Copy Link': '复制链接',
  'Copied!': '已复制',
  Import: '导入',
  Suggested: '推荐',
  Close: '关闭',
  Loading: '加载中',
  'Toggle Sidebar': '切换侧边栏',
  Sidebar: '侧边栏',
  'Displays the mobile sidebar.': '移动端侧边栏。',
  'Switch to dark mode': '切换到深色模式',
  'Switch to light mode': '切换到浅色模式',
  'Switch to English': '切换到英文',
  'Switch to Chinese': '切换到中文',
  Warning: '警告',
  'These calculators are provided as reference': '这些计算器仅供',
  only: '参考',
  '. These should not be taken as the holy truth of the universe - they are estimates created in order to guide you to the best solution. I cannot guarantee the math is perfectly accurate in all scenarios.':
    '。它们并非宇宙真理——这些估算只是为了帮助你找到最佳方案。我无法保证在所有情况下计算都完全准确。',
  'Unexpected Error': '意外错误',
  'An unexpected error occurred.': '发生了意外错误。',
  '404 Not Found': '404 未找到页面',
  'Error {{status}}': '错误 {{status}}',
  'The requested page could not be found.': '找不到请求的页面。',
  'Error:': '错误：',
  'Message:': '消息：',
  'Stack:': '堆栈：',
  'Please consider reporting this on': '请考虑在',
  or: '或',
  'and include the error details using the button below.':
    '反馈，并附上下方按钮复制的错误详情。',
  'Hide stack trace': '隐藏堆栈跟踪',
  'Show stack trace': '显示堆栈跟踪',
  'Go home': '返回首页',
  'Copy error details': '复制错误详情',
} satisfies Record<string, string>;

export default messages;
