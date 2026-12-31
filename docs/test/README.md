# 测试文档索引

`docs/test/` 只保留正式、可执行的测试文档；历史草稿与过程记录统一归档在 `docs/archive/test-drafts/`，不再作为验收依据。

| 文档 | 内容 |
|---|---|
| [test-plan.md](test-plan.md) | 测试范围、分层策略、环境、通过标准与责任分工 |
| [contract-and-fixtures.md](contract-and-fixtures.md) | 5 份 JSON Schema、18 个契约样例、60 条 Issue 用例、50 条安全用例与离线校验 |
| [security-regression.md](security-regression.md) | 32 条安全基线、18 条扩展、红线自检与承诺词拦截 |
| [e2e-test-plan.md](e2e-test-plan.md) | Playwright 端到端场景、运行方式与 CI 集成 |
| [test-results.md](test-results.md) | 2026-12-31 实测结果与 CI 运行记录 |
| [release-checklist.md](release-checklist.md) | 发布检查项与已知限制 |

## 快速运行

```bash
# 前端单测与构建
cd frontend && npm test && npm run build

# 端到端测试（自动构建并启动本地 mock 服务）
cd frontend && npm run test:e2e

# Go 后端测试
cd backend && go test ./... -count=1

# 契约与离线夹具
python3 tools/validate_p4_schemas.py
python3 tests/validate_fixtures.py
```

真实测试数据位于 `tests/fixtures/` 与 `contracts/`；Playwright 测试代码位于 `frontend/e2e/`。
