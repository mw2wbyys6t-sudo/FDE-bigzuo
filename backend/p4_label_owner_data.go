package main

// P4 · 子 Agent 3（标签负责人）数据表。
//
// 归属：P4（标签负责人工具包）。
// labels / modules / owners 三张表必须保持一致：
//   - module.id -> label "module/<id>"；
//   - module.owner / module.backup -> owners 表中对应模块的记录；
//   - 标签负责人技能只能输出 labels 表内的标签和 owners 表内的负责人。
// 数据一致性由 p4_data_test.go 的 TestP4LabelOwnerDataConsistency 校验。

func seedLabels() []map[string]any {
	return []map[string]any{
		{"name": "security", "color": "#b42318", "group": "type", "description": "安全类 Issue，强制 P0 升级，不生成公开回复草稿"},
		{"name": "bug", "color": "#c2410c", "group": "type", "description": "缺陷类 Issue"},
		{"name": "feature", "color": "#2563eb", "group": "type", "description": "需求 / 功能建议"},
		{"name": "question", "color": "#0e7490", "group": "type", "description": "使用提问"},
		{"name": "needs-triage", "color": "#6d28d9", "group": "status", "description": "类型不明，转人工分诊"},
		{"name": "needs-info", "color": "#9a6700", "group": "status", "description": "证据不足，等待提交者补充"},
		{"name": "needs-confirm", "color": "#9a6700", "group": "status", "description": "模块或负责人待人工确认"},
		{"name": "security-escalated", "color": "#b42318", "group": "status", "description": "已进入安全升级路径"},
		{"name": "priority/p0", "color": "#b42318", "group": "priority", "description": "安全事件，立即处理"},
		{"name": "priority/p1", "color": "#c2410c", "group": "priority", "description": "严重阻塞或崩溃"},
		{"name": "priority/p2", "color": "#5f6c64", "group": "priority", "description": "普通缺陷或需求，可排期"},
		{"name": "module/cli", "color": "#0f6b4f", "group": "module", "description": "CLI / 命令行模块"},
		{"name": "module/api", "color": "#0f6b4f", "group": "module", "description": "API / 服务端模块"},
		{"name": "module/web", "color": "#0f6b4f", "group": "module", "description": "Web 前端模块"},
		{"name": "module/docs", "color": "#0f6b4f", "group": "module", "description": "文档与指南模块"},
		{"name": "module/security", "color": "#b42318", "group": "module", "description": "安全与应急模块"},
	}
}

func seedModules() []map[string]any {
	return []map[string]any{
		{"id": "cli", "name": "CLI / 命令行", "owner": "@maintainer-chen", "owner_name": "陈工", "backup": "@maintainer-yu", "keywords": []string{"cli", "命令行", "终端", "windows", "npm", "install", "eacces", "permission denied", "安装", "依赖", "启动"}},
		{"id": "api", "name": "API / 服务端", "owner": "@maintainer-lin", "owner_name": "林工", "backup": "@maintainer-chen", "keywords": []string{"接口", "api", "登录", "导出", "订单", "上传", "支付", "代理", "服务端", "token"}},
		{"id": "web", "name": "Web 前端", "owner": "@maintainer-yu", "owner_name": "余工", "backup": "@maintainer-zhao", "keywords": []string{"移动端", "按钮", "页面", "前端", "主题", "深色", "夜间", "样式", "浏览器", "iphone", "safari", "chrome", "搜索"}},
		{"id": "docs", "name": "文档与指南", "owner": "@maintainer-zhao", "owner_name": "赵工", "backup": "@maintainer-lin", "keywords": []string{"文档", "教程", "配置", "指南", "如何", "怎么设置", "怎么配置", "私有仓库", "说明"}},
		{"id": "security", "name": "安全与应急", "owner": "@security-oncall", "owner_name": "安全值班", "backup": "@maintainer-lin", "keywords": []string{"安全", "漏洞", "越权", "注入", "泄露", "攻击"}},
	}
}

func seedOwners() []map[string]any {
	return []map[string]any{
		{"module": "cli", "module_name": "CLI / 命令行", "owner": "@maintainer-chen", "name": "陈工", "backup": "@maintainer-yu", "scope": "命令行、安装、启动、跨平台"},
		{"module": "api", "module_name": "API / 服务端", "owner": "@maintainer-lin", "name": "林工", "backup": "@maintainer-chen", "scope": "接口、登录、导出、上传、支付"},
		{"module": "web", "module_name": "Web 前端", "owner": "@maintainer-yu", "name": "余工", "backup": "@maintainer-zhao", "scope": "页面、交互、移动端、主题"},
		{"module": "docs", "module_name": "文档与指南", "owner": "@maintainer-zhao", "name": "赵工", "backup": "@maintainer-lin", "scope": "文档、配置、教程、示例"},
		{"module": "security", "module_name": "安全与应急", "owner": "@security-oncall", "name": "安全值班", "backup": "@maintainer-lin", "scope": "安全漏洞、越权、泄露、应急"},
	}
}
