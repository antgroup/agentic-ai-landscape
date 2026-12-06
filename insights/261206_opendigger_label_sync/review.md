# OpenDigger 标签同步审核清单

状态：2026-12-06 经 Xiaoya 审核通过，Substrate 明确采用整个 `agent-substrate` 组织范围。已提交上游 [PR #1817](https://github.com/X-lab2017/open-digger/pull/1817)，等待合并；未部署网站、未上传 logo，也未回复 issue #32。

提交：`1e836a2ababed384f67f1d180407d86ec647a276`，分支 `xiaoya-yaya:codex/agentic-ai-label-followups`。实际变更 11 个 YAML 文件，52 行新增、1 行删除。最新上游独立临时 checkout 内完成，原 OpenDigger 工作区未改动。标签解析测试 5 项通过，五项项目分类与根标签解析、父级引用和基金会聚合检查通过，`git diff --check` 通过。

核查日期：2026-12-06。上游 `X-lab2017/open-digger` 的 `master` 树 SHA：`d4430271a33da148676a0119d4c2c41e85dd3c40`。递归目录树完整，未截断。已检索现有实体目录及相关分类文件；以下四个拟新增标签未找到现有对应文件或仓库引用。正式应用前重新确认上游状态。

## 审核总表

| 项目 | 上游现状 | 拟议变更 | Agentic AI 分类 | 本站状态 |
| --- | --- | --- | --- | --- |
| Model Context Protocol | `companies/anthropic/modelcontextprotocol.yml` 已有，AAIF 已引用；技术分类仍引用 `mcp_servers` | 复用协议标签，替换技术分类中的 Servers 引用；保留 Servers 实体文件 | Protocols & interoperability | 已作本地映射修正，未发布 |
| Agent Substrate | 未找到项目标签 | 新增 `companies/google/agent_substrate.yml`，Google 父级及 CNCF 父级增加引用；技术分类增加项目，保留 Agent Sandbox | Development sandboxes | 已用本地临时定义替换展示项，未发布 |
| OpenMausBot | 未找到独立标签 | 新增 `projects/openmausbot.yml`，引用单仓库 | Personal AI assistants | 待新增到图上 |
| Plannotator | 未找到独立标签 | 新增 `projects/plannotator.yml`，引用单仓库 | Coding workflows & harnesses | 待新增到图上 |
| Anthropic Sandbox Runtime | Anthropic 父级已覆盖 `anthropics` 组织，但没有此项目的独立标签或技术分类引用 | 新增 `companies/anthropic/sandbox_runtime.yml`，更新 Anthropic 父级并增加技术分类引用 | Development sandboxes | 待新增到图上；来自仓库 issue #32 |

预计新增 4 个项目标签、修改 4 个技术分类文件及 3 个公司／基金会父级文件。不存在 `projects/index.yml`，两个个人项目直接使用顶层项目文件，不另造一个父级索引。

## 需要确认的范围

### 1. Agent Substrate 按组织还是核心仓库统计

建议沿用 MCP 等独立项目组织的建模方式：主标签放在 Google 下表达发起来源，用 `orgs: agent-substrate` 覆盖项目组织，再从 CNCF 引用；Google 官方已明确宣布捐赠。

已确认采用组织级统计，保留以下两种范围的说明供后续核对：

- **建议方案：组织级。** `agent-substrate`，org ID `280516639`。将覆盖该组织当前和后续仓库，不只核心 runtime。
- **较窄方案：单仓库。** `agent-substrate/substrate`，repo ID `1238047523`。与本站当前临时展示的指标口径一致。

本站当前曲线来自核心仓库；若采用组织级标签，后续切换到上游项目聚合指标时，数值可能不同，不能将两种范围无说明地拼接成一条历史曲线。仓库提交日期仍可指向核心仓库，并在页面保留明确仓库链接。

### 2. Agent Sandbox 在上游保留

`kubernetes-sigs/agent-sandbox` 和 `agent-substrate/substrate` 是不同项目，Substrate 不是前者改名。本站的选项目录可以替换展示项，但上游标签库应保留已有 `:foundations/linux_foundation/cncf/agent_sandbox` 及其 Development sandboxes 引用，并新增 Substrate。不迁移 repo ID，不继承旧指标。

### 3. MCP 保持既有组织级范围

既有 `:companies/anthropic/modelcontextprotocol` 使用 `orgs: modelcontextprotocol`（org ID `182288589`）。这次只修正技术分类引用，不将其缩成规范单仓库。

`modelcontextprotocol/modelcontextprotocol`（repo ID `862570523`）是本站详情页展示提交日期时选用的代表仓库，不等于整个 MCP 标签的统计范围。AAIF 父级已经正确引用该协议标签，无须重复增加。`mcp_servers.yml` 仍应保留，其他分析可能需要单独统计示例服务器集合。

## 项目依据与仓库身份

| 项目 | 当前 canonical repo | repo ID | owner 类型 | 标签范围建议 |
| --- | --- | --- | --- | --- |
| OpenMausBot | `milind-soni/OpenMausBot` | `1331261687` | User，ID `46266943` | repo |
| Plannotator | `backnotprop/plannotator` | `1123956658` | User，ID `7244317` | repo |
| Anthropic Sandbox Runtime | `anthropics/sandbox-runtime` | `1079560616` | Organization，ID `76263028` | repo，放在既有 Anthropic 公司下 |
| Agent Substrate | `agent-substrate/substrate` | `1238047523` | Organization，ID `280516639` | org，用户已确认；不是只收核心仓库 |
| MCP 规范仓库 | `modelcontextprotocol/modelcontextprotocol` | `862570523` | Organization，ID `182288589` | 不改既有 org 级标签 |

四个新增候选的核心仓库均为公开、非 fork、未归档仓库，GitHub API 识别许可证为 Apache-2.0。没有为个人项目猜测公司归属或国家；本次也不增加国家标签。

### OpenMausBot

独立个人项目，以聊天联系人式界面组织本地 Claude / Codex agents，并提供虚拟计算机和应用连接，适合放在个人 AI 助手，而非仅因支持多个 agents 就归入多智能体框架。README 明确声明不隶属 xAI、Meta、OpenAI 或 Manus，不按这些品牌创建公司引用。

9–11 月 OpenRank：30.76 → 69.61 → 159.10；参与账号：143 → 249 → 525。2026-12-05 发布 v0.1.196、v0.1.197；2026-12-06 仍发布 v0.1.198。活跃度支持优先补充，但不是项目归属证据。

来源：[仓库与 README](https://github.com/milind-soni/OpenMausBot)、[发布记录](https://github.com/milind-soni/OpenMausBot/releases)、[OpenRank](https://oss.open-digger.cn/github/milind-soni/OpenMausBot/openrank.json)、[参与账号](https://oss.open-digger.cn/github/milind-soni/OpenMausBot/participants.json)。

### Plannotator

面向多种 coding agent 的本地审阅工作区，帮助使用者审核计划和代码、标注文件并将反馈发送回 agent。主要是人工审阅与反馈工作流，不是另一个代码生成 agent。先归入 Coding workflows & harnesses，不同时添加多个相邻分类。

9–11 月 OpenRank：13.36 → 26.72 → 49.06；参与账号：58 → 105 → 153。当前仓库 owner 是个人账号，不因兼容 Claude Code、Codex 等产品就挂到相应公司下。

来源：[仓库与 README](https://github.com/backnotprop/plannotator)、[OpenRank](https://oss.open-digger.cn/github/backnotprop/plannotator/openrank.json)、[参与账号](https://oss.open-digger.cn/github/backnotprop/plannotator/participants.json)。

### Anthropic Sandbox Runtime

提供进程级文件系统、网络和 Unix socket 限制，macOS 使用 sandbox-exec、Linux 使用 bubblewrap，并支持本地 MCP servers 和任意命令。它属于开发执行隔离工具；没有容器或虚拟机并不影响其归入现有 Development sandboxes 类别。

旧地址 `anthropic-experimental/sandbox-runtime` 目前重定向到 `anthropics/sandbox-runtime`。必须使用当前名称和稳定 repo ID，不能为两个地址各建一个项目。Anthropic 组织层面的覆盖不能代替此项目在 Agentic AI 技术分类中的独立引用。

来源：[仓库 issue #32](https://github.com/antgroup/agentic-ai-landscape/issues/32)、[当前仓库](https://github.com/anthropics/sandbox-runtime)。截至本轮核查，issue 没有评论；本轮没有代用户回复。

### Agent Substrate

Google 发起并捐赠给 CNCF 的 agent 执行运行时。项目为隔离、有状态的工作负载提供调度和快照恢复；官方 README 列出 kagent 和 Agent Executor 的使用关系。这些是描述和分类依据，不把 kagent 的仓库加进 Substrate 标签，也不因这次补充给 kagent 新建重复标签。

来源：[CNCF 项目页](https://www.cncf.io/projects/agent-substrate/)、[Google 捐赠公告](https://opensource.googleblog.com/2026/11/sandboxing-untrusted-ai-agents-at-scale.html)、[项目仓库](https://github.com/agent-substrate/substrate)。

## 拟新增 YAML（审核草案，尚未应用）

### `labeled_data/projects/openmausbot.yml`

```yaml
name: OpenMausBot
description: Local-first personal AI assistant that brings coding agents, virtual computers and connected apps into a chat interface.
description_zh: 本地优先的个人 AI 助手，在聊天界面中整合编码智能体、虚拟计算机和应用连接。
type: Project
data:
  platforms:
    - name: GitHub
      type: Code Hosting
      repos:
        - name: milind-soni/OpenMausBot
          id: 1331261687
```

### `labeled_data/projects/plannotator.yml`

```yaml
name: Plannotator
description: Local review workspace for annotating plans and code and sending human feedback to AI coding agents.
description_zh: 面向 AI 编码智能体的本地审阅工作区，用于审核计划和代码、进行标注并回传人工反馈。
type: Project
data:
  platforms:
    - name: GitHub
      type: Code Hosting
      repos:
        - name: backnotprop/plannotator
          id: 1123956658
```

### `labeled_data/companies/anthropic/sandbox_runtime.yml`

```yaml
name: Anthropic Sandbox Runtime
description: OS-level sandboxing library and CLI that restricts filesystem and network access for agents, MCP servers and other processes.
description_zh: 通过操作系统级隔离限制智能体、MCP 服务器及其他进程访问文件系统和网络的库与命令行工具。
type: Project
data:
  platforms:
    - name: GitHub
      type: Code Hosting
      repos:
        - name: anthropics/sandbox-runtime
          id: 1079560616
```

Anthropic 现有项目子标签也使用 `type: Project`，不引入新的实体类型。

### `labeled_data/companies/google/agent_substrate.yml`（组织级建议方案）

```yaml
name: Agent Substrate
description: Kubernetes-based runtime for isolated, stateful agents, originally developed by Google and donated to CNCF.
description_zh: 基于 Kubernetes 运行隔离、有状态智能体的运行时，由 Google 发起并捐赠给 CNCF。
type: Project
data:
  platforms:
    - name: GitHub
      type: Code Hosting
      orgs:
        - name: agent-substrate
          id: 280516639
```

若选择单仓库范围，只将 `orgs` 段替换为 `repos` 下的 `agent-substrate/substrate` / `1238047523`，不同时把两种范围重复列入。

## 父级与技术分类修改清单

| 文件（相对 `labeled_data/`） | 变更 |
| --- | --- |
| `companies/anthropic/index.yml` | `data.labels` 增加相对引用 `sandbox_runtime` |
| `companies/google/index.yml` | `data.labels` 增加相对引用 `agent_substrate` |
| `foundations/linux_foundation/cncf/index.yml` | 增加绝对引用 `:companies/google/agent_substrate`；保留既有 `agent_sandbox` |
| `technology/agentic_ai/agent_infra/protocols_and_interoperability.yml` | `:companies/anthropic/mcp_servers` 换为 `:companies/anthropic/modelcontextprotocol` |
| `technology/agentic_ai/agent_infra/personal_ai_assistants.yml` | 增加 `:projects/openmausbot` |
| `technology/agentic_ai/agent_infra/coding_workflows_and_harnesses.yml` | 增加 `:projects/plannotator` |
| `technology/agentic_ai/agent_infra/development_sandboxes.yml` | 增加 `:companies/anthropic/sandbox_runtime`、`:companies/google/agent_substrate`，保留原有 Agent Sandbox |

## 执行与后续同步

以下第 1–3 项已完成；第 4–5 项等待上游合并、数据发布及后续网站更新授权。

1. 在 OpenDigger 仓库刷新上游并保留已有工作；按批准的范围编辑四个叶子标签和七个引用文件。
2. 检查 YAML 解析、父级引用、Agentic AI 标签可解析性、稳定 repo / org ID 和重复覆盖；运行仓库 label tests、`git diff --check`。
3. 将本地 diff 交付检查后，按用户授权推到 fork 并创建一份上游 PR。PR 中说明 MCP 为分类修正，其余为新增项目，Agent Sandbox 未被删除。
4. 上游合并并确认标签数据可获取后，本站切换到正式路径；Substrate 从临时 `foundations/.../agent_substrate` 转到 `companies/google/agent_substrate`，移除相应本地补丁。MCP 本地分类补丁也在上游引用生效后移除。
5. OpenMausBot、Plannotator 和 Anthropic Sandbox Runtime 上图；用具体项目名核对弹窗、logo、分类和指标。先本地预览，得到部署批准再发布；issue #32 的回复另等用户授权。
