/** 配置元数据 — 存储在 storage.local 的 meta 字段中 */
export interface ConfigMeta extends Record<string, unknown> {
  schemaVersion: number;
  lastModifiedAt: number;
}
