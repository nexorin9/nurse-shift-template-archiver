/**
 * CSV 批量导入器
 * 支持从 CSV 文件批量导入交班记录
 */

import * as fs from 'fs-extra';
import {
  ShiftRecord,
  ShiftType,
  PatientInfo,
  ConditionStatus,
  AttentionItem,
  AttentionItemType,
  Priority,
  TodoItem
} from '../models';

/**
 * CSV 字段映射配置
 * CSV 列名 -> 模型字段
 */
export interface FieldMapping {
  [csvColumn: string]: string;
}

/**
 * 默认字段映射配置
 */
export const DEFAULT_FIELD_MAPPING: FieldMapping = {
  '日期': 'date',
  '班次': 'shiftType',
  '科室': 'ward',
  '交班护士': 'nurseName',
  '接班护士': 'receiverName',
  '摘要': 'summary',
  '床位号': 'patientBed',
  '患者姓名': 'patientName',
  '性别': 'gender',
  '年龄': 'age',
  '诊断': 'diagnosis',
  '患者状态': 'conditionStatus',
  '是否重点关注': 'isKeyPatient',
  '关注原因': 'attentionReason',
  '关注类型': 'itemType',
  '关注描述': 'description',
  '优先级': 'priority',
  '待办描述': 'todoDescription',
  '待办负责人': 'assignee',
  '截止时间': 'deadline'
};

/**
 * 导入结果统计
 */
export interface ImportResult {
  success: number;
  failed: number;
  skipped: number;
  errors: ImportError[];
}

/**
 * 导入错误信息
 */
export interface ImportError {
  row: number;
  message: string;
  data?: string[];
}

/**
 * CSV 导入器类
 */
export class CsvImporter {
  private fieldMapping: FieldMapping;

  constructor(fieldMapping: FieldMapping = DEFAULT_FIELD_MAPPING) {
    this.fieldMapping = fieldMapping;
  }

  /**
   * 解析班次类型字符串
   */
  private parseShiftType(value: string): ShiftType {
    const normalized = value.trim().toLowerCase();
    if (normalized.includes('晚') || normalized.includes('中') || normalized === 'evening') {
      return ShiftType.EVENING;
    }
    if (normalized.includes('夜') || normalized === 'night') {
      return ShiftType.NIGHT;
    }
    return ShiftType.DAY;
  }

  /**
   * 解析患者状态
   */
  private parseConditionStatus(value: string): ConditionStatus {
    const normalized = value.trim().toLowerCase();
    if (normalized.includes('危') || normalized.includes('重') || normalized === 'critical') {
      return ConditionStatus.CRITICAL;
    }
    if (normalized.includes('观察') || normalized.includes('observe')) {
      return ConditionStatus.OBSERVE;
    }
    return ConditionStatus.STABLE;
  }

  /**
   * 解析布尔值
   */
  private parseBoolean(value: string): boolean {
    const normalized = value.trim().toLowerCase();
    return normalized === '是' || normalized === 'true' || normalized === 'yes' || normalized === '1';
  }

  /**
   * 解析优先级
   */
  private parsePriority(value: string): Priority {
    const normalized = value.trim().toLowerCase();
    if (normalized.includes('紧急') || normalized === 'urgent') {
      return Priority.URGENT;
    }
    if (normalized.includes('高') || normalized === 'high') {
      return Priority.HIGH;
    }
    if (normalized.includes('低') || normalized === 'low') {
      return Priority.LOW;
    }
    return Priority.NORMAL;
  }

  /**
   * 解析关注事项类型
   */
  private parseAttentionItemType(value: string): AttentionItemType {
    const normalized = value.trim().toLowerCase();
    if (normalized.includes('用药') || normalized === 'medication') {
      return AttentionItemType.MEDICATION;
    }
    if (normalized.includes('治疗') || normalized === 'treatment') {
      return AttentionItemType.TREATMENT;
    }
    if (normalized.includes('设备') || normalized.includes('管道') || normalized === 'equipment') {
      return AttentionItemType.EQUIPMENT;
    }
    if (normalized.includes('饮食') || normalized === 'diet') {
      return AttentionItemType.DIET;
    }
    if (normalized.includes('心理') || normalized === 'psychological') {
      return AttentionItemType.PSYCHOLOGICAL;
    }
    if (normalized.includes('跌倒') || normalized === 'fall_risk') {
      return AttentionItemType.FALL_RISK;
    }
    return AttentionItemType.OBSERVATION;
  }

