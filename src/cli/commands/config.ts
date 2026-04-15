/**
 * CLI config 命令
 * 系统配置管理
 */

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import * as fs from 'fs-extra';
import * as path from 'path';
import { checkIntegrity, formatIntegrityReport } from '../../utils/data-integrity';
import { handleError } from '../../utils';

const CONFIG_FILE = 'config.json';

interface Config {
  archiveDir: string;
  dataDir: string;
}

const defaultConfig: Config = {
  archiveDir: 'data/shifts',
  dataDir: 'data'
};

async function loadConfig(): Promise<Config> {
  try {
    if (await fs.pathExists(CONFIG_FILE)) {
      const content = await fs.readJson(CONFIG_FILE);
      return { ...defaultConfig, ...content };
    }
  } catch {
    // ignore
  }
  return defaultConfig;
}

async function saveConfig(config: Config): Promise<void> {
  await fs.writeJson(CONFIG_FILE, config, { spaces: 2 });
}

/**
 * 检查目录是否存在
 */
async function checkDirExists(dirPath: string): Promise<boolean> {
  try {
    return await fs.pathExists(dirPath);
  } catch {
    return false;
  }
}

/**
 * 检查目录是否可写
 */
async function isDirWritable(dirPath: string): Promise<boolean> {
  try {
    // 检查目录是否存在，不存在则检查父目录是否可写
    const exists = await fs.pathExists(dirPath);
    if (exists) {
      // 尝试写入一个临时文件测试
      const testFile = path.join(dirPath, `.write_test_${Date.now()}`);
      await fs.writeFile(testFile, 'test');
      await fs.remove(testFile);
      return true;
    } else {
      // 目录不存在，检查父目录是否可写
      const parentDir = path.dirname(dirPath);
      const parentExists = await fs.pathExists(parentDir);
      if (!parentExists) {
        return false;
      }
      const testFile = path.join(parentDir, `.write_test_${Date.now()}`);
      await fs.writeFile(testFile, 'test');
      await fs.remove(testFile);
      return true;
    }
  } catch {
    return false;
  }
}

/**
 * 显示配置状态（存在性 + 可写性）
 */
async function displayConfigStatus(config: Config): Promise<void> {
  const archiveExists = await checkDirExists(config.archiveDir);
  const dataExists = await checkDirExists(config.dataDir);
  const archiveWritable = archiveExists ? await isDirWritable(config.archiveDir) : await isDirWritable(config.archiveDir);
  const dataWritable = dataExists ? await isDirWritable(config.dataDir) : await isDirWritable(config.dataDir);

  console.log(chalk.gray('状态:'));
  console.log(chalk.gray(`  存档目录: ${archiveExists ? chalk.green('✓ 存在') : chalk.red('✗ 不存在')} / ${archiveWritable ? chalk.green('可写') : chalk.red('不可写')}`));
  console.log(chalk.gray(`  数据目录: ${dataExists ? chalk.green('✓ 存在') : chalk.red('✗ 不存在')} / ${dataWritable ? chalk.green('可写') : chalk.red('不可写')}`));
  console.log();
}

/**
 * 交互式配置向导
 */
async function runConfigWizard(currentConfig: Config): Promise<Config | null> {
  console.log(chalk.blue('\n=== 配置向导 ===\n'));
  console.log(chalk.gray('此向导将帮助您配置系统参数。\n'));

  const { archiveDir } = await inquirer.prompt([
    {
      type: 'input',
      name: 'archiveDir',
      message: '存档目录路径:',
      default: currentConfig.archiveDir,
      validate: async (input: string) => {
        if (!input || input.trim() === '') {
          return '存档目录不能为空';
        }
        const writable = await isDirWritable(input.trim());
        if (!writable) {
          return '目录不可写，请检查路径权限';
        }
        return true;
      }
    }
  ]);

  const { dataDir } = await inquirer.prompt([
    {
      type: 'input',
      name: 'dataDir',
      message: '数据目录路径:',
      default: currentConfig.dataDir,
      validate: async (input: string) => {
        if (!input || input.trim() === '') {
          return '数据目录不能为空';
        }
        const writable = await isDirWritable(input.trim());
        if (!writable) {
          return '目录不可写，请检查路径权限';
        }
        return true;
      }
    }
  ]);

  const newConfig: Config = {
    archiveDir: archiveDir.trim(),
    dataDir: dataDir.trim()
  };

  // 确认保存
  console.log(chalk.blue('\n=== 配置预览 ===\n'));
  console.log(chalk.cyan('存档目录: ') + chalk.white(newConfig.archiveDir));
  console.log(chalk.cyan('数据目录: ') + chalk.white(newConfig.dataDir));
  console.log();

  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: '确认保存配置?',
      default: true
    }
  ]);

  if (confirm) {
    return newConfig;
  } else {
    console.log(chalk.yellow('\n已取消保存\n'));
    return null;
  }
}

/**
 * 执行配置完整性检查
 */
