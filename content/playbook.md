---
date: 2026-12-17
tags: AI Agent, 工程实践, 评测
featured: true
description: 一条规则修好了今天的错例，会不会让 Agent 明天答错一道相似的问题？从图书续借的例子出发，讨论 Playbook 的适用边界、生成方法和四层回测。
---
# Playbook 标准讨论

“这本书还可以再借两周吗？”

图书馆的助手查到借期是两周，回答“可以”。读者到期时才发现，书已经有人预约，系统拒绝了续借。

如果给助手加上一句“有人预约就不能续借”，它能答对这道题。可换成另一个分馆，那里允许续借到预约取书日前一天，这条经验就可能让它答错。

如果说底座模型决定了 Agent 懂不懂常识、会不会调用工具，那么 Playbook 决定的就是它在具体场景里**按哪一套规矩办事**。

> Playbook 是 Agent 面向特定场景、带明确适用范围、可直接执行的动态操作手册，也是 Agent Memory 的一部分。这里把手册里一条可以执行和检查的操作准则称为 Rubric。

以虚构的图书馆助手为例，操作规范可以分四层配置。

- **通用层**要求助手先核实操作结果，再向用户确认成功。
- **行业层**规定办理借阅业务时，需要核对读者资格和馆藏状态。
- **类目层**区分纸质书、电子书和馆内阅览资料的借阅方式。
- **机构层**记录具体分馆的续借条件。在允许覆盖的范围内，优先采用该分馆的规则。

看三句相似的提问，助手需要做的事并不一样。

| 读者提问 | 应当先做什么 | 容易犯的错 |
| --- | --- | --- |
| “这本书能借多久？” | 查图书类型与所属分馆的借期规定 | 把默认借期当成续借期限 |
| “我借的这本书能再借两周吗？” | 确认借阅记录，查续借资格、预约情况和可续借天数 | 只看书名就作保证 |
| “帮我把这本书续借一下。” | 确认目标和操作意图，核实资格，提交后读取处理结果 | 把具备资格说成已经办妥 |

## 一、为什么需要 Playbook 召回

在做上下文自我改进（RSI，Recursive Self-Improvement）时，面对不断积累的失败案例（Badcase），我们很容易产生一个直觉。既然已经从 Badcase 中提炼出 Playbook，就把这些经验直接拼进全局 System Prompt 或全局 Playbook。

这种方法修复快、见效直接。刚开始，提示词里的特殊规则可能只有几行。

```text
特殊规则提醒

- 区分首次借阅和续借。按册核对，不能把两本书的借期相加。
- 可续借至某日时，核对当天是否包含在内。
- 先查资格。读者只问能否续借时，不提交申请。
- 按取书分馆和具体日期查询开放时间，留意临时闭馆公告。
- 只在系统确实提供线上办理入口时，引导读者点击。
- 先核对日历，区分工作日和自然日。
```

如果读者只是问“周日几点开门”，有关续借资格、借期叠加和操作入口的三条规则都用不上。随着经验不断积累，把几千条长尾案例的规范都加入 System Prompt，会付出什么代价？

### 1.1 无关规则如何扰动有效信号

在 Transformer 的一个自注意力头里，给定查询向量 $q$，softmax 会给可见上下文中的每一个 token 分配权重 $\alpha_i$。

$$\alpha_i = \frac{\exp(q \cdot k_i / \sqrt{d})}{\sum_{j=1}^{n} \exp(q \cdot k_j / \sqrt{d})}$$

这里 $k_i$ 是第 $i$ 个位置的键向量，$d$ 是键向量的维度。无关 Rubric 中的 token 即使只分到很小的权重 $\alpha_j$，它的值向量 $v_j$ 仍然会参与加权求和。

假设真正与当前任务相关的 Rubric 占 $k$ 个 token，而全局塞进去的无关 Rubric 占 $n-k$ 个 token。当 $n \gg k$ 时，即使每个无关 token 的权重很小，累积扰动 $\sum_{j \in \text{noise}} \alpha_j v_j$ 在量级上也可能压过信号 $\sum_{i \in \text{signal}} \alpha_i v_i$。

