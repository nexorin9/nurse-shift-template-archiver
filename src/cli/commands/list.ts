/**
 * CLI list 命令
 * 列出交班记录
 */

import { Command } from 'commander';
import chalk, { ChalkInstance } from 'chalk';
import Table from 'cli-table3';
import { ArchiveManager } from '../../storage';
import { ShiftType } from '../../models';
import { handleError, getPatientCountColor, getTodoCountColor, tableColors } from '../../utils';

export function registerListCommand(program: Command): void {
  program
    .command('list')
    .description('列出交班记录（支持多条件过滤）')
    .option('-w, --ward <ward>', '按科室过滤')
    .option('-d, --date <date>', '按日期过滤 (YYYY-MM-DD)')
    .option('-s, --shift <shift>', '按班次过滤 (day/evening/night)')
    .option('-l, --limit <limit>', '限制返回条数', '20')
    .option('-o, --offset <offset>', '跳过条数', '0')
    .action(async (options) => {
      try {
        const archiveManager = new ArchiveManager();

        // 构建过滤条件
        const filter: any = {};
        if (options.ward) filter.ward = options.ward;
        if (options.date) filter.startDate = options.date;
        if (options.shift) {
          filter.shiftType = options.shift as ShiftType;
        }

        const records = await archiveManager.list(filter);
        const total = records.length;
        const limit = parseInt(options.limit);
        const offset = parseInt(options.offset);
        const paginatedRecords = records.slice(offset, offset + limit);

        if (paginatedRecords.length === 0) {
          console.log(chalk.yellow('\n暂无交班记录\n'));
          console.log(chalk.gray('提示: 使用 nsta add 新增交班记录\n'));
          return;
        }

        // 创建表格（带颜色表头）
        const table = new Table({
          head: [
            tableColors.header('日期'),
            tableColors.header('科室'),
            tableColors.header('班次'),
            tableColors.header('交班护士'),
            tableColors.header('患者'),
            tableColors.header('关注'),
            tableColors.header('待办'),
            tableColors.header('ID')
          ],
          colWidths: [12, 10, 8, 10, 8, 8, 8, 36]
        });

        for (const record of paginatedRecords) {
          const shiftNames: Record<string, string> = {
            [ShiftType.DAY]: '早班',
            [ShiftType.EVENING]: '中班',
            [ShiftType.NIGHT]: '夜班'
          };

          // 班次着色
          const shiftColors: Record<string, ChalkInstance> = {
            [ShiftType.DAY]: chalk.cyan,
            [ShiftType.EVENING]: chalk.magenta,
            [ShiftType.NIGHT]: chalk.blue
          };
          const shiftColorFn = shiftColors[record.shiftType] || chalk.gray;

          // 待办数量着色
          const pendingTodos = record.todos.filter((t: any) => !t.completed).length;

          table.push([
            tableColors.date(record.date),
            tableColors.ward(record.ward),
            shiftColorFn(shiftNames[record.shiftType] || record.shiftType),
            record.nurseName,
            getPatientCountColor(record.patients.length),
            record.attentionItems.length > 0
              ? chalk.yellow(record.attentionItems.length.toString())
              : chalk.gray('0'),
            getTodoCountColor(pendingTodos),
            tableColors.id(record.id.substring(0, 8) + '...')
          ]);
        }

        console.log(chalk.blue('\n◆ 交班记录列表'));
        console.log(chalk.gray('─'.repeat(70)));
        console.log(table.toString());
        console.log(chalk.gray(`\n显示 ${paginatedRecords.length}/${total} 条记录`));
        console.log(chalk.gray(`(偏移: ${offset}, 限制: ${limit})`));
        console.log(chalk.gray('─'.repeat(70)));
        console.log();

      } catch (error) {
        handleError(error, '列出交班记录');
      }
    });
}
