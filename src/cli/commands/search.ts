/**
 * CLI search 命令
 * 多维度检索交班记录
 */

import { Command } from 'commander';
import chalk from 'chalk';
import Table from 'cli-table3';
import { SearchEngine, SearchQuery, SearchResult } from '../../search/query-builder';
import { ArchiveManager } from '../../storage';
import { ShiftType } from '../../models';
import { handleError } from '../../utils';

/**
 * 高亮关键词
 */
function highlightKeyword(text: string, keyword: string): string {
  if (!keyword) return text;
  const lowerText = text.toLowerCase();
  const lowerKeyword = keyword.toLowerCase();
  const index = lowerText.indexOf(lowerKeyword);
  if (index === -1) return text;
  return (
    text.substring(0, index) +
    chalk.yellow(text.substring(index, index + keyword.length)) +
    text.substring(index + keyword.length)
  );
}

/**
 * 打印搜索结果详情
 */
function printSearchResult(result: SearchResult, keyword?: string): void {
  const { record, matchReasons } = result;
  const shiftNames: Record<string, string> = {
    [ShiftType.DAY]: '早班',
    [ShiftType.EVENING]: '中班',
    [ShiftType.NIGHT]: '夜班'
  };

  console.log(chalk.blue('\n--- 交班记录 ---'));
  console.log(chalk.cyan(`日期: ${record.date} | 科室: ${record.ward} | 班次: ${shiftNames[record.shiftType] || record.shiftType} | 护士: ${record.nurseName}`));
  console.log(chalk.gray(`匹配原因: ${matchReasons.join(', ')}`));

  // 匹配的患者
  if (keyword) {
    const matchedPatients = record.patients.filter(p =>
      p.name.toLowerCase().includes(keyword.toLowerCase()) ||
      p.bedNumber.toLowerCase().includes(keyword.toLowerCase()) ||
      p.diagnosis.toLowerCase().includes(keyword.toLowerCase())
    );

    if (matchedPatients.length > 0) {
      console.log(chalk.green('\n匹配的患者:'));
      for (const patient of matchedPatients) {
        console.log(`  床位 ${highlightKeyword(patient.bedNumber, keyword)} | ${highlightKeyword(patient.name, keyword)} | ${patient.conditionStatus} | ${highlightKeyword(patient.diagnosis, keyword)}`);
      }
    }

    // 匹配的关注事项
    const matchedAttentionItems = record.attentionItems.filter(item =>
      item.description.toLowerCase().includes(keyword.toLowerCase())
    );

    if (matchedAttentionItems.length > 0) {
      console.log(chalk.green('\n匹配的关注事项:'));
      for (const item of matchedAttentionItems) {
        console.log(`  [${item.itemType}] ${highlightKeyword(item.description, keyword)} (优先级: ${item.priority})`);
      }
    }
  } else {
    // 显示所有患者简要信息
    console.log(chalk.green(`\n患者 (${record.patients.length}人):`));
    for (const patient of record.patients) {
      console.log(`  床位 ${patient.bedNumber} | ${patient.name} | ${patient.conditionStatus}`);
    }
  }

  // 待办事项
  if (record.todos.length > 0) {
    const pendingTodos = record.todos.filter(t => !t.completed);
    if (pendingTodos.length > 0) {
      console.log(chalk.yellow(`\n待办事项 (${pendingTodos.length}项):`));
      for (const todo of pendingTodos) {
        console.log(`  □ ${todo.description}`);
      }
    }
  }
}

/**
 * 注册 search 命令
 */
