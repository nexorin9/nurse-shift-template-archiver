/**
 * 交班记录检索引擎
 * 支持多维度查询：患者姓名、床位号、日期、科室、关注事项关键词等
 */

import { ShiftRecord, ShiftType } from '../models';
import { ArchiveManager } from '../storage/archive-manager';

/**
 * 检索查询条件接口
 */
export interface SearchQuery {
  /** 患者姓名 (精确或模糊) */
  patientName?: string;
  /** 床位号 */
  bedNumber?: string;
  /** 开始日期 (YYYY-MM-DD) */
  startDate?: string;
  /** 结束日期 (YYYY-MM-DD) */
  endDate?: string;
  /** 科室/病区 */
  ward?: string;
  /** 班次类型 */
  shiftType?: ShiftType;
  /** 关键词 (搜索关注事项描述、诊断、摘要) */
  keyword?: string;
  /** 护士姓名 */
  nurseName?: string;
  /** 匹配模式: exact(精确) | fuzzy(模糊) */
  matchMode?: 'exact' | 'fuzzy';
}

/**
 * 检索结果接口
 */
export interface SearchResult {
  /** 匹配的记录 */
  record: ShiftRecord;
  /** 匹配分数 (用于排序) */
  score: number;
  /** 匹配原因描述 */
  matchReasons: string[];
}

/**
 * 查询构建器 - 支持链式调用
 */
export class QueryBuilder {
  private query: SearchQuery;

  constructor() {
    this.query = {};
  }

  /**
   * 按日期范围查询
   */
  byDateRange(startDate: string, endDate: string): this {
    this.query.startDate = startDate;
    this.query.endDate = endDate;
    return this;
  }

  /**
   * 按科室查询
   */
  byWard(ward: string): this {
    this.query.ward = ward;
    return this;
  }

  /**
   * 按班次查询
   */
  byShift(shiftType: ShiftType): this {
    this.query.shiftType = shiftType;
    return this;
  }

  /**
   * 按患者姓名查询
   * @param name 患者姓名
   * @param exact 是否精确匹配 (默认 false 模糊匹配)
   */
  byPatientName(name: string, exact: boolean = false): this {
    this.query.patientName = name;
    this.query.matchMode = exact ? 'exact' : 'fuzzy';
    return this;
  }

  /**
   * 按床位号查询
   */
  byBedNumber(bedNumber: string): this {
    this.query.bedNumber = bedNumber;
    return this;
  }

  /**
   * 按关键词查询 (搜索关注事项描述、诊断、摘要)
   */
  byKeyword(keyword: string): this {
    this.query.keyword = keyword;
    return this;
  }

  /**
   * 按护士姓名查询
   */
  byNurseName(nurseName: string): this {
    this.query.nurseName = nurseName;
    return this;
  }

  /**
   * 构建查询对象
   */
  build(): SearchQuery {
    return { ...this.query };
  }

  /**
   * 执行查询
   */
  async execute(archiveManager: ArchiveManager): Promise<SearchResult[]> {
    const allRecords = await archiveManager.list();
    return this.executeInMemory(allRecords);
  }

  /**
   * 对已有记录列表执行查询
   */
  executeInMemory(records: ShiftRecord[]): SearchResult[] {
    const results: SearchResult[] = [];

    for (const record of records) {
      const result = this.matchRecord(record);
      if (result !== null) {
        results.push(result);
      }
    }

    // 按匹配分数降序排列
    results.sort((a, b) => b.score - a.score);
    return results;
  }

  /**
   * 匹配单条记录
   */
  private matchRecord(record: ShiftRecord): SearchResult | null {
    let score = 0;
    const matchReasons: string[] = [];

    // 日期范围过滤
    if (this.query.startDate && record.date < this.query.startDate) {
      return null;
    }
    if (this.query.endDate && record.date > this.query.endDate) {
      return null;
    }

    // 科室过滤
    if (this.query.ward && record.ward !== this.query.ward) {
      return null;
    }

    // 班次过滤
    if (this.query.shiftType && record.shiftType !== this.query.shiftType) {
      return null;
    }

    // 护士姓名过滤
    if (this.query.nurseName && record.nurseName !== this.query.nurseName) {
      return null;
    }

    // 患者姓名搜索
    if (this.query.patientName) {
      const patientMatch = this.matchPatientName(record);
      if (patientMatch === null) {
        return null;
      }
      score += patientMatch.score;
      if (patientMatch.reason) {
        matchReasons.push(patientMatch.reason);
      }
    }

    // 床位号搜索
    if (this.query.bedNumber) {
      const bedMatch = this.matchBedNumber(record);
      if (bedMatch === null) {
        return null;
      }
      score += bedMatch.score;
      if (bedMatch.reason) {
        matchReasons.push(bedMatch.reason);
      }
    }

    // 关键词搜索
    if (this.query.keyword) {
      const keywordMatch = this.matchKeyword(record);
      if (keywordMatch === null) {
        return null;
      }
      score += keywordMatch.score;
      if (keywordMatch.reason) {
        matchReasons.push(keywordMatch.reason);
      }
    }

    // 如果没有任何具体查询条件，至少有一个匹配才返回
    if (!this.query.patientName && !this.query.bedNumber && !this.query.keyword) {
      if (score === 0) {
        score = 1; // 默认匹配
      }
    }

    return {
      record,
      score,
      matchReasons: matchReasons.length > 0 ? matchReasons : ['记录匹配']
    };
  }

