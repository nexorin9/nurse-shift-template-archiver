/**
 * 数据完整性检查工具
 * 检测存档数据完整性（损坏的 JSON 文件、缺失的必填字段）
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import chalk from 'chalk';

export interface IntegrityCheckOptions {
  dataDir: string;
  archiveDir?: string;
}

export interface IntegrityResult {
  file: string;
  status: 'ok' | 'corrupted' | 'missing_fields' | 'warning';
  issues: string[];
}

export interface IntegrityReport {
  total: number;
  ok: number;
  corrupted: number;
  missingFields: number;
  warnings: number;
  results: IntegrityResult[];
}

/**
 * 必填字段列表
 */
const REQUIRED_FIELDS = ['id', 'date', 'ward', 'shiftType', 'nurseName'];

/**
 * 检查 JSON 格式是否合法
 */
function isValidJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * 检查必填字段
 */
function checkRequiredFields(obj: any): string[] {
  const missing: string[] = [];
  for (const field of REQUIRED_FIELDS) {
    if (obj[field] === undefined || obj[field] === null || obj[field] === '') {
      missing.push(field);
    }
  }
  return missing;
}

/**
 * 扫描目录获取所有 JSON 文件
 */
async function scanJsonFiles(dir: string): Promise<string[]> {
  const files: string[] = [];

  if (!(await fs.pathExists(dir))) {
    return files;
  }

  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // 递归扫描子目录
      const subFiles = await scanJsonFiles(fullPath);
      files.push(...subFiles);
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * 检查单条记录的完整性
 */
async function checkFileIntegrity(filePath: string): Promise<IntegrityResult> {
  const issues: string[] = [];
  let status: IntegrityResult['status'] = 'ok';

  try {
    const content = await fs.readFile(filePath, 'utf-8');

    // 检查 JSON 格式
    if (!isValidJson(content)) {
      issues.push('JSON 格式损坏，无法解析');
      status = 'corrupted';
      return { file: filePath, status, issues };
    }

    const obj = JSON.parse(content);

    // 检查必填字段
    const missingFields = checkRequiredFields(obj);
    if (missingFields.length > 0) {
      issues.push(`缺失必填字段: ${missingFields.join(', ')}`);
      status = 'missing_fields';
    }

    // 检查可选字段的警告
    if (obj.patients && !Array.isArray(obj.patients)) {
      issues.push('警告: patients 字段应为数组');
      if (status === 'ok') status = 'warning';
    }

    if (obj.attentionItems && !Array.isArray(obj.attentionItems)) {
      issues.push('警告: attentionItems 字段应为数组');
      if (status === 'ok') status = 'warning';
    }

    if (obj.todos && !Array.isArray(obj.todos)) {
      issues.push('警告: todos 字段应为数组');
      if (status === 'ok') status = 'warning';
    }

    // 检查日期格式
    if (obj.date && !/^\d{4}-\d{2}-\d{2}$/.test(obj.date)) {
      issues.push('警告: date 字段格式不符合 YYYY-MM-DD');
      if (status === 'ok') status = 'warning';
    }

    // 检查班次类型
    const validShiftTypes = ['day', 'evening', 'night', 'morning'];
    if (obj.shiftType && !validShiftTypes.includes(obj.shiftType)) {
      issues.push(`警告: shiftType 应为 ${validShiftTypes.join('/')} 之一`);
      if (status === 'ok') status = 'warning';
    }

    if (issues.length === 0) {
      return { file: filePath, status: 'ok', issues: [] };
    }

    return { file: filePath, status, issues };

  } catch (error) {
    issues.push(`读取文件失败: ${(error as Error).message}`);
    return { file: filePath, status: 'corrupted', issues };
  }
}

/**
 * 执行完整的数据完整性检查
 */
export async function checkIntegrity(options: IntegrityCheckOptions): Promise<IntegrityReport> {
  const { dataDir, archiveDir } = options;

  const report: IntegrityReport = {
    total: 0,
    ok: 0,
    corrupted: 0,
    missingFields: 0,
    warnings: 0,
    results: []
  };

  // 收集所有要扫描的目录
  const dirsToScan: string[] = [dataDir];
  if (archiveDir && archiveDir !== dataDir) {
    dirsToScan.push(archiveDir);
  }

  // 扫描所有 JSON 文件
  const allFiles: string[] = [];
  for (const dir of dirsToScan) {
    const files = await scanJsonFiles(dir);
    allFiles.push(...files);
  }

  report.total = allFiles.length;

  // 检查每个文件
  for (const file of allFiles) {
    const result = await checkFileIntegrity(file);
    report.results.push(result);

    switch (result.status) {
      case 'ok':
        report.ok++;
        break;
      case 'corrupted':
        report.corrupted++;
        break;
      case 'missing_fields':
        report.missingFields++;
        break;
      case 'warning':
        report.warnings++;
        break;
    }
  }

  return report;
}

/**
 * 格式化检查报告为友好输出
 */
export function formatIntegrityReport(report: IntegrityReport): string {
  const lines: string[] = [];

  lines.push(chalk.blue('\n=== 数据完整性检查报告 ===\n'));

  // 摘要
  lines.push(chalk.gray('检查摘要:'));
  lines.push(chalk.gray(`  总文件数: ${report.total}`));
  lines.push(chalk.green(`  正常: ${report.ok}`));
  if (report.corrupted > 0) {
    lines.push(chalk.red(`  损坏: ${report.corrupted}`));
  }
  if (report.missingFields > 0) {
    lines.push(chalk.red(`  缺失字段: ${report.missingFields}`));
  }
  if (report.warnings > 0) {
    lines.push(chalk.yellow(`  警告: ${report.warnings}`));
  }
  lines.push('');

  // 详细结果
  if (report.results.length > 0) {
    lines.push(chalk.gray('详细结果:\n'));

    for (const result of report.results) {
      const relativePath = path.relative(process.cwd(), result.file);

      switch (result.status) {
        case 'ok':
          lines.push(chalk.green(`✓ ${relativePath}`));
          break;
        case 'corrupted':
          lines.push(chalk.red(`✗ ${relativePath}`));
          for (const issue of result.issues) {
            lines.push(chalk.red(`  - ${issue}`));
          }
          break;
        case 'missing_fields':
          lines.push(chalk.red(`✗ ${relativePath}`));
          for (const issue of result.issues) {
            lines.push(chalk.red(`  - ${issue}`));
          }
          break;
        case 'warning':
          lines.push(chalk.yellow(`⚠ ${relativePath}`));
          for (const issue of result.issues) {
            lines.push(chalk.yellow(`  - ${issue}`));
          }
          break;
      }
    }
  }

  lines.push('');

  // 总体评价
  if (report.corrupted === 0 && report.missingFields === 0) {
    if (report.warnings > 0) {
      lines.push(chalk.yellow('总体评价: 数据基本正常，部分文件有警告信息\n'));
    } else {
      lines.push(chalk.green('总体评价: 所有数据完整，无异常\n'));
    }
  } else {
    lines.push(chalk.red('总体评价: 发现数据问题，请及时处理\n'));
  }

  return lines.join('\n');
}

export default { checkIntegrity, formatIntegrityReport };