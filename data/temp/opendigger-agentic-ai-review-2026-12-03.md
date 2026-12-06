# OpenDigger 与 Agentic AI Landscape 对照

核对日期 2026-12-03。OpenDigger 标签基线为 [ef550a4](https://github.com/X-lab2017/open-digger/tree/ef550a4e4ef236e5e588aa8878814dc79917b23d/labeled_data/technology/agentic_ai)，Landscape 主表基线为 Git blob `681604011cda10506a66419e03d36261dd0e909e`。

## 项目覆盖

- Landscape 主表 279 个仓库。正式入选的 145 个（86 Agent Infra、59 Model Infra）全部被上游标签覆盖，其中 123 个有明确的仓库 ID，另 22 个由组织标签覆盖，并用 GitHub API 核对了组织 ID。
- 剩余 134 个项目里，12 个已被上游覆盖，122 个未覆盖（99 个 `omit`、23 个 `remove`）。
- 上游另外明列了 86 个不在本地主表的仓库 ID，包括 Mistral Vibe、AWS CLI Agent Orchestrator 和 Open-AutoGLM，也包括 Airflow 站点、Label Studio SDK 等项目配套仓库。这个数未展开组织标签覆盖的其他仓库。
- 正式入选项目有两处分类差异。建议沿用上游的 Warp → Agentic coding 和 DeepSeek Harness → Coding workflows & harnesses。

## 第一批上游补录候选

这五个项目在本地主表均为 `omit`。配套补丁供审阅，基于上述 OpenDigger 版本。

| 项目 | 建议上游分类 | 标签处理 |
|---|---|---|
| [OpenShell](https://github.com/ai-openshell/openshell) | Agent Infra / Development sandboxes | 新建 NVIDIA 项目标签，以仓库 ID `1166129534` 对应现名，并由 CNCF 父标签引用。其用途是受策略约束的隔离运行环境。[CNCF 公告](https://www.cncf.io/blog/2026/11/10/welcoming-openshell-to-the-cncf-open-governance-to-secure-agentic-ai/) |
| [OpenSpec](https://github.com/Fission-AI/OpenSpec) | Agent Infra / Coding workflows & harnesses | 复用 `:projects/openspec`，覆盖面向编码 Agent 的规格驱动流程。 |
| [Context7](https://github.com/upstash/context7) | Agent Infra / Memory, knowledge & context | 复用 `:companies/upstash/context7`，覆盖供 Agent 获取的实时文档上下文。 |
| [Claude Mem](https://github.com/thedotmack/claude-mem) | Agent Infra / Memory, knowledge & context | 复用 `:projects/claude_mem`，覆盖跨会话记忆。 |
| [OpenAI Agents SDK for Python](https://github.com/openai/openai-agents-python) | Agent Infra / Code-first frameworks | 复用 `:companies/openai/openai_agents_python`，覆盖以代码定义 Agent、工具和交接的运行框架。 |

另可评估 [AgentScope](https://github.com/agentscope-ai/agentscope)（Code-first frameworks）、[Coze Loop](https://github.com/coze-dev/coze-loop)（Observability & evaluation）、[Agent Lightning](https://github.com/microsoft/agent-lightning)（Post-Train · RL & environments）。已标 `remove` 的 [Mooncake](https://github.com/kvcache-ai/Mooncake) 可在复核历史移除理由后考虑放回 Serving · Inference。上游已有 `:universities/thu/kvcache/mooncake` 实体标签。

## 11 月 OpenRank

公开指标通过 [OpenDigger 仓库索引](https://oss.open-digger.cn/repo_list.csv)按 GitHub 仓库 ID 匹配仓库名，逐个读取 `openrank.json`。索引匹配 278/279 个 ID，解析出 7 个名称变化。11 月分数覆盖 269/279，正式入选项目覆盖 141/145。

四个没有公开 11 月值的入选仓库是 Daytona、Flowise、DeepSeek Harness 和 ZCode。DeepSeek Harness 的 9 月 `0.35` 保留在趋势中。缺失月份保留为空值。Stars、贡献者和参与者仍保留原 CSV 快照口径。
