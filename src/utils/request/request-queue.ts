import { logger } from "@/utils/logger";
import {
  attachRequestErrorMeta,
  getRetryAfterMs,
  isRateLimitError,
  isRetryableRequestError,
} from "@/utils/request/retry-policy";

interface RequestQueueOptions {
  /** 最大并发请求数，同时作为令牌桶 burst 容量 */
  capacity: number;
  /** 每秒令牌生成数 */
  rate: number;
  /** 请求超时时间（毫秒） */
  timeoutMs: number;
  /** 最大重试次数 */
  maxRetries: number;
  /** 重试基础延迟（毫秒） */
  baseRetryDelayMs: number;
}

const DEFAULT_OPTIONS: RequestQueueOptions = {
  capacity: 30,
  rate: 8,
  timeoutMs: 30_000,
  maxRetries: 3,
  baseRetryDelayMs: 1_000,
};

interface QueueItem<T> {
  thunk: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
  retryCount: number;
  scheduledAt: number;
  dedupeKey?: string;
}

/** 请求队列 — 令牌桶限流、去重、超时和指数退避重试 */
export class RequestQueue {
  private options: RequestQueueOptions;
  private queue: QueueItem<unknown>[] = [];
  private running = 0;
  private tokens: number;
  private lastRefill = Date.now();
  private scheduleTimer: ReturnType<typeof setTimeout> | null = null;
  private dedupeMap = new Map<string, Promise<unknown>>();

  constructor(options: Partial<RequestQueueOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.tokens = this.options.capacity;
  }

  /**
   * 加入队列
   *
   * @param thunk 要执行的函数
   * @param scheduledAt 调度时间戳
   * @param dedupeKey 去重键（可选）
   */
  enqueue<T>(thunk: () => Promise<T>, scheduledAt = Date.now(), dedupeKey?: string): Promise<T> {
    if (dedupeKey) {
      const existingPromise = this.dedupeMap.get(dedupeKey);
      if (existingPromise) return existingPromise as Promise<T>;
    }

    const promise = new Promise<T>((resolve, reject) => {
      const item: QueueItem<T> = {
        thunk,
        resolve,
        reject,
        retryCount: 0,
        scheduledAt,
        dedupeKey,
      };

      this.queue.push(item as QueueItem<unknown>);
      this.processQueue();
    });

    if (dedupeKey) {
      this.dedupeMap.set(dedupeKey, promise);
      promise.then(
        () => this.dedupeMap.delete(dedupeKey),
        () => this.dedupeMap.delete(dedupeKey),
      );
    }

    return promise;
  }

  /** 处理队列 */
  private processQueue() {
    this.clearScheduleTimer();
    this.refillTokens();

    while (this.queue.length > 0 && this.running < this.options.capacity) {
      const now = Date.now();
      const nextIndex = this.queue.findIndex(item => item.scheduledAt <= now);

      if (nextIndex === -1) {
        this.scheduleNextWakeup();
        return;
      }

      if (this.tokens < 1) {
        this.scheduleTimer = setTimeout(() => this.processQueue(), this.getTokenWaitMs());
        return;
      }

      const item = this.queue.splice(nextIndex, 1)[0];
      this.tokens -= 1;
      this.running += 1;

      void this.execute(item)
        .then(result => item.resolve(result))
        .catch(error => this.handleExecutionError(item, error))
        .finally(() => {
          this.running -= 1;
          this.processQueue();
        });
    }
  }

  /** 执行单个请求（带超时） */
  private async execute<T>(item: QueueItem<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(attachRequestErrorMeta(new Error("Request timeout"), { kind: "timeout", isRetryable: true }));
      }, this.options.timeoutMs);

      item
        .thunk()
        .then(result => {
          clearTimeout(timeout);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timeout);
          reject(error);
        });
    });
  }

  private handleExecutionError(item: QueueItem<unknown>, error: unknown) {
    const normalizedError = error instanceof Error ? error : new Error(String(error));

    if (item.retryCount < this.options.maxRetries && isRetryableRequestError(normalizedError)) {
      item.retryCount += 1;
      const delay = isRateLimitError(normalizedError)
        ? Math.max(1_000, getRetryAfterMs(normalizedError))
        : this.calculateRetryDelay(item.retryCount);
      item.scheduledAt = Date.now() + delay;
      this.queue.push(item);
      logger.warn(`[RequestQueue] 请求失败，第 ${item.retryCount} 次重试，延迟 ${Math.round(delay)}ms`);
      return;
    }

    item.reject(normalizedError);
  }

  private refillTokens() {
    const now = Date.now();
    const elapsedSeconds = Math.max(0, (now - this.lastRefill) / 1000);
    if (elapsedSeconds === 0) return;

    this.tokens = Math.min(this.options.capacity, this.tokens + elapsedSeconds * this.options.rate);
    this.lastRefill = now;
  }

  private getTokenWaitMs(): number {
    const missingTokens = Math.max(0, 1 - this.tokens);
    return Math.max(1, Math.ceil((missingTokens / this.options.rate) * 1000));
  }

  private calculateRetryDelay(retryCount: number): number {
    const delay = this.options.baseRetryDelayMs * 2 ** (retryCount - 1);
    return delay + Math.random() * delay * 0.1;
  }

  private scheduleNextWakeup() {
    const earliest = this.queue.reduce<number | null>((acc, item) => {
      if (acc == null) return item.scheduledAt;
      return Math.min(acc, item.scheduledAt);
    }, null);

    if (earliest == null) return;
    const delay = Math.max(1, earliest - Date.now());
    this.scheduleTimer = setTimeout(() => this.processQueue(), delay);
  }

  private clearScheduleTimer() {
    if (!this.scheduleTimer) return;
    clearTimeout(this.scheduleTimer);
    this.scheduleTimer = null;
  }

  /** 更新配置 */
  setQueueOptions(options: Partial<RequestQueueOptions>) {
    this.options = { ...this.options, ...options };
    this.tokens = Math.min(this.tokens, this.options.capacity);
    this.processQueue();
  }

  /** 清空队列 */
  clear() {
    this.clearScheduleTimer();
    this.queue.forEach(item => item.reject(new Error("Queue cleared")));
    this.queue = [];
    this.dedupeMap.clear();
  }
}
