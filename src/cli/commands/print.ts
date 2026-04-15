/**
 * CLI print 命令
 * 生成交班回执并打印
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { ReceiptGenerator } from '../../reports';
import { ArchiveManager } from '../../storage';
import { handleError } from '../../utils';

export function registerPrintCommand(program: Command): void {
  program
    .command('print')
    .description('生成交班回执并打印')
    .option('-i, --id <id>', '按记录 ID 打印')
    .option('-w, --ward <ward>', '按科室批量打印')
    .option('-d, --date <date>', '按日期批量打印')
    .option('-s, --shift <shift>', '按班次过滤 (day/evening/night)')
    .option('--open', '生成后打开浏览器预览')
    .option('--printer', '调用系统打印对话框')
    .action(async (options) => {
      try {
        const archiveManager = new ArchiveManager();
        const receiptGenerator = new ReceiptGenerator({ archiveManager });

        // 确定要打印的记录
        let outputPath = '';

        if (options.id) {
          // 单条打印 - 使用 ID
          const record = await archiveManager.load(options.id);
          if (!record) {
            console.log(chalk.red(`错误: 未找到 ID 为 ${options.id} 的记录\n`));
            return;
          }

          console.log(chalk.blue(`\n=== 生成交班回执 ===\n`));
          console.log(chalk.gray(`  ${record.ward} | ${record.date} | ${record.shiftType}`));
          console.log(chalk.gray(`  交班护士: ${record.nurseName}`));
          console.log(chalk.gray(`  患者: ${record.patients.length} | 关注: ${record.attentionItems.length} | 待办: ${record.todos.length}`));

          const result = await receiptGenerator.generateAndSaveReceipt(record);
          outputPath = result.filePath;

          console.log(chalk.green(`\n✓ 回执已生成: ${outputPath}`));

          if (options.open) {
            const open = await import('open');
            await open.default(outputPath);
          }

        } else {
          // 批量打印 - 使用 ward + date
          if (!options.ward || !options.date) {
            console.log(chalk.red('\n错误: 批量打印需要指定 --ward 和 --date\n'));
            return;
          }

          const filter: any = { ward: options.ward };
          if (options.shift) filter.shiftType = options.shift;

          const records = await archiveManager.list(filter);

          // 按日期过滤
          const filtered = records.filter(r => r.date === options.date);

          if (filtered.length === 0) {
            console.log(chalk.yellow(`\n没有找到 ${options.ward} 在 ${options.date} 的交班记录\n`));
            return;
          }

          console.log(chalk.blue(`\n=== 批量生成交班回执 ===\n`));
          console.log(chalk.gray(`科室: ${options.ward} | 日期: ${options.date}`));
          console.log(chalk.gray(`找到 ${filtered.length} 条记录\n`));

          // 生成批量 HTML
          await receiptGenerator.batchPrint(options.ward, options.date);

          // 生成文件名
          outputPath = `reports/shift-receipt-batch-${options.ward}-${options.date}.html`;
          console.log(chalk.green(`✓ 批量回执已生成: ${outputPath}`));

          if (options.open) {
            const open = await import('open');
            await open.default(outputPath);
          }
        }

        if (options.printer) {
          console.log(chalk.yellow('\n提示: 请在打开的浏览器中使用 Ctrl+P (Cmd+P) 打印\n'));
        }

        console.log();

      } catch (error) {
        handleError(error, '生成交班回执');
      }
    });
}