  /**
   * CSV 行解析
   */
  private parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  }

  /**
   * 验证必填字段
   */
  private validateRecord(record: Partial<ShiftRecord>): string[] {
    const errors: string[] = [];

    if (!record.date) {
      errors.push('日期不能为空');
    }
    if (!record.shiftType) {
      errors.push('班次不能为空');
    }
    if (!record.ward) {
      errors.push('科室不能为空');
    }
    if (!record.nurseName) {
      errors.push('交班护士不能为空');
    }

    return errors;
  }

  /**
   * 从 CSV 内容解析记录
   */
  async parseCSVContent(content: string): Promise<{ records: Partial<ShiftRecord>[]; headers: string[] }> {
    const lines = content.split(/\r?\n/).filter(line => line.trim());
    if (lines.length < 2) {
      throw new Error('CSV 文件内容不足（需要表头和至少一行数据）');
    }

    const headers = this.parseCSVLine(lines[0]);
    const records: Partial<ShiftRecord>[] = [];

    // 构建反向映射（字段名 -> 列索引）
    const reverseMapping: { [key: string]: number } = {};
    for (const [csvCol, modelField] of Object.entries(this.fieldMapping)) {
      const index = headers.findIndex(h => h === csvCol || h === modelField);
      if (index !== -1) {
        reverseMapping[modelField] = index;
      }
    }

    for (let i = 1; i < lines.length; i++) {
      const values = this.parseCSVLine(lines[i]);
      if (values.every(v => !v)) continue; // 跳过空行

      const record: Partial<ShiftRecord> = {
        patients: [],
        attentionItems: [],
        todos: []
      };

      // 提取主记录字段
      if (reverseMapping['date'] !== undefined) {
        record.date = values[reverseMapping['date']];
      }
      if (reverseMapping['shiftType'] !== undefined) {
        record.shiftType = this.parseShiftType(values[reverseMapping['shiftType']]);
      }
      if (reverseMapping['ward'] !== undefined) {
        record.ward = values[reverseMapping['ward']];
      }
      if (reverseMapping['nurseName'] !== undefined) {
        record.nurseName = values[reverseMapping['nurseName']];
      }
      if (reverseMapping['receiverName'] !== undefined) {
        record.receiverName = values[reverseMapping['receiverName']];
      }
      if (reverseMapping['summary'] !== undefined) {
        record.summary = values[reverseMapping['summary']];
      }

      // 提取患者信息（如果有患者数据）
      const patientBedIdx = reverseMapping['patientBed'];
      const patientNameIdx = reverseMapping['patientName'];
      if (patientBedIdx !== undefined && values[patientBedIdx]) {
        const patient: Partial<PatientInfo> = {};
        if (patientBedIdx !== undefined) patient.bedNumber = values[patientBedIdx];
        if (patientNameIdx !== undefined) patient.name = values[patientNameIdx];
        if (reverseMapping['gender'] !== undefined) patient.gender = values[reverseMapping['gender']] as 'M' | 'F';
        if (reverseMapping['age'] !== undefined) patient.age = parseInt(values[reverseMapping['age']]) || 0;
        if (reverseMapping['diagnosis'] !== undefined) patient.diagnosis = values[reverseMapping['diagnosis']];
        if (reverseMapping['conditionStatus'] !== undefined) {
          patient.conditionStatus = this.parseConditionStatus(values[reverseMapping['conditionStatus']]);
        }
        if (reverseMapping['isKeyPatient'] !== undefined) {
          patient.isKeyPatient = this.parseBoolean(values[reverseMapping['isKeyPatient']]);
        }
        if (reverseMapping['attentionReason'] !== undefined) {
          patient.attentionReason = values[reverseMapping['attentionReason']];
        }

        if (patient.bedNumber && patient.name) {
          record.patients!.push(patient as PatientInfo);
        }
      }

      // 提取关注事项（如果有）
      if (reverseMapping['itemType'] !== undefined && values[reverseMapping['itemType']]) {
        const attention: Partial<AttentionItem> = {};
        if (reverseMapping['patientBed'] !== undefined) attention.patientBed = values[reverseMapping['patientBed']];
        if (reverseMapping['patientName'] !== undefined) attention.patientName = values[reverseMapping['patientName']];
        if (reverseMapping['itemType'] !== undefined) {
          attention.itemType = this.parseAttentionItemType(values[reverseMapping['itemType']]);
        }
        if (reverseMapping['description'] !== undefined) attention.description = values[reverseMapping['description']];
        if (reverseMapping['priority'] !== undefined) {
          attention.priority = this.parsePriority(values[reverseMapping['priority']]);
        }
        attention.recordedAt = new Date().toISOString();

        if (attention.patientBed && attention.description) {
          record.attentionItems!.push(attention as AttentionItem);
        }
      }

      // 提取待办事项（如果有）
      if (reverseMapping['todoDescription'] !== undefined && values[reverseMapping['todoDescription']]) {
        const todo: Partial<TodoItem> = {};
        if (reverseMapping['todoDescription'] !== undefined) todo.description = values[reverseMapping['todoDescription']];
        if (reverseMapping['assignee'] !== undefined) todo.assignee = values[reverseMapping['assignee']];
        if (reverseMapping['deadline'] !== undefined) todo.deadline = values[reverseMapping['deadline']];
        todo.completed = false;

        if (todo.description) {
          record.todos!.push(todo as TodoItem);
        }
      }

      records.push(record);
    }

    return { records, headers };
  }

  /**
   * 导入 CSV 文件
   * @param filePath CSV 文件路径
   * @returns 导入结果统计
   */
  async importFile(filePath: string): Promise<ImportResult> {
    const content = await fs.readFile(filePath, 'utf-8');
    const { records } = await this.parseCSVContent(content);

    const result: ImportResult = {
      success: 0,
      failed: 0,
      skipped: 0,
      errors: []
    };

    // 按交班记录分组（具有相同日期、科室、班次的行合并）
    const groupedRecords = new Map<string, Partial<ShiftRecord>>();

    for (let i = 0; i < records.length; i++) {
      const record = records[i];
      const key = `${record.date}_${record.ward}_${record.shiftType}`;

      if (groupedRecords.has(key)) {
        const existing = groupedRecords.get(key)!;
        // 合并患者、关注事项和待办
        if (record.patients && record.patients.length > 0) {
          existing.patients = existing.patients!.concat(record.patients!);
        }
        if (record.attentionItems && record.attentionItems.length > 0) {
          existing.attentionItems = existing.attentionItems!.concat(record.attentionItems!);
        }
        if (record.todos && record.todos.length > 0) {
          existing.todos = existing.todos!.concat(record.todos!);
        }
      } else {
        groupedRecords.set(key, record);
      }
    }

    // 验证和完成记录
    for (const [key, record] of groupedRecords) {
      const validationErrors = this.validateRecord(record);
      if (validationErrors.length > 0) {
        result.failed++;
        result.errors.push({
          row: 0,
          message: `记录验证失败: ${validationErrors.join(', ')}`,
          data: [key]
        });
        continue;
      }

      // 验证通过，生成记录
      result.success++;
    }

    return result;
  }

  /**
   * 获取支持导入的字段列表
   */
  getSupportedFields(): string[] {
    return Object.keys(DEFAULT_FIELD_MAPPING);
  }

  /**
   * 生成示例 CSV 模板
   */
  async generateTemplate(filePath: string): Promise<void> {
    const headers = Object.keys(DEFAULT_FIELD_MAPPING).join(',');
    const exampleRow = [
      '2026-04-10',      // 日期
      '早班',            // 班次
      '内科',            // 科室
      '张三',            // 交班护士
      '',                // 接班护士
      '本班次患者整体情况良好',  // 摘要
      '1床',            // 床位号
      '李四',            // 患者姓名
      'F',              // 性别
      '65',             // 年龄
      '高血压',         // 诊断
      '稳定',           // 患者状态
      '否',             // 是否重点关注
      '',               // 关注原因
      '观察要点',       // 关注类型
      '血压监测',       // 关注描述
      '普通',           // 优先级
      '',               // 待办描述
      '',               // 待办负责人
      ''                // 截止时间
    ].join(',');

    const content = `${headers}\n${exampleRow}\n`;
    await fs.writeFile(filePath, content, 'utf-8');
  }
}