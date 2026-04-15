/**
 * CLI setup 命令
 * 首次使用引导配置
 */

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { ShiftRecord, ShiftType, ConditionStatus, AttentionItemType, Priority } from '../../models';
import { ArchiveManager } from '../../storage';
import { handleError } from '../../utils';

export function registerSetupCommand(program: Command): void {
  program
    .command('setup')
    .description('首次使用引导配置')
    .action(async () => {
      try {
        console.log(chalk.blue('\n=== 护理交班存档工具 - 首次使用向导 ===\n'));
        console.log(chalk.gray('本工具将帮助您完成初始配置\n'));

        // 检查数据目录
        const dataDir = path.join(process.cwd(), 'data');
        const shiftsDir = path.join(dataDir, 'shifts');
        const archiveManager = new ArchiveManager(shiftsDir);

        const dirsExist = await archiveManager.exists();

        if (!dirsExist) {
          console.log(chalk.yellow('首次运行，正在创建数据目录...\n'));
          await archiveManager.initialize();
          console.log(chalk.green('✓ 数据目录已创建\n'));
        }

        // 询问是否导入示例数据
        const { importSample } = await inquirer.prompt([
          {
            type: 'confirm',
            name: 'importSample',
            message: '是否导入示例交班记录以快速体验?',
            default: true
          }
        ]);

        if (importSample) {
          // 创建示例记录
          const sampleRecords: any[] = [
            {
              date: new Date().toISOString().split('T')[0],
              shiftType: ShiftType.DAY,
              ward: '内科一病区',
              nurseName: '张护士',
              patients: [
                {
                  bedNumber: '01',
                  name: '王小明',
                  gender: 'M',
                  age: 65,
                  diagnosis: '高血压病3级',
                  conditionStatus: ConditionStatus.STABLE,
                  isKeyPatient: false
                },
                {
                  bedNumber: '02',
                  name: '李红',
                  gender: 'F',
                  age: 58,
                  diagnosis: '2型糖尿病',
                  conditionStatus: ConditionStatus.OBSERVE,
                  isKeyPatient: true,
                  attentionReason: '血糖波动较大，需密切监测'
                }
              ],
              attentionItems: [
                {
                  patientBed: '02',
                  patientName: '李红',
                  itemType: AttentionItemType.OBSERVATION,
                  description: '昨晚血糖最高达12.5mmol/L，今晨已降至8.2mmol/L',
                  priority: Priority.HIGH,
                  recordedAt: new Date().toISOString()
                }
              ],
              todos: [
                {
                  description: '测量下午血糖',
                  assignee: '接班护士',
                  deadline: '16:00',
                  completed: false
                }
              ],
              summary: '今日交班整体平稳，02床患者血糖需继续关注'
            },
            {
              date: new Date().toISOString().split('T')[0],
              shiftType: ShiftType.NIGHT,
              ward: '内科一病区',
              nurseName: '刘护士',
              patients: [
                {
                  bedNumber: '01',
                  name: '王小明',
                  gender: 'M',
                  age: 65,
                  diagnosis: '高血压病3级',
                  conditionStatus: ConditionStatus.STABLE,
                  isKeyPatient: false
                }
              ],
              attentionItems: [],
              todos: [],
              summary: '夜班交班，患者情况稳定'
            }
          ];

          for (const sample of sampleRecords) {
            const record: ShiftRecord = {
              ...sample,
              id: uuidv4(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
            await archiveManager.save(record);
          }

          console.log(chalk.green(`\n✓ 已导入 ${sampleRecords.length} 条示例记录\n`));
        }

        // 显示欢迎信息
        console.log(chalk.blue('=== 欢迎使用护理交班存档工具 ===\n'));
        console.log(chalk.cyan('常用命令:'));
        console.log(chalk.gray('  nsta add       ') + chalk.white('新增交班记录'));
        console.log(chalk.gray('  nsta list      ') + chalk.white('查看交班记录列表'));
        console.log(chalk.gray('  nsta search    ') + chalk.white('搜索交班记录'));
        console.log(chalk.gray('  nsta stats     ') + chalk.white('统计分析'));
        console.log(chalk.gray('  nsta print     ') + chalk.white('生成打印回执'));
        console.log(chalk.gray('  nsta config    ') + chalk.white('系统配置'));
        console.log();
        console.log(chalk.gray('  nsta --help    ') + chalk.white('查看完整帮助\n'));

      } catch (error) {
        handleError(error, '首次设置向导');
      }
    });
}
