---
date: 2026-05-19
tags: AI Agent, 工程实践
featured: true
description: 同一个模型，换一套运行环境，结果能差多少？从汇总一百张 Excel 表说起，看看工具、记忆和错误恢复怎样影响任务的成败。
source: https://github.com/JHYST/AI-/blob/main/Agent_Harness_科普推文.md
---
# Agent Harness 到底是什么？

你知道吗？在 2025 年末的一项评测中，研究者把同一个 AI 模型放在不同的 Agent Harness（执行框架）里跑同样的任务，结果差异可以高达 18 个百分点。换句话说，同样的"大脑"，换个"身体"，能力能差出将近两成。

这就是今天我们要聊的主角——Agent Harness。

---

## 一、Agent Harness 是什么鬼？

先别被这个英文词吓跑。**Harness** 在英语里原意是"挽具"——就是套在马身上的那套装备，把马的力量引导到车厢上。马再有力气，没有好的挽具，也拉不动犁。

在 AI Agent 的世界里，Harness 引申为：**把一种力量约束、引导、放大，让它真正派上用场的装置**。它就是包装在 AI 模型外面的那一整套"运行时框架"——负责编排、调度、记忆、工具治理、预算控制、可观测性和安全边界。

用一句话概括：

> **Agent = 模型（大脑） + Harness（躯干和神经系统）**

学术界的一篇综述论文（2025 年底发表在 Hugging Face 上）把 Harness 形式化为一个六元组 **H = (E, T, C, S, L, V)**，每个字母对应 Agent 的一项"身体机能"：

| 组件 | 符号 | 通俗解释 | 缺少它会发生什么 |
|------|------|----------|------------------|
| **执行循环** | E | Agent 的"工作节奏"：观察→思考→行动→观察……循环往复，知道何时停、何时重试 | Agent 会陷入死循环，或者遇到一次错误就放弃 |
| **工具注册** | T | Agent 的"工具箱"：能用哪些工具、怎么调用、参数规则 | 让 Agent 修 bug，结果它打开了浏览器搜猫图 |
| **上下文管理** | C | Agent 的"记忆力"：对话太长时续上、重要信息压缩保留 | 聊了 100 轮后忘了第 3 轮说过什么 |
| **状态存储** | S | Agent 的"长期存档"：跨会话持久化、崩溃后能恢复 | 服务重启，Agent 从头开始，之前的工作全白费 |
| **生命周期钩子** | L | Agent 的"安检系统"：登录验证、日志记录、权限控制 | Agent 拿着老板权限删了整个代码库 |
| **评估接口** | V | Agent 的"体检报告"：每一步动作对不对、最终结果好不好 | 你不知道 Agent 到底是蒙对的还是真会了 |

```mermaid
flowchart LR
    Model["大语言模型"] --> Harness["Agent Harness<br/>执行 · 工具 · 上下文<br/>存储 · 钩子 · 评估"]
    Harness --> Output["产出<br/>代码 / 文章 / 决策"]
```

想象你开了一家"AI 代写代码店"。你花大价钱请了最聪明的大脑（GPT-5、Claude Opus），给他配了能上网的网线、能跑代码的服务器，以为万事大吉。

结果呢？

- 大脑一工作就卡壳，写了前面忘后面。
- 跑了个命令，服务器直接崩了，他也不知道为什么崩。
- 做了一半说"我来重新开始"，然后真的从头来了。
- 你说"修这个 bug"，他把整个文件删了重写。

你气得拍桌子："什么破脑子，一点都不靠谱！"

**但问题不在大脑，在"工作台"。** 这就是 Harness 没做好的典型症状。

---

## 二、为什么"能跑"不等于"能用"？

这其实是当前 Agent 领域最普遍、也最被低估的幻觉。

Demo 阶段大家关注的是"能不能"：模型能不能理解任务？工具能不能调通？流程理论上能不能走完？但一旦进入生产——读写文件、操作 API、管理多轮对话、执行长任务——关注点立刻变成"稳不稳、可不可控、能不能长期运行"。

"稳不稳"到底有多重要？来看几个真实数据：

