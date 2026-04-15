/**
 * HTML 打印视图生成器
 * 生成 A5 尺寸交班回执 HTML，支持浏览器打印
 */

import * as path from 'path';
import * as fs from 'fs-extra';
import { exec } from 'child_process';
import { promisify } from 'util';
import { ShiftRecord, ShiftType, ConditionStatus, AttentionItemType, Priority } from '../models';
import { ArchiveManager } from '../storage/archive-manager';

const execAsync = promisify(exec);

/**
 * 标签映射
 */
const SHIFT_LABELS: Record<ShiftType, string> = {
  [ShiftType.DAY]: '早班',
  [ShiftType.EVENING]: '中班',
  [ShiftType.NIGHT]: '夜班'
};

const CONDITION_LABELS: Record<ConditionStatus, string> = {
  [ConditionStatus.STABLE]: '病情稳定',
  [ConditionStatus.OBSERVE]: '需要观察',
  [ConditionStatus.CRITICAL]: '病情危重'
};

const ATTENTION_LABELS: Record<AttentionItemType, string> = {
  [AttentionItemType.MEDICATION]: '用药关注',
  [AttentionItemType.TREATMENT]: '治疗关注',
  [AttentionItemType.OBSERVATION]: '观察要点',
  [AttentionItemType.EQUIPMENT]: '设备/管道',
  [AttentionItemType.DIET]: '饮食关注',
  [AttentionItemType.PSYCHOLOGICAL]: '心理关注',
  [AttentionItemType.FALL_RISK]: '跌倒风险',
  [AttentionItemType.OTHER]: '其他'
};

const PRIORITY_LABELS: Record<Priority, string> = {
  [Priority.LOW]: '低',
  [Priority.NORMAL]: '普通',
  [Priority.HIGH]: '高',
  [Priority.URGENT]: '紧急'
};

/**
 * 生成回执的选项
 */
export interface ReceiptOptions {
  /** 存档管理器实例（用于批量打印时加载记录） */
  archiveManager?: ArchiveManager;
  /** 输出目录 */
  outputDir?: string;
  /** 模板路径（可选，默认使用内置模板） */
  templatePath?: string;
}

/**
 * 生成结果信息
 */
export interface GeneratedReceipt {
  /** 回执文件路径 */
  filePath: string;
  /** 记录 ID 或筛选条件 */
  identifier: string;
  /** 生成时间 */
  generatedAt: string;
}

/**
 * 回执生成器类
 */
export class ReceiptGenerator {
  private archiveManager: ArchiveManager;
  private templatePath: string;
  private outputDir: string;

  /**
   * 创建回执生成器
   * @param options 配置选项
   */
  constructor(options: ReceiptOptions = {}) {
    this.archiveManager = options.archiveManager || new ArchiveManager();
    this.outputDir = options.outputDir || 'reports';
    this.templatePath = options.templatePath ||
      path.join(__dirname, '..', '..', 'templates', 'shift-receipt.ejs');
  }

  /**
   * 生成单条交班回执 HTML
   * @param record 交班记录
   * @returns HTML 字符串
   */
  async generateReceipt(record: ShiftRecord): Promise<string> {
    const ejs = await import('ejs');
    const templateContent = await this.getTemplateContent();

    const html = ejs.render(templateContent, {
      shiftRecord: record,
      isBatch: false,
      shiftLabels: SHIFT_LABELS,
      conditionLabels: CONDITION_LABELS,
      attentionLabels: ATTENTION_LABELS,
      priorityLabels: PRIORITY_LABELS,
      generatedAt: new Date().toLocaleString('zh-CN')
    });

    return html;
  }

