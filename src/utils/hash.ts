/**
 * SHA256 哈希工具
 *
 * 用于生成缓存键
 */

/**
 * 生成 SHA256 哈希
 *
 * @param parts 要哈希的字符串数组
 * @returns 十六进制哈希字符串
 */
export async function Sha256Hex(...parts: string[]): Promise<string> {
  const text = parts.join("|");
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
  return hashHex;
}