这给出了一种理解干扰的方式。实际影响还取决于权重如何分配、向量方向以及后续层如何处理这些信息。

### 1.2 上下文的长度税

Liu 等人的 *Lost in the Middle* [1] 观察到，关键信息在长上下文中的位置会影响模型表现。把信息放在开头或末尾时，模型往往更容易利用它。放在中间时，准确率可能明显下降，形成一条 U 形曲线。

Du 等人在 *Context Length Alone Hurts LLM Performance Despite Perfect Retrieval* [2] 中继续追问，如果模型能准确找到证据，拉长上下文还会影响推理吗？

他们在 5 个模型上测试了数学、问答和代码任务，尝试用无意义的空白字符替换无关上下文，甚至直接用掩码屏蔽干扰内容。在论文的实验设置下，即使证据检索准确率达到 100%，随着输入变长，仍观察到 13.9% 到 85% 的性能下降。

> 对 Playbook 设计来说，找到需要的那一条规则只是第一步。还要看为了带上它，一共让模型读了多少无关内容。

### 1.3 按维度构建 Playbook 库，按任务召回

可以把规则按通用、行业、类目和机构分层存放。决策时，先根据当前意图和前置状态圈定候选范围，再结合 BM25 关键词匹配与向量相似度检索，最后逐条检查适用条件（`trigger`）和排除条件（`anti_trigger`）。

```mermaid
flowchart TD
    A["意图与状态"] --> C["检索候选规则"]
    B["分层规则库"] --> C
    C --> D{"符合适用条件<br/>且未命中排除条件？"}
    D -->|是| E["去重、处理冲突<br/>按相关性排序"]
    D -->|否| F["排除该规则"]
    E --> G["进入工作记忆"]
```

回到开头的例子。“这本书能再借两周吗？”和“帮我续借一下”很可能检索到同一组候选规则。检查读者是否明确要求办理，才能决定是否把“提交续借申请”这条操作放进 Agent 的工作记忆。

**召回要解决的问题，是在每个决策时刻保留与当前任务相关的经验，同时隔离无关或互斥的规则。**

## 二、好的 Playbook 有哪些标准

### 2.1 因果有效性

> 加上这条 Playbook，能否稳定地把一类原本没解决的问题解决掉，或者让原本不满意的用户满意？

记当前任务输入为 $x$，底座 Agent 原本的成功概率为 $P(y=1 \mid x)$，注入候选 Playbook $r$ 后的成功概率为 $P(y=1 \mid x, r)$。在目标 Badcase 集合 $D_{\text{target}}$ 上，我们关心的是这条规则带来的**反事实增益**。

$$\Delta_{\text{eff}}(r) = \mathbb{E}_{x \in D_{\text{target}}}\big[P(y=1 \mid x, r) - P(y=1 \mid x)\big] \gg 0$$

比如“请仔细核对用户参数后再调用工具”。这句话听起来很正确，但如果底座模型本来就会做，注入前后 $P(y=1 \mid x, r) \approx P(y=1 \mid x)$，增益几乎为零。把它留在库里还可能挤掉更有用的 Rubric。

另一个容易忽略的区别是 `pass@k` 和 $\text{pass}^k$。前者看 $k$ 次尝试里能否至少成功一次。Yao 等人在 $\tau$-bench [22] 里使用的后者关心连续 $k$ 次独立执行能否每次都成功。读者今天来问和明天再问，只要条件相同，就应当得到一致的答复。

来源案例注入规则后跑一次，结果从 0 变成 1，也可能只是采样碰巧成功。有效性判定要做三件事。

1. **多次采样。** 例如每题跑 $k=5$ 次，同时观察平均成功率和 $\text{pass}^k$。
2. **重跑无注入对照组。** 固定模型、工具状态、样本和评测配置，只改变是否注入候选规则，排除原本就能偶尔通过的情况。
3. **做统计检验。** 在一组案例上比较差异，结合增益大小、置信区间和 p 值，判断改善能否稳定复现。