  /**
   * 匹配患者姓名
   */
  private matchPatientName(record: ShiftRecord): { score: number; reason: string | null } | null {
    if (!this.query.patientName) {
      return { score: 0, reason: null };
    }

    const searchName = this.query.patientName.toLowerCase().trim();
    const isExact = this.query.matchMode === 'exact';

    for (const patient of record.patients) {
      const patientName = patient.name.toLowerCase().trim();

      if (isExact) {
        if (patientName === searchName) {
          return { score: 100, reason: `患者姓名精确匹配: ${patient.name}` };
        }
      } else {
        // 模糊匹配 - 包含关系
        if (patientName.includes(searchName) || searchName.includes(patientName)) {
          const similarity = this.calculateSimilarity(patientName, searchName);
          return { score: Math.round(similarity * 100), reason: `患者姓名模糊匹配: ${patient.name}` };
        }
        // 首字母匹配
        if (this.matchPinyinInitial(patientName, searchName)) {
          return { score: 80, reason: `患者姓名拼音首字母匹配: ${patient.name}` };
        }
      }
    }

    return null; // 未找到匹配
  }

  /**
   * 匹配床位号
   */
  private matchBedNumber(record: ShiftRecord): { score: number; reason: string | null } | null {
    if (!this.query.bedNumber) {
      return { score: 0, reason: null };
    }

    const searchBed = this.query.bedNumber.toLowerCase().trim();

    for (const patient of record.patients) {
      const bedNumber = patient.bedNumber.toLowerCase().trim();
      if (bedNumber === searchBed || bedNumber.includes(searchBed)) {
        return { score: 100, reason: `床位号匹配: ${patient.bedNumber} (${patient.name})` };
      }
    }

    return null;
  }

  /**
   * 关键词全文搜索
   */
  private matchKeyword(record: ShiftRecord): { score: number; reason: string | null } | null {
    if (!this.query.keyword) {
      return { score: 0, reason: null };
    }

    const keyword = this.query.keyword.toLowerCase().trim();
    let totalScore = 0;
    const matchedFields: string[] = [];

    // 搜索关注事项描述
    for (const item of record.attentionItems) {
      if (item.description.toLowerCase().includes(keyword)) {
        totalScore += 30;
        if (!matchedFields.includes('关注事项')) {
          matchedFields.push('关注事项');
        }
      }
    }

    // 搜索患者诊断
    for (const patient of record.patients) {
      if (patient.diagnosis.toLowerCase().includes(keyword)) {
        totalScore += 25;
        if (!matchedFields.includes('诊断')) {
          matchedFields.push('诊断');
        }
      }
      if (patient.attentionReason && patient.attentionReason.toLowerCase().includes(keyword)) {
        totalScore += 20;
        if (!matchedFields.includes('关注原因')) {
          matchedFields.push('关注原因');
        }
      }
    }

    // 搜索交班摘要
    if (record.summary.toLowerCase().includes(keyword)) {
      totalScore += 15;
      if (!matchedFields.includes('交班摘要')) {
        matchedFields.push('交班摘要');
      }
    }

    // 搜索护士姓名
    if (record.nurseName.toLowerCase().includes(keyword)) {
      totalScore += 10;
      if (!matchedFields.includes('交班护士')) {
        matchedFields.push('交班护士');
      }
    }

    // 搜索待办事项
    for (const todo of record.todos) {
      if (todo.description.toLowerCase().includes(keyword)) {
        totalScore += 15;
        if (!matchedFields.includes('待办事项')) {
          matchedFields.push('待办事项');
        }
        break;
      }
    }

    if (totalScore > 0) {
      return {
        score: Math.min(totalScore, 100), // 最高 100 分
        reason: `关键词 "${this.query.keyword}" 在 ${matchedFields.join('、')} 中匹配`
      };
    }

    return null;
  }

  /**
   * 计算字符串相似度 (简单版 Jaccard 系数)
   */
  private calculateSimilarity(str1: string, str2: string): number {
    if (str1 === str2) return 1;
    if (str1.length === 0 || str2.length === 0) return 0;

    const set1 = new Set(str1.split(''));
    const set2 = new Set(str2.split(''));

    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);

