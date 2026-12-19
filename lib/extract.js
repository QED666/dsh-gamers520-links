const SITE_HOST = '520.gamers520.com';
const DEFAULT_TIMEOUT_MS = 20000;

export class LinkExtractError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'LinkExtractError';
    this.code = code;
  }
}

export function decodeHtmlEntities(value) {
  return String(value)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

export function normalizeSource(source) {
  if (typeof source !== 'string' || source.trim() === '') {
    throw new LinkExtractError('BAD_SOURCE', '请给出资源页链接或数字编号。');
  }
  const raw = source.trim();
  let candidate = raw;
  if (/^\d{1,10}$/.test(raw)) {
    candidate = `https://${SITE_HOST}/${raw}.html`;
  } else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
    candidate = `https://${raw.replace(/^\/+/, '')}`;
  }
  let url;
  try {
    url = new URL(candidate);
  } catch {
    throw new LinkExtractError('BAD_SOURCE', '这不是有效的链接或数字编号。');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new LinkExtractError('BAD_SOURCE', '只支持 http/https 链接。');
  }
  if (url.hostname.toLowerCase() !== SITE_HOST) {
    throw new LinkExtractError('BAD_HOST', `只支持 ${SITE_HOST} 的资源页。`);
  }
  const match = /^\/(\d+)\.html$/.exec(url.pathname);
  if (!match) {
    throw new LinkExtractError('BAD_PATH', `只支持资源页地址，形如 https://${SITE_HOST}/48787.html`);
  }
  const id = match[1];
  return { id, url: `https://${SITE_HOST}/${id}.html` };
}

export function providerOf(linkUrl) {
  const host = new URL(linkUrl).hostname.toLowerCase();
  if (host === 'pan.baidu.com' || host === 'yun.baidu.com') return '百度网盘';
  if (host === 'pan.quark.cn' || host === 'pan.uc.cn') return '夸克网盘';
  if (host === 'pan.xunlei.com') return '迅雷网盘';
  if (host === 'pan.aliyundrive.com' || host === 'www.aliyundrive.com' || host === 'www.alipan.com') return '阿里云盘';
  if (host === 'cloud.189.cn') return '天翼云盘';
  if (host === '115.com' || host.endsWith('.115.com')) return '115 网盘';
  if (host === 'pan.123pan.com' || host === 'www.123pan.com') return '123 云盘';
  return host;
}

function extractTitle(html) {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!match) return null;
  const title = decodeHtmlEntities(match[1]).replace(/\s+/g, ' ').trim();
  return title.replace(/\s*-\s*白嫖者联盟.*$/, '') || null;
}

export function extractLinksFromHtml(html) {
  if (typeof html !== 'string' || html.length === 0) {
    throw new LinkExtractError('EMPTY_PAGE', '页面内容为空。');
  }
  const links = [];
  const seen = new Set();
  const imgRe = /<img\b[^>]*>/gi;
  let img;
  while ((img = imgRe.exec(html)) !== null) {
    const tag = img[0];
    const attr = /\b(?:src|data-src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
    if (!attr) continue;
    const rawSrc = decodeHtmlEntities(attr[1] ?? attr[2] ?? attr[3] ?? '').trim();
    if (!rawSrc || rawSrc.startsWith('data:')) continue;
    let qrUrl;
    try {
      qrUrl = new URL(rawSrc, `https://${SITE_HOST}/`);
    } catch {
      continue;
    }
    if (!/(qr|qrcode)/i.test(qrUrl.hostname + qrUrl.pathname)) continue;
    const data = qrUrl.searchParams.get('data');
    if (!data || !/^https?:\/\//i.test(data.trim())) continue;
    let link;
    try {
      link = new URL(data.trim());
    } catch {
      continue;
    }
    if (link.protocol !== 'https:' && link.protocol !== 'http:') continue;
    if (seen.has(link.href)) continue;
    seen.add(link.href);
    links.push({
      provider: providerOf(link.href),
      url: link.href,
      pwd: link.searchParams.get('pwd') || null,
    });
  }
  if (links.length === 0) {
    throw new LinkExtractError('NO_LINKS', '页面里没找到网盘二维码直链（可能这页不是资源页，或站点改了二维码写法）。');
  }
  return { title: extractTitle(html), links };
}

export async function extractFromSource(source, options = {}) {
  const { id, url } = normalizeSource(source);
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    throw new LinkExtractError('NO_FETCH', '当前运行环境没有可用的 fetch。');
  }
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
      },
      signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(timeoutMs)
        : undefined,
    });
  } catch (error) {
    throw new LinkExtractError('FETCH_FAILED', `抓取资源页失败：${error?.message ?? String(error)}`);
  }
  if (!response.ok) {
    throw new LinkExtractError('HTTP_ERROR', `资源页返回 HTTP ${response.status}。`);
  }
  let html;
  try {
    html = await response.text();
  } catch (error) {
    throw new LinkExtractError('READ_FAILED', `读取资源页失败：${error?.message ?? String(error)}`);
  }
  const { title, links } = extractLinksFromHtml(html);
  return { source: url, id, title, count: links.length, links };
}
