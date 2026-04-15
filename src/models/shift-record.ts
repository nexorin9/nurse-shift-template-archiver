/**
 * 交班记录数据模型
 * 核心结构：床位-患者状态-关注事项-待办
 */

import { PatientInfo } from './patient-info';
import { AttentionItem } from './attention-item';
import { TodoItem } from './todo-item';

/**
 * 班次类型枚举
 */
export enum ShiftType {
  DAY = 'day',       // 早班
  EVENING = 'evening', // 中班
  NIGHT = 'night'    // 夜班
}

/**
 * 交班记录接口
 */
export interface ShiftRecord {
  /** 记录唯一标识符 (UUID) */
  id: string;
  /** 交班日期 (YYYY-MM-DD) */
  date: string;
  /** 班次类型 (day/evening/night) */
  shiftType: ShiftType;
  /** 科室/病区名称 */
  ward: string;
  /** 交班护士姓名 */
  nurseName: string;
  /** 接班护士姓名 (可选) */
  receiverName?: string;
  /** 患者列表 */
  patients: PatientInfo[];
  /** 重点关注事项列表 */
  attentionItems: AttentionItem[];
  /** 待办事项列表 */
  todos: TodoItem[];
  /** 交班摘要/整体情况简述 */
  summary: string;
  /** 记录创建时间 (ISO 8601) */
  createdAt: string;
  /** 记录更新时间 (ISO 8601) */
  updatedAt: string;
}

/**
 * 创建空交班记录的工厂函数
 */
export function createEmptyShiftRecord(
  ward: string,
  shiftType: ShiftType,
  nurseName: string,
  date: string = new Date().toISOString().split('T')[0]
): Omit<ShiftRecord, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    date,
    shiftType,
    ward,
    nurseName,
    patients: [],
    attentionItems: [],
    todos: [],
    summary: ''
  };
}
