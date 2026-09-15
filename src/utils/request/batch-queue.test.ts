import { describe, expect, it, vi } from "vitest";
import { BatchQueue } from "./batch-queue";

interface TestItem {
  id: string;
}

function captureError(promise: Promise<string>): Promise<Error> {
  return promise.then(
    () => { throw new Error("Expected promise to reject"); },
    error => error instanceof Error ? error : new Error(String(error)),
  );
}

describe("BatchQueue", () => {
  it("test_rateLimitBatchFailure_rejectsBatchWithoutIndividualFallback", async () => {
    const rateLimitError = Object.assign(new Error("Rate limit exceeded: free-models-per-min."), {
      statusCode: 429,
    });
    const executeBatch = vi.fn().mockRejectedValue(rateLimitError);
    const queue = new BatchQueue<TestItem, string>({
      maxItemsPerBatch: 2,
      batchDelay: 0,
      rateLimitCooldownMs: 60_000,
      getBatchKey: () => "openrouter-free",
      getCharacters: item => item.id.length,
      executeBatch,
    });

    const first = queue.enqueue({ id: "first" });
    const second = queue.enqueue({ id: "second" });

    await expect(first).rejects.toThrow("请求频率限制");
    await expect(second).rejects.toThrow("请求频率限制");
    expect(executeBatch).toHaveBeenCalledTimes(1);

    await expect(queue.enqueue({ id: "third" })).rejects.toThrow("请求频率限制");
    expect(executeBatch).toHaveBeenCalledTimes(1);
  });

  it("test_rateLimitCooldown_rejectsAlreadyPendingBatch", async () => {
    const rateLimitError = Object.assign(new Error("Rate limit exceeded: free-models-per-min."), {
      statusCode: 429,
    });
    let rejectFirstBatch!: (error: Error) => void;
    const executeBatch = vi.fn((items: TestItem[]) => {
      if (executeBatch.mock.calls.length === 1) {
        return new Promise<string[]>((_, reject) => {
          rejectFirstBatch = reject;
        });
      }
      return Promise.resolve(items.map(item => item.id));
    });
    const queue = new BatchQueue<TestItem, string>({
      maxItemsPerBatch: 2,
      batchDelay: 10,
      rateLimitCooldownMs: 60_000,
      getBatchKey: () => "openrouter-free",
      getCharacters: item => item.id.length,
      executeBatch,
    });

    const first = captureError(queue.enqueue({ id: "first" }));
    const second = captureError(queue.enqueue({ id: "second" }));
    const pending = captureError(queue.enqueue({ id: "pending" }));

    rejectFirstBatch(rateLimitError);
    const firstError = await first;
    const secondError = await second;
    await new Promise(resolve => setTimeout(resolve, 20));
    const pendingError = await pending;

    expect(firstError.message).toContain("请求频率限制");
    expect(secondError.message).toContain("请求频率限制");
    expect(pendingError.message).toContain("请求频率限制");
    expect(executeBatch).toHaveBeenCalledTimes(1);
  });
});