- 采用 Agent Harness 架构的 Agent 在连续运行 72 小时后，任务完成率较传统方案提升 **67%**，异常重启次数减少 **92%**。
- 通过构建三级校验体系，工具调用错误率从行业平均的 **12%** 骤降至 **0.7%**。

我见过最惨的案例是：Agent 在循环中反复调用同一个工具，一个简单任务烧掉了几十万个 Token，账单比预想的高了 6 倍。如果这个 Agent 是在给客户做客服，客户早炸了。

这些问题的本质是：**Agent 一旦开始接触真实世界，就不再只是一个 NLP 问题，而是一个"计算机使用系统"问题。** 失败模式从"答错了"扩展为调错工具、上下文混入错误记忆、行为越权、外部副作用不可逆等等。任何一个环节失控，都可能导致系统级的灾难。

---

## 三、这东西到底是怎么起作用的？

我们用一个生活例子来拆解。

### 场景：让 AI Agent 帮你把 100 个 Excel 文件的数据汇总到一张总表里

**没有 Harness 的情况（裸模型）**：

1. 你说："把 `/data/` 下所有 Excel 汇总"
2. 模型回复："好的，我帮你写个 Python 脚本来做这件事……"
3. 你复制粘贴，运行，报错——因为文件格式不统一
4. 你再问："报错了，列名不一致"
5. 模型："哦，那你这样改……"
6. 你改了，又报错了——有的文件是 `.xlsx`，有的是 `.csv`
7. 循环 20 轮后你崩溃了

**有了 Harness 的情况**：

1. 你说同样的话
2. Harness 启动执行循环（E），让 Agent 先 `ls /data/` 看看文件列表
3. 工具注册（T）让 Agent 能用 `pandas` 读文件，用 `shell` 跑命令
4. Agent 发现文件格式不统一，**自己改脚本、自己跑、自己看报错、自己修**
5. 上下文管理（C）在 Agent 读到第 87 个文件时，还记得第 1 个文件的列名映射规则
6. 状态存储（S）每完成 10 个文件存一次档——万一崩了，从断点继续，不用从头来
7. 生命周期钩子（L）确保 Agent 只在 `/data/` 和 `/tmp/` 里活动，碰不到系统配置
8. 评估接口（V）自动对比输出表和预期的 100 行，确认无误

**少了你 95% 的来回沟通。** 这就是 Harness 的作用。

```mermaid
flowchart TD
    subgraph WithHarness["✅ 有 Harness"]
        A1["用户：汇总100个Excel"] --> A2["Agent 自己看文件列表"]
        A2 --> A3["Agent 自己写脚本"]
        A3 --> A4["Agent 自己跑+修bug"]
        A4 --> A5["崩溃了？从断点继续"]
        A5 --> A6["✅ 完成"]
    end

    subgraph NoHarness["❌ 没有 Harness"]
        B1["用户：汇总100个Excel"] --> B2["模型给出一段代码"]
        B2 --> B3["用户复制→跑→报错"]
        B3 --> B4["用户：报错了，再改改"]
        B4 --> B5["模型再给代码→又报错"]
        B5 --> B6["♾️ 循环N次…"]
    end
```

---

## 四、一个数字说明一切：6.7% → 68.3%

这是 2025 年最震撼我的一张"成绩单"：

**同一个 AI 模型（Grok Code Fast），运行在同样的 SWE-bench 编程基准测试上。** 只改了一个变量——编辑工具的格式——成绩从 6.7% 飙升到了 68.3%。

> 你没看错。**10 倍的提升。模型一个字没变。**

这是什么概念？相当于一个篮球运动员，没换人，只是换了一双合脚的鞋，就从场均 6.7 分打到了 68.3 分。

类似案例还有：

- **LangChain** 团队只优化了 Harness 的任务分解逻辑，Terminal-Bench 2.0 分数从 52.8% → 66.5%
- **WarpGrep** 只优化了搜索工具，多个模型的平均分提升 2.1–3.7 分，同时成本降了 15.6%
- **OpenAI 自己搞 Codex**，3 个工程师 + Agent，5 个月产出 100 万行代码——用的不是超级模型，是超级 Harness

