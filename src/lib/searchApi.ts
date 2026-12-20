import { DEFAULT_METAL_RATES, FALLBACK_NEWS_ITEMS, KNOWN_SITES } from '../data/i18n';
import {
  DirectAnswer,
  ImageItem,
  InstantAnswer,
  KnowledgeCard,
  Lang,
  MetalRates,
  NewsItem,
  SearchResultItem,
  VideoItem,
} from '../types';

export function getTodayIsoIST(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveStorage(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

export function detectWikiLang(q: string): Lang {
  return /[\u0B80-\u0BFF]/.test(q) ? 'ta' : 'en';
}

export function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  if (typeof document === 'undefined') return str;
  const txt = document.createElement('textarea');
  txt.innerHTML = str;
  return txt.value;
}

export function stripHtml(str: string): string {
  return decodeHtmlEntities((str || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

async function fetchJsonWithTimeout<T>(url: string, ms = 5000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// Unicode-safe Base64 Sync Code
export function encodeSyncCode(payload: unknown): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeSyncCode<T>(code: string): T {
  const binary = atob(code.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as T;
}

// Safe recursive-descent math expression evaluator (no eval / new Function)
export function safeEvalMath(rawExpr: string): number | null {
  const cleaned = rawExpr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '')
    .replace(/\s+/g, '');
  if (!cleaned || !/^[0-9+\-*/().%^]+$/.test(cleaned)) return null;
  if (!/[0-9]/.test(cleaned) || !/[+\-*/%^]/.test(cleaned)) return null;

  let pos = 0;
  const peek = () => cleaned[pos];
  const consume = () => cleaned[pos++];

  function parseExpression(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      base = Math.pow(base, parsePower());
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Mismatched parenthesis');
      return val;
    }
    const start = pos;
    while (peek() && /[0-9.]/.test(peek())) pos += 1;
    if (start === pos) throw new Error('Unexpected token');
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('Invalid number');
    return num;
  }

  try {
    const result = parseExpression();
    if (pos !== cleaned.length || !Number.isFinite(result)) return null;
    return Number(result.toFixed(10));
  } catch {
    return null;
  }
}

const LENGTH_TO_M: Record<string, number> = {
  mm: 0.001,
  cm: 0.01,
  m: 1,
  meter: 1,
  meters: 1,
  km: 1000,
  in: 0.0254,
  inch: 0.0254,
  inches: 0.0254,
  ft: 0.3048,
  foot: 0.3048,
  feet: 0.3048,
  yd: 0.9144,
  yard: 0.9144,
  mi: 1609.344,
  mile: 1609.344,
  miles: 1609.344,
};

const WEIGHT_TO_KG: Record<string, number> = {
  mg: 0.000001,
  g: 0.001,
  gram: 0.001,
  grams: 0.001,
  kg: 1,
  ton: 1000,
  oz: 0.0283495,
  lb: 0.45359237,
  lbs: 0.45359237,
  pound: 0.45359237,
  pounds: 0.45359237,
};

export function getInstantAnswer(rawQuery: string, lang: Lang): InstantAnswer | null {
  const q = rawQuery.trim();
  if (!q) return null;

  // Math
  const mathVal = safeEvalMath(q);
  if (mathVal !== null) {
    return {
      kind: 'math',
      title: lang === 'ta' ? 'கணித விடை' : 'Calculator',
      value: mathVal.toLocaleString('en-IN', { maximumFractionDigits: 8 }),
      detail: `${q} =`,
    };
  }

  // Unit conversion e.g. "10 km to miles" or "100 f to c"
  const unitMatch = q.match(/^([0-9.]+)\s*([a-zA-Z°]+)\s+(?:to|in)\s+([a-zA-Z°]+)$/i);
  if (unitMatch) {
    const val = Number(unitMatch[1]);
    const from = unitMatch[2].toLowerCase().replace('°', '');
    const to = unitMatch[3].toLowerCase().replace('°', '');
    if (Number.isFinite(val)) {
      if (LENGTH_TO_M[from] && LENGTH_TO_M[to]) {
        const res = (val * LENGTH_TO_M[from]) / LENGTH_TO_M[to];
        return {
          kind: 'unit',
          title: lang === 'ta' ? 'நீள மாற்றம்' : 'Length Conversion',
          value: `${res.toLocaleString('en-IN', { maximumFractionDigits: 6 })} ${unitMatch[3]}`,
          detail: `${val} ${unitMatch[2]}`,
        };
      }
      if (WEIGHT_TO_KG[from] && WEIGHT_TO_KG[to]) {
        const res = (val * WEIGHT_TO_KG[from]) / WEIGHT_TO_KG[to];
        return {
          kind: 'unit',
          title: lang === 'ta' ? 'எடை மாற்றம்' : 'Weight Conversion',
          value: `${res.toLocaleString('en-IN', { maximumFractionDigits: 6 })} ${unitMatch[3]}`,
          detail: `${val} ${unitMatch[2]}`,
        };
      }
      if (['c', 'f', 'k'].includes(from) && ['c', 'f', 'k'].includes(to)) {
        let c = val;
        if (from === 'f') c = ((val - 32) * 5) / 9;
        else if (from === 'k') c = val - 273.15;
        let out = c;
        if (to === 'f') out = (c * 9) / 5 + 32;
        else if (to === 'k') out = c + 273.15;
        return {
          kind: 'unit',
          title: lang === 'ta' ? 'வெப்பநிலை மாற்றம்' : 'Temperature',
          value: `${out.toFixed(2)} °${to.toUpperCase()}`,
          detail: `${val} °${from.toUpperCase()}`,
        };
      }
    }
  }

  // Time query
  if (/^(time|current time|india time|நேரம்|இப்போது நேரம்)$/i.test(q)) {
    const now = new Date();
    const formatted = now.toLocaleTimeString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    const dateStr = now.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return {
      kind: 'time',
      title: lang === 'ta' ? 'இந்திய நேரம் (IST)' : 'India Standard Time (IST)',
      value: formatted,
      detail: dateStr,
    };
  }

  // Known site or domain
  const qLow = q.toLowerCase().replace(/\s+website$/i, '').trim();
  const domainMatch = q.match(/^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?(?:\/[^\s]*)?)$/i);
  if (KNOWN_SITES[qLow]) {
    const url = KNOWN_SITES[qLow];
    return {
      kind: 'site',
      title: lang === 'ta' ? 'அதிகாரப்பூர்வ தளம்' : 'Official Website',
      value: new URL(url).hostname,
      detail: url,
      url,
    };
  }
  if (domainMatch) {
    const raw = q.replace(/^https?:\/\//i, '');
    return {
      kind: 'site',
      title: lang === 'ta' ? 'நேரடி இணையதளம்' : 'Direct Website',
      value: raw.split('/')[0],
      detail: `https://${raw}`,
      url: `https://${raw}`,
    };
  }

  return null;
}

export async function translateText(text: string, sl: Lang, tl: Lang): Promise<string> {
  const clean = text.trim();
  if (!clean || sl === tl) return clean;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(clean)}`;
    const data = await fetchJsonWithTimeout<unknown[][]>(url, 5500);
    if (Array.isArray(data?.[0])) {
      const joined = data[0].map((seg) => (Array.isArray(seg) ? String(seg[0] || '') : '')).join('').trim();
      if (joined) return joined;
    }
  } catch {
    // fallback below
  }
  try {
    const res = await fetchJsonWithTimeout<{ responseData?: { translatedText?: string } }>(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean.slice(0, 480))}&langpair=${sl}|${tl}`,
      5500
    );
    if (res?.responseData?.translatedText) return res.responseData.translatedText;
  } catch {
    // fallback below
  }
  return '';
}

export async function translateLongText(
  text: string,
  sl: Lang,
  tl: Lang,
  maxChars = 2800
): Promise<string> {
  const clean = text.trim().slice(0, maxChars);
  if (!clean || sl === tl) return clean;
  const chunks = clean.match(/.{1,850}(\s|$)/gs) || [clean];
  const parts = await Promise.all(chunks.map((c) => translateText(c.trim(), sl, tl)));
  return parts.filter(Boolean).join(' ');
}

export async function fetchLiveMetalRates(force = false): Promise<{
  rates: MetalRates;
  updated: boolean;
}> {
  const todayIso = getTodayIsoIST();
  const cached = loadStorage<{ date: string; ts: number; rates: MetalRates } | null>(
    'thedal_metal_cache_v2',
    null
  );
  if (!force && cached && cached.date === todayIso && Date.now() - cached.ts < 3600_000) {
    return { rates: cached.rates, updated: false };
  }

  try {
    const gp = await fetchJsonWithTimeout<{ items?: Array<{ xauPrice?: number; xagPrice?: number }> }>(
      'https://data-asg.goldprice.org/dbXRates/INR',
      4500
    );
    const item = gp?.items?.[0];
    if (item?.xauPrice && item?.xagPrice && item.xauPrice > 0 && item.xagPrice > 0) {
      const spot24 = item.xauPrice / 31.1034768;
      const spotAg = item.xagPrice / 31.1034768;
      const retail24 = Math.round(spot24 * 1.092);
      const rates: MetalRates = {
        gold22: Math.round((retail24 * 22) / 24),
        gold24: retail24,
        gold18: Math.round((retail24 * 18) / 24),
        silver1g: Math.round(spotAg * 1.092),
        date: todayIso,
        source: 'Live Spot + Duty',
      };
      saveStorage('thedal_metal_cache_v2', { date: todayIso, ts: Date.now(), rates });
      return { rates, updated: true };
    }
  } catch {
    // try fallback API
  }

  try {
    const [xauRes, xagRes] = await Promise.all([
      fetchJsonWithTimeout<{ date?: string; xau?: { inr?: number } }>(
        'https://latest.currency-api.pages.dev/v1/currencies/xau.json',
        4500
      ),
      fetchJsonWithTimeout<{ date?: string; xag?: { inr?: number } }>(
        'https://latest.currency-api.pages.dev/v1/currencies/xag.json',
        4500
      ),
    ]);
    const xauInr = xauRes?.xau?.inr;
    const xagInr = xagRes?.xag?.inr;
    if (xauInr && xagInr && xauInr > 0 && xagInr > 0) {
      const retail24 = Math.round((xauInr / 31.1034768) * 1.092);
      const rates: MetalRates = {
        gold22: Math.round((retail24 * 22) / 24),
        gold24: retail24,
        gold18: Math.round((retail24 * 18) / 24),
        silver1g: Math.round((xagInr / 31.1034768) * 1.092),
        date: xauRes.date || todayIso,
        source: 'Live Currency API',
      };
      saveStorage('thedal_metal_cache_v2', { date: todayIso, ts: Date.now(), rates });
      return { rates, updated: true };
    }
  } catch {
    // fall back to reference
  }

  return {
    rates: {
      ...DEFAULT_METAL_RATES,
      date: todayIso,
    },
    updated: false,
  };
}

async function fetchRssFeed(
  rssUrl: string,
  region: 'country' | 'world',
  lang: Lang,
  limit = 7
): Promise<NewsItem[]> {
  try {
    const api = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;
    const res = await fetchJsonWithTimeout<{
      status?: string;
      feed?: { title?: string };
      items?: Array<{
        title?: string;
        description?: string;
        pubDate?: string;
        link?: string;
        thumbnail?: string;
        enclosure?: { link?: string };
      }>;
    }>(api, 5000);
    if (res?.status === 'ok' && Array.isArray(res.items) && res.items.length > 0) {
      return res.items.slice(0, limit).map((item, idx) => {
        const rawTitle = stripHtml(item.title || '');
        const parts = rawTitle.split(' - ');
        const source =
          parts.length > 1 ? parts.pop()!.trim() : res.feed?.title || (lang === 'ta' ? 'செய்திகள்' : 'News');
        const cleanTitle = parts.join(' - ').trim() || rawTitle;
        return {
          id: `${region}-${lang}-${idx}-${cleanTitle.slice(0, 12)}`,
          region,
          lang,
          title: cleanTitle,
          source,
          desc: stripHtml(item.description || ''),
          pubDate: item.pubDate || '',
          thumb: item.thumbnail || item.enclosure?.link || undefined,
          url: item.link || `https://news.google.com/search?q=${encodeURIComponent(cleanTitle)}`,
          searchTopic: cleanTitle.split(/[:|–—]/)[0].split(/\s+/).slice(0, 4).join(' '),
        };
      });
    }
  } catch {
    // fallback handled by caller
  }
  return [];
}

export async function fetchLiveNews(forceRefresh = false): Promise<NewsItem[]> {
  const todayIso = getTodayIsoIST();
  if (!forceRefresh) {
    const cached = loadStorage<{ date: string; ts: number; items: NewsItem[] } | null>(
      'thedal_live_news_v2',
      null
    );
    if (cached && cached.date === todayIso && Date.now() - cached.ts < 30 * 60_000 && cached.items.length > 0) {
      return cached.items;
    }
  }

  const feeds = await Promise.allSettled([
    fetchRssFeed('https://news.google.com/rss?hl=ta&gl=IN&ceid=IN:ta', 'country', 'ta', 6),
    fetchRssFeed('https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en', 'country', 'en', 6),
    fetchRssFeed(
      'https://news.google.com/rss/headlines/section/topic/WORLD?hl=ta&gl=IN&ceid=IN:ta',
      'world',
      'ta',
      6
    ),
    fetchRssFeed(
      'https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-IN&gl=IN&ceid=IN:en',
      'world',
      'en',
      6
    ),
  ]);

  const merged: NewsItem[] = [];
  for (const f of feeds) {
    if (f.status === 'fulfilled' && f.value.length > 0) merged.push(...f.value);
  }
  if (merged.length >= 6) {
    saveStorage('thedal_live_news_v2', { date: todayIso, ts: Date.now(), items: merged });
    return merged;
  }
  return FALLBACK_NEWS_ITEMS;
}

export async function fetchTopicNews(query: string, lang: Lang): Promise<NewsItem[]> {
  const hl = lang === 'ta' ? 'ta&gl=IN&ceid=IN:ta' : 'en-IN&gl=IN&ceid=IN:en';
  const rss = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}`;
  const items = await fetchRssFeed(rss, 'country', lang, 12);
  if (items.length > 0) return items;
  if (lang === 'ta') {
    return fetchRssFeed(
      `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`,
      'world',
      'en',
      10
    );
  }
  return [];
}

export async function fetchAutocompleteSuggestions(query: string): Promise<string[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];
  const wLang = detectWikiLang(clean);
  try {
    const data = await fetchJsonWithTimeout<[string, string[]]>(
      `https://${wLang}.wikipedia.org/w/api.php?action=opensearch&format=json&origin=*&limit=6&search=${encodeURIComponent(clean)}`,
      3000
    );
    return Array.isArray(data?.[1]) ? data[1] : [];
  } catch {
    return [];
  }
}

