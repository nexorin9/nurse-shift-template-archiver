/**
 * CLI 格式化工具
 * 提供颜色、动画、进度提示等交互增强功能
 */

import chalk, { ChalkInstance } from 'chalk';
import { ConditionStatus } from '../models';

/**
 * 状态颜色映射
 */
const STATUS_COLORS: Record<ConditionStatus, ChalkInstance> = {
  [ConditionStatus.STABLE]: chalk.green,
  [ConditionStatus.OBSERVE]: chalk.yellow,
  [ConditionStatus.CRITICAL]: chalk.red
};

/**
 * 状态中文映射
 */
const STATUS_NAMES: Record<ConditionStatus, string> = {
  [ConditionStatus.STABLE]: '稳定',
  [ConditionStatus.OBSERVE]: '观察',
  [ConditionStatus.CRITICAL]: '危重'
};

/**
 * 获取患者状态的颜色文本
 */
export function getStatusColorText(status: ConditionStatus | string): string {
  const statusKey = status as ConditionStatus;
  const colorFn = STATUS_COLORS[statusKey] || chalk.gray;
  const name = STATUS_NAMES[statusKey] || status;
  return colorFn(name);
}

/**
 * 获取状态对应的颜色 chalk 函数
 */
export function getStatusColor(status: ConditionStatus | string): ChalkInstance {
  return STATUS_COLORS[status as ConditionStatus] || chalk.gray;
}

/**
 * 班次颜色映射
 */
const SHIFT_COLORS: Record<string, ChalkInstance> = {
  day: chalk.cyan,
  evening: chalk.magenta,
  night: chalk.blue
};

/**
 * 获取班次的颜色文本
 */
export function getShiftColorText(shiftType: string, shiftNames: Record<string, string>): string {
  const colorFn = SHIFT_COLORS[shiftType] || chalk.gray;
  return colorFn(shiftNames[shiftType] || shiftType);
}

/**
 * 进度提示动画（简单版，无须外部库）
 */
export class Spinner {
  private frames: string[] = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  private index: number = 0;
  private message: string = '';
  private interval: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  /**
   * 开始显示进度提示
   */
  start(message: string = '加载中'): void {
    if (this.isRunning) return;
    this.message = message;
    this.isRunning = true;
    this.index = 0;

    process.stdout.write(chalk.blue(`\r${this.frames[0]} ${message}`));

    this.interval = setInterval(() => {
      this.index = (this.index + 1) % this.frames.length;
      process.stdout.write(chalk.blue(`\r${this.frames[this.index]} ${this.message}`));
    }, 80);
  }

  /**
   * 更新进度消息
   */
  update(message: string): void {
    this.message = message;
    process.stdout.write(chalk.blue(`\r${this.frames[this.index % this.frames.length]} ${message}`));
  }

  /**
   * 停止并显示完成状态
   */
  stop(success: boolean = true): void {
    if (!this.isRunning) return;
    this.isRunning = false;

    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }

    const icon = success ? chalk.green('✓') : chalk.red('✗');
    const msg = success ? '完成' : '失败';
    process.stdout.write(`\r${icon} ${this.message} - ${msg}\n`);
  }

  /**
   * 停止并显示自定义消息
   */
  stopWithMessage(message: string, color: ChalkInstance = chalk.green): void {
    if (!this.isRunning) return;
    this.isRunning = false;

    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }

    process.stdout.write(`\r${color('✓')} ${message}\n`);
  }
}

/**
 * 创建加载动画
 */
export function createSpinner(): Spinner {
  return new Spinner();
}

/**
 * 打印进度提示
 */
export function printProgress(message: string): void {
  process.stdout.write(chalk.blue(`\r➜ ${message}`));
}

/**
 * 清除当前行
 */
export function clearLine(): void {
  process.stdout.write('\r' + ' '.repeat(80) + '\r');
}

/**
 * 打印成功消息（带动画效果）
 */
export function printSuccessAnimated(message: string): void {
  console.log(chalk.green(`\n✓ ${message}\n`));
}

/**
 * 打印失败消息（带动画效果）
 */
export function printFailureAnimated(message: string): void {
  console.log(chalk.red(`\n✗ ${message}\n`));
}

/**
 * 打印进度消息（带动画）
 */
export function printProgressAnimated(message: string): void {
  process.stdout.write(chalk.cyan(`\r◐ ${message}`));
  setTimeout(() => {
    process.stdout.write('\r' + ' '.repeat(80) + '\r');
  }, 1000);
}

/**
 * 创建彩色分隔线
 */
export function createDivider(color: ChalkInstance = chalk.gray): string {
  return color('─'.repeat(60));
}

/**
 * 打印彩色标题区块
 */
export function printColoredSection(title: string, color: ChalkInstance = chalk.cyan): void {
  console.log();
  console.log(color(`◆ ${title}`));
  console.log(color('─'.repeat(40)));
}

/**
 * 打印带图标的状态行
 */
export function printStatusLine(label: string, value: string, status: 'success' | 'warning' | 'error' | 'info' = 'info'): void {
  const icons: Record<string, string> = {
    success: chalk.green('✓'),
    warning: chalk.yellow('⚠'),
    error: chalk.red('✗'),
    info: chalk.blue('ℹ')
  };

  const icon = icons[status];
  console.log(`  ${icon} ${chalk.gray(label + ':')} ${value}`);
}

/**
 * 表格单元格颜色工具
 */
export const tableColors = {
  header: chalk.cyan.bold,
  ward: chalk.blue,
  date: chalk.gray,
  patientCount: chalk.green,
  attentionCount: chalk.yellow,
  todoCount: chalk.magenta,
  id: chalk.gray.dim,
  keyPatient: chalk.red.bold,
  critical: chalk.red.bold,
  stable: chalk.green,
  observe: chalk.yellow
};

/**
 * 获取带颜色的患者数文本
 */
export function getPatientCountColor(count: number): string {
  if (count === 0) return chalk.gray('0');
  if (count <= 5) return chalk.green(count.toString());
  if (count <= 10) return chalk.yellow(count.toString());
  return chalk.red(count.toString());
}

/**
 * 获取带颜色的待办数文本
 */
export function getTodoCountColor(count: number): string {
  if (count === 0) return chalk.gray('0');
  if (count <= 3) return chalk.green(count.toString());
  if (count <= 5) return chalk.yellow(count.toString());
  return chalk.red(count.toString());
}