来源：[The Model Doesn't Matter. The Harness Does. — dev.to](https://dev.to/michaeltuszynski/the-model-doesnt-matter-the-harness-does-599) | [The Harness Problem Is Real — dev.to](https://dev.to/alexchen31337/the-harness-problem-is-real-and-the-edit-tool-is-where-it-starts-nff)

---

## 五、2026 年的行业格局：神仙打架，Harness 成了主战场

如果说 2024-2025 年是"卷模型"的时代，那 2026 年已经正式进入"卷 Harness"的时代。以下是几个标志性事件：

### 1. OpenAI Agents SDK 彻底重写（2026 年 4 月）

OpenAI 把 Agents SDK 从"聊天玩具"升级到了"生产级底座"。核心概念就是三个词：

> **Agent = Harness（控制流） + Sandbox（沙盒执行） + 模型**

Harness 负责调度、路由、审批、状态追踪；Sandbox 负责安全执行（容器隔离，API key 不进入沙盒）；模型只是被调用的那个"大脑"。一起发布了 **Manifest** 抽象层，让你可以在七家沙盒厂商之间任意切换。

实际生产效果：**FurtherAI**（900 页保险记录 100% 提取成功）、**Ramp**（超过一半的 PR 由 Agent 创建）、**Stripe**（每周 1000+ Agent PR）、**Tomoro AI**（代码量减少 6 倍）。

来源：[OpenAI Agents SDK Evolution — dev.to](https://dev.to/rams901/openai-agents-sdk-sandbox-execution-and-model-native-harness-in-2026-37jn) | [OpenAI 官方](https://openai.com/index/the-next-evolution-of-the-agents-sdk/)

### 2. Anthropic 发布 Managed Agents 和 Harness 设计指南

Anthropic 在 2025 年 11 月发表了《Effective Harnesses for Long-Running Agents》，明确提出三条"质量环"原语：

1. **Default-FAIL 合约**：每个验收标准默认是"未通过"，Agent 必须自己拿出证据才能改
2. **Fresh-context 评估器**：一个完全没见过你的代码的独立 Agent 来审查你的工作——不吃"滤镜"
3. **Agent 维护的交接**：Agent 自己写进度笔记，下次会话无缝接续

2026 年 3 月续篇更进一步：**Harness 编码了当前模型的弱点。新模型出来后，你得删掉那些不再需要的 Harness 组件，而不是一直往上叠甲。**

来源：[Anthropic — cwc-long-running-agents (GitHub)](https://github.com/anthropics/cwc-long-running-agents)

### 3. 三大云厂商全部入场

- **AWS Bedrock AgentCore**：3 次 API 调用部署一个 Agent，每个会话跑在独立 microVM 里 ([来源](https://aws.amazon.com/blogs/machine-learning/introducing-agentcore/))
- **Microsoft Foundry Agent Service**：多 Harness、多模型，支持 Dockerfile 一键部署
- **华为云 Agent Harness Infra**：microVM 隔离 + 快照秒级恢复，沙盒冷启动压到 100ms 以内 ([来源](https://bbs.huaweicloud.com/blogs/477464))

### 4. Agent Harness 自己能进化自己了

2026 年 4 月，复旦大学和北京大学联合发表了一篇论文《Agentic Harness Engineering》，展示了 Harness **自主进化**的能力。流程如下：Harness 正常跑任务 → 把"哪里慢了、哪里错了、哪里写多了"记录成结构化日志 → 另一个"进化 Agent" 读这些日志 → 自动修改 Harness 里的工具、中间件、记忆模块 → 再跑一轮看效果。10 轮之后，Terminal-Bench 2 pass@1 从 69.7% 涨到 77.0%，**超过人类设计的 Codex CLI（71.9%）**。

来源：[Agentic Harness Engineering — arXiv:2604.25850](https://arxiv.org/abs/2604.25850) | [代码仓库](https://github.com/china-qijizhifeng/agentic-harness-engineering)

<details>
<summary>点击展开：Harness 自主进化流程</summary>

```mermaid
flowchart TB
    Task["🏃 Agent 执行任务"] --> Logger["📋 可观测性日志<br/>记录：哪里慢了/错了/写多了"]
    Logger --> Debugger["🔍 Agent Debugger<br/>提炼关键证据，去除噪音"]
    Debugger --> Evolution["🧬 进化 Agent<br/>读日志→改 Harness 组件<br/>并预测改了什么"]
    Evolution --> Verify["✅ 下一轮验证<br/>对比预测 vs 实际"]
    Verify -->|"效果变好"| Task
    Verify -->|"效果变差"| Rollback["↩️ 回滚改动"]
    Rollback --> Task

```

</details>

---

## 六、开源社区的一股清流：OpenHarness

最后给大家介绍一个开源项目——**OpenHarness**，由香港大学数据科学实验室（HKUDS）开发。

这个项目最酷的地方在于：只有 **11,733 行 TypeScript 代码**，比 Claude Code 轻量 44 倍，却提供了一套完整的 Harness 能力——包括流式工具调用循环、并行工具执行、成本统计、按需技能加载、持久化记忆系统、上下文压缩、会话恢复，以及多级权限控制。

为什么推荐这个？因为对于大多数想入门 Agent 开发的团队来说，不需要一上来就去啃 50 多万行代码的庞然大物。OpenHarness 就像一辆把发动机拆给你看的教学车——你不仅能看到"怎么跑"，还能理解"为什么这样跑"。

---

## 七、我的思考：Harness 才是 AI 落地真正的"胜负手"

聊到这里，我想分享几个可能有点反直觉的观点。

### 1. 未来 AI 应用的核心壁垒，既不是模型，也不是数据

这背后的逻辑其实很简单。Gartner 预测，到 2026 年底，40% 的企业应用将集成任务专用 AI Agent，比 2025 年的不到 5% 是一个爆炸式的增长。但 Gartner 同时还预测，80% 的 AI Agent 实现时间将消耗在数据工程和治理上，而不是框架配置本身。

这意味着什么？当每个企业都接入差不多的模型、使用差不多的工具时，真正拉开差距的是你能不能稳定、安全、高效地把 Agent 的能力释放出来。Pi Research 那个 6.7% → 68.3% 的实验给了我们一个铁证：**当模型趋同时，Harness 就是护城河。**

### 2. 回想几年前的 MLOps——历史正在重演

当年行业在"这模型多牛逼"的喧嚣中撞了南墙，才开始意识到：真正可用的 ML 系统，不是模型训练脚本，而是围绕数据、训练、部署、监控、反馈建立起来的完整工程链路。

今天，Agent Harness 正在让我们意识到另一件事：**真正可用的 Agent，不是 Prompt + Model，而是围绕上下文、工具、记忆、执行控制和治理建立起来的完整运行体系。**

2026 年被业界视为 AI 产业的真正分水岭，行业焦点已从模型参数竞争转向 Agent Harness 的构建，标志着 AI 应用从经验主义走向确定性工程的工业化阶段。

### 3. 但是 Harness 本身也在商品化

CrewAI 创始人在 2025 年写了一篇文章，标题就叫《Agent Harnesses are Dead, Long Live Agent Harnesses》。观点很有意思：OpenAI、Anthropic 这些模型厂商正在向上吸收 Harness 层，第三方框架的生存空间在被挤压。AWS 已经把 Agent 部署压缩到 3 行 API——这意味着 Harness 正在从"需要自己造"变成"基础设施的一部分"。

来源：[Agent Harnesses are Dead — CrewAI](https://crewai.com/blog/agent-harnesses-are-dead)

### 4. 最深的感想：好的 Harness 是"知道自己会犯错"的设计

Anthropic 的 Default-FAIL 合约给了我很大启发。与其假设 Agent 天生靠谱，不如从一开始就设计成"默认不通过，拿证据来推翻"。这种**反直觉的防御性工程思维**，可能才是 Harness 真正的精髓——它不是让 Agent 更聪明，而是让 Agent 的失败可控。

如果把 AI 比作一匹千里马，模型就是马本身，而 Harness 就是缰绳、马鞍、马镫和骑手的全套装备。没有好装备，最野的野马也只能在草原上自己跑着玩，永远拉不动车。

---

## 八、总结

| 问题 | 答案 |
|------|------|
| **Agent Harness 是什么？** | 包装在 AI 模型外面的运行时框架，管理执行循环、工具、记忆、状态、安全、评估 |
| **为什么重要？** | 同一个模型，好的 Harness vs 差的 Harness，成绩可以差 10 倍 |
| **谁在搞？** | OpenAI、Anthropic、AWS、Microsoft、华为都在重金投入 |
| **趋势是什么？** | 从"自己造 Harness"到"Harness 即服务"；从"人写 Harness"到"Harness 自己进化" |
| **普通开发者该关心什么？** | 选 Agent 框架时，别只看"支持什么模型"，要看"Harness 的完备度"——特别是工具设计、错误恢复、上下文管理这三项 |

> **一句话结论：决定 AI Agent 能不能在真实生产环境中跑起来的，从来不是模型有多聪明，而是 Harness 有多稳固。**

| Agent Harness | 关注点 |
| --- | --- |
| 执行循环 | 观察、思考、行动，终止条件，错误恢复 |
| 工具注册 | 工具目录与路由，Schema 校验，编辑格式 |
| 上下文管理 | 窗口压缩，关键信息检索，长对话续接 |
| 状态存储 | 跨会话持久化，崩溃恢复，断点续跑 |
| 生命周期钩子 | 认证与权限，日志与追踪，安全护栏 |
| 评估接口 | 轨迹评估，成功信号，可观测性 |

---

## 九、引用来源

1. Agent Harness 六元组综述论文：[LLM-Agent-Harness-Survey — Hugging Face Datasets](https://huggingface.co/datasets/GloriaaaM/LLM-Agent-Harness-Survey)
2. Grok Code Fast 编辑格式实验 — 6.7%→68.3%：[The Model Doesn't Matter. The Harness Does. — dev.to](https://dev.to/michaeltuszynski/the-model-doesnt-matter-the-harness-does-599)
3. Hasline 编辑格式详细对比：[The Harness Problem Is Real — Alex Chen, dev.to](https://dev.to/alexchen31337/the-harness-problem-is-real-and-the-edit-tool-is-where-it-starts-nff)
4. OpenAI Agents SDK 架构重写（2026.04）：[OpenAI Agents SDK Evolution — dev.to](https://dev.to/rams901/openai-agents-sdk-sandbox-execution-and-model-native-harness-in-2026-37jn) | [OpenAI 官方](https://openai.com/index/the-next-evolution-of-the-agents-sdk/)
5. Anthropic Harness 设计方法论：[cwc-long-running-agents — GitHub](https://github.com/anthropics/cwc-long-running-agents) | [Effective Harnesses for Long-Running Agents 中文翻译](https://blog.csdn.net/Jas000/article/details/156465105)
6. Agentic Harness Engineering（Harness 自主进化）：[arXiv:2604.25850](https://arxiv.org/abs/2604.25850) | [代码仓库](https://github.com/china-qijizhifeng/agentic-harness-engineering)
7. CrewAI — Agent Harnesses are Dead：[CrewAI Blog](https://crewai.com/blog/agent-harnesses-are-dead)
8. 云原生 Agent Harness Infra（华为云）：[华为云博客](https://bbs.huaweicloud.com/blogs/477464)
9. AWS Bedrock AgentCore Managed Harness：[AWS Blog](https://aws.amazon.com/blogs/machine-learning/introducing-agentcore/) | [Forbes 报道](https://www.forbes.com/sites/janakirammsv/2026/04/26/aws-cuts-ai-agent-setup-to-3-api-calls-in-agentcore-update/)
10. OpenAI Codex + GPT-5.4 大规模部署：[36氪报道](https://m.36kr.com/p/3769362731467272)
11. 从零设计生产级 Multi-Agent Harness：[腾讯云开发者](https://cloud.tencent.com/developer/article/2666754)
12. Harness Engineering：AI Agent 落地企业的工程化核心：[知乎专栏](https://zhuanlan.zhihu.com/p/2025639164599608541)
13. 6.7%→68.3% Harness Engineering 六大支柱：[腾讯云开发者](https://cloud.tencent.com/developer/article/2660978)

---

*撰写日期：2026 年 5 月 19 日*
*声明：本文基于公开论文、官方博客及新闻报道撰写，所有引用均已标注原链接。数据截至 2026 年 5 月。*
