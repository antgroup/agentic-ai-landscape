# Agentic AI Landscape 展示复核 | 2026-12-04

复核范围是 294 个去重的 [OpenDigger Agentic AI 标签项目](https://github.com/X-lab2017/open-digger/tree/master/labeled_data/technology/agentic_ai)。本地全景图展示 **262 个**，暂退 **32 个**；项目仍留在上游标签里。按主分类统计：Model Infrastructure 95、Agent Application 75、Agent Framework 38、Agent Runtime Infra 54。

## 数据口径

- 看 2026 年 9–11 月的 OpenRank 和参与人数。优先用 [OpenShare 项目榜](https://open-share.com/insight/open-leaderboard?scope=Agentic%20AI&unit=Project&timeType=month&time=2026-11) 及 OpenDigger 项目序列。项目级数据不可用时，才参考可明确匹配的 GitHub 代表仓库，不把仓库值当项目汇总。9 月未取到项目榜文件，以序列补查。
- 三个月各有 284、287、287 个项目拿到成对指标。缺值不填零；同月两个字段都低于 20、且至少两个月可验证，是人工复核线，不是自动下架线。
- GitHub 仓库创建时间仅用于找发布日期证据，不等同于开源日期。低活跃之外还看是否维护、是否有同类代表，以及能否说明图上的技术分工。
- 例外：保留 DeepSeek Harness（2026 年公开、插件式 harness）、Open-AutoGLM（手机端 Agent）、MLC LLM（端侧编译和多后端部署）、Unitree RL Lab（Isaac Lab 路线）。这些位置不能直接用规模更大的通用项目替代。
- 表内数值依次为 OpenRank / 当月参与人数，`缺`表示无可靠值。`†` 表示取自代表仓库，其余来自项目榜或项目序列。公开 GitHub 归档状态和具体技术角色来自所链接的项目仓库。

## 已归档或有接替项目（7）

| 项目 | 9 月 | 10 月 | 11 月 | 暂退理由 |
|---|---:|---:|---:|---|
| [DeepSeek Reasonix](https://github.com/esengine/DeepSeek-Reasonix) | 75.68 / 496 | 74.16 / 156 | 27.98 / 38 | The maintainer archived the coding-agent repository in November 2026. |
| [OM1](https://github.com/OpenMind/OM1) | 24.1 / 9 | 16.45 / 10 | 10.28 / 7 | The maintainer stopped active development and archived OM1 in November 2026. |
| [Daytona](https://github.com/daytonaio/daytona) | 15.08 / 34 | 8.07 / 19 | 3.14 / 9 | Core development moved to a private codebase; the public sandbox repository is read-only. |
| [FlowiseAI](https://github.com/FlowiseAI/Flowise) | 缺 / 缺 | 0 / 0 | 0 / 0 | Workday sunset Flowise and its public repository was archived. |
| [Kimi CLI](https://github.com/MoonshotAI/kimi-cli) | 3.87 / 40 | 缺 / 缺 | 缺 / 缺 | The old Python CLI is archived; Kimi Code already represents the maintained successor. |
| [AutoGen](https://github.com/microsoft/autogen) | 7.63 / 109 | 6.04 / 75 | 6.17 / 51 | The archived framework is represented by its maintained successor, Microsoft Agent Framework. |
| [Text Generation Inference](https://github.com/huggingface/text-generation-inference) | 缺 / 缺 | 缺 / 缺 | 缺 / 缺 | The inference server was archived; active alternatives include vLLM and SGLang. |

## 持续低活跃，且已有更合适的代表（18）

| 项目 | 9 月 | 10 月 | 11 月 | 暂退理由 |
|---|---:|---:|---:|---|
| [Trae Agent](https://github.com/bytedance/trae-agent) | 2.53 / 15 | 1.86 / 12 | 1.69 / 8 | Low sustained activity in a crowded coding-agent niche; keep the better-supported clients and mini-SWE-agent as references. |
| [Unitree MuJoCo](https://github.com/unitreerobotics/unitree_mujoco) | 0.52 / 1 | 0.58 / 3 | 0.34 / 1 | Low sustained activity; this vendor-specific simulator duplicates part of the robotics coverage. |
| [Groq Code CLI](https://github.com/build-with-groq/groq-code-cli) | 0.16 / 2 | 0 / 0 | 0.19 / 2 | Low sustained activity; a provider-specific CLI without a separate infrastructure role on the map. |
| [Unitree RL Gym](https://github.com/unitreerobotics/unitree_rl_gym) | 0.17 / 1 | 0.18 / 1 | 0.19 / 1 | Low sustained activity; retain Unitree RL Lab as the newer representative of this vendor's robot-training stack. |
| [Agent Learning Framework](https://github.com/HorizonRobotics/alf) | 缺 / 缺 | 0 / 0 | 0 / 0 | Low visible activity and a general RL library; retain the agent-focused training stacks. |
| [EmbodiedGen](https://github.com/HorizonRobotics/EmbodiedGen) | 缺 / 缺 | 0 / 0 | 0 / 0 | Low visible activity; the single-project scene-generation toolkit is peripheral to the current robotics infrastructure view. |
| [HoloMotion](https://github.com/HorizonRobotics/HoloMotion) | 0.34 / 3 | 0.53 / 4 | 0 / 0 | Low sustained activity; a humanoid whole-body-control research implementation rather than a reusable agent platform. |
| [BELLE](https://github.com/LianjiaTech/BELLE) | 缺 / 缺 | 0 / 0 | 0 / 0 | Low visible activity; retain actively used fine-tuning toolchains such as Unsloth, ms-swift and LLaMA-Factory. |
| [Chatchat-Space](https://github.com/chatchat-space/Langchain-Chatchat) | 0.53 / 11 | 0.55 / 6 | 0.4 / 3 | Low sustained activity; the generic RAG/chat workspace is already represented by more active projects. |
| [scira](https://github.com/zaidmukaddam/scira) | 0.25 / 3 | 0.12 / 1 | 0.24 / 3 | Low sustained activity; keep Vane as the open search workspace representative. |
| [TextGen](https://github.com/oobabooga/textgen) | 1.45 / 14 | 4 / 12 | 1.71 / 11 | Low sustained activity; local serving and general chat UI are covered by Ollama, llama.cpp and Open WebUI. |
| [OWL](https://github.com/camel-ai/owl) | 0.26 / 4 | 缺 / 缺 | 0.26 / 2 | Low observed activity; retain CAMEL as the parent multi-agent ecosystem representative. |
| [OpenManus](https://github.com/FoundationAgents/OpenManus) | 1.64 / 15 | 0.95 / 13 | 2 / 13 | Low sustained activity in general-purpose personal agents, with more active peers already represented. |
| [olmOCR](https://github.com/allenai/olmocr) | 0.54 / 3 † | 0.48 / 4 † | 0.25 / 1 † | Low sustained activity; retain broader document-ingestion representatives Docling and MarkItDown. |
| [one-api](https://github.com/songquanpeng/one-api) | 1.01 / 9 | 1.01 / 13 | 2.15 / 10 | Low sustained activity; retain the more active New API gateway and LiteLLM. |
| [stable-diffusion-webui](https://github.com/AUTOMATIC1111/stable-diffusion-webui) | 2.08 / 17 | 1.3 / 13 | 0.57 / 4 | Low sustained activity; ComfyUI better represents composable generation workflows on this map. |
| [GPT4All](https://github.com/nomic-ai/gpt4all) | 0.35 / 3 | 0.41 / 3 | 0.3 / 1 | Low sustained activity; local model execution remains represented by Ollama and llama.cpp. |
| [FastChat](https://github.com/lm-sys/FastChat) | 2.53 / 14 | 1.93 / 9 | 1.68 / 12 | Low sustained activity; keep it in the inventory as a historical project while vLLM and SGLang represent active serving. |

## 技术范围不匹配或同类重叠（7）

| 项目 | 9 月 | 10 月 | 11 月 | 暂退理由 |
|---|---:|---:|---:|---|
| [1Panel](https://github.com/1Panel-dev/1Panel) | 103.99 / 237 | 109.31 / 181 | 113.74 / 155 | A general Linux server management panel, not a dedicated model deployment or agent runtime platform. |
| [NextChat](https://github.com/ChatGPTNextWeb/NextChat) | 1.38 / 13 | 2.42 / 19 | 2.36 / 20 | Overlaps with more active multi-model chatbot workspaces, without a separate role on this map. |
| [SiYuan](https://github.com/siyuan-note/siyuan) | 63.43 / 180 | 96.17 / 199 | 106.83 / 181 | An AI-assisted personal knowledge application, not shared agent memory infrastructure. |
| [Supabase](https://github.com/supabase/supabase) | 334.24 / 772 | 390.89 / 888 | 396.65 / 648 | Generic application backend; keep pgvector and dedicated retrieval/memory projects for the technical role represented here. |
| [Dask](https://github.com/dask/dask) | 12.85 / 47 | 15.56 / 81 | 24.28 / 75 | General distributed analytics; Ray and the training/scheduling projects provide a more direct connection to this map. |
| [marimo](https://github.com/marimo-team/marimo) | 55.48 / 153 | 65.74 / 195 | 71.2 / 153 | A general interactive Python notebook; the current map prioritizes model data pipelines and agent execution infrastructure. |
| [Parameter Golf](https://github.com/openai/parameter-golf) | 6.07 / 3 | 2.99 / 9 | 0.87 / 1 | A time-bound model training contest, not a reusable evaluation or observability platform. |
