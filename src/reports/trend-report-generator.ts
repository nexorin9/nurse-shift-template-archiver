/**
 * HTML 趋势报告生成器
 * 基于趋势分析结果，生成带 ECharts 可视化的 HTML 报告
 */

import * as path from 'path';
import * as fs from 'fs-extra';
import { TrendAnalyzer, WardShiftCount, ShiftTypeCount, ConditionDistribution, TopAttentionItem, TrendDataPoint, CompletenessScore } from '../analytics';
import { ArchiveFilter, ArchiveManager } from '../storage/archive-manager';
import { ShiftType, ConditionStatus } from '../models';

/**
 * 报告生成选项
 */
export interface TrendReportOptions {
  /** 报告标题 */
  title?: string;
  /** 过滤条件 */
  filter?: ArchiveFilter;
  /** 输出目录 */
  outputDir?: string;
}

/**
 * 生成的报告信息
 */
export interface GeneratedReport {
  /** 报告文件路径 */
  filePath: string;
  /** 报告标题 */
  title: string;
  /** 生成时间 */
  generatedAt: string;
}

/**
 * 图表数据接口
 */
export interface ChartData {
  wardChartData: { wards: string[]; counts: number[] };
  shiftTypeChartData: { types: string[]; counts: number[] };
  conditionChartData: { names: string[]; values: number[] };
  attentionChartData: { items: string[]; counts: number[] };
  monthlyChartData: { periods: string[]; counts: number[] };
}

/**
 * 趋势报告生成器类
 */
export class TrendReportGenerator {
  private trendAnalyzer: TrendAnalyzer;
  private templatePath: string;
  private outputDir: string;

  /**
   * 创建趋势报告生成器
   * @param archiveManager 存档管理器实例
   * @param outputDir 输出目录（默认 reports/）
   */
  constructor(archiveManager: ArchiveManager, outputDir: string = 'reports') {
    this.trendAnalyzer = new TrendAnalyzer(archiveManager);
    this.outputDir = outputDir;
    this.templatePath = path.join(__dirname, '..', '..', 'templates', 'trend-report.ejs');
  }

