# 护理交班标准化模板与存档工具

![npm version](https://img.shields.io/npm/v/nurse-shift-template-archiver)
![license](https://img.shields.io/npm/l/nurse-shift-template-archiver)

**nurse-shift-template-archiver (NSTA)** 是一款面向护士长和值班护士的 CLI 工具，用固定结构化字段（床位-患者状态-关注事项-待办）标准化护士交班内容，支持录入、预览、打印回执，按患者姓名/床位号/日期检索，趋势分析 HTML 报告辅助护士长掌握病区动态。

## 核心功能

- **结构化交班记录**：固定字段模板（床位-患者状态-关注事项-待办），告别自由文本的凌乱
- **交互式录入**：CLI 引导式录入流程，无需记忆字段名称
- **多维度检索**：按患者姓名、床位号、日期、科室、关键词检索交班记录
- **趋势分析报告**：生成带 ECharts 可视化的 HTML 报告，掌握病区交班频率、患者状态分布、高频关注事项
- **打印回执**：生成 A5 尺寸交班回执 HTML，直接在护士站打印粘贴

## 技术栈

- Node.js / TypeScript
- Commander.js（CLI 框架）
- Chalk（彩色输出）
- Inquirer.js（交互式录入）
- ECharts（趋势可视化）
- EJS（HTML 模板）

## 快速开始

```bash
# 安装依赖
npm install

# 编译 TypeScript
npm run build

# 查看帮助
node dist/cli.js --help

# 首次使用：交互式引导配置
node dist/cli.js setup

# 新增交班记录
node dist/cli.js add

# 列出最近交班记录
node dist/cli.js list

# 检索交班记录
node dist/cli.js search --patient 张三

# 趋势统计分析
node dist/cli.js stats --ward 内科

# 生成并打印交班回执
node dist/cli.js print --id <记录ID>
```

## 命令参考

| 命令 | 说明 |
|------|------|
| `add` | 新增交班记录（交互式录入） |
| `list` | 列出交班记录（支持分页过滤） |
| `search` | 多维度检索（患者姓名/床位号/关键词） |
| `stats` | 趋势统计分析（输出 HTML 报告） |
| `print` | 生成打印回执（HTML/A5） |
| `config` | 配置管理（存档路径等） |
| `setup` | 首次使用引导 |
| `batch` | 批量操作（删除/导出） |
| `completion` | 生成 Shell 补全脚本（bash/zsh） |

## 项目结构

```
nurse-shift-template-archiver/
├── src/
│   ├── cli/           # CLI 命令层
│   ├── models/        # 数据模型
│   ├── storage/      # JSON 存档管理
│   ├── search/       # 检索引擎
│   ├── analytics/    # 趋势分析
│   ├── reports/      # HTML 报告生成
│   └── import-export/# 导入导出
├── templates/         # EJS 模板
├── data/             # 存档目录（运行时生成）
│   └── examples/     # 示例数据
├── dist/             # 编译输出（构建后生成）
└── README.md
```

## 数据模型

交班记录包含以下结构化字段：

- **基本信息**：日期、班次（早/中/夜）、科室、交班护士姓名
- **患者列表**：床位号、姓名、性别、年龄、诊断、当前状态（stable/observe/critical）
- **重点关注事项**：床位、患者姓名、关注类型、描述、优先级
- **待办事项**：描述、负责人、截止时间、完成状态
- **交班摘要**：整体情况简述

## Shell 补全

支持 Bash 和 Zsh 的命令补全，提升命令行使用体验。

### 安装方法

**Bash:**
```bash
# 永久安装（写入 ~/.bashrc）
node dist/cli.js completion bash >> ~/.bashrc
source ~/.bashrc

# 或临时加载
source <(node dist/cli.js completion bash)
```

**Zsh:**
```bash
# 永久安装（写入 ~/.zshrc）
node dist/cli.js completion zsh >> ~/.zshrc
source ~/.zshrc

# 或临时加载
source <(node dist/cli.js completion zsh)
```

### 使用效果

安装补全后，输入 `nsta <命令> <参数>` 时按 **Tab** 键可自动补全：
- 子命令：`nsta a<Tab>` → `nsta add`
- 选项：`nsta list --<Tab>` → `nsta list --ward --date --shift...`
- 参数值：自动补全已知的参数值

## 示例数据

项目在 `data/examples/` 目录提供了 3 条示例交班记录，覆盖内科早班、外科中班、ICU 夜班，可快速体验功能。

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8qaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