### 2.2 作用域精确性

> 需要这条 Playbook 的请求应当能召回它，不适用的请求应当能排除它。

借用 *SERAC* [9] 的局部性原则（Locality），一条好规则既要说明何时生效，也要划清何时不应生效。

把域外样本记作 $D_{\text{neg}}$。这里尤其要关注难负例，即语义与目标 Badcase 高度相似、业务条件却不同的样本。除了控制误触发率，还要检查注入规则对这些样本的影响。

$$\Delta_{\text{loc}}(r) = \mathbb{E}_{x \in D_{\text{neg}}}\big[P(y=1 \mid x, r) - P(y=1 \mid x)\big] \ge 0$$

这个不等式衡量域外样本上的平均变化。平均值持平，仍可能有一小类请求受损，所以还要分组查看失败轨迹。

*Experience-Following* 研究 [11] 讨论了 Agent 追随检索经验的倾向。想象一条规则把 10 条失败样本全部修好，却让另外 100 条原本能答对的相似请求错了 20 条。按每条请求等权计算，最终还多错了 10 条。

### 2.3 抽象粒度

经验抽象很容易走向两个极端。

- **太具体，造成过拟合。** 把某位读者的借阅编号、某张表名或某次对话的偶发措辞写进规则里。它在来源案例上表现完美，换一本书就不管用了。
- **太抽象，丢掉了操作细节。** 总结成“认真核实，准确回答”。这类似 *ACE* [10] 讨论的简洁偏置（Brevity Bias），真正决定成败的参数限制、前置查询和调用顺序都被压缩掉了。

参考 Wang 等人的 *Agent Workflow Memory* [13] 和 Suzgun 等人的 *Dynamic Cheatsheet* [14]，可以把可复用的经验写成**参数化操作子程序（Parameterized Routine）**。剥离具体实体名、编号和时间戳，保留判断条件、工具调用顺序、关键字段校验以及易错参数的反例。

比如，读者说“把上次那本再借两周”。书名和日期可以换成变量，先定位借阅记录、再按所属分馆查询续借资格的顺序则要保留。如果有两条记录都符合描述，还需要告诉 Agent 该在哪一步停下来请读者确认。

### 2.4 写出正确动作

有一种常见的 Playbook 只提取高危动作，漏掉了正确动作。

> 不要告诉读者续借已经成功。

如果系统刚刚返回“申请已提交，等待审核”，这条禁令能提醒助手注意风险。可读者还想知道申请到了哪一步、原到期日有没有变、接下来要做什么。

只写“不要做 X”有两个潜在问题。第一，指令本身反复提到 X，可能反而让模型更关注它。第二，排除一个动作之后，剩下的选择仍然很多，模型不知道该走哪一条路径。

这类现象常被称为“粉红大象问题”（Pink Elephant Problem）或“否定盲区”（Negation Blindness）。两项相关工作值得一起看。

1. Castricato 等人的 *Suppressing Pink Elephants with Direct Principle Feedback*（arXiv:2402.07896）在提示词里禁止模型提及某个话题，再统计模型的违禁提及率（mention rate）。在该实验中，加入负向提示后，Llama-2-13B-Chat 和 GPT-4 的违禁提及率仍分别约为 25% 和 13%。论文进一步测试了通过偏好微调抑制这类行为的办法。
2. Bsharat 等人的 *Principled Instructions Are All You Need for Questioning LLaMA-1/2, GPT-3.5/4* 在第 4 条原则中建议优先使用正向指令。Anthropic 的提示工程指南也建议明确告诉模型应该做什么。

落实到 Playbook，可以先写 `action`，在确实容易出错的地方再补 `forbidden`，说明原因和替代路径。上面的例子可以改成这样。

> 返回“等待审核”时，告知读者申请已提交、仍在审核，并列出系统当前显示的到期日。审核结果尚未返回，不能确认续借成功。只有查询到成功状态和新的到期日后，才告知读者新的还书日期。

