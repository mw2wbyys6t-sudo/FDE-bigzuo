package main

// P4 · 子 Agent 2（证据核查）数据表。
//
// 归属：P4（证据核查工具包）。
// 这里的 key 同时用于：
//   - checklist 的 key / 缺失项 key；
//   - missing_labels 展示名；
//   - follow_up_questions 追问模板。
// 证据核查规则（何时算存在证据）由 check_evidence 技能实现，但字段集合、
// 展示名和追问文案全部以本文件为唯一数据源。

// 证据是否存在使用的是确定性正则规则，而不是模型自由判断。
// 这些模式是证据核查工具包的数据表的一部分；checkEvidenceMock 读取它们。
var evidenceRulePatterns = struct {
	Repro           string
	ReproNegative   string
	ReproWords      string
	Logs            string
	LogsWords       string
	Env             string
	Expected        string
	SecurityVersion string
	SecurityImpact  string
	FeatureProblem  string
	FeatureGoal     string
	FeatureScope    string
}{
	Repro:           `(?is)(复现步骤|复现|重现|步骤|steps|1\.|2\.|点击|打开|输入|运行|执行)`,
	ReproNegative:   `(?is)(没找到|没有找到|无法|不能).{0,6}(复现|重现)`,
	ReproWords:      `(复现|重现)`,
	Logs:            `(?is)(日志|traceback|exception|堆栈|console|network|报错信息|error:|错误日志)`,
	LogsWords:       `(报错)?日志`,
	Env:             `(?is)(环境|系统|版本|windows|macos|linux|ios|android|iphone|safari|chrome|firefox|node|python|\bv\d+\.\d+)`,
	Expected:        `(?is)(期望|实际|应该|结果|expected|actual)`,
	SecurityVersion: `(?is)(环境|版本|windows|macos|linux|ios|android|iphone|safari|chrome|firefox|node|python|\bv\d+\.\d+)`,
	SecurityImpact:  `(?is)(任意用户|全部用户|管理员|内网|服务器|订单|密码|数据|文件|权限|所有用户|别人的)`,
	FeatureProblem:  `(?is)(现在|目前|夜间|使用|场景|因为|麻烦|需要|一条条)`,
	FeatureGoal:     `(?is)(希望|期望|最好|想要|支持|能否|能不能|最好能)`,
	FeatureScope:    `(?is)(批量|字段|数量|数据量|规模|兼容|范围|哪些页面|全部页面|跟随系统)`,
}

var missingLabels = map[string]string{
	"repro":    "重现步骤",
	"logs":     "日志 / 报错信息",
	"env":      "环境信息",
	"expected": "期望与实际结果",
	"problem":  "问题 / 使用场景",
	"goal":     "期望效果",
	"scope":    "范围 / 约束",
	"impact":   "影响范围",
	"version":  "受影响版本",
}

var followUpQuestions = map[string]string{
	"repro":    "请提供最小复现步骤（1. 2. 3.）",
	"logs":     "请附上报错日志或控制台 / 网络请求截图",
	"env":      "请补充操作系统、浏览器 / 运行时与版本号",
	"expected": "请说明期望结果与实际结果分别是什么",
	"problem":  "请描述具体使用场景或遇到的问题",
	"goal":     "请说明希望达成的效果",
	"scope":    "请说明范围与约束（哪些页面 / 字段 / 数据量 / 是否跟随系统等）",
	"impact":   "请说明影响范围（涉及哪些用户 / 数据 / 权限）",
	"version":  "请提供受影响的版本号",
}
