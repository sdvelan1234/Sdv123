export type Lang = 'ta' | 'en';
export type ViewMode = 'home' | 'results' | 'layers' | 'tools' | 'saved';
export type ResultTab = 'all' | 'images' | 'news' | 'videos';
export type NewsRegion = 'all' | 'country' | 'world';
export type NewsLangFilter = 'both' | 'ta' | 'en';

export interface SearchResultItem {
  id: string;
  title: string;
  snippet: string;
  url: string;
  source: string;
  thumb?: string;
  section?: 'wiki' | 'web' | 'research' | 'fact' | 'book' | 'media';
  lang?: Lang;
  wikiTitle?: string;
  wikiLang?: Lang;
}

export interface ImageItem {
  id: string;
  title: string;
  src: string;
  desc: string;
  url: string;
  source: string;
  wikiTitle?: string;
  wikiLang?: Lang;
}

export interface VideoItem {
  id: string;
  title: string;
  source: string;
  thumb?: string;
  embedUrl?: string;
  videoUrl?: string;
  externalUrl: string;
  duration?: string;
  desc?: string;
}

export interface NewsItem {
  id: string;
  region: 'country' | 'world';
  lang: Lang;
  title: string;
  source: string;
  desc?: string;
  pubDate?: string;
  thumb?: string;
  url: string;
  searchTopic?: string;
}

export interface KnowledgeCard {
  title: string;
  subtitle?: string;
  description: string;
  image?: string;
  url: string;
  wikiTitle?: string;
  wikiLang?: Lang;
  officialSite?: string;
  facts?: Array<{ label: string; value: string }>;
}

export interface InstantAnswer {
  kind: 'math' | 'unit' | 'time' | 'site';
  title: string;
  value: string;
  detail?: string;
  url?: string;
}

export interface DirectAnswer {
  title: string;
  body: string;
  bodyEn?: string;
  bodyTa?: string;
  source: string;
  url: string;
  image?: string;
  wikiTitle?: string;
  wikiLang?: Lang;
}

export interface MetalRates {
  gold22: number;
  gold24: number;
  gold18: number;
  silver1g: number;
  date: string;
  source: string;
}

export interface SavedItem {
  id: string;
  title: string;
  url: string;
  snippet: string;
  source: string;
  savedAt: number;
  thumb?: string;
}

export interface SavedLayerDesign {
  id: string;
  title: string;
  svg: string;
  width: number;
  height: number;
  updatedAt: number;
}

export interface ReaderPayload {
  title: string;
  source: string;
  content: string;
  url: string;
  image?: string;
  wikiTitle?: string;
  wikiLang?: Lang;
}

export interface SvgLayerInfo {
  id: string;
  label: string;
  visible: boolean;
  opacity: number;
  elementCount: number;
}

export interface SvgTextInfo {
  id: string;
  text: string;
  fill: string;
  fontSize: string;
}

export interface SvgColorInfo {
  value: string;
  count: number;
}