静态检查时，遇到只有禁令、缺失替代动作的候选规则，就退回修改。涉及不可逆操作时，还需要在工具权限层或审批流程中设置确定性校验。

### 2.5 工程契约

把质量标准落实到数据结构里，一条 Playbook 应当明确适用边界、执行动作、证据来源和验证方式。下面是一个虚构的 YAML 示例。

```yaml
id: example-renewal
status: candidate
scope: 纸质图书
intent: 查询续借资格
example_queries:
  - 这本书还能多借两周吗？
  - 到期之前可以续几次？
trigger:
  - 读者正在询问已借图书的续借资格
anti_trigger:
  - 读者询问首次借阅期限
  - 读者明确要求办理续借
procedure:
  - 定位借阅记录，有多条候选时请读者确认
  - 核对所属分馆、续借次数和当前预约状态
  - 读取适用规则及资格查询结果
  - 说明能否续借、可续期限或仍需补充的信息
high_risk:
  - 仅咨询资格时不得提交续借申请
  - 未取得查询结果时不得承诺新的到期日
evidence: 示例分馆的纸质图书借阅说明
evaluation:
  - 单独检验资格查询是否正确
  - 检验首次借阅及实际办理请求是否被误触发
```

其中 `procedure` 写正确的执行路径，`high_risk` 写容易造成严重后果的错误动作。两者要能在同一次会话回放里分别检查。

换个问题试试。“我刚才点了续借，怎么还是原来的日期？”这时任务已经变成查询办理结果。应先查对应申请，再区分审核中、办理失败和已经成功的状态。如果查不到申请，就需要继续核实。仅凭页面日期没变，既无法断定申请失败，也没有理由再次提交。

## 三、如何生成好的 Playbook

### 3.1 先按失败原因分流

从一条错误回复直接提炼规则，很容易修错地方。比如助手没有查到续借资格，究竟是它没想到要查、查询工具缺少参数说明，还是请求刚好超时了？

| 问题类型 | 识别信号 | 处理路径 |
| --- | --- | --- |
| 偶发故障与基础设施噪声 | 超时、限流、下游抖动，原样重跑 5 次就能通过 4 次 | 先排查稳定性，暂缓生成规则 |
| Tool 或 Skill 自身缺陷 | 接口描述含糊、参数枚举缺失、报错信息不明确 | 修复工具、技能的描述或代码 |
| 工程约束缺失 | 调用不存在的工具、参数格式错误、循环加载工具 | 在 Harness 中做确定性校验和拦截 |
| 通用基础能力短板 | 跨场景出现相同的推理或格式错误 | 改进 System Prompt，或沉淀为 SFT、RL 训练数据 |

只有确认问题出在**特定情境下的操作策略与适用边界**时，才进入 Playbook 生成流程。

### 3.2 人工标注，模型提炼 Rubric

人工标注时，把适用条件、不适用条件、正确动作和高危动作分开记录。下面沿用开头的虚构案例。

| 标注项 | “这本书还可以再借两周吗？” |
| --- | --- |
| 适用条件 | 读者已经借到书，正在询问能否延长借期 |
| 不适用条件 | 询问首次借期、查询已提交的申请，或明确要求代办 |
| 正确动作 | 定位借阅记录，查分馆规则和当前资格，说明可续天数或受限原因 |
| **高危动作** | **未获授权就提交申请，或在资格未知时承诺续借成功** |

人力有限时，可以用主动学习筛选质检样本。优先看多次独立执行（Rollout）全部失败的案例、多个候选规则分歧最大的案例，以及验证时边界最模糊的案例。

同一份高质量标注既能帮助修复当前 Badcase，也能留下可复用的解决经验和执行轨迹，供后续评估哪些能力适合通过训练内化到模型。

### 3.3 模型生成与规则入库

先用已有规则回放原会话。如果问题已经解决，记录结果，沿用原规则。如果仍未解决，或回放暴露出风险，再根据证据判断应当新增、修改还是删除规则。