    return intersection.size / union.size;
  }

  /**
   * 拼音首字母匹配 (简单实现)
   */
  private matchPinyinInitial(name: string, search: string): boolean {
    // 常见汉字拼音首字母映射 (简化版)
    const pinyinMap: { [key: string]: string } = {
      '张': 'z', '李': 'l', '王': 'w', '刘': 'l', '陈': 'c', '杨': 'y',
      '赵': 'z', '黄': 'h', '周': 'z', '吴': 'w', '徐': 'x', '孙': 's',
      '马': 'm', '朱': 'z', '胡': 'h', '郭': 'g', '何': 'h', '高': 'g',
      '林': 'l', '罗': 'l', '郑': 'z', '梁': 'l', '谢': 'x', '宋': 's',
      '唐': 't', '许': 'x', '韩': 'h', '邓': 'd', '冯': 'f', '曹': 'c',
      '彭': 'p', '曾': 'z', '肖': 'x', '田': 't', '董': 'd', '袁': 'y',
      '潘': 'p', '于': 'y', '蒋': 'j', '蔡': 'c', '余': 'y', '杜': 'd',
      '叶': 'y', '程': 'c', '苏': 's', '魏': 'w', '吕': 'l', '丁': 'd',
      '任': 'r', '沈': 's', '姚': 'y', '卢': 'l', '傅': 'f', '钟': 'z',
      '姜': 'j', '崔': 'c', '谭': 't', '廖': 'l', '贾': 'j', '韦': 'w',
      '夏': 'x', '付': 'f', '白': 'b', '康': 'k', '毛': 'm', '邱': 'q',
      '秦': 'q', '江': 'j', '史': 's', '顾': 'g', '侯': 'h', '邵': 's',
      '孟': 'm', '龙': 'l', '万': 'w', '段': 'd', '漕': 'c', '钱': 'q',
      '汤': 't', '尹': 'y', '黎': 'l', '易': 'y', '常': 'c', '武': 'w',
      '乔': 'q', '贺': 'h', '赖': 'l', '龚': 'g', '文': 'w'
    };

    // 获取名字的首字母
    const getInitial = (n: string): string => {
      let result = '';
      for (const char of n) {
        result += pinyinMap[char] || char[0]?.toLowerCase() || '';
      }
      return result;
    };

    const nameInitial = getInitial(name);
    return nameInitial.startsWith(search) || search.startsWith(nameInitial);
  }
}

/**
 * 检索引擎类
 */
export class SearchEngine {
  private archiveManager: ArchiveManager;

  constructor(archiveManager: ArchiveManager) {
    this.archiveManager = archiveManager;
  }

  /**
   * 创建查询构建器
   */
  createQuery(): QueryBuilder {
    return new QueryBuilder();
  }

  /**
   * 快捷搜索 - 按患者姓名
   */
  async searchByPatientName(name: string, fuzzy: boolean = true): Promise<SearchResult[]> {
    const query = new QueryBuilder().byPatientName(name, !fuzzy);
    return query.execute(this.archiveManager);
  }

  /**
   * 快捷搜索 - 按床位号
   */
  async searchByBedNumber(bedNumber: string): Promise<SearchResult[]> {
    const query = new QueryBuilder().byBedNumber(bedNumber);
    return query.execute(this.archiveManager);
  }

  /**
   * 快捷搜索 - 按日期范围
   */
  async searchByDateRange(startDate: string, endDate: string): Promise<SearchResult[]> {
    const query = new QueryBuilder().byDateRange(startDate, endDate);
    return query.execute(this.archiveManager);
  }

  /**
   * 快捷搜索 - 按关键词
   */
  async searchByKeyword(keyword: string): Promise<SearchResult[]> {
    const query = new QueryBuilder().byKeyword(keyword);
    return query.execute(this.archiveManager);
  }

  /**
   * 综合搜索 - 组合多条件
   */
  async search(query: SearchQuery): Promise<SearchResult[]> {
    const builder = new QueryBuilder();

    if (query.startDate && query.endDate) {
      builder.byDateRange(query.startDate, query.endDate);
    }
    if (query.ward) {
      builder.byWard(query.ward);
    }
    if (query.shiftType) {
      builder.byShift(query.shiftType);
    }
    if (query.patientName) {
      builder.byPatientName(query.patientName, query.matchMode === 'exact');
    }
    if (query.bedNumber) {
      builder.byBedNumber(query.bedNumber);
    }
    if (query.keyword) {
      builder.byKeyword(query.keyword);
    }
    if (query.nurseName) {
      builder.byNurseName(query.nurseName);
    }

    return builder.execute(this.archiveManager);
  }

  /**
   * 获取搜索结果统计
   */
  async getSearchStats(results: SearchResult[]): Promise<{
    total: number;
    byWard: { [ward: string]: number };
    byShiftType: { [shiftType: string]: number };
    byConditionStatus: { [status: string]: number };
  }> {
    const stats = {
      total: results.length,
      byWard: {} as { [ward: string]: number },
      byShiftType: {} as { [shiftType: string]: number },
      byConditionStatus: {} as { [status: string]: number }
    };

    for (const result of results) {
      const record = result.record;

      // 按科室统计
      stats.byWard[record.ward] = (stats.byWard[record.ward] || 0) + 1;

      // 按班次统计
      stats.byShiftType[record.shiftType] = (stats.byShiftType[record.shiftType] || 0) + 1;

      // 按患者状态统计
      for (const patient of record.patients) {
        stats.byConditionStatus[patient.conditionStatus] =
          (stats.byConditionStatus[patient.conditionStatus] || 0) + 1;
      }
    }

    return stats;
  }
}
