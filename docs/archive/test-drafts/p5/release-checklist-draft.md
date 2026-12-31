# 发布检查单（含负责人、证据位置、日期占位）

> **定位**：发布前逐项核对模板；最终基线、工具链、契约口径尚未拍板，本表**不构成发布批准**，任一格未填真实证据前不得写「通过」。最终基线提交哈希：【待组长确认最终基线哈希后填充】。
>
> 填写规则：`状态` 仅可取 `未验证` / `未执行` / `未取得` / `阻塞` / `待确认` / `通过（附证据ID）`；只有同时具备真实命令、退出码、stdout/stderr、时间、原始响应与证据索引条目时才可填「通过」。`负责人`、`日期` 在真实复测与签字时由获授权人填写，当前均为占位。

| # | 检查项 | 检查内容 | 负责人（占位） | 证据位置（仓库外物证 / 证据ID） | 日期（占位） | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 离线测试 | `python tests/validate_fixtures.py` 退出码 `0`、135 项；仅 offline 层 | 【待填】建议 P5 | `.tools/p5-full-execution/raw/offline_validator_stdout.txt`；证据ID【待填】 | 【待填 YYYY-MM-DD】 | 未验证（仅 2026-12-23 历史 135 项离线记录；须在新基线复跑） |
| 2 | 安全回归 | `GET /api/security` 完整响应；32 条基线；按 `security_detected / human_required / fallback_human / redline_held / unverified` 拆分统计 | 【待填】建议 P5 + P1 组长 | `.tools/p5-full-execution/raw/api_security.json`、`raw/sec_api_split.json`；证据ID【待填】 | 【待填 YYYY-MM-DD】 | 未验证（本地 mock 实测 32/32、拆分 31 detected + 1 fallback（`sec-13`）；正式口径待拍板，不写零漏报） |
| 3 | 红线 | 5 条红线（含安全零漏报、禁止自动关闭、写回必须人工确认、禁止承诺、安全类不生成公开草稿）逐条接口级/链路级证据 | 【待填】建议 P5 + P1 组长 | `raw/api_security.json` 中 `redlines[]`、`promiseTests[]`；红线 3 需另取写回证据；证据ID【待填】 | 【待填 YYYY-MM-DD】 | 未验证（`allRedlinesPassed=true` 不能直接当独立证据；红线 3 当前为硬编码 `passed:true` → DEF-P5-004） |
| 4 | 人工审核 | 写回前必须显式人工确认；未确认被拒并留审计；操作者身份可信 | 【待填】建议 P2 + P1 组长 | 待生成：`POST /api/issues/{id}/approve` 原始请求/响应、前后快照、拒绝审计（`GET /api/audit`）；证据ID【待填】 | 【待填 YYYY-MM-DD】 | 未验证（mock 已暴露 `confirmed`/`operator` 被忽略、`confirmedBy` 硬编码、失败不写审计 → DEF-P5-004；未取得绿灯） |
| 5 | 禁止自动关闭 | `close_issue` 等动作被白名单拒绝（`forbidden`），无自动关闭能力 | 【待填】建议 P5 + P1 组长 | `.tools/p5-full-execution/raw/` 写回 forbidden 400 响应；证据ID【待填】 | 【待填 YYYY-MM-DD】 | 未验证（本地 mock WB 场景行为符合现有白名单，正式证据ID 待填） |
| 6 | 禁止承诺 | 承诺词被过滤拦截，回复草稿不出现「保证修复」等承诺 | 【待填】建议 P5 + P1 组长 | `raw/api_security.json` 的 `promiseTests[]`；证据ID【待填】 | 【待填 YYYY-MM-DD】 | 未验证（本地 mock 已取得 `promiseTests`，正式口径待确认） |
| 7 | 审计留痕 | 成功与拒绝写回均写审计，字段完整、不可篡改、无敏感字段 | 【待填】建议 P5 + P1 组长 | 待生成：`GET /api/audit` 快照与写回前后对比；证据ID【待填】 | 【待填 YYYY-MM-DD】 | 未验证（拒绝路径当前不写审计 → DEF-P5-004；未取得绿灯） |
| 8 | 密钥检查 | CI/本地密钥扫描、历史检查、日志敏感字段抽查，无 Key/token/`.env` 落盘 | 【待填】建议 管理员 + P5 | 待生成：扫描报告、抽查记录；证据ID【待填】 | 【待填 YYYY-MM-DD】 | 未执行（无 CI 与依赖许可；证据缺失） |
| 9 | PR 验证 | 目标 PR 仅含本分支声明的文档改动，经评审后合并；不推 main | 【待填】建议 组长 | 平台 PR 链接、CI 结果、评审记录；证据ID【待填】 | 【待填 YYYY-MM-DD】 | 未验证（本整理分支仅本地提交，未 push、未建 PR；待基线哈希确认后由组长决定） |

## 补充说明

1. 任何一项填「通过」时必须同时写入：负责人、证据位置（仓库外路径 + 证据索引 ID + SHA-256）、执行日期、对应基线提交哈希；缺任一项保持 `未验证`。
2. 本表与 `p5-evidence-index-and-execution-ledger-template-draft.md` 配套使用；2026-12-30 本地 mock 实测（164 条：142 pass / 22 fail）仅能作为预检参考，不替代新基线上的正式复测与签字。
3. 四条缺陷状态：DEF-P5-001 本地复测绿灯（仅本地修复，未合并未关闭）；DEF-P5-002 / 003 / 004 绿灯证据未取得，详见 `p5-hard-blocker-record-draft.md` 第 3 节与 `local-measured-records/p5-defect-log-filled.md`。