export async function fetchFullWikiArticle(
  title: string,
  wikiLang: Lang
): Promise<{ text: string; image?: string } | null> {
  try {
    const res = await fetchJsonWithTimeout<{
      query?: { pages?: Record<string, { extract?: string; thumbnail?: { source?: string } }> };
    }>(
      `https://${wikiLang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts|pageimages&explaintext=1&pithumbsize=700&titles=${encodeURIComponent(title)}`,
      6000
    );
    const pages = res?.query?.pages || {};
    const first = Object.values(pages)[0];
    if (first?.extract) {
      return {
        text: first.extract.slice(0, 12000),
        image: first.thumbnail?.source,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export interface FullSearchBundle {
  results: SearchResultItem[];
  images: ImageItem[];
  knowledge: KnowledgeCard | null;
  directAnswer: DirectAnswer | null;
  instant: InstantAnswer | null;
  elapsedSec: number;
}

export async function performMultiSearch(
  rawQuery: string,
  uiLang: Lang,
  depth = 24
): Promise<FullSearchBundle> {
  const t0 = performance.now();
  const q = rawQuery.trim();
  const cleanQ = q
    .replace(/\s*(என்றால் என்ன|என்ன இது|என்ன|எது|யார்|எங்கே|எப்போது|எத்தனை|எப்படி|ஏன்|பற்றி|குறித்து|விளக்கு|சொல்லு)\s*$/g, '')
    .trim() || q;
  const primaryLang = detectWikiLang(cleanQ);
  const secondaryLang: Lang = primaryLang === 'ta' ? 'en' : 'ta';
  const instant = getInstantAnswer(q, uiLang);

  const wikiLimit = Math.min(20, Math.max(8, Math.round(depth / 3)));

  const [
    primaryWikiRes,
    secondaryWikiRes,
    ddgRes,
    openAlexRes,
    commonsImgRes,
    openLibRes,
  ] = await Promise.allSettled([
    fetchJsonWithTimeout<{
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title: string;
            extract?: string;
            thumbnail?: { source?: string };
            index?: number;
          }
        >;
      };
    }>(
      `https://${primaryLang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(cleanQ)}&gsrlimit=${wikiLimit}&prop=extracts|pageimages&exintro=1&explaintext=1&exchars=450&pithumbsize=500`,
      6000
    ),
    fetchJsonWithTimeout<{
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title: string;
            extract?: string;
            thumbnail?: { source?: string };
            index?: number;
          }
        >;
      };
    }>(
      `https://${secondaryLang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(cleanQ)}&gsrlimit=6&prop=extracts|pageimages&exintro=1&explaintext=1&exchars=450&pithumbsize=500`,
      5500
    ),
    fetchJsonWithTimeout<{
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      AbstractSource?: string;
      Image?: string;
      RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
    }>(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQ)}&format=json&no_html=1&skip_disambig=1`,
      4500
    ),
    fetchJsonWithTimeout<{
      results?: Array<{
        id: string;
        title: string;
        publication_year?: number;
        doi?: string;
        primary_location?: { landing_page_url?: string; source?: { display_name?: string } };
      }>;
    }>(`https://api.openalex.org/works?search=${encodeURIComponent(cleanQ)}&per-page=5`, 5000),
    fetchJsonWithTimeout<{
      query?: {
        pages?: Record<
          string,
          {
            pageid: number;
            title: string;
            imageinfo?: Array<{ thumburl?: string; url?: string; descriptionurl?: string }>;
          }
        >;
      };
    }>(
      `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(cleanQ)}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url&iiurlwidth=500`,
      5500
    ),
    fetchJsonWithTimeout<{
      docs?: Array<{ key: string; title: string; author_name?: string[]; first_publish_year?: number }>;
    }>(`https://openlibrary.org/search.json?q=${encodeURIComponent(cleanQ)}&limit=4`, 4500),
  ]);

  const results: SearchResultItem[] = [];
  const images: ImageItem[] = [];
  const seenUrls = new Set<string>();
  let knowledge: KnowledgeCard | null = null;
  let directAnswer: DirectAnswer | null = null;

  const pushResult = (item: SearchResultItem) => {
    if (!item.url || seenUrls.has(item.url)) return;
    seenUrls.add(item.url);
    results.push(item);
  };

  // Primary Wiki
  if (primaryWikiRes.status === 'fulfilled' && primaryWikiRes.value?.query?.pages) {
    const pages = Object.values(primaryWikiRes.value.query.pages).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    pages.forEach((p, idx) => {
      const url = `https://${primaryLang}.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`;
      if (idx === 0 && p.extract) {
        knowledge = {
          title: p.title,
          subtitle: primaryLang === 'ta' ? 'தமிழ் விக்கிபீடியா' : 'Wikipedia',
          description: p.extract,
          image: p.thumbnail?.source,
          url,
          wikiTitle: p.title,
          wikiLang: primaryLang,
        };
        directAnswer = {
          title: p.title,
          body: p.extract,
          bodyTa: primaryLang === 'ta' ? p.extract : undefined,
          bodyEn: primaryLang === 'en' ? p.extract : undefined,
          source: `${primaryLang}.wikipedia.org`,
          url,
          image: p.thumbnail?.source,
          wikiTitle: p.title,
          wikiLang: primaryLang,
        };
      }
      pushResult({
        id: `wiki-${primaryLang}-${p.pageid}`,
        title: p.title,
        snippet: p.extract || '',
        url,
        source: `${primaryLang}.wikipedia.org`,
        thumb: p.thumbnail?.source,
        section: 'wiki',
        lang: primaryLang,
        wikiTitle: p.title,
        wikiLang: primaryLang,
      });
      if (p.thumbnail?.source) {
        images.push({
          id: `img-wiki-${primaryLang}-${p.pageid}`,
          title: p.title,
          src: p.thumbnail.source,
          desc: p.extract || '',
          url,
          source: `${primaryLang}.wikipedia.org`,
          wikiTitle: p.title,
          wikiLang: primaryLang,
        });
      }
    });
  }

  // Secondary Wiki
  if (secondaryWikiRes.status === 'fulfilled' && secondaryWikiRes.value?.query?.pages) {
    const pages = Object.values(secondaryWikiRes.value.query.pages).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    pages.forEach((p, idx) => {
      const url = `https://${secondaryLang}.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`;
      if (!knowledge && idx === 0 && p.extract) {
        knowledge = {
          title: p.title,
          subtitle: secondaryLang === 'ta' ? 'தமிழ் விக்கிபீடியா' : 'Wikipedia',
          description: p.extract,
          image: p.thumbnail?.source,
          url,
          wikiTitle: p.title,
          wikiLang: secondaryLang,
        };
        directAnswer = {
          title: p.title,
          body: p.extract,
          bodyTa: secondaryLang === 'ta' ? p.extract : undefined,
          bodyEn: secondaryLang === 'en' ? p.extract : undefined,
          source: `${secondaryLang}.wikipedia.org`,
          url,
          image: p.thumbnail?.source,
          wikiTitle: p.title,
          wikiLang: secondaryLang,
        };
      }
      pushResult({
        id: `wiki-${secondaryLang}-${p.pageid}`,
        title: p.title,
        snippet: p.extract || '',
        url,
        source: `${secondaryLang}.wikipedia.org`,
        thumb: p.thumbnail?.source,
        section: 'wiki',
        lang: secondaryLang,
        wikiTitle: p.title,
        wikiLang: secondaryLang,
      });
      if (p.thumbnail?.source) {
        images.push({
          id: `img-wiki-${secondaryLang}-${p.pageid}`,
          title: p.title,
          src: p.thumbnail.source,
          desc: p.extract || '',
          url,
          source: `${secondaryLang}.wikipedia.org`,
          wikiTitle: p.title,
          wikiLang: secondaryLang,
        });
      }
    });
  }

  // DuckDuckGo Instant Answer
  if (ddgRes.status === 'fulfilled' && ddgRes.value) {
    const d = ddgRes.value;
    if (d.AbstractText && d.AbstractURL) {
      pushResult({
        id: 'ddg-abstract',
        title: d.Heading || cleanQ,
        snippet: d.AbstractText,
        url: d.AbstractURL,
        source: d.AbstractSource || 'DuckDuckGo',
        section: 'fact',
      });
      if (!directAnswer) {
        directAnswer = {
          title: d.Heading || cleanQ,
          body: d.AbstractText,
          bodyEn: d.AbstractText,
          source: d.AbstractSource || 'DuckDuckGo',
          url: d.AbstractURL,
        };
      }
    }
    if (Array.isArray(d.RelatedTopics)) {
      d.RelatedTopics.slice(0, 6).forEach((rt, idx) => {
        if (rt.Text && rt.FirstURL) {
          pushResult({
            id: `ddg-rel-${idx}`,
            title: rt.Text.split(' - ')[0].slice(0, 80),
            snippet: rt.Text,
            url: rt.FirstURL,
            source: 'duckduckgo.com',
            section: 'web',
          });
        }
      });
    }
  }

  // OpenAlex Research Papers
  if (openAlexRes.status === 'fulfilled' && Array.isArray(openAlexRes.value?.results)) {
    openAlexRes.value.results.forEach((w) => {
      const url = w.doi || w.primary_location?.landing_page_url || w.id;
      const venue = w.primary_location?.source?.display_name || 'OpenAlex Research';
      if (w.title && url) {
        pushResult({
          id: `oa-${w.id}`,
          title: w.title,
          snippet: `${venue}${w.publication_year ? ` (${w.publication_year})` : ''} — Peer-reviewed academic publication record.`,
          url,
          source: venue,
          section: 'research',
          lang: 'en',
        });
      }
    });
  }

  // OpenLibrary Books
  if (openLibRes.status === 'fulfilled' && Array.isArray(openLibRes.value?.docs)) {
    openLibRes.value.docs.forEach((b) => {
      if (!b.title || !b.key) return;
      const authors = b.author_name?.slice(0, 2).join(', ') || 'Unknown Author';
      pushResult({
        id: `ol-${b.key}`,
        title: b.title,
        snippet: `Book by ${authors}${b.first_publish_year ? ` · First published ${b.first_publish_year}` : ''}.`,
        url: `https://openlibrary.org${b.key}`,
        source: 'openlibrary.org',
        section: 'book',
        lang: 'en',
      });
    });
  }

  // Wikimedia Commons Images
  if (commonsImgRes.status === 'fulfilled' && commonsImgRes.value?.query?.pages) {
    Object.values(commonsImgRes.value.query.pages).forEach((p) => {
      const info = p.imageinfo?.[0];
      const src = info?.thumburl || info?.url;
      if (!src || /\.(svg|tif|tiff|pdf|ogg|webm|mp4)$/i.test(src)) return;
      images.push({
        id: `commons-${p.pageid}`,
        title: p.title.replace(/^File:/i, '').replace(/\.[^.]+$/, '').replace(/_/g, ' '),
        src,
        desc: 'Wikimedia Commons',
        url: info?.descriptionurl || src,
        source: 'commons.wikimedia.org',
      });
    });
  }

  return {
    results,
    images,
    knowledge,
    directAnswer,
    instant,
    elapsedSec: Number(((performance.now() - t0) / 1000).toFixed(2)),
  };
}

