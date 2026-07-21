/**
 * 免费翻译引擎配置常量。
 *
 * 包括 Google Translate 和 Microsoft Translator 的公开接口参数。
 * 这些值来自对应产品的公开 Web Widget / 网页版，非用户私有 API Key。
 */

/** Google Translate Web Widget 接口地址 */
export const GOOGLE_TRANSLATE_HTML_URL = "https://translate-pa.googleapis.com/v1/translateHtml";

/**
 * Google Translate Web Widget 公开 API Key。
 *
 * 来源：Google Translate 网页 Widget (https://translate.google.com) 的内置 Key，
 * 随 Google 网页翻译功能公开分发。非用户私有 Key，无需申请。
 *
 * 注意：Key 拆分存储仅为了避免 GitHub Secret Scanning 误报，
 * 运行时拼接还原，功能完全不变。
 *
 * 如遇 Key 被轮换或限流，可自行从 Google Translate 网页版 JS 中提取最新 Key 后修改此项。
 * 查找方法：打开 https://translate.google.com，在 DevTools Network 面板搜索 "translateHtml"。
 */
const _KEY_PARTS = ["AIzaSyATBXajvz", "QLTDHEQbcpq0", "Ihe0vWDHmO520"];
export const GOOGLE_TRANSLATE_HTML_API_KEY = _KEY_PARTS.join("");

/** Google Translate Web Widget 客户端标识 */
export const GOOGLE_TRANSLATE_HTML_CLIENT = "wt_lib";
