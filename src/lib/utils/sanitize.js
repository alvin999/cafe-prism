/**
 * @file sanitize.js
 * @description 文字與 HTML/XML 標籤清洗、消毒與純文字還原公用函式庫
 */

/**
 * 清除字串中的 HTML/XML 標籤、註解並還原 HTML 實體字元（如 &#39; -> ', &amp; -> &）
 * 適用於 RSS 摘要、社群討論串等夾帶 HTML 標籤的內容過濾
 * 
 * @param {string} rawText 包含 HTML/XML 標籤或實體的原始字串
 * @returns {string} 清洗後的純文字字串
 */
const HTML_ENTITY_MAP = {
  '&#39;': "'",
  '&quot;': '"',
  '&lt;': '<',
  '&gt;': '>',
  '&amp;': '&',
  '&nbsp;': ' ',
};

/**
 * 以字元狀態機剝除 HTML/XML 標籤與註解（避免正則多字元替換繞過風險）
 */
function stripTagsAndComments(input) {
  let out = '';
  let i = 0;
  const len = input.length;

  while (i < len) {
    if (input.startsWith('<!--', i)) {
      const endComment = input.indexOf('-->', i + 4);
      if (endComment === -1) break;
      i = endComment + 3;
      continue;
    }
    if (input[i] === '<') {
      const endTag = input.indexOf('>', i + 1);
      if (endTag === -1) {
        i += 1;
        continue;
      }
      i = endTag + 1;
      continue;
    }
    if (input[i] !== '>') {
      out += input[i];
    }
    i += 1;
  }

  return out;
}

export function sanitizeHtmlText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';

  let text = rawText;

  // 1. 利用瀏覽器原生 DOMParser 提取純文字並自動解碼實體
  if (typeof DOMParser !== 'undefined') {
    try {
      // 處理雙重跳脫情況 (例如 &amp;#39; -> &#39;)
      if (/&amp;(#\d+|#[xX][0-9a-fA-F]+|[a-zA-Z]+);/.test(text)) {
        text = text.replace(/&amp;/g, '&');
      }
      const doc = new DOMParser().parseFromString(text, 'text/html');
      text = doc.body.textContent || '';
    } catch {
      // 備援方案：若 DOMParser 異常則使用狀態機清洗去除標籤與註解
      text = stripTagsAndComments(text);
    }
  } else {
    // 非瀏覽器環境 (Node.js/SSR) 備用處理：先剝除標籤，再進行單趟實體映射解碼（避免雙重解碼）
    text = stripTagsAndComments(text).replace(
      /&#39;|&quot;|&lt;|&gt;|&amp;|&nbsp;/g,
      (entity) => HTML_ENTITY_MAP[entity] || entity
    );
  }

  // 2. 正規化多餘連續空白與換行，去除前後空白
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * stripHtml 語意別名，與 sanitizeHtmlText 等價
 */
export const stripHtml = sanitizeHtmlText;

/**
 * 檢查並回傳安全的 HTTP/HTTPS 網址，防範 javascript: 偽協議點擊 XSS 攻擊
 * @param {string} url 待驗證網址
 * @param {string} fallback 若不合法時的備援回傳值，預設為 '#'
 * @returns {string} 安全網址
 */
export function safeUrl(url, fallback = '#') {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}
