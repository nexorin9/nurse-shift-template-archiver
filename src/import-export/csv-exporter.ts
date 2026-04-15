/**
 * CSV 导出器
 * 支持将交班记录导出为 CSV 格式
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { ShiftRecord } from '../models';
import { ArchiveManager } from '../storage';

/**
 * CSV 导出选项
 */
export interface CsvExportOptions {
  /** 输出文件路径 */
  outputPath: string;
  /** 过滤条件 */
  filter?: {
    startDate?: string;
    endDate?: string;
    ward?: string;
    shiftType?: string;
  };
  /** 是否包含表头 */
  includeHeader?: boolean;
  /** 编码格式 */
  encoding?: 'utf-8' | 'utf-8-bom';
}

/**
 * CSV 导出结果
 */
export interface CsvExportResult {
  success: boolean;
  filePath: string;
  recordCount: number;
  message: string;
}

/**
 * CSV 导出器类
 */
export class CsvExporter {
  private archiveManager: ArchiveManager;

  constructor(archiveManager?: ArchiveManager) {
    this.archiveManager = archiveManager || new ArchiveManager();
  }

  /**
   * 将值转换为 CSV 安全格式
   */
  private toCSVValue(value: any): string {
    if (value === null || value === undefined) {
      return '';
    }
    const str = String(value);
    // 如果包含逗号、引号或换行符，需要用引号包裹
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * 将记录转换为 CSV 行
   */
  private recordToCSVLine(record: ShiftRecord): string[] {
    // 主记录字段
    const mainFields = [
      record.date,
      record.shiftType,
      record.ward,
      record.nurseName,
      record.receiverName || '',
      record.summary
    ];

    // 如果没有患者，返回单条主记录行
    if (!record.patients || record.patients.length === 0) {
      return [mainFields.join(',')];
    }

    const lines: string[] = [];

    // 为每个患者创建一行
    for (let i = 0; i < record.patients.length; i++) {
      const patient = record.patients[i];

      if (i === 0) {
        // 第一行包含主记录信息
        const patientFields = [
          patient.bedNumber,
          patient.name,
          patient.gender,
          patient.age,
          patient.diagnosis,
          patient.conditionStatus,
          patient.isKeyPatient ? '是' : '否',
          patient.attentionReason || ''
        ];
        lines.push([...mainFields, ...patientFields].map(v => this.toCSVValue(v)).join(','));
      } else {
        // 后续行只有患者信息
        const patientFields = [
          '', '', '', '', '', '', '', ''  // 主记录字段为空
        ];
        const nextPatientFields = [
          patient.bedNumber,
          patient.name,
          patient.gender,
          patient.age,
          patient.diagnosis,
          patient.conditionStatus,
          patient.isKeyPatient ? '是' : '否',
          patient.attentionReason || ''
        ];
        lines.push([...patientFields, ...nextPatientFields].map(v => this.toCSVValue(v)).join(','));
      }
    }

    // 添加关注事项行
    if (record.attentionItems && record.attentionItems.length > 0) {
      for (const attention of record.attentionItems) {
        const attentionFields = [
          '', '', '', '', '', '', '', '',  // 主记录和患者字段为空
          attention.itemType,
          attention.description,
          attention.priority
        ];
        lines.push(attentionFields.map(v => this.toCSVValue(v)).join(','));
      }
    }

    // 添加待办事项行
    if (record.todos && record.todos.length > 0) {
      for (const todo of record.todos) {
        const todoFields = [
          '', '', '', '', '', '', '', '', '', '', '', '',  // 主记录、患者、关注事项字段为空
          todo.description,
          todo.assignee,
          todo.deadline
        ];
        lines.push(todoFields.map(v => this.toCSVValue(v)).join(','));
      }
    }

    return lines;
  }

  /**
   * 导出所有记录到 CSV 文件
   */
  async exportAll(options: CsvExportOptions): Promise<CsvExportResult> {
    try {
      const {
        outputPath,
        filter,
        includeHeader = true,
        encoding = 'utf-8'
      } = options;

      await fs.ensureDir(path.dirname(outputPath));

      const records = await this.archiveManager.list(filter as any);

      // CSV 表头
      const headers = [
        '日期', '班次', '科室', '交班护士', '接班护士', '摘要',
        '床位号', '患者姓名', '性别', '年龄', '诊断', '患者状态', '是否重点关注', '关注原因',
        '关注类型', '关注描述', '优先级',
        '待办描述', '待办负责人', '截止时间'
      ];

      const lines: string[] = [];

      if (includeHeader) {
        lines.push(headers.join(','));
      }

      for (const record of records) {
        const recordLines = this.recordToCSVLine(record);
        lines.push(...recordLines);
      }

      let content = lines.join('\n');

      // UTF-8 BOM for Excel compatibility
      if (encoding === 'utf-8-bom') {
        content = '\uFEFF' + content;
      }

      await fs.writeFile(outputPath, content, 'utf-8');

      return {
        success: true,
        filePath: outputPath,
        recordCount: records.length,
        message: `成功导出 ${records.length} 条记录到 ${outputPath}`
      };
    } catch (error) {
      return {
        success: false,
        filePath: options.outputPath,
        recordCount: 0,
        message: `导出失败: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }

  /**
   * 导出单条记录到 CSV 文件
   */
  async exportSingle(recordId: string, outputPath: string, encoding: 'utf-8' | 'utf-8-bom' = 'utf-8'): Promise<CsvExportResult> {
    try {
      await fs.ensureDir(path.dirname(outputPath));

      const record = await this.archiveManager.load(recordId);

      if (!record) {
        return {
          success: false,
          filePath: outputPath,
          recordCount: 0,
          message: `未找到 ID 为 ${recordId} 的记录`
        };
      }

      // CSV 表头
      const headers = [
        '日期', '班次', '科室', '交班护士', '接班护士', '摘要',
        '床位号', '患者姓名', '性别', '年龄', '诊断', '患者状态', '是否重点关注', '关注原因',
        '关注类型', '关注描述', '优先级',
        '待办描述', '待办负责人', '截止时间'
      ];

      const lines: string[] = [headers.join(',')];
      const recordLines = this.recordToCSVLine(record);
      lines.push(...recordLines);

      let content = lines.join('\n');

      if (encoding === 'utf-8-bom') {
        content = '\uFEFF' + content;
      }

      await fs.writeFile(outputPath, content, 'utf-8');

      return {
        success: true,
        filePath: outputPath,
        recordCount: 1,
        message: `成功导出记录到 ${outputPath}`
      };
    } catch (error) {
      return {
        success: false,
        filePath: outputPath,
        recordCount: 0,
        message: `导出失败: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }

  /**
   * 生成 CSV 模板文件
   */
  async generateTemplate(outputPath: string): Promise<void> {
    const headers = [
      '日期', '班次', '科室', '交班护士', '接班护士', '摘要',
      '床位号', '患者姓名', '性别', '年龄', '诊断', '患者状态', '是否重点关注', '关注原因',
      '关注类型', '关注描述', '优先级',
      '待办描述', '待办负责人', '截止时间'
    ];

    const exampleRow = [
      '2026-04-10', '早班', '内科', '张三', '', '本班次患者整体情况良好',
      '1床', '李四', 'F', '65', '高血压', '稳定', '否', '',
      '', '', '',
      '', '', ''
    ].map(v => this.toCSVValue(v)).join(',');

    const content = `\uFEFF${headers.join(',')}\n${exampleRow}`;
    await fs.writeFile(outputPath, content, 'utf-8');
  }
}