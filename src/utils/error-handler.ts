/**
 * 统一错误处理工具
 * 为 CLI 提供友好的错误提示和错误分类
 */

import chalk from 'chalk';

/**
 * 错误类型枚举
 */
export enum ErrorType {
  FILE_NOT_FOUND = 'FILE_NOT_FOUND',
  JSON_PARSE_ERROR = 'JSON_PARSE_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  PERMISSION_ERROR = 'PERMISSION_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

/**
 * CLI 错误接口
 */
export interface CliError {
  type: ErrorType;
  message: string;
  details?: string;
  originalError?: Error;
}

/**
 * 判断错误类型
 */
function classifyError(error: unknown): CliError {
  // 文件系统错误（Node.js error with code property）
  const nodeError = error as { code?: string; message?: string };
  if (nodeError.code) {
    if (nodeError.code === 'ENOENT') {
      return {
        type: ErrorType.FILE_NOT_FOUND,
        message: '文件或目录不存在',
        details: nodeError.message
      };
    }
    if (nodeError.code === 'EACCES' || nodeError.code === 'EPERM') {
      return {
        type: ErrorType.PERMISSION_ERROR,
        message: '没有访问权限',
        details: nodeError.message
      };
    }
    if (nodeError.code === 'EEXIST') {
      return {
        type: ErrorType.FILE_NOT_FOUND,
        message: '文件已存在',
        details: nodeError.message
      };
    }
    if (nodeError.code === 'EJSONPARSE') {
      return {
        type: ErrorType.JSON_PARSE_ERROR,
        message: 'JSON 格式解析失败',
        details: nodeError.message
      };
    }
  }

  // JSON 解析错误
  if (error instanceof SyntaxError) {
    return {
      type: ErrorType.JSON_PARSE_ERROR,
      message: 'JSON 格式解析失败',
      details: error.message
    };
  }

  // 验证错误
  const customError = error as { name?: string; message?: string };
  if (customError.name === 'ValidationError') {
    return {
      type: ErrorType.VALIDATION_ERROR,
      message: '数据验证失败',
      details: customError.message
    };
  }

  // 其他错误
  return {
    type: ErrorType.UNKNOWN_ERROR,
    message: '操作失败',
    details: error instanceof Error ? error.message : String(error)
  };
}

/**
 * 获取全局 verbose 选项（从命令行获取）
 */
function isVerbose(): boolean {
  return process.argv.includes('--verbose') || process.argv.includes('-v');
}

/**
 * 格式化错误输出
 */
export function formatError(error: CliError): string {
  const lines: string[] = [];

  switch (error.type) {
    case ErrorType.FILE_NOT_FOUND:
      lines.push(chalk.red('✗ 文件未找到'));
      break;
    case ErrorType.JSON_PARSE_ERROR:
      lines.push(chalk.red('✗ 数据格式错误'));
      break;
    case ErrorType.VALIDATION_ERROR:
      lines.push(chalk.red('✗ 输入验证失败'));
      break;
    case ErrorType.PERMISSION_ERROR:
      lines.push(chalk.red('✗ 权限不足'));
      break;
    case ErrorType.NETWORK_ERROR:
      lines.push(chalk.red('✗ 网络错误'));
      break;
    default:
      lines.push(chalk.red('✗ 操作失败'));
  }

  lines.push(chalk.gray(`  原因: ${error.message}`));

  if (error.details && isVerbose()) {
    lines.push(chalk.gray(`  详情: ${error.details}`));
  }

  return lines.join('\n');
}

/**
 * 获取错误恢复建议
 */
function getRecoverySuggestion(error: CliError): string | null {
  switch (error.type) {
    case ErrorType.FILE_NOT_FOUND:
      return '请确认文件路径是否正确，或使用 setup 命令初始化数据目录';
    case ErrorType.JSON_PARSE_ERROR:
      return '请检查数据文件是否损坏，或尝试重新导入数据';
    case ErrorType.VALIDATION_ERROR:
      return '请检查输入数据是否符合要求';
    case ErrorType.PERMISSION_ERROR:
      return '请检查文件或目录的访问权限';
    case ErrorType.NETWORK_ERROR:
      return '请检查网络连接后重试';
    default:
      return null;
  }
}

/**
 * 处理错误并输出友好的错误信息
 * @param error 原始错误对象
 * @param context 错误上下文描述（如命令名称）
 * @param verbose 是否显示详细信息
 */
export function handleError(error: unknown, context?: string, verbose: boolean = false): void {
  const cliError = classifyError(error);

  console.log();

  if (context) {
    console.log(chalk.red(`\n=== ${context}出错 ===\n`));
  }

  console.log(formatError(cliError));

  const suggestion = getRecoverySuggestion(cliError);
  if (suggestion) {
    console.log(chalk.cyan(`\n💡 建议: ${suggestion}`));
  }

  if (verbose || isVerbose()) {
    console.log(chalk.gray('\n--- 详细错误信息 ---'));
    if (error instanceof Error) {
      console.log(chalk.gray(error.stack || error.message));
    } else {
      console.log(chalk.gray(String(error)));
    }
  }

  console.log();
}

/**
 * 带错误处理的包装函数
 * 用于包装 CLI 命令的执行函数
 */
export function withErrorHandler<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  context: string
): T {
  return (async (...args: Parameters<T>) => {
    try {
      return await fn(...args);
    } catch (error) {
      handleError(error, context);
    }
  }) as T;
}

/**
 * 成功提示
 */
export function printSuccess(message: string): void {
  console.log(chalk.green(`\n✓ ${message}\n`));
}

/**
 * 警告提示
 */
export function printWarning(message: string): void {
  console.log(chalk.yellow(`\n⚠ ${message}\n`));
}

/**
 * 信息提示
 */
export function printInfo(message: string): void {
  console.log(chalk.blue(`\nℹ ${message}\n`));
}
