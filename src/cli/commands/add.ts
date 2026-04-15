/**
 * CLI add 命令
 * 新增交班记录（交互式录入）
 */

import { Command } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import { v4 as uuidv4 } from 'uuid';
import { ShiftRecord, ShiftType, ConditionStatus, AttentionItemType, Priority } from '../../models';
import { ArchiveManager } from '../../storage';
import { handleError, getStatusColorText } from '../../utils';

export function registerAddCommand(program: Command): void {
  program
    .command('add')
    .description('新增交班记录（交互式录入）')
    .action(async () => {
      console.log(chalk.blue('\n◆ 新增交班记录'));
      console.log(chalk.gray('─'.repeat(40)));

      try {
        // 交互式录入 - 基本信息
        console.log(chalk.blue('\n◐ 录入基本信息...\n'));
        const basicInfo = await inquirer.prompt([
          {
            type: 'input',
            name: 'ward',
            message: chalk.cyan('科室/病区:'),
            validate: (input: string) => input.trim() !== '' || '科室不能为空'
          },
          {
            type: 'list',
            name: 'shiftType',
            message: chalk.cyan('班次:'),
            choices: [
              { name: chalk.cyan('早班 (day)'), value: ShiftType.DAY },
              { name: chalk.magenta('中班 (evening)'), value: ShiftType.EVENING },
              { name: chalk.blue('夜班 (night)'), value: ShiftType.NIGHT }
            ]
          },
          {
            type: 'input',
            name: 'nurseName',
            message: chalk.cyan('交班护士姓名:'),
            validate: (input: string) => input.trim() !== '' || '护士姓名不能为空'
          },
          {
            type: 'input',
            name: 'date',
            message: chalk.cyan('交班日期 (YYYY-MM-DD):'),
            default: new Date().toISOString().split('T')[0],
            validate: (input: string) => /^\d{4}-\d{2}-\d{2}$/.test(input) || '日期格式不正确'
          }
        ]);

        // 患者录入循环
        const patients: any[] = [];
        let addMorePatients = true;
        let patientCount = 0;

        while (addMorePatients) {
          patientCount++;
          console.log(chalk.blue(`\n◐ 录入第 ${patientCount} 位患者信息...\n`));

          const patientAnswers = await inquirer.prompt([
            {
              type: 'input',
              name: 'bedNumber',
              message: chalk.gray('  床位号:'),
              validate: (input: string) => input.trim() !== '' || '床位号不能为空'
            },
            {
              type: 'input',
              name: 'name',
              message: chalk.gray('  患者姓名:'),
              validate: (input: string) => input.trim() !== '' || '患者姓名不能为空'
            },
            {
              type: 'list',
              name: 'gender',
              message: chalk.gray('  性别:'),
              choices: [
                { name: '男 (M)', value: 'M' },
                { name: '女 (F)', value: 'F' }
              ]
            },
            {
              type: 'number',
              name: 'age',
              message: chalk.gray('  年龄:'),
              validate: (input: number) => (input > 0 && input < 150) || '年龄需要在1-149之间'
            },
            {
              type: 'input',
              name: 'diagnosis',
              message: chalk.gray('  诊断:'),
              default: ''
            },
            {
              type: 'list',
              name: 'conditionStatus',
              message: chalk.gray('  当前状态:'),
              choices: [
                { name: chalk.green('稳定 (stable)'), value: ConditionStatus.STABLE },
                { name: chalk.yellow('观察 (observe)'), value: ConditionStatus.OBSERVE },
                { name: chalk.red('危重 (critical)'), value: ConditionStatus.CRITICAL }
              ]
            }
          ]);

          const patient: any = {
            bedNumber: patientAnswers.bedNumber,
            name: patientAnswers.name,
            gender: patientAnswers.gender,
            age: patientAnswers.age,
            diagnosis: patientAnswers.diagnosis,
            conditionStatus: patientAnswers.conditionStatus,
            isKeyPatient: false
          };

          // 是否重点关注
          const isAttention = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'isAttention',
              message: chalk.gray('  是否需要重点关注?'),
              default: false
            }
          ]);

          if (isAttention.isAttention) {
            patient.isKeyPatient = true;
            console.log(chalk.yellow('  ⚠ 标记为重点关注患者'));
            const attentionReason = await inquirer.prompt([
              {
                type: 'input',
                name: 'reason',
                message: chalk.gray('  关注原因:'),
                validate: (input: string) => input.trim() !== '' || '关注原因不能为空'
              }
            ]);
            patient.attentionReason = attentionReason.reason;
          }

          // 显示患者录入摘要（带颜色）
          const statusColor = getStatusColorText(patient.conditionStatus);
          console.log(
            chalk.green('  ✓ ') +
            chalk.white(`床位 ${patient.bedNumber}: ${patient.name}`) +
            chalk.gray(' | ') +
            statusColor +
            (patient.isKeyPatient ? ' ' + chalk.yellow('★') : '')
          );

          patients.push(patient);

          const { continue: cont } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'continue',
              message: chalk.cyan('是否继续添加患者?'),
              default: false
            }
          ]);
          addMorePatients = cont;
        }

        // 显示患者统计
        if (patients.length > 0) {
          const criticalCount = patients.filter(p => p.conditionStatus === ConditionStatus.CRITICAL).length;
          const observeCount = patients.filter(p => p.conditionStatus === ConditionStatus.OBSERVE).length;
          const stableCount = patients.filter(p => p.conditionStatus === ConditionStatus.STABLE).length;
          console.log(chalk.gray('\n  患者统计: ') +
            chalk.green(`${stableCount} 稳定`) + chalk.gray(' | ') +
            chalk.yellow(`${observeCount} 观察`) + chalk.gray(' | ') +
            chalk.red(`${criticalCount} 危重`)
          );
        }

        // 关注事项录入
        const attentionItems: any[] = [];
        let addMoreAttention = true;

        if (patients.length > 0) {
          console.log(chalk.blue('\n◐ 录入重点关注事项...\n'));
        }

        while (addMoreAttention) {
          const { hasAttention } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'hasAttention',
              message: chalk.cyan('是否有重点关注事项?'),
              default: false
            }
          ]);

          if (!hasAttention) break;

          const attentionAnswers = await inquirer.prompt([
            {
              type: 'input',
              name: 'patientBed',
              message: chalk.gray('  床位号:')
            },
            {
              type: 'input',
              name: 'patientName',
              message: chalk.gray('  患者姓名:')
            },
            {
              type: 'list',
              name: 'itemType',
              message: chalk.gray('  关注类型:'),
              choices: [
                { name: '用药关注 (medication)', value: AttentionItemType.MEDICATION },
                { name: '治疗关注 (treatment)', value: AttentionItemType.TREATMENT },
                { name: '观察要点 (observation)', value: AttentionItemType.OBSERVATION },
                { name: '设备/管道 (equipment)', value: AttentionItemType.EQUIPMENT },
                { name: '饮食关注 (diet)', value: AttentionItemType.DIET },
                { name: '心理关注 (psychological)', value: AttentionItemType.PSYCHOLOGICAL },
                { name: '跌倒风险 (fall_risk)', value: AttentionItemType.FALL_RISK },
                { name: '其他 (other)', value: AttentionItemType.OTHER }
              ]
            },
            {
              type: 'input',
              name: 'description',
              message: chalk.gray('  详细描述:'),
              validate: (input: string) => input.trim() !== '' || '描述不能为空'
            },
            {
              type: 'list',
              name: 'priority',
              message: chalk.gray('  优先级:'),
              choices: [
                { name: chalk.red('紧急 (urgent)'), value: Priority.URGENT },
                { name: chalk.yellow('高 (high)'), value: Priority.HIGH },
                { name: chalk.green('中 (normal)'), value: Priority.NORMAL },
                { name: chalk.gray('低 (low)'), value: Priority.LOW }
              ]
            }
          ]);

          attentionItems.push({
            patientBed: attentionAnswers.patientBed,
            patientName: attentionAnswers.patientName,
            itemType: attentionAnswers.itemType,
            description: attentionAnswers.description,
            priority: attentionAnswers.priority,
            recordedAt: new Date().toISOString()
          });

          console.log(
            chalk.green('  ✓ ') +
            chalk.magenta(`[${attentionAnswers.itemType}]`) +
            chalk.gray(` ${attentionAnswers.patientBed} - ${attentionAnswers.patientName}`)
          );

          const { continue: cont } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'continue',
              message: chalk.cyan('是否继续添加关注事项?'),
              default: false
            }
          ]);
          addMoreAttention = cont;
        }

        // 待办事项录入
        const todos: any[] = [];
        let addMoreTodos = true;

        if (patients.length > 0) {
          console.log(chalk.blue('\n◐ 录入待办事项...\n'));
        }

        while (addMoreTodos) {
          const { hasTodo } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'hasTodo',
              message: chalk.cyan('是否有待办事项?'),
              default: false
            }
          ]);

          if (!hasTodo) break;

          const todoAnswers = await inquirer.prompt([
            {
              type: 'input',
              name: 'description',
              message: chalk.gray('  待办事项:'),
              validate: (input: string) => input.trim() !== '' || '待办事项不能为空'
            },
            {
              type: 'input',
              name: 'assignee',
              message: chalk.gray('  负责人:'),
              default: ''
            },
            {
              type: 'input',
              name: 'deadline',
              message: chalk.gray('  截止时间 (YYYY-MM-DD HH:mm):'),
              default: ''
            }
          ]);

          todos.push({
            description: todoAnswers.description,
            assignee: todoAnswers.assignee,
            deadline: todoAnswers.deadline,
            completed: false
          });

          console.log(
            chalk.green('  ✓ ') +
            chalk.white(todoAnswers.description) +
            (todoAnswers.assignee ? chalk.gray(` @${todoAnswers.assignee}`) : '')
          );

          const { continue: cont } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'continue',
              message: chalk.cyan('是否继续添加待办事项?'),
              default: false
            }
          ]);
          addMoreTodos = cont;
        }

        // 交班摘要
        console.log(chalk.blue('\n◐ 录入交班摘要...\n'));
        const { summary } = await inquirer.prompt([
          {
            type: 'input',
            name: 'summary',
            message: chalk.cyan('交班摘要/整体情况简述:'),
            default: ''
          }
        ]);

        // 构建记录
        const now = new Date().toISOString();
        const record: ShiftRecord = {
          id: uuidv4(),
          date: basicInfo.date,
          shiftType: basicInfo.shiftType,
          ward: basicInfo.ward,
          nurseName: basicInfo.nurseName,
          patients,
          attentionItems,
          todos,
          summary,
          createdAt: now,
          updatedAt: now
        };

        // 保存
        console.log(chalk.blue('\n◐ 保存交班记录...\n'));
        const archiveManager = new ArchiveManager();
        const filePath = await archiveManager.save(record);

        // 成功消息
        console.log(chalk.green('═══════════════════════════════════════'));
        console.log(chalk.green('  ✓ 交班记录保存成功!'));
        console.log(chalk.green('═══════════════════════════════════════'));
        console.log(chalk.gray(`  记录 ID: ${record.id}`));
        console.log(chalk.gray(`  保存位置: ${filePath}`));
        console.log(chalk.gray(`  患者数量: ${chalk.white(patients.length.toString())} 人`));
        if (attentionItems.length > 0) {
          console.log(chalk.gray(`  关注事项: ${chalk.yellow(attentionItems.length.toString())} 项`));
        }
        if (todos.length > 0) {
          console.log(chalk.gray(`  待办事项: ${chalk.magenta(todos.length.toString())} 项`));
        }
        console.log(chalk.green('═══════════════════════════════════════'));
        console.log();

      } catch (error) {
        if ((error as any).isTtyError) {
          console.log(chalk.yellow('\n⚠ 提示: 在非交互式环境中，请使用 --json 选项提供 JSON 数据\n'));
        } else {
          handleError(error, '新增交班记录');
        }
      }
    });
}
