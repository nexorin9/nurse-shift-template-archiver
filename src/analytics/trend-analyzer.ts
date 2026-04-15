/**
 * 交班记录趋势分析引擎
 * 提供多维度统计分析功能
 */

import { ShiftType, ConditionStatus, AttentionItemType } from '../models';
import { ArchiveManager, ArchiveFilter } from '../storage/archive-manager';

/**
 * 科室交班统计结果
 */
export interface WardShiftCount {
  ward: string;
  count: number;
}

/**
 * 班次交班统计结果
 */
export interface ShiftTypeCount {
  shiftType: ShiftType;
  count: number;
}

/**
 * 患者状态分布统计结果
 */
export interface ConditionDistribution {
  stable: number;
  observe: number;
  critical: number;
  total: number;
  stablePercent: number;
  observePercent: number;
  criticalPercent: number;
}

/**
 * 高频关注事项统计结果
 */
export interface TopAttentionItem {
  itemType: AttentionItemType;
  count: number;
}

/**
 * 月度/周度趋势数据点
 */
export interface TrendDataPoint {
  period: string;  // 月份 (YYYY-MM) 或 周次 (YYYY-WXX)
  count: number;
}

/**
 * 完整性评分结果
 */
export interface CompletenessScore {
  overall: number;           // 总体评分 (0-100)
  totalRecords: number;      // 总记录数
  totalPatients: number;     // 总患者数
  averagePatientsPerRecord: number;  // 平均每条记录患者数
  attentionItemRate: number; // 有关注事项的记录占比
  todoCompletionRate: number; // 有待办事项的记录占比
  summaryCompletionRate: number; // 有摘要的记录占比
}

/**
 * 趋势分析器类
 */
export class TrendAnalyzer {
  private archiveManager: ArchiveManager;

  /**
   * 创建趋势分析器
   * @param archiveManager 存档管理器实例
   */
  constructor(archiveManager: ArchiveManager) {
    this.archiveManager = archiveManager;
  }

  /**
   * 按科室统计交班记录数量
   * @param filter 可选的过滤条件
   * @returns 各科室交班记录数量列表（降序排列）
   */
  async getShiftCountByWard(filter?: ArchiveFilter): Promise<WardShiftCount[]> {
    const records = await this.archiveManager.list(filter);
    const wardMap = new Map<string, number>();

    for (const record of records) {
      const count = wardMap.get(record.ward) || 0;
      wardMap.set(record.ward, count + 1);
    }

    const result: WardShiftCount[] = [];
    for (const [ward, count] of wardMap) {
      result.push({ ward, count });
    }

    // 按数量降序排列
    result.sort((a, b) => b.count - a.count);
    return result;
  }

  /**
   * 按班次统计交班数量分布
   * @param filter 可选的过滤条件
   * @returns 各班次交班记录数量列表
   */
  async getShiftCountByType(filter?: ArchiveFilter): Promise<ShiftTypeCount[]> {
    const records = await this.archiveManager.list(filter);
    const shiftMap = new Map<ShiftType, number>();

    // 初始化所有班次
    shiftMap.set(ShiftType.DAY, 0);
    shiftMap.set(ShiftType.EVENING, 0);
    shiftMap.set(ShiftType.NIGHT, 0);

    for (const record of records) {
      const count = shiftMap.get(record.shiftType) || 0;
      shiftMap.set(record.shiftType, count + 1);
    }

    const result: ShiftTypeCount[] = [];
    for (const [shiftType, count] of shiftMap) {
      result.push({ shiftType, count });
    }

    return result;
  }

  /**
   * 患者状态分布统计
   * @param filter 可选的过滤条件
   * @returns 患者状态分布统计结果
   */
  async getConditionDistribution(filter?: ArchiveFilter): Promise<ConditionDistribution> {
    const records = await this.archiveManager.list(filter);
    let stable = 0;
    let observe = 0;
    let critical = 0;
    let total = 0;

    for (const record of records) {
      for (const patient of record.patients) {
        total++;
        switch (patient.conditionStatus) {
          case ConditionStatus.STABLE:
            stable++;
            break;
          case ConditionStatus.OBSERVE:
            observe++;
            break;
          case ConditionStatus.CRITICAL:
            critical++;
            break;
        }
      }
    }

    return {
      stable,
      observe,
      critical,
      total,
      stablePercent: total > 0 ? Math.round((stable / total) * 1000) / 10 : 0,
      observePercent: total > 0 ? Math.round((observe / total) * 1000) / 10 : 0,
      criticalPercent: total > 0 ? Math.round((critical / total) * 1000) / 10 : 0
    };
  }

  /**
   * 高频关注事项 TopN 统计
   * @param n 返回前 N 项（默认 10）
   * @param filter 可选的过滤条件
   * @returns 高频关注事项列表（降序排列）
   */
  async getTopAttentionItems(n: number = 10, filter?: ArchiveFilter): Promise<TopAttentionItem[]> {
    const records = await this.archiveManager.list(filter);
    const itemTypeMap = new Map<AttentionItemType, number>();

    // 初始化所有关注事项类型
    Object.values(AttentionItemType).forEach(type => {
      itemTypeMap.set(type, 0);
    });

    for (const record of records) {
      for (const item of record.attentionItems) {
        const count = itemTypeMap.get(item.itemType) || 0;
        itemTypeMap.set(item.itemType, count + 1);
      }
    }

    const result: TopAttentionItem[] = [];
    for (const [itemType, count] of itemTypeMap) {
      if (count > 0) {
        result.push({ itemType, count });
      }
    }

    // 按数量降序排列并返回前 N 项
    result.sort((a, b) => b.count - a.count);
    return result.slice(0, n);
  }

