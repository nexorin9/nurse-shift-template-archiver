/**
 * CLI 主程序
 * 使用 Commander.js 构建护理交班存档工具 CLI
 */

import { Command } from 'commander';
import chalk from 'chalk';
import {
  registerAddCommand,
  registerListCommand,
  registerSearchCommand,
  registerStatsCommand,
  registerPrintCommand,
  registerConfigCommand,
  registerSetupCommand,
  registerBatchCommand,
  registerCompletionCommand
} from './commands';

export function createProgram(): Command {
  const program = new Command();

  program
    .name('nsta')
    .description('护理交班标准化模板与存档工具 (NSTA)\n\n'
      + '用固定结构化字段（床位-患者状态-关注事项-待办）标准化护士交班内容，\n'
      + '支持录入、检索、趋势分析和打印回执。')
    .version('1.0.0');

  // 全局选项
  program
    .option('-v, --verbose', '显示详细输出')
    .option('-q, --quiet', '静默模式（只显示错误）');

  // 注册命令
  registerSetupCommand(program);
  registerAddCommand(program);
  registerListCommand(program);
  registerSearchCommand(program);
  registerStatsCommand(program);
  registerPrintCommand(program);
  registerConfigCommand(program);
  registerBatchCommand(program);
  registerCompletionCommand(program);

  // 交互式菜单（无参数时）
  program.action(() => {
    if (process.argv.length === 2) {
      // 只调用了 nsta，没有子命令
      console.log(chalk.blue('\n=== 护理交班存档工具 (NSTA) ===\n'));
      console.log(chalk.cyan('请选择操作:\n'));
      console.log(chalk.white('  1. ') + chalk.gray('新增交班记录 (add)'));
      console.log(chalk.white('  2. ') + chalk.gray('查看记录列表 (list)'));
      console.log(chalk.white('  3. ') + chalk.gray('搜索记录 (search)'));
      console.log(chalk.white('  4. ') + chalk.gray('统计分析 (stats)'));
      console.log(chalk.white('  5. ') + chalk.gray('打印回执 (print)'));
      console.log(chalk.white('  6. ') + chalk.gray('系统配置 (config)'));
      console.log(chalk.white('  7. ') + chalk.gray('首次设置 (setup)'));
      console.log(chalk.white('  8. ') + chalk.gray('批量操作 (batch)'));
      console.log(chalk.white('  9. ') + chalk.gray('Shell 补全 (completion)'));
      console.log();
      console.log(chalk.gray('输入 nsta <命令> --help 查看详细帮助\n'));

      // 显示提示
      console.log(chalk.gray('快速开始: nsta setup\n'));
    }
  });

  return program;
}

// 导出默认创建的 program 实例
export const program = createProgram();