export function registerSearchCommand(program: Command): void {
  program
    .command('search')
    .description('多维度检索交班记录（患者姓名、床位号、关键词等）')
    .option('-p, --patient <name>', '按患者姓名搜索')
    .option('-b, --bed <bedNumber>', '按床位号搜索')
    .option('-k, --keyword <text>', '关键词搜索（关注事项、诊断、摘要）')
    .option('-d, --date <date>', '按日期搜索 (YYYY-MM-DD)')
    .option('-w, --ward <ward>', '按科室搜索')
    .option('-s, --shift <shift>', '按班次搜索 (day/evening/night)')
    .option('-l, --limit <limit>', '限制返回条数', '20')
    .action(async (options) => {
      try {
        const archiveManager = new ArchiveManager();
        const searchEngine = new SearchEngine(archiveManager);

        // 构建查询条件
        const query: SearchQuery = {};

        if (options.patient) {
          query.patientName = options.patient;
          query.matchMode = 'fuzzy';
        }

        if (options.bed) {
          query.bedNumber = options.bed;
        }

        if (options.keyword) {
          query.keyword = options.keyword;
        }

        if (options.date) {
          query.startDate = options.date;
          query.endDate = options.date;
        }

        if (options.ward) {
          query.ward = options.ward;
        }

        if (options.shift) {
          query.shiftType = options.shift as ShiftType;
        }

        // 如果没有任何搜索条件，显示帮助
        if (!options.patient && !options.bed && !options.keyword && !options.date && !options.ward && !options.shift) {
          console.log(chalk.yellow('\n请提供搜索条件:\n'));
          console.log(chalk.gray('  --patient <姓名>  按患者姓名搜索（支持模糊匹配）'));
          console.log(chalk.gray('  --bed <床位号>   按床位号搜索'));
          console.log(chalk.gray('  --keyword <词>  关键词搜索（关注事项、诊断、摘要）'));
          console.log(chalk.gray('  --date <日期>    按日期搜索 (YYYY-MM-DD)'));
          console.log(chalk.gray('  --ward <科室>    按科室搜索'));
          console.log(chalk.gray('  --shift <班次>   按班次搜索 (day/evening/night)'));
          console.log(chalk.gray('  --limit <数量>   限制返回条数（默认20）\n'));
          return;
        }

        // 执行搜索
        const results = await searchEngine.search(query);
        const total = results.length;
        const limit = parseInt(options.limit);
        const limitedResults = results.slice(0, limit);

        if (total === 0) {
          console.log(chalk.yellow('\n未找到匹配的交班记录\n'));
          console.log(chalk.gray('提示:'));
          if (options.patient) console.log(chalk.gray(`  - 检查患者姓名 "${options.patient}" 是否正确`));
          if (options.bed) console.log(chalk.gray(`  - 检查床位号 "${options.bed}" 是否正确`));
          if (options.keyword) console.log(chalk.gray(`  - 关键词 "${options.keyword}" 未找到匹配`));
          if (options.date) console.log(chalk.gray(`  - 日期 "${options.date}" 没有交班记录`));
          if (options.ward) console.log(chalk.gray(`  - 科室 "${options.ward}" 没有交班记录`));
          if (options.shift) console.log(chalk.gray(`  - 班次 "${options.shift}" 没有交班记录`));
          console.log(chalk.gray(`  - 使用 list 命令查看所有记录\n`));
          return;
        }

        // 打印统计信息
        console.log(chalk.blue('\n=== 搜索结果 ===\n'));
        console.log(chalk.green(`找到 ${total} 条匹配的记录`));

        // 获取统计信息
        const stats = await searchEngine.getSearchStats(results);
        console.log(chalk.gray(`科室分布: ${Object.entries(stats.byWard).map(([w, c]) => `${w}(${c})`).join(', ')}`));
        console.log(chalk.gray(`班次分布: ${Object.entries(stats.byShiftType).map(([s, c]) => `${s}(${c})`).join(', ')}`));

        // 简略结果表格
        const table = new Table({
          head: ['日期', '科室', '班次', '护士', '患者数', '匹配原因'],
          colWidths: [12, 10, 8, 10, 8, 40]
        });

        const shiftNames: Record<string, string> = {
          [ShiftType.DAY]: '早班',
          [ShiftType.EVENING]: '中班',
          [ShiftType.NIGHT]: '夜班'
        };

        for (const result of limitedResults) {
          const record = result.record;
          table.push([
            record.date,
            record.ward,
            shiftNames[record.shiftType] || record.shiftType,
            record.nurseName,
            record.patients.length.toString(),
            result.matchReasons.slice(0, 2).join('; ')
          ]);
        }

        console.log(table.toString());

        if (total > limit) {
          console.log(chalk.gray(`\n显示前 ${limit}/${total} 条记录`));
        }

        // 详细预览
        const highlightTerm = options.keyword || options.patient || options.bed;
        if (highlightTerm) {
          console.log(chalk.blue('\n--- 详细信息 (前3条) ---\n'));
          for (let i = 0; i < Math.min(3, limitedResults.length); i++) {
            printSearchResult(limitedResults[i], highlightTerm);
          }
        }

        console.log(chalk.gray('\n提示: 使用 search --help 查看更多搜索选项\n'));

      } catch (error) {
        handleError(error, '搜索交班记录');
      }
    });
}
