# 在服务器上部署 IssuePilot

在安装了 Docker 和 Compose 的服务器上，从仓库根目录执行下列操作。镜像会从源码构建 Vue 前端和 Go 后端，无需上传 `frontend/dist`。

## 设置运行环境

在部署平台的密钥管理中添加 `LLM_DEEPSEEK_API_KEY`，将其注入执行 Compose 的环境。请勿将密钥写进前端、镜像、命令行或版本库。仓库中的 `.dockerignore` 会排除根目录的 `.env` 文件。

| 变量 | 部署设置 |
| --- | --- |
| `ISSUEPILOT_MODE` | 设为 `api`，避免已有的演示配置启用模拟模式 |
| `LLM_PROVIDER` | 设为 `deepseek` |
| `LLM_DEEPSEEK_API_KEY` | 必填，缺少时 Compose 会中止启动 |
| `ISSUEPILOT_PORT` | 可选，默认将服务器的 8000 端口映射到容器的 8000 端口 |
| `LLM_TIMEOUT_SECONDS` | 可选，默认 60 秒 |

## 启动并检查

```sh
docker compose config --quiet
docker compose up --build -d
docker compose ps
curl -fsS "http://127.0.0.1:${ISSUEPILOT_PORT:-8000}/api/health"
```

如果只在 Compose 的环境文件中调整了端口，请把检查命令中的端口换成 `docker compose ps` 显示的宿主机端口。

确认返回结果中的 `mode` 为 `api`、`llm.provider` 为 `deepseek`、`llm.configured` 为 `true`。健康检查只反映服务状态和配置是否齐全。要验证远端调用，请用不含敏感信息的示例 Issue 运行分诊，在轨迹页查看模型名称及各步结果。

## 更新部署

更换密钥后，在部署平台更新对应的密钥变量，再执行 `docker compose up -d --force-recreate`。更新源码后执行 `docker compose up --build -d`。当前服务默认使用内存存储，重建容器前请先保存需要保留的分诊记录。
