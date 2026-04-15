/**
 * 患者信息数据模型
 * 床位-患者状态关联信息
 */

/**
 * 患者状态枚举
 */
export enum ConditionStatus {
  STABLE = 'stable',     // 病情稳定
  OBSERVE = 'observe',   // 需要观察
  CRITICAL = 'critical'  // 病情危重
}

/**
 * 患者信息接口
 */
export interface PatientInfo {
  /** 床位号 */
  bedNumber: string;
  /** 患者姓名 */
  name: string;
  /** 性别 (M/F) */
  gender: 'M' | 'F';
  /** 年龄 */
  age: number;
  /** 诊断 */
  diagnosis: string;
  /** 当前状态 */
  conditionStatus: ConditionStatus;
  /** 是否为重点关注患者 */
  isKeyPatient: boolean;
  /** 关注原因 (当 isKeyPatient 为 true 时必填) */
  attentionReason?: string;
}

/**
 * 创建空患者信息的工厂函数
 */
export function createEmptyPatientInfo(bedNumber: string): Omit<PatientInfo, 'name' | 'gender' | 'age' | 'diagnosis' | 'conditionStatus'> {
  return {
    bedNumber,
    isKeyPatient: false
  };
}
