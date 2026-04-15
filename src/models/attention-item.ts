/**
 * 重点关注事项数据模型
 */

/**
 * 关注事项类型枚举
 */
export enum AttentionItemType {
  MEDICATION = 'medication',       // 用药关注
  TREATMENT = 'treatment',         // 治疗关注
  OBSERVATION = 'observation',     // 观察要点
  EQUIPMENT = 'equipment',         // 设备/管道
  DIET = 'diet',                   // 饮食关注
  PSYCHOLOGICAL = 'psychological', // 心理关注
  FALL_RISK = 'fall_risk',         // 跌倒风险
  OTHER = 'other'                  // 其他
}

/**
 * 优先级枚举
 */
export enum Priority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent'
}

/**
 * 关注事项接口
 */
export interface AttentionItem {
  /** 关联床位号 */
  patientBed: string;
  /** 关联患者姓名 */
  patientName: string;
  /** 关注事项类型 */
  itemType: AttentionItemType;
  /** 关注事项描述 */
  description: string;
  /** 优先级 */
  priority: Priority;
  /** 记录时间 (ISO 8601) */
  recordedAt: string;
}

/**
 * 创建空关注事项的工厂函数
 */
export function createEmptyAttentionItem(
  patientBed: string,
  patientName: string,
  itemType: AttentionItemType = AttentionItemType.OBSERVATION
): Omit<AttentionItem, 'description' | 'priority' | 'recordedAt'> {
  return {
    patientBed,
    patientName,
    itemType
  };
}