  /**
   * 生成并保存单条交班回执
   * @param record 交班记录
   * @returns 生成结果信息
   */
  async generateAndSaveReceipt(record: ShiftRecord): Promise<GeneratedReceipt> {
    const html = await this.generateReceipt(record);
    await fs.ensureDir(this.outputDir);

    const fileName = `shift-receipt-${record.ward}-${record.date}-${record.shiftType}.html`;
    const filePath = path.join(this.outputDir, fileName);

    await fs.writeFile(filePath, html, 'utf-8');

    return {
      filePath,
      identifier: record.id,
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * 打印指定记录（通过浏览器打开并打印）
   * @param id 记录 ID
   * @returns 生成的文件路径
   */
  async printReceipt(id: string): Promise<string> {
    const record = await this.archiveManager.load(id);
    if (!record) {
      throw new Error(`未找到 ID 为 "${id}" 的交班记录`);
    }

    const result = await this.generateAndSaveReceipt(record);
    await this.openInBrowser(result.filePath, true);

    return result.filePath;
  }

  /**
   * 批量打印回执（按科室+日期打印所有交班记录）
   * @param ward 科室名称
   * @param date 日期 (YYYY-MM-DD)
   * @returns 生成的文件路径
   */
  async batchPrint(ward: string, date: string): Promise<string> {
    const records = await this.archiveManager.list({ ward, shiftType: undefined });
    const filtered = records.filter(r => r.date === date);

    if (filtered.length === 0) {
      throw new Error(`在 ${ward} 科室 ${date} 未找到任何交班记录`);
    }

    // 按班次排序：早班 → 中班 → 夜班
    const sorted = filtered.sort((a, b) => {
      const order = { [ShiftType.DAY]: 0, [ShiftType.EVENING]: 1, [ShiftType.NIGHT]: 2 };
      return order[a.shiftType] - order[b.shiftType];
    });

    // 生成批量 HTML
    const html = await this.generateBatchReceipt(sorted, ward, date);
    await fs.ensureDir(this.outputDir);

    const fileName = `shift-receipt-batch-${ward}-${date}.html`;
    const filePath = path.join(this.outputDir, fileName);

    await fs.writeFile(filePath, html, 'utf-8');

    return filePath;
  }

  /**
   * 生成批量回执 HTML
   */
  private async generateBatchReceipt(
    records: ShiftRecord[],
    ward: string,
    date: string
  ): Promise<string> {
    const ejs = await import('ejs');
    const templateContent = await this.getTemplateContent();

    const parts: string[] = [];
    for (const record of records) {
      const recordHtml = ejs.render(templateContent, {
        shiftRecord: record,
        isBatch: false,
        shiftLabels: SHIFT_LABELS,
        conditionLabels: CONDITION_LABELS,
        attentionLabels: ATTENTION_LABELS,
        priorityLabels: PRIORITY_LABELS,
        generatedAt: new Date().toLocaleString('zh-CN')
      });

      parts.push(`<div style="page-break-after: always; margin-bottom: 20px;">${recordHtml}</div>`);
    }

    const batchHeader = `
      <div style="text-align: center; padding: 10px; background: #f5f5f5; border-bottom: 2px solid #333; margin-bottom: 10px;">
        <h2 style="font-size: 18px;">护理交班批量回执</h2>
        <div style="font-size: 12px; color: #666;">科室：${ward} | 日期：${date} | 共 ${records.length} 份 | 生成时间：${new Date().toLocaleString('zh-CN')}</div>
      </div>
    `;

    const footer = `
      <div style="text-align: center; padding: 10px; color: #999; font-size: 10px; border-top: 1px solid #ccc; margin-top: 10px;">
        由 NSTA CLI 工具生成
      </div>
    `;

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>护理交班批量回执 - ${ward} - ${date}</title>
  <style>
    @page { size: A5 portrait; margin: 10mm; }
    body { font-family: 'Microsoft YaHei', 'PingFang SC', sans-serif; font-size: 12px; width: 148mm; margin: 0 auto; background: #fff; }
    .receipt { width: 100%; border: 1px solid #333; padding: 8px; margin-bottom: 10px; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
  </style>
</head>
<body>
  ${batchHeader}
  ${parts.join('\n')}
  ${footer}
</body>
</html>`;
  }

  /**
   * 在浏览器中打开文件
   * @param filePath 文件路径
   * @param print 是否自动打印
   */
  private async openInBrowser(filePath: string, print: boolean = false): Promise<void> {
    const absPath = path.resolve(filePath);

    try {
      if (process.platform === 'win32') {
        if (print) {
          await execAsync(`start "" "${absPath}"`);
        } else {
          await execAsync(`start "" "${absPath}"`);
        }
      } else if (process.platform === 'darwin') {
        await execAsync(`open "${absPath}"`);
      } else {
        await execAsync(`xdg-open "${absPath}"`);
      }
    } catch {
      // 静默忽略打开失败
    }
  }

  /**
   * 获取模板内容
   */
  private async getTemplateContent(): Promise<string> {
    try {
      return await fs.readFile(this.templatePath, 'utf-8');
    } catch {
      // 如果模板不存在，使用内联模板
      return this.getInlineTemplate();
    }
  }

  /**
   * 内联回执模板（当模板文件不存在时使用）
   */
  private getInlineTemplate(): string {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>护理交班回执 - <%= shiftRecord.date %> - <%= shiftRecord.ward %></title>
  <style>
    @page { size: A5 portrait; margin: 10mm; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Microsoft YaHei', sans-serif; font-size: 12px; width: 148mm; background: #fff; }
    .receipt { width: 100%; border: 1px solid #333; padding: 8px; }
    .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 6px; margin-bottom: 6px; }
    .header h1 { font-size: 18px; font-weight: bold; letter-spacing: 2px; }
    .header-meta { display: flex; justify-content: space-between; font-size: 10px; margin-top: 4px; color: #555; }
    .section { margin-bottom: 6px; }
    .section-title { font-size: 11px; font-weight: bold; background: #f0f0f0; padding: 3px 6px; border: 1px solid #ccc; margin-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; }
    th, td { border: 1px solid #ccc; padding: 3px 5px; text-align: left; vertical-align: top; }
    th { background: #f9f9f9; font-weight: bold; width: 20%; }
    .status-stable { color: #52c41a; font-weight: bold; }
    .status-observe { color: #faad14; font-weight: bold; }
    .status-critical { color: #ff4d4f; font-weight: bold; }
    .priority-urgent { color: #ff4d4f; }
    .priority-high { color: #fa8c16; }
    .priority-normal { color: #1890ff; }
    .priority-low { color: #999; }
    .attention-list, .todo-list { list-style: none; }
    .attention-list li, .todo-list li { padding: 2px 0; border-bottom: 1px dotted #ddd; font-size: 10px; }
    .badge { display: inline-block; padding: 0 3px; border-radius: 2px; font-size: 9px; margin-right: 3px; }
    .badge-medication { background: #e6f7ff; color: #1890ff; }
    .badge-treatment { background: #f6ffed; color: #52c41a; }
    .badge-observation { background: #fff7e6; color: #fa8c16; }
    .badge-equipment { background: #f9f0ff; color: #722ed1; }
    .badge-diet { background: #fff1f0; color: #eb2f96; }
    .badge-psychological { background: #f0f5ff; color: #2f54eb; }
    .badge-fall_risk { background: #fff1f0; color: #ff4d4f; }
    .badge-other { background: #f5f5f5; color: #666; }
    .summary-text { font-size: 10px; line-height: 1.6; padding: 4px; background: #fafafa; border: 1px solid #eee; min-height: 30px; }
    .signature-block { display: flex; justify-content: space-between; margin-top: 8px; padding-top: 6px; border-top: 1px solid #ccc; }
    .signature-item { text-align: center; width: 45%; font-size: 10px; }
    .signature-line { border-top: 1px solid #333; margin-top: 20px; padding-top: 3px; }
    .footer { text-align: center; font-size: 8px; color: #999; margin-top: 4px; }
    .no-data { text-align: center; color: #999; font-size: 10px; padding: 8px; }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <h1>护理交班回执</h1>
      <div class="header-meta">
        <span>日期：<%= shiftRecord.date %></span>
        <span>班次：<%= shiftLabels[shiftRecord.shiftType] %></span>
        <span>科室：<%= shiftRecord.ward %></span>
      </div>
    </div>

    <div class="section">
      <div class="section-title">交班信息</div>
      <table>
        <tr>
          <th>交班护士</th>
          <td><%= shiftRecord.nurseName %></td>
          <th>接班护士</th>
          <td><%= shiftRecord.receiverName || '（待填写）' %></td>
        </tr>
      </table>
    </div>

    <div class="section">
      <div class="section-title">床位一览表（<%= shiftRecord.patients.length %> 名患者）</div>
      <% if (shiftRecord.patients.length > 0) { %>
      <table>
        <thead>
          <tr>
            <th>床位</th><th>姓名</th><th>性别</th><th>年龄</th><th>诊断</th><th>状态</th>
          </tr>
        </thead>
        <tbody>
          <% shiftRecord.patients.forEach(function(p) { %>
          <tr>
            <td><strong><%= p.bedNumber %></strong></td>
            <td><%= p.name %></td>
            <td><%= p.gender === 'M' ? '男' : '女' %></td>
            <td><%= p.age %></td>
            <td><%= p.diagnosis %></td>
            <td class="status-<%= p.conditionStatus %>"><%= conditionLabels[p.conditionStatus] %></td>
          </tr>
          <% }); %>
        </tbody>
      </table>
      <% } else { %>
      <div class="no-data">暂无患者信息</div>
      <% } %>
    </div>

    <% if (shiftRecord.attentionItems.length > 0) { %>
    <div class="section">
      <div class="section-title">重点关注事项（<%= shiftRecord.attentionItems.length %> 项）</div>
      <ul class="attention-list">
        <% shiftRecord.attentionItems.forEach(function(item) { %>
        <li>
          <span class="badge badge-<%= item.itemType %>"><%= attentionLabels[item.itemType] %></span>
          <strong>[<%= item.patientBed %> <%= item.patientName %>]</strong>
          <%= item.description %>
          <span class="priority-<%= item.priority %>">【<%= priorityLabels[item.priority] %>】</span>
        </li>
        <% }); %>
      </ul>
    </div>
    <% } %>

    <% if (shiftRecord.todos.length > 0) { %>
    <div class="section">
      <div class="section-title">待办事项（<%= shiftRecord.todos.length %> 项）</div>
      <ul class="todo-list">
        <% shiftRecord.todos.forEach(function(todo) { %>
        <li>
          <% if (todo.completed) { %>✓<% } else { %>○<% } %>
          <%= todo.description %>
          <% if (todo.assignee) { %> → <%= todo.assignee %><% } %>
          <% if (todo.deadline) { %>（<%= todo.deadline %>）<% } %>
        </li>
        <% }); %>
      </ul>
    </div>
    <% } %>

    <% if (shiftRecord.summary) { %>
    <div class="section">
      <div class="section-title">交班摘要</div>
      <div class="summary-text"><%= shiftRecord.summary %></div>
    </div>
    <% } %>

    <div class="signature-block">
      <div class="signature-item">
        <div>交班护士签字：</div>
        <div class="signature-line"><%= shiftRecord.nurseName %></div>
      </div>
      <div class="signature-item">
        <div>接班护士签字：</div>
        <div class="signature-line"><%= shiftRecord.receiverName || '' %></div>
      </div>
    </div>

    <div class="footer">
      记录ID：<%= shiftRecord.id %> | 生成时间：<%= generatedAt %> | 由 NSTA CLI 工具生成
    </div>
  </div>
</body>
</html>`;
  }
}