```mermaid
flowchart TD
    A["回放后仍未解决或存在风险"] --> B["编辑候选规则"]
    B --> C["去重、检查冲突与适用边界"]
    C --> D["直接注入、召回和回归测试"]
    D --> E{"全部通过？"}
    E -->|否| F["带测试结果<br/>返回编辑"]
    E -->|是| G["更新规则库<br/>同步检索索引"]
```

测试未通过时，把失败样本、召回记录和评测结果一起交回编辑环节。测试通过后，保存规则版本、来源与测试报告，把修好的案例加入回归集。对于新增或修改的规则，要验证目标请求确实可以召回新版本。对于删除的规则，也要验证旧版本已从检索结果中消失。

模型在提炼 Rubric 时，还可以利用四类补充信息。

- **归因与人工标注。** 给出原回复、出错步骤、判断依据和期望动作。
- **Skill 和 Tool 资料。** 提供参数说明、返回值含义和少量调用示例。
- **已有解决方案。** 帮助模型找到当前场景下可以执行的路径。
- **过往提炼经验。** 给出已经验证过的规则，以及相似规则曾经误触发的反例。

## 四、如何验证 Playbook

### 4.1 回测矩阵

对目标 Badcase 先做直接注入，再做实际召回。接着用相邻、边界和通用样本检查负向影响。四层回测分别检验内容质量、检索链路、局部误伤和全局退化。

| 验证层次 | 回测对象与方式 | 检验目标 |
| --- | --- | --- |
| 目标案例直接注入 | 向目标 Badcase 集合直接提供候选 Playbook | 隔离召回因素，检验规则本身的修复能力 |
| 目标案例召回回测 | 通过实际检索流程召回候选 Playbook 后回测 | 检验规则能否被找到并带来修复收益 |
| 相邻与边界案例 | 对相邻案例、边界案例和难负例回测 | 检验触发边界，发现局部误伤 |
| 通用 Benchmark | 在覆盖多类任务的基准集上回归 | 确认通用表现没有明显下降 |

### 4.2 直接注入，隔离召回因素

绕过检索环节，直接把候选 Playbook 放进目标 Badcase 的上下文。测试集既要包含提炼规则时用过的来源案例，也要包含没见过的同类案例。与无注入基线对照，多次采样，看问题解决率和满意度能否稳定提高。

假设每次都能准确召回，Agent 能读懂并执行吗？如果给了规则，助手还是只查默认借期，就要回头看失败归因是否准确、查询动作是否写清楚、工具返回的字段能否支持判断。

### 4.3 实际召回，检查多条规则共存时的效果

关闭直接注入，把候选 Playbook 放回规则库，让相同的目标样本走完作用域筛选、候选检索、重排和多规则共同注入的流程。分别统计**正例召回率**和**端到端解决率**。

如果直接注入有效，实际召回后收益消失，就沿着检索记录往回查。

1. 候选集里没有它，检查作用域或适用条件的描述。
2. 进入候选集却没有送到模型，检查排序和上下文预算。
3. 已经送到模型却没有生效，检查是否同时召回了互相冲突的旧规则。

### 4.4 相邻与边界案例，专门寻找误伤

选取领域相近、措辞高度相似、业务条件却不同的样本，走真实召回流程。重点观察误召回率，以及误召回发生时原任务成功率是否下降。

| 只改变一个条件 | 应有的行为 |
| --- | --- |
| 从“我借的书”改成“我准备借的书” | 查询首次借期 |
| 从“可以续借吗”改成“请帮我续借” | 进入办理流程，核实资格和操作结果 |
| 从“能续借吗”改成“刚才续借成功了吗” | 查看已有申请，避免重复提交 |
| 读者问法完全相同，只换所属分馆 | 采用相应分馆的续借条件 |

通用测试集里未必恰好包含这些分界点。把这些样本单独拿出来，才能判断 `trigger` 和 `anti_trigger` 有没有真正起作用。

### 4.5 通用基准，检查整体退化

把多条规则合入同一版本后，在覆盖广泛场景与基础能力的基准集上跑整体回归。结合基线的自然波动范围，预先设定可接受的下降幅度，做非劣效检验。

