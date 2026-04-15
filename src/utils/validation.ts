/**
 * 字段校验工具函数
 */

import { ShiftRecord, ShiftType } from '../models/shift-record';
import { PatientInfo, ConditionStatus } from '../models/patient-info';
import { AttentionItem, AttentionItemType, Priority } from '../models/attention-item';
import { TodoItem } from '../models/todo-item';

/**
 * 日期格式校验 (YYYY-MM-DD)
 */
export function isValidDateFormat(dateStr: string): boolean {
  const regex = /^\d{4}-\d{2}-\d{2}$/;
  if (!regex.test(dateStr)) return false;
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
}

/**
 * 日期时间格式校验 (YYYY-MM-DD HH:mm)
 */
export function isValidDateTimeFormat(dateTimeStr: string): boolean {
  const regex = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
  if (!regex.test(dateTimeStr)) return false;
  const date = new Date(dateTimeStr);
  return !isNaN(date.getTime());
}

/**
 * 班次类型枚举值校验
 */
export function isValidShiftType(value: string): value is ShiftType {
  return Object.values(ShiftType).includes(value as ShiftType);
}

/**
 * 患者状态枚举值校验
 */
export function isValidConditionStatus(value: string): value is ConditionStatus {
  return Object.values(ConditionStatus).includes(value as ConditionStatus);
}

/**
 * 关注事项类型枚举值校验
 */
export function isValidAttentionItemType(value: string): value is AttentionItemType {
  return Object.values(AttentionItemType).includes(value as AttentionItemType);
}

/**
 * 优先级枚举值校验
 */
export function isValidPriority(value: string): value is Priority {
  return Object.values(Priority).includes(value as Priority);
}

/**
 * 必填字段检查
 */
export function isNotEmpty(value: string | undefined | null): boolean {
  return value !== undefined && value !== null && value.trim().length > 0;
}

/**
 * 床位号格式校验 (如: 01, 1A, ICU-3)
 */
export function isValidBedNumber(bedNumber: string): boolean {
  return isNotEmpty(bedNumber) && bedNumber.trim().length <= 20;
}

/**
 * 性别校验
 */
export function isValidGender(gender: string): gender is 'M' | 'F' {
  return gender === 'M' || gender === 'F';
}

/**
 * 年龄校验 (0-150)
 */
export function isValidAge(age: number): boolean {
  return Number.isInteger(age) && age >= 0 && age <= 150;
}

/**
 * 校验交班记录必填字段
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateShiftRecord(record: Partial<ShiftRecord>): ValidationResult {
  const errors: string[] = [];

  if (!isNotEmpty(record.id)) {
    errors.push('记录ID不能为空');
  }

  const dateVal = record.date;
  if (!isNotEmpty(dateVal)) {
    errors.push('交班日期不能为空');
  } else if (!isValidDateFormat(dateVal as string)) {
    errors.push('交班日期格式不正确，应为 YYYY-MM-DD');
  }

  const shiftTypeVal = record.shiftType;
  if (!isNotEmpty(shiftTypeVal)) {
    errors.push('班次类型不能为空');
  } else if (!isValidShiftType(shiftTypeVal as string)) {
    errors.push('班次类型无效，应为 day/evening/night');
  }

  if (!isNotEmpty(record.ward)) {
    errors.push('科室/病区不能为空');
  }

  if (!isNotEmpty(record.nurseName)) {
    errors.push('交班护士姓名不能为空');
  }

  if (!Array.isArray(record.patients)) {
    errors.push('患者列表格式错误');
  }

  if (!Array.isArray(record.attentionItems)) {
    errors.push('关注事项列表格式错误');
  }

  if (!Array.isArray(record.todos)) {
    errors.push('待办事项列表格式错误');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 校验患者信息必填字段
 */
export function validatePatientInfo(patient: Partial<PatientInfo>): ValidationResult {
  const errors: string[] = [];

  if (!isValidBedNumber(patient.bedNumber || '')) {
    errors.push('床位号不能为空或格式不正确');
  }

  if (!isNotEmpty(patient.name)) {
    errors.push('患者姓名不能为空');
  }

  if (!isNotEmpty(patient.gender)) {
    errors.push('性别不能为空');
  } else if (!isValidGender(patient.gender!)) {
    errors.push('性别必须为 M 或 F');
  }

  if (patient.age === undefined || patient.age === null) {
    errors.push('年龄不能为空');
  } else if (!isValidAge(patient.age)) {
    errors.push('年龄必须在 0-150 之间');
  }

  if (!isNotEmpty(patient.diagnosis)) {
    errors.push('诊断不能为空');
  }

  if (patient.conditionStatus === undefined) {
    errors.push('患者状态不能为空');
  } else if (!isValidConditionStatus(patient.conditionStatus)) {
    errors.push('患者状态无效，应为 stable/observe/critical');
  }

  if (patient.isKeyPatient && !isNotEmpty(patient.attentionReason)) {
    errors.push('重点患者必须填写关注原因');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 校验待办事项
 */
export function validateTodoItem(todo: Partial<TodoItem>): ValidationResult {
  const errors: string[] = [];

  if (!isNotEmpty(todo.description)) {
    errors.push('待办事项描述不能为空');
  }

  if (!isNotEmpty(todo.assignee)) {
    errors.push('负责人不能为空');
  }

  const deadlineVal = todo.deadline;
  if (!isNotEmpty(deadlineVal)) {
    errors.push('截止时间不能为空');
  } else if (!isValidDateTimeFormat(deadlineVal as string)) {
    errors.push('截止时间格式不正确，应为 YYYY-MM-DD HH:mm');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 校验关注事项
 */
export function validateAttentionItem(item: Partial<AttentionItem>): ValidationResult {
  const errors: string[] = [];

  if (!isValidBedNumber(item.patientBed || '')) {
    errors.push('关联床位号不能为空或格式不正确');
  }

  if (!isNotEmpty(item.patientName)) {
    errors.push('关联患者姓名不能为空');
  }

  const itemTypeVal = item.itemType;
  if (!isNotEmpty(itemTypeVal)) {
    errors.push('关注事项类型不能为空');
  } else if (!isValidAttentionItemType(itemTypeVal as string)) {
    errors.push('关注事项类型无效');
  }

  if (!isNotEmpty(item.description)) {
    errors.push('关注事项描述不能为空');
  }

  const priorityVal = item.priority;
  if (!isNotEmpty(priorityVal)) {
    errors.push('优先级不能为空');
  } else if (!isValidPriority(priorityVal as string)) {
    errors.push('优先级无效，应为 low/normal/high/urgent');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
