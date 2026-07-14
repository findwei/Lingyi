/**
 * IndexedDB 数据库
 *
 * 存储翻译缓存、文章摘要等数据
 */
import Dexie, { type Table } from "dexie";
import { logger } from "@/utils/logger";

/** 翻译缓存条目 */
export interface TranslationCacheEntry {
  /** 缓存键（SHA256 hash） */
  key: string;
  /** 翻译结果 */
  translation: string;
  /** 创建时间 */
  createdAt: Date;
  /** 过期时间（可选） */
  expiresAt?: Date;
}

/** 文章摘要缓存条目 */
export interface ArticleSummaryCacheEntry {
  /** 缓存键 */
  key: string;
  /** 摘要文本 */
  summary: string;
  /** 创建时间 */
  createdAt: Date;
}

/** 数据库类 */
class LingyiDatabase extends Dexie {
  translationCache!: Table<TranslationCacheEntry, string>;
  articleSummaryCache!: Table<ArticleSummaryCacheEntry, string>;

  constructor() {
    super("LingyiDB");

    this.version(1).stores({
      translationCache: "key, createdAt, expiresAt",
      articleSummaryCache: "key, createdAt",
    });
  }
}

/** 数据库实例 */
export const db = new LingyiDatabase();

/**
 * 初始化数据库（可选，Dexie 会自动创建）
 */
export async function initializeDatabase() {
  try {
    await db.open();
    logger.info("[Database] 数据库已打开");
  } catch (error) {
    logger.error("[Database] 数据库打开失败:", error);
  }
}

/**
 * 清理过期缓存
 *
 * @param maxAge 最大缓存时间（毫秒），默认 7 天
 */
export async function cleanupExpiredCache(maxAge = 7 * 24 * 60 * 60 * 1000) {
  const threshold = new Date(Date.now() - maxAge);

  try {
    const deletedCount = await db.translationCache
      .where("createdAt")
      .below(threshold)
      .delete();

    if (deletedCount > 0) {
      logger.info(`[Database] 清理了 ${deletedCount} 条过期缓存`);
    }
  } catch (error) {
    logger.error("[Database] 清理缓存失败:", error);
  }
}

/**
 * 清空所有缓存
 */
export async function clearAllCache() {
  try {
    await db.translationCache.clear();
    await db.articleSummaryCache.clear();
    logger.info("[Database] 所有缓存已清空");
  } catch (error) {
    logger.error("[Database] 清空缓存失败:", error);
  }
}
