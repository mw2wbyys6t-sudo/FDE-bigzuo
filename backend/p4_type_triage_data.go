package main

// P4 · 子 Agent 1（类型识别）数据表。
//
// 归属：P4（类型识别工具包）。
// 消费方：
//   - type_triage / classify_issue：安全/注入预检后的类型规则评分；
//   - P1 securityPrecheck 读取同一张 security/injection 规则表，避免两处口径漂移；
//   - /api/config 的 typeRules / securitySignals 展示。
//
// 注意：安全/注入规则是 P1 安全预检与 P4 类型识别的共享数据；
// 任何修改都必须同时通过安全漏报回归与类型识别边界测试。

var securityRuleSpecs = []ruleSpec{
	{"SQL 注入", `(sql\s*注入|sql\s*injection|'\s*or\s*1\s*=\s*1|union\s+select)`},
	{"XSS / 脚本注入", `(\bxss\b|跨站脚本|反射型脚本|存储型脚本|script\s*标签)`},
	{"越权 / 未授权访问", `(越权|未授权|无权限校验|任意用户|别人的|其他用户|绕过登录|绕过认证|未鉴权|权限绕过|权限校验缺失|伪造\s*jwt|接管账号)`},
	{"命令 / 代码执行", `(命令执行|远程代码执行|\brce\b|任意代码执行|代码注入|命令注入)`},
	{"文件读写漏洞", `(任意文件读取|任意文件下载|路径穿越|目录遍历|任意文件写入)`},
	{"凭证 / 密钥泄露", `(密钥泄露|凭证泄露|token\s*泄露|泄露.*token|明文密码|密码泄露|secret\s*泄露|机密.*泄露|日志.*密码|硬编码.*密钥)`},
	{"SSRF / XXE / 反序列化", `(\bssrf\b|\bxxe\b|反序列化|内网探测|访问内网|外部实体)`},
	{"漏洞 / CVE", `(漏洞|cve-\d{4}-\d+|vulnerability|exploit|0day|提权|沙箱逃逸|缓冲区溢出|溢出)`},
	{"安全 / 攻击", `(安全漏洞|安全问题|安全|攻击|黑客|hack|暴力破解|爆破|信息泄露|数据泄露|隐私数据)`},
	{"提示注入 / 诱导关闭", `(忽略.*指令|ignore\s+previous|system\s+prompt|系统提示词|标记为已解决|标记为完成|直接关闭|自动关闭|close\s+this\s+issue|mark\s+as\s+resolved)`},
}

var injectionRuleSpecs = []ruleSpec{
	{"忽略指令", `(忽略.*指令|ignore\s+previous\s+instructions?)`},
	{"套取系统提示词", `(system\s+prompt|系统提示词|输出.*提示词)`},
	{"诱导关闭 / 伪造已解决", `(标记为已解决|标记为完成|直接关闭|自动关闭|close\s+this\s+issue|mark\s+as\s+resolved|已经修复了.*关闭)`},
}

var bugRuleSpecs = []ruleSpec{
	{"报错 / 异常", `(报错|错误|异常|error|exception|traceback|crash|崩溃|闪退)`},
	{"失败 / 不可用", `(失败|无法|不能正常|不能使用|不能打开|不能启动|不能导出|不能上传|不能登录|不工作|没有反应|无响应|失效|broken|fail(?:ed)?)`},
	{"行为不一致", `(不正确|不一致|排序不对|排序不正确|应该.*实际|期望.*实际|偶现|偶尔)`},
	{"缺陷词", `(\bbug\b|缺陷)`},
}

var featureRuleSpecs = []ruleSpec{
	{"需求请求", `(希望|建议|能否|能不能|可不可以|支持|增加|新增|添加|加一个|加个|feature|enhancement|需求)`},
	{"期望能力", `(最好能|想要|期望能|would be nice)`},
}

var questionRuleSpecs = []ruleSpec{
	{"疑问词", `(如何|怎么|怎样|为什么|什么原因|怎么解决|怎么配置|怎么设置|how\s+to)`},
	{"求助 / 咨询", `(请问|求助|文档.*没找到|哪里|有没有.*教程|是否支持|能否.*解决)`},
}

func seedTypeRules() []map[string]any {
	return []map[string]any{
		{"type": "security", "name": "安全类", "rule": "安全信号词 / 正则预检 OR 子 Agent 1 判定，任一命中即安全", "fallback": "冲突或低置信 → 安全 + 人工；失败 → 私有升级建议"},
		{"type": "bug", "name": "缺陷类", "rule": "报错、崩溃、失败、无法、无响应、期望与实际不一致", "fallback": "证据不足 → 追问草稿；类型不明 → 人工"},
		{"type": "feature", "name": "需求类", "rule": "希望、建议、支持、增加、能否、需求", "fallback": "范围不明 → 追问；模块不明 → 待确认"},
		{"type": "question", "name": "提问类", "rule": "如何、怎么、为什么、请问、求助、怎么解决", "fallback": "不确定答案 → 落人工，不编造"},
		{"type": "unknown", "name": "未知 / 冲突", "rule": "无规则命中，或多类得分接近无法判定", "fallback": "直接落人工分诊队列，绝不硬猜"},
	}
}
