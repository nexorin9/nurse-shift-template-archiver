/**
 * CLI batch 命令
 * 批量操作工具：批量删除、批量导出
 */

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import * as fs from 'fs-extra';
import * as path from 'path';
import { ArchiveManager } from '../../storage/archive-manager';
import { ShiftRecord } from '../../models';
import { handleError } from '../../utils';

const LOG_FILE = 'logs/batch-operations.log';

/**
 * 记录操作日志
 */
async function logOperation(operation: string, details: string): Promise<void> {
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] ${operation}: ${details}\n`;

  try {
    await fs.ensureDir('logs');
    await fs.appendFile(LOG_FILE, logEntry);
  } catch {
    // Ignore log errors
  }
}

/**
 * 加载配置文件
 */
async function loadConfig(): Promise<{ archiveDir: string; dataDir: string }> {
  try {
    if (await fs.pathExists('config.json')) {
      const content = await fs.readJson('config.json');
      return {
        archiveDir: content.archiveDir || 'data/shifts',
        dataDir: content.dataDir || 'data'
      };
    }
  } catch {
    // ignore
  }
  return {
    archiveDir: 'data/shifts',
    dataDir: 'data'
  };
}

/**
 * 格式化日期范围
 */
function formatDateRange(startDate: string, endDate: string): string {
  return `${startDate} ~ ${endDate}`;
}

/**
 * 获取要删除的记录列表
 */
async function getRecordsToDelete(
  archiveManager: ArchiveManager,
  startDate: string,
  endDate: string,
  ward?: string
): Promise<ShiftRecord[]> {
  const filter: { startDate: string; endDate: string; ward?: string } = {
    startDate,
    endDate
  };
  if (ward) {
    filter.ward = ward;
  }
  return archiveManager.list(filter);
}

/**
 * 执行批量删除
 */
async function executeBatchDelete(
  archiveManager: ArchiveManager,
  records: ShiftRecord[],
  verbose: boolean
): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;

  for (const record of records) {
    try {
      const result = await archiveManager.delete(record.id);
      if (result) {
        success++;
        if (verbose) {
          console.log(chalk.gray(`  ✓ 已删除: ${record.date} ${record.ward} ${record.shiftType}`));
        }
      } else {
        failed++;
        console.log(chalk.yellow(`  ✗ 删除失败: ${record.id}`));
      }
    } catch (error) {
      failed++;
      console.log(chalk.red(`  ✗ 删除异常: ${record.id} - ${error}`));
    }
  }

  return { success, failed };
}

/**
 * 执行批量导出
 */
async function executeBatchExport(
  records: ShiftRecord[],
  outputPath: string,
  format: 'json' | 'csv'
): Promise<{ success: number; outputPath: string }> {
  if (format === 'json') {
    await fs.writeJson(outputPath, {
      exportedAt: new Date().toISOString(),
      totalRecords: records.length,
      records
    }, { spaces: 2 });
  } else {
    // CSV 导出
    const headers = [
      'ID', '日期', '科室', '班次', '交班护士',
      '患者数', '关注项数', '待办数', '摘要'
    ];
    const rows = records.map(r => [
      r.id,
      r.date,
      r.ward,
      r.shiftType,
      r.nurseName,
      r.patients?.length || 0,
      r.attentionItems?.length || 0,
      r.todos?.length || 0,
      (r.summary || '').replace(/[\r\n]+/g, ' ')
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    // UTF-8 BOM for Excel compatibility
    const bom = '\uFEFF';
    await fs.writeFile(outputPath, bom + csvContent, 'utf8');
  }

  return { success: records.length, outputPath };
}

export function registerBatchCommand(program: Command): void {
  const batch = program
    .command('batch')
    .description('批量操作工具（删除、导出）');

  // batch delete
  batch
    .command('delete')
    .description('按日期范围批量删除交班记录')
    .requiredOption('--start-date <date>', '开始日期 (YYYY-MM-DD)')
    .requiredOption('--end-date <date>', '结束日期 (YYYY-MM-DD)')
    .option('--ward <ward>', '科室/病区（可选）')
    .option('--force', '跳过确认直接删除（危险）')
    .option('-v, --verbose', '显示详细输出')
    .action(async (options) => {
      try {
        const config = await loadConfig();
        const archiveManager = new ArchiveManager(config.archiveDir);

        console.log(chalk.blue('\n=== 批量删除 ===\n'));

        // 获取要删除的记录
        const records = await getRecordsToDelete(
          archiveManager,
          options.startDate,
          options.endDate,
          options.ward
        );

        if (records.length === 0) {
          console.log(chalk.yellow('没有找到符合条件的记录\n'));
          return;
        }

        // 显示待删除记录概览
        console.log(chalk.cyan(`找到 ${records.length} 条记录将被删除:\n`));
        console.log(chalk.gray(`日期范围: ${formatDateRange(options.startDate, options.endDate)}`));
        if (options.ward) {
          console.log(chalk.gray(`科室: ${options.ward}`));
        }
        console.log();

        // 按科室分组统计
        const wardStats = new Map<string, number>();
        for (const record of records) {
          wardStats.set(record.ward, (wardStats.get(record.ward) || 0) + 1);
        }
        console.log(chalk.gray('科室分布:'));
        for (const [ward, count] of wardStats) {
          console.log(chalk.gray(`  ${ward}: ${count} 条`));
        }
        console.log();

        // 确认删除
        if (!options.force) {
          console.log(chalk.red('⚠️  此操作不可恢复！\n'));

          const { confirm } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: `确定要删除这 ${records.length} 条记录吗？`,
              default: false
            }
          ]);

          if (!confirm) {
            console.log(chalk.yellow('\n已取消删除\n'));
            return;
          }

          // 二次确认
          const { doubleConfirm } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'doubleConfirm',
              message: '再次确认删除操作？',
              default: false
            }
          ]);

          if (!doubleConfirm) {
            console.log(chalk.yellow('\n已取消删除\n'));
            return;
          }
        }

        // 执行删除
        console.log(chalk.blue('\n开始删除...\n'));
        const result = await executeBatchDelete(archiveManager, records, options.verbose);

        console.log();
        console.log(chalk.green(`✓ 删除完成: 成功 ${result.success} 条`) +
          (result.failed > 0 ? chalk.red(`, 失败 ${result.failed} 条`) : ''));
        console.log();

        // 记录日志
        await logOperation('BATCH_DELETE',
          `Deleted ${result.success} records, ${result.failed} failed. ` +
          `Date range: ${formatDateRange(options.startDate, options.endDate)}, ` +
          `Ward: ${options.ward || 'all'}`);

      } catch (error) {
        handleError(error, '批量删除');
      }
    });

  // batch export
  batch
    .command('export')
    .description('批量导出交班记录到文件')
    .requiredOption('--start-date <date>', '开始日期 (YYYY-MM-DD)')
    .requiredOption('--end-date <date>', '结束日期 (YYYY-MM-DD)')
    .option('--ward <ward>', '科室/病区（可选）')
    .option('--output <path>', '输出文件路径', 'exports/batch-export.json')
    .option('--format <format>', '导出格式 (json|csv)', 'json')
    .action(async (options) => {
      try {
        const config = await loadConfig();
        const archiveManager = new ArchiveManager(config.archiveDir);

        console.log(chalk.blue('\n=== 批量导出 ===\n'));

        // 获取要导出的记录
        const filter: { startDate: string; endDate: string; ward?: string } = {
          startDate: options.startDate,
          endDate: options.endDate
        };
        if (options.ward) {
          filter.ward = options.ward;
        }

        const records = await archiveManager.list(filter);

        if (records.length === 0) {
          console.log(chalk.yellow('没有找到符合条件的记录\n'));
          return;
        }

        // 显示导出概览
        console.log(chalk.cyan(`将导出 ${records.length} 条记录:\n`));
        console.log(chalk.gray(`日期范围: ${formatDateRange(options.startDate, options.endDate)}`));
        if (options.ward) {
          console.log(chalk.gray(`科室: ${options.ward}`));
        }
        console.log(chalk.gray(`格式: ${options.format.toUpperCase()}`));
        console.log(chalk.gray(`输出: ${options.output}`));
        console.log();

        // 确保输出目录存在
        const outputDir = path.dirname(options.output);
        await fs.ensureDir(outputDir);

        // 执行导出
        const format = options.format as 'json' | 'csv';
        const result = await executeBatchExport(records, options.output, format);

        console.log(chalk.green(`\n✓ 导出完成: ${result.success} 条记录`));
        console.log(chalk.cyan(`文件: ${result.outputPath}\n`));

        // 记录日志
        await logOperation('BATCH_EXPORT',
          `Exported ${result.success} records to ${result.outputPath}. ` +
          `Date range: ${formatDateRange(options.startDate, options.endDate)}, ` +
          `Ward: ${options.ward || 'all'}, Format: ${format}`);

      } catch (error) {
        handleError(error, '批量导出');
      }
    });
}