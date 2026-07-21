/**
 * 批处理队列 - 合并多个翻译请求
 *
 * 将多个小请求合并为一个大请求，减少 API 调用次数和 token 开销
 */
import { logger } from "@/utils/logger";
import { isRetryableRequestError } from "@/utils/request/retry-policy";

const BATCH_SEPARATOR = "\n\n---\n\n";
const BATCH_SEPARATOR_PATTERN = /\n\n---\n\n/g;

interface BatchQueueOptions {
  /** 每个批次的最大字符数 */
  maxCharactersPerBatch: number;
  /** 每个批次的最大条目数 */
  maxItemsPerBatch: number;
  /** 批次延迟（毫秒），用于收集请求 */
  batchDelay: number;
  /** 最大重试次数 */
  maxRetries: number;
}

const DEFAULT_OPTIONS: BatchQueueOptions = {
  maxCharactersPerBatch: 2000,
  maxItemsPerBatch: 5,
  batchDelay: 100,
  maxRetries: 3,
};

interface BatchItem<TData, TResult> {
  data: TData;
  resolve: (value: TResult) => void;
  reject: (error: Error) => void;
  retryCount: number;
}

interface BatchContext<TData, TResult> {
  items: BatchItem<TData, TResult>[];
  batchKey: string;
}

export class BatchQueue<TData, TResult = string> {
  private options: BatchQueueOptions;
  private getBatchKey: (data: TData) => string;
  private getCharacters: (data: TData) => number;
  private executeBatch: (items: TData[], batchKey: string) => Promise<TResult[]>;
  private onError?: (error: Error, context: { batchKey: string; retryCount: number }) => void;

  private pendingBatches = new Map<string, BatchContext<TData, TResult>>();
  private timers = new Map<string, NodeJS.Timeout>();

  constructor(config: {
    maxCharactersPerBatch?: number;
    maxItemsPerBatch?: number;
    batchDelay?: number;
    maxRetries?: number;
    getBatchKey: (data: TData) => string;
    getCharacters: (data: TData) => number;
    executeBatch: (items: TData[], batchKey: string) => Promise<TResult[]>;
    onError?: (error: Error, context: { batchKey: string; retryCount: number }) => void;
  }) {
    this.options = {
      maxCharactersPerBatch: config.maxCharactersPerBatch ?? DEFAULT_OPTIONS.maxCharactersPerBatch,
      maxItemsPerBatch: config.maxItemsPerBatch ?? DEFAULT_OPTIONS.maxItemsPerBatch,
      batchDelay: config.batchDelay ?? DEFAULT_OPTIONS.batchDelay,
      maxRetries: config.maxRetries ?? DEFAULT_OPTIONS.maxRetries,
    };
    this.getBatchKey = config.getBatchKey;
    this.getCharacters = config.getCharacters;
    this.executeBatch = config.executeBatch;
    this.onError = config.onError;
  }

  /**
   * 加入队列
   */
  async enqueue(data: TData): Promise<TResult> {
    return new Promise<TResult>((resolve, reject) => {
      const batchKey = this.getBatchKey(data);
      const item: BatchItem<TData, TResult> = {
        data,
        resolve,
        reject,
        retryCount: 0,
      };

      let batch = this.pendingBatches.get(batchKey);
      if (!batch) {
        batch = { items: [], batchKey };
        this.pendingBatches.set(batchKey, batch);

        // 设置延迟，等待收集更多请求
        const timer = setTimeout(() => {
          this.flushBatch(batchKey);
        }, this.options.batchDelay);
        this.timers.set(batchKey, timer);
      }

      batch.items.push(item);

      // 检查是否达到批次上限
      const totalChars = batch.items.reduce((sum, item) => sum + this.getCharacters(item.data), 0);
      if (
        batch.items.length >= this.options.maxItemsPerBatch ||
        totalChars >= this.options.maxCharactersPerBatch
      ) {
        // 立即刷新
        this.flushBatch(batchKey);
      }
    });
  }

  /**
   * 刷新批次 - 执行批处理
   */
  private async flushBatch(batchKey: string) {
    const batch = this.pendingBatches.get(batchKey);
    if (!batch || batch.items.length === 0) return;

    // 清除定时器
    const timer = this.timers.get(batchKey);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(batchKey);
    }

    this.pendingBatches.delete(batchKey);

    // 执行批处理
    try {
      const items = batch.items.map(item => item.data);
      const results = await this.executeBatch(items, batchKey);

      // 解析结果
      if (results.length !== items.length) {
        throw new Error(`Batch result count mismatch: expected ${items.length}, got ${results.length}`);
      }

      batch.items.forEach((item, index) => {
        item.resolve(results[index]);
      });
    } catch (error) {
      logger.error(`[BatchQueue] 批处理失败 (key: ${batchKey}):`, error);

      if (this.onError) {
        this.onError(error as Error, { batchKey, retryCount: 0 });
      }

      // 回退到逐条处理
      await this.fallbackToIndividual(batch);
    }
  }

  /**
   * 回退到逐条处理
   *
   * 若批量请求失败原因是限流（429）等可重试错误，改为顺序执行 + 指数退避，
   * 避免并发请求进一步触发限流。否则仍用并发以保留速度。
   */
  private async fallbackToIndividual(batch: BatchContext<TData, TResult>) {
    const isRateLimited = batch.items.some(item => {
      // 通过 batch 级别的 error 上下文无法直接判断，但保守策略：
      // 若 maxRetries 为 0（如 Microsoft 免费翻译），说明是限流敏感场景，走顺序
      return this.options.maxRetries === 0;
    });

    if (isRateLimited) {
      // 顺序执行 + 指数退避，避免进一步触发限流
      let baseDelay = 1000;
      for (const item of batch.items) {
        try {
          const results = await this.executeBatch([item.data], batch.batchKey);
          item.resolve(results[0]);
          baseDelay = 1000; // 成功后重置延迟
        } catch (error) {
          if (isRetryableRequestError(error)) {
            // 仍然失败（还在限流），等待后退避
            const jitter = Math.random() * baseDelay * 0.1;
            await new Promise(resolve => setTimeout(resolve, baseDelay + jitter));
            baseDelay = Math.min(baseDelay * 2, 30_000);
            // 再试一次
            try {
              const results = await this.executeBatch([item.data], batch.batchKey);
              item.resolve(results[0]);
              continue;
            } catch (retryError) {
              item.reject(retryError as Error);
              if (this.onError) {
                this.onError(retryError as Error, { batchKey: batch.batchKey, retryCount: item.retryCount });
              }
            }
          } else {
            item.reject(error as Error);
            if (this.onError) {
              this.onError(error as Error, { batchKey: batch.batchKey, retryCount: item.retryCount });
            }
          }
        }
      }
    } else {
      // 非限流场景，并发执行以保留速度
      const promises = batch.items.map(async item => {
        try {
          const results = await this.executeBatch([item.data], batch.batchKey);
          item.resolve(results[0]);
        } catch (error) {
          item.reject(error as Error);
          if (this.onError) {
            this.onError(error as Error, { batchKey: batch.batchKey, retryCount: item.retryCount });
          }
        }
      });
      await Promise.allSettled(promises);
    }
  }

  /**
   * 更新配置
   */
  setBatchConfig(options: Partial<BatchQueueOptions>) {
    this.options = { ...this.options, ...options };
  }

  /**
   * 清空队列
   */
  clear() {
    this.pendingBatches.forEach((batch, key) => {
      batch.items.forEach(item => item.reject(new Error("Queue cleared")));
    });
    this.pendingBatches.clear();
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers.clear();
  }
}
