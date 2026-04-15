/**
 * 交班记录存档管理器
 * 基于 JSON 文件的持久化存储
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { ShiftRecord, ShiftType } from '../models';

/**
 * 存档过滤器接口
 */
export interface ArchiveFilter {
  /** 日期范围 - 开始日期 (YYYY-MM-DD) */
  startDate?: string;
  /** 日期范围 - 结束日期 (YYYY-MM-DD) */
  endDate?: string;
  /** 科室/病区 */
  ward?: string;
  /** 班次类型 */
  shiftType?: ShiftType;
  /** 交班护士姓名 */
  nurseName?: string;
}

/**
 * 存档管理器类
 */
export class ArchiveManager {
  private archiveDir: string;

  /**
   * 创建存档管理器
   * @param archiveDir 存档根目录，默认为 data/shifts/
   */
  constructor(archiveDir: string = path.join(process.cwd(), 'data', 'shifts')) {
    this.archiveDir = archiveDir;
  }

  /**
   * 初始化存档目录
   */
  async initialize(): Promise<void> {
    await fs.ensureDir(this.archiveDir);
  }

  /**
   * 获取存档目录路径
   */
  getArchiveDir(): string {
    return this.archiveDir;
  }

  /**
   * 生成存档文件名
   * 格式: {ward}_{date}_{shift}.json
   */
  private generateFileName(record: ShiftRecord): string {
    return `${record.ward}_${record.date}_${record.shiftType}.json`;
  }

  /**
   * 生成存档文件路径
   */
  private getFilePath(record: ShiftRecord): string {
    return path.join(this.archiveDir, this.generateFileName(record));
  }

  /**
   * 根据 ID 获取文件路径
   */
  private async getFilePathById(id: string): Promise<string | null> {
    const files = await fs.readdir(this.archiveDir);
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const filePath = path.join(this.archiveDir, file);
      try {
        const content = await fs.readJson(filePath);
        if (content.id === id) {
          return filePath;
        }
      } catch {
        // Skip invalid JSON files
      }
    }
    return null;
  }

  /**
   * 保存交班记录
   * @param record 交班记录
   * @returns 保存后的文件路径
   */
  async save(record: ShiftRecord): Promise<string> {
    await this.initialize();

    // 确保 updatedAt 字段
    const recordToSave = {
      ...record,
      updatedAt: new Date().toISOString()
    };

    const filePath = this.getFilePath(recordToSave);
    await fs.writeJson(filePath, recordToSave, { spaces: 2 });
    return filePath;
  }

  /**
   * 加载单条交班记录
   * @param id 记录 ID
   * @returns 交班记录或 null
   */
  async load(id: string): Promise<ShiftRecord | null> {
    const filePath = await this.getFilePathById(id);
    if (!filePath) return null;

    try {
      const record = await fs.readJson(filePath);
      return record as ShiftRecord;
    } catch {
      return null;
    }
  }

  /**
   * 从文件路径加载记录
   * @param filePath 文件路径
   * @returns 交班记录或 null
   */
  async loadFromFile(filePath: string): Promise<ShiftRecord | null> {
    try {
      const record = await fs.readJson(filePath);
      return record as ShiftRecord;
    } catch {
      return null;
    }
  }

  /**
   * 列出所有交班记录
   * @param filter 过滤条件
   * @returns 符合条件的交班记录列表
   */
  async list(filter?: ArchiveFilter): Promise<ShiftRecord[]> {
    await this.initialize();

    const files = await fs.readdir(this.archiveDir);
    const records: ShiftRecord[] = [];

    for (const file of files) {
      if (!file.endsWith('.json')) continue;

      const filePath = path.join(this.archiveDir, file);
      try {
        const record = await fs.readJson(filePath) as ShiftRecord;

        // 应用过滤条件
        if (filter) {
          if (filter.startDate && record.date < filter.startDate) continue;
          if (filter.endDate && record.date > filter.endDate) continue;
          if (filter.ward && record.ward !== filter.ward) continue;
          if (filter.shiftType && record.shiftType !== filter.shiftType) continue;
          if (filter.nurseName && record.nurseName !== filter.nurseName) continue;
        }

        records.push(record);
      } catch {
        // Skip invalid JSON files
      }
    }

    // 按日期倒序排列
    records.sort((a, b) => b.date.localeCompare(a.date));
    return records;
  }

  /**
   * 根据 ID 查找记录
   * @param id 记录 ID
   * @returns 交班记录或 null
   */
  async findById(id: string): Promise<ShiftRecord | null> {
    return this.load(id);
  }

  /**
   * 删除交班记录
   * @param id 记录 ID
   * @returns 是否删除成功
   */
  async delete(id: string): Promise<boolean> {
    const filePath = await this.getFilePathById(id);
    if (!filePath) return false;

    try {
      await fs.remove(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 更新交班记录
   * @param id 记录 ID
   * @param updates 更新字段
   * @returns 更新后的记录或 null
   */
  async update(id: string, updates: Partial<ShiftRecord>): Promise<ShiftRecord | null> {
    const record = await this.load(id);
    if (!record) return null;

    const updatedRecord: ShiftRecord = {
      ...record,
      ...updates,
      id: record.id, // 保持 ID 不变
      createdAt: record.createdAt, // 保持创建时间不变
      updatedAt: new Date().toISOString()
    };

    await this.save(updatedRecord);
    return updatedRecord;
  }

  /**
   * 获取记录数量
   * @param filter 过滤条件
   * @returns 记录数量
   */
  async count(filter?: ArchiveFilter): Promise<number> {
    const records = await this.list(filter);
    return records.length;
  }

  /**
   * 检查存档目录是否存在
   */
  async exists(): Promise<boolean> {
    try {
      await fs.stat(this.archiveDir);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取所有可用的科室列表
   */
  async getWards(): Promise<string[]> {
    const records = await this.list();
    const wards = new Set(records.map(r => r.ward));
    return Array.from(wards).sort();
  }

  /**
   * 获取日期范围内的所有日期
   */
  async getDateRange(startDate: string, endDate: string): Promise<string[]> {
    const records = await this.list({ startDate, endDate });
    const dates = new Set(records.map(r => r.date));
    return Array.from(dates).sort();
  }
}
