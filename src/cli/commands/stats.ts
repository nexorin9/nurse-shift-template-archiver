/**
 * CLI stats 命令
 * 趋势统计分析
 */

import { Command } from 'commander';
import chalk, { ChalkInstance } from 'chalk';
import { TrendAnalyzer } from '../../analytics';
import { TrendReportGenerator } from '../../reports';
import { ArchiveManager } from '../../storage';
import { ShiftType } from '../../models';
import { handleError, printColoredSection } from '../../utils';

export function registerStatsCommand(program: Command): void {
  program
    .command('stats')
    .description('趋势统计分析')
    .option('-w, --ward <ward>', '按科室过滤')
    .option('-s, --start-date <date>', '开始日期 (YYYY-MM-DD)')
    .option('-e, --end-date <date>', '结束日期 (YYYY-MM-DD)')
    .option('-o, --output <path>', 'HTML 报告输出路径')
    .option('--open', '生成报告后自动打开')
    .action(async (options) => {
      try {
        const archiveManager = new ArchiveManager();
        const trendAnalyzer = new TrendAnalyzer(archiveManager);

        // 构建过滤条件
        const filter: any = {};
        if (options.ward) filter.ward = options.ward;
        if (options.startDate) filter.startDate = options.startDate;
        if (options.endDate) filter.endDate = options.endDate;

        // 获取统计数据
        console.log(chalk.blue('\n◆ 趋势统计分析报告'));
        console.log(chalk.gray('═'.repeat(50)));

        // 按科室统计
        const wardStats = await trendAnalyzer.getShiftCountByWard(filter);
        if (wardStats.length > 0) {
          printColoredSection('各科室交班数量', chalk.cyan);
          for (const stat of wardStats) {
            const bar = '█'.repeat(Math.min(stat.count, 20));
            console.log(
              chalk.white(`  ${stat.ward}:`) +
              ' ' + chalk.green(bar) +
              chalk.gray(` (${stat.count}次)`)
            );
          }
          console.log();
        }

        // 按班次统计
        const shiftStats = await trendAnalyzer.getShiftCountByType(filter);
        const shiftNames: Record<string, string> = {
          [ShiftType.DAY]: '早班',
          [ShiftType.EVENING]: '中班',
          [ShiftType.NIGHT]: '夜班'
        };
        const shiftColors: Record<string, ChalkInstance> = {
          [ShiftType.DAY]: chalk.cyan,
          [ShiftType.EVENING]: chalk.magenta,
          [ShiftType.NIGHT]: chalk.blue
        };
        printColoredSection('各班次分布', chalk.cyan);
        for (const stat of shiftStats) {
          const bar = '█'.repeat(Math.min(stat.count, 20));
          const shiftName = shiftNames[stat.shiftType] || stat.shiftType;
          const colorFn = shiftColors[stat.shiftType] || chalk.green;
          console.log(
            colorFn(`  ◆ ${shiftName}`) +
            ' ' + chalk.green(bar) +
            chalk.gray(` (${stat.count}次)`)
          );
        }
        console.log();

        // 患者状态分布
        const conditionStats = await trendAnalyzer.getConditionDistribution(filter);
        if (conditionStats.total > 0) {
          printColoredSection('患者状态分布', chalk.cyan);
          const statusData = [
            { status: '稳定', statusEn: 'stable', count: conditionStats.stable, percent: conditionStats.stablePercent, color: chalk.green },
            { status: '观察', statusEn: 'observe', count: conditionStats.observe, percent: conditionStats.observePercent, color: chalk.yellow },
            { status: '危重', statusEn: 'critical', count: conditionStats.critical, percent: conditionStats.criticalPercent, color: chalk.red }
          ];
          for (const stat of statusData) {
            const bar = '█'.repeat(Math.max(1, Math.round(stat.count / 5)));
            console.log(
              stat.color(`  ◆ ${stat.status}`) +
              chalk.gray(` (${stat.statusEn}): `) +
              stat.color(bar) +
              chalk.gray(` ${stat.count}人 (${stat.percent}%)`)
            );
          }
          console.log();
        }

        // 高频关注事项
        const topAttention = await trendAnalyzer.getTopAttentionItems(5, filter);
        if (topAttention.length > 0) {
          printColoredSection('高频关注事项 Top5', chalk.cyan);
          for (let i = 0; i < topAttention.length; i++) {
            const item = topAttention[i];
            const rank = chalk.yellow(`[${i + 1}]`);
            const type = chalk.magenta(`[${item.itemType}]`);
            const count = chalk.green(`(${item.count}次)`);
            console.log(`  ${rank} ${type} ${count}`);
          }
          console.log();
        }

        // 完整性评分
        const completeness = await trendAnalyzer.getCompletenessScore(filter);
        printColoredSection('交班完整性评分', chalk.cyan);
        const scoreColor = completeness.overall >= 80 ? chalk.green :
                          completeness.overall >= 60 ? chalk.yellow : chalk.red;

        // 综合评分大数字显示
        console.log(
          chalk.gray(`  综合评分: `) +
          scoreColor(`★ ${completeness.overall.toFixed(1)}/100`)
        );

        // 分项评分条
        const metrics = [
          { label: '平均患者数/记录', value: completeness.averagePatientsPerRecord, max: 20 },
          { label: '有关注事项', value: completeness.attentionItemRate, max: 100, suffix: '%' },
          { label: '有待办事项', value: completeness.todoCompletionRate, max: 100, suffix: '%' },
          { label: '有摘要记录', value: completeness.summaryCompletionRate, max: 100, suffix: '%' }
        ];

        for (const metric of metrics) {
          const barLen = Math.round((metric.value / metric.max) * 15);
          const bar = '█'.repeat(barLen) + '░'.repeat(15 - barLen);
          const valueStr = metric.suffix ? `${metric.value}${metric.suffix}` : metric.value.toFixed(1);
          console.log(
            chalk.gray(`    ${metric.label}:`) + ' ' +
            chalk.blue(bar) + ' ' +
            chalk.gray(valueStr)
          );
        }

        console.log(chalk.gray(`  参与评分记录: ${completeness.totalRecords} 条`));
        console.log();

        // 生成 HTML 报告
        if (options.output || options.open) {
          console.log(chalk.blue('◐ 正在生成 HTML 报告...\n'));

          const outputPath = options.output || 'reports/trend-report.html';
          const reportGenerator = new TrendReportGenerator(archiveManager, 'reports');

          await reportGenerator.generateTrendReport({
            filter,
            outputDir: 'reports',
            title: '护理交班趋势分析报告'
          });

          console.log(chalk.green(`\n✓ 报告已生成: ${outputPath}`));

          if (options.open) {
            const open = await import('open');
            await open.default(outputPath);
          }
        }

        console.log(chalk.gray('═'.repeat(50)));
        console.log();

      } catch (error) {
        handleError(error, '趋势统计分析');
      }
    });
}