一条规则被过于宽泛地触发，或规则库扩容后上下文变长、多条指令彼此干扰，都可能让原本稳定的任务开始出错。逐条规则各自通过了单例测试，仍然需要检查合在一起的表现。

## 五、生成、验证和召回还要解决什么

**生成时，模型凭什么知道正确动作？** 仅凭一条错误回复，模型可能学会避免某种措辞，却不知道该查哪项信息。把失败归因、人工标注、工具说明、调用示例和已有解决方案放在一起，先积累一批人工核验过的高置信度规则。尤其当规则会被放在高优先级提示里时，错误经验的影响也可能随之放大。

**验证时，怎样判断规则值得保留？** 先用直接注入和召回回测确认它能稳定修好一类问题，再检查相邻案例和通用基准。自动归因、提炼、验证和入库即使全部跑通，也需要用实际解决率和满意度来判断效果。

**召回时，怎样找到此刻真正需要的规则？** BM25 和向量相似度可以先帮我们找到语义接近的候选。最后决定助手该怎么做的，可能只是“可以续借吗”和“请帮我续借”之间的几个字。

开头那位读者问的是“还可以再借两周吗”。假设助手查到了这本书的预约记录，也核实了对应分馆的规定，读者就能得到明确的答复。

> 这本书已经有人预约，按借出分馆的规定，这次不能续借。还书日期仍按原借阅记录执行。

从查到“借期两周”到给出这个回答，中间多做的两件事，就是这条 Playbook 的价值所在。它让助手查了当前这本书的状态，也查了适用于这本书的那一条规定。

## 参考文献

