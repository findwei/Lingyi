/**
 * 批处理队列 - 合并多个翻译请求
 *
 * 将多个小请求合并为一个大请求，减少 API 调用次数和 token 开销
 */
import { logger } from "@/utils/logger";
import {
  DEFAULT_RATE_LIMIT_COOLDOWN_MS,
  attachRequestErrorMeta,
  getRetryAfterMs,
  isRateLimitError,
  isRetryableRequestError,
  toUserFacingRequestError,
  type RequestError,
} from "@/utils/request/retry-policy";

interface BatchQueueOptions {
  /** 每个批次的最大字符数 */
  maxCharactersPerBatch: number;
  /** 每个批次的最大条目数 */
  maxItemsPerBatch: number;
  /** 批次延迟（毫秒），用于收集请求 */
  batchDelay: number;
  /** 最大重试次数 */
  maxRetries: number;
  /** 限流后的默认冷却时间（毫秒） */
  rateLimitCooldownMs: number;
}

const DEFAULT_OPTIONS: BatchQueueOptions = {
  maxCharactersPerBatch: 2000,
  maxItemsPerBatch: 5,
  batchDelay: 100,
  maxRetries: 3,
  rateLimitCooldownMs: DEFAULT_RATE_LIMIT_COOLDOWN_MS,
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

interface RateLimitCooldown {
  until: number;
  provider?: string;
}

export class BatchQueue<TData, TResult = string> {
  private options: BatchQueueOptions;
  private getBatchKey: (data: TData) => string;
  private getCharacters: (data: TData) => number;
  private executeBatch: (items: TData[], batchKey: string) => Promise<TResult[]>;
  private onError?: (error: Error, context: { batchKey: string; retryCount: number }) => void;

  private pendingBatches = new Map<string, BatchContext<TData, TResult>>();
  private timers = new Map<string, NodeJS.Timeout>();
  private rateLimitCooldowns = new Map<string, RateLimitCooldown>();

  constructor(config: {
    maxCharactersPerBatch?: number;
    maxItemsPerBatch?: number;
    batchDelay?: number;
    maxRetries?: number;
    rateLimitCooldownMs?: number;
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
      rateLimitCooldownMs: config.rateLimitCooldownMs ?? DEFAULT_OPTIONS.rateLimitCooldownMs,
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
    const batchKey = this.getBatchKey(data);
    const cooldownError = this.getCooldownError(batchKey);
    if (cooldownError) return Promise.reject(cooldownError);

    return new Promise<TResult>((resolve, reject) => {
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

    const cooldownError = this.getCooldownError(batchKey);
    if (cooldownError) {
      batch.items.forEach(item => item.reject(cooldownError));
      return;
    }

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
      const requestError = toUserFacingRequestError(error);
      if (this.onError) {
        this.onError(requestError, { batchKey, retryCount: 0 });
      } else {
        logger.error(`[BatchQueue] 批处理失败 (key: ${batchKey}):`, requestError);
      }

      if (isRateLimitError(requestError)) {
        this.setRateLimitCooldown(batchKey, requestError);
        batch.items.forEach(item => item.reject(requestError));
        return;
      }

      // 回退到逐条处理
      await this.fallbackToIndividual(batch, requestError);
    }
  }

  /**
   * 回退到逐条处理
   *
   * 非限流错误仍按原策略回退到逐条处理；限流错误在批次层直接进入冷却，
   * 避免并发请求进一步触发同一额度限制。
   */
  private async fallbackToIndividual(batch: BatchContext<TData, TResult>, batchError: Error) {
    const isRateLimited = isRateLimitError(batchError) || this.options.maxRetries === 0;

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
    this.pendingBatches.forEach((batch, _batchKey) => {
      batch.items.forEach(item => item.reject(new Error("Queue cleared")));
    });
    this.pendingBatches.clear();
    this.timers.forEach(timer => clearTimeout(timer));
    this.timers.clear();
    this.rateLimitCooldowns.clear();
  }

  private setRateLimitCooldown(batchKey: string, error: RequestError) {
    const cooldownMs = Math.max(
      1_000,
      getRetryAfterMs(error, this.options.rateLimitCooldownMs),
    );
    this.rateLimitCooldowns.set(batchKey, {
      until: Date.now() + cooldownMs,
      provider: error.provider,
    });
  }

  private getCooldownError(batchKey: string): RequestError | undefined {
    const cooldown = this.rateLimitCooldowns.get(batchKey);
    if (!cooldown) return undefined;

    const remainingMs = cooldown.until - Date.now();
    if (remainingMs <= 0) {
      this.rateLimitCooldowns.delete(batchKey);
      return undefined;
    }

    return toUserFacingRequestError(
      attachRequestErrorMeta(new Error("rate-limit cooldown"), {
        provider: cooldown.provider,
        kind: "rate-limit",
        isRetryable: true,
        retryAfterMs: remainingMs,
      }),
      cooldown.provider,
    );
  }
}
