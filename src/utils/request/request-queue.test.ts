import { describe, expect, it, vi } from "vitest";
import { attachRequestErrorMeta } from "./retry-policy";
import { RequestQueue } from "./request-queue";

describe("RequestQueue", () => {
  it("test_dedupe_same_key_shares_pending_promise", async () => {
    let resolveTask!: (value: string) => void;
    const thunk = vi.fn(() => new Promise<string>(resolve => {
      resolveTask = resolve;
    }));
    const queue = new RequestQueue({ capacity: 2, rate: 8, maxRetries: 0 });

    const first = queue.enqueue(thunk, Date.now(), "same-key");
    const second = queue.enqueue(thunk, Date.now(), "same-key");

    resolveTask("ok");

    await expect(Promise.all([first, second])).resolves.toEqual(["ok", "ok"]);
    expect(thunk).toHaveBeenCalledTimes(1);
  });

  it("test_non_retryable_error_does_not_retry", async () => {
    const error = attachRequestErrorMeta(new Error("bad request"), { statusCode: 400, isRetryable: false });
    const thunk = vi.fn().mockRejectedValue(error);
    const queue = new RequestQueue({ capacity: 1, rate: 8, maxRetries: 3 });

    await expect(queue.enqueue(thunk)).rejects.toThrow("bad request");
    expect(thunk).toHaveBeenCalledTimes(1);
  });
});