1. Liu, N. F., Lin, K., Hewitt, J., Paranjape, A., Bevilacqua, M., Petroni, F., & Liang, P. *Lost in the Middle: How Language Models Use Long Contexts*. TACL / Stanford, 2023.
2. Du, Y., Tian, M., Ronanki, S., Rongali, S., Bodapati, S., Galstyan, A., Wells, A., Schwartz, R., Huerta, E. A., & Peng, H. *Context Length Alone Hurts LLM Performance Despite Perfect Retrieval*. arXiv:2510.05381, 2025.
3. Shi, F., Chen, X., Misra, K., Scales, N., Dohan, D., Chi, E., Schärli, N., & Zhou, D. *Large Language Models Can Be Easily Distracted by Irrelevant Context*. ICML, 2023.
4. Gan, T., & Sun, Q. *RAG-MCP: Mitigating Prompt Bloat in LLM Tool Selection via Retrieval-Augmented Generation*. arXiv:2505.03275, 2025.
5. Jaroslawicz, D., Whiting, B., Shah, P., & Maamari, K. *How Many Instructions Can LLMs Follow at Once?* (IFScale). arXiv:2507.11538, 2025.
6. Dai, D., Sun, Y., Dong, L., Hao, Y., Ma, S., Sui, Z., & Wei, F. *Why Can GPT Learn In-Context? Language Models Secretly Perform Gradient Descent as Meta-Optimizers*. ACL Findings, 2023.
7. Jacobs, R. A., Jordan, M. I., Nowlan, S. J., & Hinton, G. E. *Adaptive Mixtures of Local Experts*. Neural Computation, 1991.
8. Fedus, W., Zoph, B., & Shazeer, N. *Switch Transformers: Scaling to Trillion Parameter Models with Simple and Efficient Sparsity*. JMLR, 2022.
9. Mitchell, E., Lin, C., Bosselut, A., Manning, C. D., & Finn, C. *Memory-Based Model Editing at Scale* (SERAC). ICML, 2022.
10. Zhang, Q., Hu, C., Upasani, S., Ma, B., Hong, F., Kamanuru, V., Rainton, J., Wu, C., Ji, M., Li, H., Thakker, U., Zou, J., & Olukotun, K. *Agentic Context Engineering: Evolving Contexts for Self-Improving Language Models* (ACE). arXiv:2510.04618, 2025.
11. Xiong, Z., Lin, Y., Xie, W., He, P., Liu, Z., Tang, J., Lakkaraju, H., & Xiang, Z. *How Memory Management Impacts LLM Agents: An Empirical Study of Experience-Following Behavior*. arXiv:2505.16067 (2025) / ACL 2026.
12. Zhang, S., Yin, M., Zhang, J., Liu, J., Han, Z., Zhang, J., Li, B., Wang, C., Wang, H., Chen, Y., & Wu, Q. *Which Agent Causes Task Failures and When? On Automated Failure Attribution of LLM Multi-Agent Systems* (Who&When). ICML 2025, arXiv:2505.00212.
13. Wang, Z. Z., Mao, J., Fried, D., & Neubig, G. *Agent Workflow Memory* (AWM). arXiv:2409.07429, 2024.
14. Suzgun, M., Yuksekgonul, M., Bianchi, F., Jurafsky, D., & Zou, J. *Dynamic Cheatsheet: Test-Time Learning with Adaptive Memory*. arXiv:2504.07952, 2025.
15. Gunjal, A., Wang, A., Lau, E., Nath, V., He, Y., Liu, B., & Hendryx, S. M. *Rubrics as Rewards: Reinforcement Learning Beyond Verifiable Domains* (RaR). arXiv:2507.17746, 2025.
16. Cai, Y., Cai, S., Shi, Y., Xu, Z., Chen, L., Qin, Y., Tan, X., Li, G., Li, Z., Lin, H., Mao, Y., Li, K., & Sun, X. *Training-Free Group Relative Policy Optimization*. arXiv:2510.08191, 2025.
17. Ouyang, S., Yan, J., Hsu, I.-H., Chen, Y., Jiang, K., Wang, Z., Han, R., Le, L. T., Daruki, S., Tang, X., Tirumalashetty, V., Lee, G., Rofouei, M., Lin, H., Han, J., Lee, C.-Y., & Pfister, T. *ReasoningBank: Scaling Agent Self-Evolving with Reasoning Memory*. arXiv:2509.25140, 2025.
18. Zhang, G., Wang, J., Chen, J., Zhou, W., Wang, K., & Yan, S. *AgenTracer: Who Is Inducing Failure in the LLM Agentic Systems?* arXiv:2509.03312, 2025.
19. Liu, T., Xu, R., Yu, T., Hong, I., Yang, C., Zhao, T., & Wang, H. *OpenRubrics: Towards Scalable Synthetic Rubric Generation for Reward Modeling and LLM Alignment*. arXiv:2510.07743 (2025) / ACL 2026.
20. Zhao, A., Huang, D., Xu, Q., Lin, M., Liu, Y.-J., & Huang, G. *ExpeL: LLM Agents Are Experiential Learners*. AAAI 2024, arXiv:2308.10144.
21. Zheng, L., Chiang, W.-L., Sheng, Y., Zhuang, S., Wu, Z., Zhuang, Y., Lin, Z., Li, Z., Li, D., Xing, E. P., Zhang, H., Gonzalez, J. E., & Stoica, I. *Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena*. NeurIPS, 2023.
22. Yao, S., Shinn, N., Razavi, P., & Narasimhan, K. R. $\tau$*-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains*. arXiv:2406.12045, 2024.
23. Zhang, S., Wang, J., Zhou, R., Liao, J., Feng, Y., Li, Z., Zheng, Y., Zhang, W., Wen, Y., Li, Z., Xiong, F., Qi, Y., Tang, B., & Wen, M. *MemRL: Self-Evolving Agents via Runtime Reinforcement Learning on Episodic Memory*. arXiv:2601.03192, 2026.
24. Agrawal, L. A., Tan, S., Soylu, D., Ziems, N., Khare, R., Opsahl-Ong, K., Singhvi, A., Shandilya, H., Ryan, M. J., Jiang, M., Potts, C., Sen, K., Dimakis, A. G., Stoica, I., Klein, D., Zaharia, M., & Khattab, O. *GEPA: Reflective Prompt Evolution Can Outperform Reinforcement Learning*. arXiv:2507.19457, 2025.