  /**
   * 按月趋势计算
   * @param filter 可选的过滤条件
   * @returns 月度交班数量趋势
   */
  async getMonthlyTrend(filter?: ArchiveFilter): Promise<TrendDataPoint[]> {
    const records = await this.archiveManager.list(filter);
    const monthMap = new Map<string, number>();

    for (const record of records) {
      // 从日期中提取月份 (YYYY-MM)
      const month = record.date.substring(0, 7);
      const count = monthMap.get(month) || 0;
      monthMap.set(month, count + 1);
    }

    const result: TrendDataPoint[] = [];
    for (const [period, count] of monthMap) {
      result.push({ period, count });
    }

    // 按时间升序排列
    result.sort((a, b) => a.period.localeCompare(b.period));
    return result;
  }

  /**
   * 按周趋势计算
   * @param filter 可选的过滤条件
   * @returns 周度交班数量趋势
   */
  async getWeeklyTrend(filter?: ArchiveFilter): Promise<TrendDataPoint[]> {
    const records = await this.archiveManager.list(filter);
    const weekMap = new Map<string, number>();

    for (const record of records) {
      // 计算周次 (YYYY-WXX)
      const date = new Date(record.date);
      const year = date.getFullYear();
      const startOfYear = new Date(year, 0, 1);
      const days = Math.floor((date.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
      const week = Math.ceil((days + startOfYear.getDay() + 1) / 7);
      const weekStr = `${year}-W${week.toString().padStart(2, '0')}`;

      const count = weekMap.get(weekStr) || 0;
      weekMap.set(weekStr, count + 1);
    }

    const result: TrendDataPoint[] = [];
    for (const [period, count] of weekMap) {
      result.push({ period, count });
    }

    // 按时间升序排列
    result.sort((a, b) => a.period.localeCompare(b.period));
    return result;
  }

  /**
   * 交班完整性评分
   * @param filter 可选的过滤条件
   * @returns 完整性评分结果
   */
  async getCompletenessScore(filter?: ArchiveFilter): Promise<CompletenessScore> {
    const records = await this.archiveManager.list(filter);
    const totalRecords = records.length;

    if (totalRecords === 0) {
      return {
        overall: 0,
        totalRecords: 0,
        totalPatients: 0,
        averagePatientsPerRecord: 0,
        attentionItemRate: 0,
        todoCompletionRate: 0,
        summaryCompletionRate: 0
      };
    }

    let totalPatients = 0;
    let recordsWithAttention = 0;
    let recordsWithTodos = 0;
    let recordsWithSummary = 0;

    for (const record of records) {
      totalPatients += record.patients.length;
      if (record.attentionItems.length > 0) recordsWithAttention++;
      if (record.todos.length > 0) recordsWithTodos++;
      if (record.summary && record.summary.trim().length > 0) recordsWithSummary++;
    }

    const attentionItemRate = Math.round((recordsWithAttention / totalRecords) * 100);
    const todoCompletionRate = Math.round((recordsWithTodos / totalRecords) * 100);
    const summaryCompletionRate = Math.round((recordsWithSummary / totalRecords) * 100);
    const averagePatientsPerRecord = Math.round((totalPatients / totalRecords) * 10) / 10;

    // 综合评分：考虑患者数、关注事项率、待办率、摘要率
    // 患者数权重 30%，其他各 20%，摘要率权重 10%
    const overall = Math.round(
      (averagePatientsPerRecord / 10 * 30) +  // 假设每条记录平均 10 个患者为满分
      (attentionItemRate * 0.2) +
      (todoCompletionRate * 0.2) +
      (summaryCompletionRate * 0.1)
    );

    return {
      overall: Math.min(100, overall),
      totalRecords,
      totalPatients,
      averagePatientsPerRecord,
      attentionItemRate,
      todoCompletionRate,
      summaryCompletionRate
    };
  }

  /**
   * 获取综合统计摘要
   * @param filter 可选的过滤条件
   * @returns 综合统计结果
   */
  async getSummary(filter?: ArchiveFilter): Promise<{
    totalRecords: number;
    totalPatients: number;
    totalAttentionItems: number;
    totalTodos: number;
    wardCount: number;
    dateRange: { start: string; end: string } | null;
  }> {
    const records = await this.archiveManager.list(filter);

    if (records.length === 0) {
      return {
        totalRecords: 0,
        totalPatients: 0,
        totalAttentionItems: 0,
        totalTodos: 0,
        wardCount: 0,
        dateRange: null
      };
    }

    let totalPatients = 0;
    let totalAttentionItems = 0;
    let totalTodos = 0;
    const wards = new Set<string>();
    let earliestDate = records[0].date;
    let latestDate = records[0].date;

    for (const record of records) {
      wards.add(record.ward);
      totalPatients += record.patients.length;
      totalAttentionItems += record.attentionItems.length;
      totalTodos += record.todos.length;

      if (record.date < earliestDate) earliestDate = record.date;
      if (record.date > latestDate) latestDate = record.date;
    }

    return {
      totalRecords: records.length,
      totalPatients,
      totalAttentionItems,
      totalTodos,
      wardCount: wards.size,
      dateRange: { start: earliestDate, end: latestDate }
    };
  }
}