async function checkConfigIntegrity(config: Config): Promise<{ healthy: boolean; issues: string[] }> {
  const issues: string[] = [];

  // 检查存档目录
  const archiveExists = await checkDirExists(config.archiveDir);
  if (!archiveExists) {
    issues.push(`存档目录不存在: ${config.archiveDir}`);
  } else {
    const writable = await isDirWritable(config.archiveDir);
    if (!writable) {
      issues.push(`存档目录不可写: ${config.archiveDir}`);
    }
  }

  // 检查数据目录
  const dataExists = await checkDirExists(config.dataDir);
  if (!dataExists) {
    issues.push(`数据目录不存在: ${config.dataDir}`);
  } else {
    const writable = await isDirWritable(config.dataDir);
    if (!writable) {
      issues.push(`数据目录不可写: ${config.dataDir}`);
    }
  }

  // 检查 config.json 是否可写
  const configFileExists = await checkDirExists(CONFIG_FILE);
  if (configFileExists) {
    const writable = await isDirWritable(CONFIG_FILE);
    if (!writable) {
      issues.push(`配置文件不可写: ${CONFIG_FILE}`);
    }
  }

  return {
    healthy: issues.length === 0,
    issues
  };
}

export function registerConfigCommand(program: Command): void {
  program
    .command('config')
    .description('系统配置管理')
    .option('--show', '显示当前配置')
    .option('--set <key=value>', '设置配置项（格式: key=value）')
    .option('--reset', '重置为默认配置')
    .option('--wizard', '启动交互式配置向导')
    .option('--check', '检查配置完整性')
    .option('--check-integrity', '检查存档数据完整性')
    .action(async (options) => {
      try {
        const config = await loadConfig();

        // config --check: 配置完整性检查
        if (options.check) {
          console.log(chalk.blue('\n=== 配置完整性检查 ===\n'));
          const result = await checkConfigIntegrity(config);

          if (result.healthy) {
            console.log(chalk.green('✓ 配置检查通过，所有路径正常\n'));
          } else {
            console.log(chalk.red('✗ 发现以下问题:\n'));
            for (const issue of result.issues) {
              console.log(chalk.red(`  - ${issue}`));
            }
            console.log();
            console.log(chalk.gray('建议运行 "nsta config --wizard" 重新配置\n'));
          }
          return;
        }

        // config --check-integrity: 数据完整性检查
        if (options.checkIntegrity) {
          const report = await checkIntegrity({
            dataDir: config.dataDir,
            archiveDir: config.archiveDir
          });
          console.log(formatIntegrityReport(report));
          return;
        }

        // config --show 或无参数: 显示配置
        if (options.show || (!options.set && !options.reset && !options.wizard)) {
          console.log(chalk.blue('\n=== 系统配置 ===\n'));
          console.log(chalk.cyan('存档目录: ') + chalk.gray(config.archiveDir));
          console.log(chalk.cyan('数据目录: ') + chalk.gray(config.dataDir));
          console.log();
          await displayConfigStatus(config);
          return;
        }

        // config --wizard: 交互式配置向导
        if (options.wizard) {
          const newConfig = await runConfigWizard(config);
          if (newConfig) {
            await saveConfig(newConfig);
            console.log(chalk.green('\n✓ 配置已保存\n'));

            // 显示保存后的状态
            console.log(chalk.gray('保存后的配置状态:\n'));
            console.log(chalk.cyan('存档目录: ') + chalk.gray(newConfig.archiveDir));
            console.log(chalk.cyan('数据目录: ') + chalk.gray(newConfig.dataDir));
            console.log();
            await displayConfigStatus(newConfig);
          }
          return;
        }

        // config --reset: 重置配置
        if (options.reset) {
          const { confirm } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'confirm',
              message: '确定要重置为默认配置吗?',
              default: false
            }
          ]);

          if (confirm) {
            await saveConfig(defaultConfig);
            console.log(chalk.green('\n✓ 配置已重置为默认值\n'));
          } else {
            console.log(chalk.yellow('\n已取消\n'));
          }
          return;
        }

        // config --set: 设置配置项
        if (options.set) {
          const [key, value] = options.set.split('=');

          if (!key || value === undefined || value === '') {
            console.log(chalk.red('错误: 请使用 --set <key=value> 格式\n'));
            console.log(chalk.gray('示例: nsta config --set archiveDir=data/shifts\n'));
            return;
          }

          const trimmedKey = key.trim();
          const trimmedValue = value.trim();

          if (trimmedKey !== 'archiveDir' && trimmedKey !== 'dataDir') {
            console.log(chalk.red(`错误: 不支持配置项 "${trimmedKey}"\n`));
            console.log(chalk.gray('支持的配置项: archiveDir, dataDir\n'));
            return;
          }

          // 验证目录可写性
          const writable = await isDirWritable(trimmedValue);
          if (!writable) {
            console.log(chalk.yellow(`\n警告: 目录 "${trimmedValue}" 不可写，请确保路径正确\n`));
          }

          const newConfig = { ...config, [trimmedKey]: trimmedValue };
          await saveConfig(newConfig);

          console.log(chalk.green(`\n✓ ${trimmedKey} 已设置为 ${trimmedValue}\n`));
          await displayConfigStatus(newConfig);
        }

      } catch (error) {
        handleError(error, '系统配置');
      }
    });
}