  /**
   * 生成趋势报告
   * @param options 报告生成选项
   * @returns 生成的报告信息
   */
  async generateTrendReport(options: TrendReportOptions = {}): Promise<GeneratedReport> {
    const {
      title = '护理交班趋势分析报告',
      filter = {},
      outputDir = this.outputDir
    } = options;

    // 确保输出目录存在
    await fs.ensureDir(outputDir);

    // 获取所有统计数据
    const [
      wardShiftCounts,
      shiftTypeCounts,
      conditionDistribution,
      topAttentionItems,
      monthlyTrend,
      completenessScore,
      summary
    ] = await Promise.all([
      this.trendAnalyzer.getShiftCountByWard(filter),
      this.trendAnalyzer.getShiftCountByType(filter),
      this.trendAnalyzer.getConditionDistribution(filter),
      this.trendAnalyzer.getTopAttentionItems(10, filter),
      this.trendAnalyzer.getMonthlyTrend(filter),
      this.trendAnalyzer.getCompletenessScore(filter),
      this.trendAnalyzer.getSummary(filter)
    ]);

    // 准备 ECharts 数据
    const chartData = this.prepareChartData(
      wardShiftCounts,
      shiftTypeCounts,
      conditionDistribution,
      topAttentionItems,
      monthlyTrend
    );

    // 生成文件名
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const fileName = `trend-report-${timestamp}.html`;
    const filePath = path.join(outputDir, fileName);

    // 渲染模板
    const htmlContent = await this.renderTemplate({
      title,
      generatedAt: new Date().toLocaleString('zh-CN'),
      summary,
      completenessScore,
      chartData
    });

    // 写入文件
    await fs.writeFile(filePath, htmlContent, 'utf-8');

    return {
      filePath,
      title,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * 准备图表数据
   */
  private prepareChartData(
    wardShiftCounts: WardShiftCount[],
    shiftTypeCounts: ShiftTypeCount[],
    conditionDistribution: ConditionDistribution,
    topAttentionItems: TopAttentionItem[],
    monthlyTrend: TrendDataPoint[]
  ): ChartData {
    // 科室交班数量图表数据
    const wardChartData = {
      wards: wardShiftCounts.map(w => w.ward),
      counts: wardShiftCounts.map(w => w.count)
    };

    // 班次分布图表数据
    const shiftTypeLabels: Record<ShiftType, string> = {
      [ShiftType.DAY]: '早班',
      [ShiftType.EVENING]: '中班',
      [ShiftType.NIGHT]: '夜班'
    };
    const shiftTypeChartData = {
      types: shiftTypeCounts.map(s => shiftTypeLabels[s.shiftType]),
      counts: shiftTypeCounts.map(s => s.count)
    };

    // 患者状态分布图表数据
    const conditionLabels: Record<ConditionStatus, string> = {
      [ConditionStatus.STABLE]: '病情稳定',
      [ConditionStatus.OBSERVE]: '需要观察',
      [ConditionStatus.CRITICAL]: '病情危重'
    };
    const conditionChartData = {
      names: [
        conditionLabels[ConditionStatus.STABLE],
        conditionLabels[ConditionStatus.OBSERVE],
        conditionLabels[ConditionStatus.CRITICAL]
      ],
      values: [
        conditionDistribution.stable,
        conditionDistribution.observe,
        conditionDistribution.critical
      ]
    };

    // 高频关注事项图表数据（用条形图替代词云）
    const attentionLabels: Record<string, string> = {
      'medication': '用药关注',
      'treatment': '治疗关注',
      'observation': '观察要点',
      'equipment': '设备/管道',
      'diet': '饮食关注',
      'psychological': '心理关注',
      'fall_risk': '跌倒风险',
      'other': '其他'
    };
    const attentionChartData = {
      items: topAttentionItems.map(a => attentionLabels[a.itemType] || a.itemType),
      counts: topAttentionItems.map(a => a.count)
    };

    // 月度趋势图表数据
    const monthlyChartData = {
      periods: monthlyTrend.map(m => m.period),
      counts: monthlyTrend.map(m => m.count)
    };

    return {
      wardChartData,
      shiftTypeChartData,
      conditionChartData,
      attentionChartData,
      monthlyChartData
    };
  }

  /**
   * 渲染 HTML 模板
   */
  private async renderTemplate(data: {
    title: string;
    generatedAt: string;
    summary: {
      totalRecords: number;
      totalPatients: number;
      totalAttentionItems: number;
      totalTodos: number;
      wardCount: number;
      dateRange: { start: string; end: string } | null;
    };
    completenessScore: CompletenessScore;
    chartData: ChartData;
  }): Promise<string> {
    // 动态导入 ejs
    const ejs = await import('ejs');

    // 检查模板是否存在
    let templateContent: string;
    try {
      templateContent = await fs.readFile(this.templatePath, 'utf-8');
    } catch {
      // 如果模板不存在，使用内联模板
      templateContent = this.getDefaultTemplate();
    }

    return ejs.render(templateContent, data);
  }

  /**
   * 获取默认内联模板
   */
  private getDefaultTemplate(): string {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><%= title %></title>
  <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif;
      background: #f5f7fa;
      padding: 20px;
      color: #333;
    }
    .container { max-width: 1200px; margin: 0 auto; }
    .header {
      background: linear-gradient(135deg, #1890ff 0%, #096dd9 100%);
      color: white;
      padding: 30px;
      border-radius: 12px;
      margin-bottom: 24px;
      box-shadow: 0 4px 12px rgba(24, 144, 255, 0.3);
    }
    .header h1 { font-size: 28px; margin-bottom: 8px; }
    .header .meta { opacity: 0.9; font-size: 14px; }
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .card {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }
    .card .label { color: #666; font-size: 14px; margin-bottom: 8px; }
    .card .value { font-size: 28px; font-weight: bold; color: #1890ff; }
    .card .unit { font-size: 14px; color: #999; margin-left: 4px; }
    .charts-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
      margin-bottom: 24px;
    }
    .chart-card {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }
    .chart-card.full-width { grid-column: 1 / -1; }
    .chart-card h3 { font-size: 16px; color: #333; margin-bottom: 16px; border-left: 4px solid #1890ff; padding-left: 12px; }
    .chart { height: 300px; }
    .chart.wide { height: 350px; }
    .completeness-section {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
      margin-bottom: 24px;
    }
    .completeness-section h3 { font-size: 16px; margin-bottom: 16px; border-left: 4px solid #52c41a; padding-left: 12px; }
    .completeness-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
    }
    .completeness-item { display: flex; justify-content: space-between; padding: 12px; background: #fafafa; border-radius: 6px; }
    .completeness-item .label { color: #666; }
    .completeness-item .value { font-weight: bold; color: #1890ff; }
    .overall-score { text-align: center; padding: 24px; background: linear-gradient(135deg, #f6ffed 0%, #d9f7be 100%); border-radius: 8px; margin-bottom: 20px; }
    .overall-score .score { font-size: 48px; font-weight: bold; color: #52c41a; }
    .overall-score .label { color: #666; margin-top: 8px; }
    .footer { text-align: center; color: #999; font-size: 12px; margin-top: 24px; padding: 16px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1><%= title %></h1>
      <div class="meta">生成时间：<%= generatedAt %></div>
    </div>

    <div class="summary-cards">
      <div class="card">
        <div class="label">交班记录总数</div>
        <div class="value"><%= summary.totalRecords %></div>
      </div>
      <div class="card">
        <div class="label">患者总数</div>
        <div class="value"><%= summary.totalPatients %></div>
      </div>
      <div class="card">
        <div class="label">重点关注事项</div>
        <div class="value"><%= summary.totalAttentionItems %></div>
      </div>
      <div class="card">
        <div class="label">待办事项</div>
        <div class="value"><%= summary.totalTodos %></div>
      </div>
      <div class="card">
        <div class="label">覆盖科室数</div>
        <div class="value"><%= summary.wardCount %></div>
      </div>
    </div>

    <div class="completeness-section">
      <h3>交班完整性评分</h3>
      <div class="overall-score">
        <div class="score"><%= completenessScore.overall %></div>
        <div class="label">综合评分 (满分 100)</div>
      </div>
      <div class="completeness-grid">
        <div class="completeness-item"><span class="label">总记录数</span><span class="value"><%= completenessScore.totalRecords %></span></div>
        <div class="completeness-item"><span class="label">平均患者数/记录</span><span class="value"><%= completenessScore.averagePatientsPerRecord %></span></div>
        <div class="completeness-item"><span class="label">有关注事项记录占比</span><span class="value"><%= completenessScore.attentionItemRate %>%</span></div>
        <div class="completeness-item"><span class="label">有待办事项记录占比</span><span class="value"><%= completenessScore.todoCompletionRate %>%</span></div>
        <div class="completeness-item"><span class="label">有摘要记录占比</span><span class="value"><%= completenessScore.summaryCompletionRate %>%</span></div>
      </div>
    </div>

    <div class="charts-grid">
      <div class="chart-card">
        <h3>各科室交班数量分布</h3>
        <div id="wardChart" class="chart"></div>
      </div>
      <div class="chart-card">
        <h3>患者状态分布</h3>
        <div id="conditionChart" class="chart"></div>
      </div>
      <div class="chart-card">
        <h3>高频关注事项 Top 10</h3>
        <div id="attentionChart" class="chart"></div>
      </div>
      <div class="chart-card">
        <h3>月度交班数量趋势</h3>
        <div id="monthlyChart" class="chart"></div>
      </div>
    </div>

    <div class="footer">
      <p>护理交班趋势分析报告 - 由 NSTA CLI 工具生成</p>
    </div>
  </div>

  <script>
    // 科室交班数量分布 - 柱状图
    var wardChart = echarts.init(document.getElementById('wardChart'));
    wardChart.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: { type: 'category', data: <%- JSON.stringify(chartData.wardChartData.wards) %>, axisLabel: { rotate: 30 } },
      yAxis: { type: 'value', name: '交班次数' },
      series: [{
        type: 'bar',
        data: <%- JSON.stringify(chartData.wardChartData.counts) %>,
        itemStyle: { color: '#1890ff' },
        label: { show: true, position: 'top' }
      }]
    });

    // 患者状态分布 - 饼图
    var conditionChart = echarts.init(document.getElementById('conditionChart'));
    conditionChart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: '5%', left: 'center' },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, formatter: '{b}: {c}' },
        data: [
          { value: <%= chartData.conditionChartData.values[0] %>, name: <%= JSON.stringify(chartData.conditionChartData.names[0]) %>, itemStyle: { color: '#52c41a' } },
          { value: <%= chartData.conditionChartData.values[1] %>, name: <%= JSON.stringify(chartData.conditionChartData.names[1]) %>, itemStyle: { color: '#faad14' } },
          { value: <%= chartData.conditionChartData.values[2] %>, name: <%= JSON.stringify(chartData.conditionChartData.names[2]) %>, itemStyle: { color: '#ff4d4f' } }
        ]
      }]
    });

    // 高频关注事项 - 横向条形图
    var attentionChart = echarts.init(document.getElementById('attentionChart'));
    attentionChart.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: '3%', right: '8%', bottom: '3%', containLabel: true },
      xAxis: { type: 'value', name: '出现次数' },
      yAxis: { type: 'category', data: <%- JSON.stringify(chartData.attentionChartData.items) %>.reverse(), axisLabel: { width: 80, overflow: 'truncate' } },
      series: [{
        type: 'bar',
        data: <%- JSON.stringify(chartData.attentionChartData.counts) %>.reverse(),
        itemStyle: { color: '#722ed1' },
        label: { show: true, position: 'right' }
      }]
    });

    // 月度趋势 - 折线图
    var monthlyChart = echarts.init(document.getElementById('monthlyChart'));
    monthlyChart.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: { type: 'category', data: <%- JSON.stringify(chartData.monthlyChartData.periods) %>, boundaryGap: false },
      yAxis: { type: 'value', name: '交班次数' },
      series: [{
        type: 'line',
        data: <%- JSON.stringify(chartData.monthlyChartData.counts) %>,
        smooth: true,
        itemStyle: { color: '#13c2c2' },
        areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(19, 194, 194, 0.3)' }, { offset: 1, color: 'rgba(19, 194, 194, 0.05)' }]) },
        label: { show: true, position: 'top' }
      }]
    });

    // 响应式
    window.addEventListener('resize', function() {
      wardChart.resize();
      conditionChart.resize();
      attentionChart.resize();
      monthlyChart.resize();
    });
  </script>
</body>
</html>
    `;
  }
}