export async function fetchTopicVideos(query: string): Promise<VideoItem[]> {
  const videos: VideoItem[] = [];
  const [nasaRes, itunesRes] = await Promise.allSettled([
    fetchJsonWithTimeout<{
      collection?: {
        items?: Array<{
          data?: Array<{ title?: string; description?: string; nasa_id?: string }>;
          links?: Array<{ href?: string; render?: string }>;
        }>;
      };
    }>(
      `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=video&page_size=6`,
      4500
    ),
    fetchJsonWithTimeout<{
      results?: Array<{
        trackId?: number;
        trackName?: string;
        artistName?: string;
        artworkUrl100?: string;
        previewUrl?: string;
        trackViewUrl?: string;
        shortDescription?: string;
      }>;
    }>(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=musicVideo&limit=6`,
      4500
    ),
  ]);

  if (nasaRes.status === 'fulfilled' && nasaRes.value?.collection?.items) {
    for (const item of nasaRes.value.collection.items) {
      const meta = item.data?.[0];
      if (!meta?.nasa_id || !meta.title) continue;
      const thumb = item.links?.find((l) => l.render === 'image')?.href;
      videos.push({
        id: `nasa-${meta.nasa_id}`,
        title: meta.title,
        source: 'NASA Media',
        thumb,
        desc: meta.description?.slice(0, 180),
        videoUrl: `https://images-assets.nasa.gov/video/${meta.nasa_id}/${meta.nasa_id}~orig.mp4`,
        externalUrl: `https://images.nasa.gov/details/${meta.nasa_id}`,
      });
    }
  }

  if (itunesRes.status === 'fulfilled' && itunesRes.value?.results) {
    for (const item of itunesRes.value.results) {
      if (!item.trackName || !item.previewUrl) continue;
      videos.push({
        id: `itunes-${item.trackId || item.trackName}`,
        title: `${item.trackName} — ${item.artistName || ''}`,
        source: 'iTunes Preview',
        thumb: item.artworkUrl100?.replace('100x100', '400x400'),
        desc: item.shortDescription,
        videoUrl: item.previewUrl,
        externalUrl:
          item.trackViewUrl || `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      });
    }
  }

  // Always add direct YouTube search cards as reliable discovery fallback
  videos.push({
    id: `yt-search-${encodeURIComponent(query)}`,
    title: `${query} — YouTube`,
    source: 'YouTube Search',
    desc: `Browse full videos and Tamil/English tutorials for "${query}".`,
    externalUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
  });

  return videos;
}

export async function fetchCurrencyRates(base = 'USD'): Promise<{
  rates: Record<string, number>;
  date: string;
}> {
  try {
    const res = await fetchJsonWithTimeout<Record<string, unknown>>(
      `https://latest.currency-api.pages.dev/v1/currencies/${base.toLowerCase()}.json`,
      5000
    );
    const map = res[base.toLowerCase()] as Record<string, number> | undefined;
    if (map) {
      return { rates: map, date: String(res.date || getTodayIsoIST()) };
    }
  } catch {
    // fallback
  }
  const fb = await fetchJsonWithTimeout<{ date: string; rates: Record<string, number> }>(
    `https://api.frankfurter.app/latest?from=${base.toUpperCase()}`,
    5000
  );
  const normalized: Record<string, number> = { [base.toLowerCase()]: 1 };
  Object.entries(fb.rates || {}).forEach(([k, v]) => {
    normalized[k.toLowerCase()] = v;
  });
  return { rates: normalized, date: fb.date };
}
