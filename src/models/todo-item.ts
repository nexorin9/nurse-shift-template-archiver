/**
 * 待办事项数据模型
 */

/**
 * 待办事项接口
 */
export interface TodoItem {
  /** 待办事项描述 */
  description: string;
  /** 负责人 */
  assignee: string;
  /** 截止时间 (YYYY-MM-DD HH:mm) */
  deadline: string;
  /** 是否已完成 */
  completed: boolean;
  /** 完成时间 (ISO 8601, 当 completed 为 true 时必填) */
  completedAt?: string;
}

/**
 * 创建空待办事项的工厂函数
 */
export function createEmptyTodoItem(assignee: string, deadline: string): Omit<TodoItem, 'description' | 'completed'> {
  return {
    assignee,
    deadline
  };
}
