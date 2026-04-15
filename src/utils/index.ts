/**
 * 工具函数统一导出
 */

export {
  isValidDateFormat,
  isValidDateTimeFormat,
  isValidShiftType,
  isValidConditionStatus,
  isValidAttentionItemType,
  isValidPriority,
  isNotEmpty,
  isValidBedNumber,
  isValidGender,
  isValidAge,
  validateShiftRecord,
  validatePatientInfo,
  validateTodoItem,
  validateAttentionItem,
  ValidationResult
} from './validation';

export {
  handleError,
  formatError,
  printSuccess,
  printWarning,
  printInfo,
  withErrorHandler,
  ErrorType,
  CliError
} from './error-handler';

export {
  getStatusColorText,
  getStatusColor,
  getShiftColorText,
  Spinner,
  createSpinner,
  printProgress,
  clearLine,
  printSuccessAnimated,
  printFailureAnimated,
  printProgressAnimated,
  createDivider,
  printColoredSection,
  printStatusLine,
  tableColors,
  getPatientCountColor,
  getTodoCountColor
} from './cli-format';
