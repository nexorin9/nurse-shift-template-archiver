# 示例交班数据

本目录包含 3 条示例交班记录，用于快速体验 NSTA 工具的各项功能。

## 文件说明

| 文件名 | 科室 | 班次 | 日期 | 说明 |
|--------|------|------|------|------|
| `shift_wardA_day_20260410.json` | 内科 | 早班 | 2026-04-10 | 5名患者，含高血压、糖尿病、COPD等常见内科病种 |
| `shift_wardB_evening_20260410.json` | 外科 | 中班 | 2026-04-10 | 5名患者，含术后观察、伤口护理等外科场景 |
| `shift_wardC_night_20260410.json` | ICU | 夜班 | 2026-04-10 | 4名危重患者，含呼吸机、IABP等重症监护场景 |

## 使用方式

### 导入示例数据

将示例数据复制到存档目录即可体验：

```bash
# 复制示例数据到存档目录
cp data/examples/*.json data/shifts/

# 验证导入
node dist/cli.js list
```

### 查看趋势统计

```bash
# 全院趋势分析
node dist/cli.js stats

# 内科趋势
node dist/cli.js stats --ward 内科
```

### 检索示例数据

```bash
# 检索特定患者
node dist/cli.js search --patient 张明

# 关键词检索
node dist/cli.js search --keyword 血糖
```

### 生成打印回执

```bash
# 打印特定记录
node dist/cli.js print --id example-wardA-day-001
```

## 数据说明

示例数据均为**模拟数据**，用于演示功能，不涉及真实患者信息。

各示例覆盖的典型场景：

- **内科早班**：慢性病管理、血糖监测、氧疗观察
- **外科中班**：术后引流观察、伤口护理、术前准备
- **ICU 夜班**：危重患者监护、呼吸机参数、血液灌流、IABP 辅助循环