/**
 * JSON 导出器
 * 支持将交班记录导出为 JSON 格式
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import { ArchiveManager } from '../storage';

/**
 * JSON 导出选项
 */
export interface JsonExportOptions {
  /** 输出文件路径 */
  outputPath: string;
  /** 是否美化输出（缩进） */
  pretty?: boolean;
  /** 过滤条件 */
  filter?: {
    startDate?: string;
    endDate?: string;
    ward?: string;
    shiftType?: string;
  };
}

/**
 * JSON 导出结果
 */
export interface JsonExportResult {
  success: boolean;
  filePath: string;
  recordCount: number;
  message: string;
}

/**
 * JSON 导出器类
 */
export class JsonExporter {
  private archiveManager: ArchiveManager;

  constructor(archiveManager?: ArchiveManager) {
    this.archiveManager = archiveManager || new ArchiveManager();
  }

  /**
   * 导出所有记录到 JSON 文件
   */
  async exportAll(outputPath: string, pretty: boolean = true): Promise<JsonExportResult> {
    try {
      await fs.ensureDir(path.dirname(outputPath));

      const records = await this.archiveManager.list();

      const exportData = {
        exportedAt: new Date().toISOString(),
        recordCount: records.length,
        records: records
      };

      const content = pretty
        ? JSON.stringify(exportData, null, 2)
        : JSON.stringify(exportData);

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
        filePath: outputPath,
        recordCount: 0,
        message: `导出失败: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }

  /**
   * 导出过滤后的记录到 JSON 文件
   */
  async exportFiltered(
    outputPath: string,
    filter: JsonExportOptions['filter'],
    pretty: boolean = true
  ): Promise<JsonExportResult> {
    try {
      await fs.ensureDir(path.dirname(outputPath));

      const records = await this.archiveManager.list(filter as any);

      const exportData = {
        exportedAt: new Date().toISOString(),
        recordCount: records.length,
        filter: filter,
        records: records
      };

      const content = pretty
        ? JSON.stringify(exportData, null, 2)
        : JSON.stringify(exportData);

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
        filePath: outputPath,
        recordCount: 0,
        message: `导出失败: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }

  /**
   * 导出单条记录到 JSON 文件
   */
  async exportSingle(recordId: string, outputPath: string, pretty: boolean = true): Promise<JsonExportResult> {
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

      const content = pretty
        ? JSON.stringify(record, null, 2)
        : JSON.stringify(record);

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
   * 批量导出到多个文件（每条记录一个文件）
   */
  async exportToIndividualFiles(outputDir: string, filter?: JsonExportOptions['filter']): Promise<JsonExportResult> {
    try {
      await fs.ensureDir(outputDir);

      const records = await this.archiveManager.list(filter as any);
      let exportedCount = 0;

      for (const record of records) {
        const fileName = `${record.ward}_${record.date}_${record.shiftType}.json`;
        const filePath = path.join(outputDir, fileName);
        await fs.writeJson(filePath, record, { spaces: 2 });
        exportedCount++;
      }

      return {
        success: true,
        filePath: outputDir,
        recordCount: exportedCount,
        message: `成功导出 ${exportedCount} 条记录到目录 ${outputDir}`
      };
    } catch (error) {
      return {
        success: false,
        filePath: outputDir,
        recordCount: 0,
        message: `批量导出失败: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }
}