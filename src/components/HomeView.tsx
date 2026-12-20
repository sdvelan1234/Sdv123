import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Clock,
  Coins,
  Globe,
  Layers,
  Mic,
  RefreshCw,
  Search,
  Shuffle,
  X,
} from 'lucide-react';
import { I18N, QUICK_TOPICS } from '../data/i18n';
import { fetchAutocompleteSuggestions } from '../lib/searchApi';
import { Lang, MetalRates, NewsItem, NewsLangFilter, NewsRegion, ViewMode } from '../types';

interface HomeViewProps {
  lang: Lang;
  metals: MetalRates;
  metalsLoading: boolean;
  newsItems: NewsItem[];
  newsLoading: boolean;
  newsRegion: NewsRegion;
  newsLang: NewsLangFilter;
  history: string[];
  onSearch: (query: string) => void;
  onLucky: () => void;
  onOpenCamera: () => void;
  onStartVoice: () => void;
  onOpenTranslateTool: () => void;
  onNavigate: (view: ViewMode) => void;
  onRefreshMetals: () => void;
  onOpenMetalModal: (kind: 'gold' | 'silver') => void;
  onRefreshNews: () => void;
  onChangeNewsRegion: (r: NewsRegion) => void;
  onChangeNewsLang: (l: NewsLangFilter) => void;
  onOpenNewsReader: (item: NewsItem) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const HomeView: React.FC<HomeViewProps> = ({
  lang,
  metals,
  metalsLoading,
  newsItems,
  newsLoading,
  newsRegion,
  newsLang,
  history,
  onSearch,
  onLucky,
  onOpenCamera,
  onStartVoice,
  onOpenTranslateTool,
  onNavigate,
  onRefreshMetals,
  onOpenMetalModal,
  onRefreshNews,
  onChangeNewsRegion,
  onChangeNewsLang,
  onOpenNewsReader,
  searchInputRef,
}) => {
  const t = I18N[lang];
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSug, setShowSug] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [clock, setClock] = useState({ time: '--:--', date: '' });
  const sugBoxRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const loc = lang === 'ta' ? 'ta-IN' : 'en-IN';
      setClock({
        time: now.toLocaleTimeString(loc, {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
        date: now.toLocaleDateString(loc, {
          timeZone: 'Asia/Kolkata',
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [lang]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      const remote = await fetchAutocompleteSuggestions(q);
      const localMatches = history.filter((h) => h.toLowerCase().includes(q.toLowerCase())).slice(0, 3);
      const combined = Array.from(new Set([...localMatches, ...remote])).slice(0, 7);
      setSuggestions(combined);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query, history]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (sugBoxRef.current && !sugBoxRef.current.contains(e.target as Node)) {
        setShowSug(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = activeIdx >= 0 && suggestions[activeIdx] ? suggestions[activeIdx] : query;
    if (chosen.trim()) {
      setShowSug(false);
      onSearch(chosen.trim());
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSug || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      setShowSug(false);
    }
  };

  const filteredNews = newsItems.filter((item) => {
    const regionOk = newsRegion === 'all' || item.region === newsRegion;
    const langOk = newsLang === 'both' || item.lang === newsLang;
    return regionOk && langOk;
  });

  const formatDate = (iso: string) => {
    try {
      return new Date(`${iso}T00:00:00`).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Focal Search Hero */}
      <section className="flex flex-col items-center text-center">
        <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-tight select-none">
          <span className="text-blue-600 dark:text-blue-400">தே</span>
          <span className="text-rose-600 dark:text-rose-400">ட</span>
          <span className="text-amber-500 dark:text-amber-400">ல்</span>
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 font-medium">
          {t.subtitle}
        </p>

        <form onSubmit={handleSubmit} className="w-full max-w-2xl mt-7 relative" ref={sugBoxRef}>
          <div className="flex items-center w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 sm:px-5 h-14 shadow-sm focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/10 transition">
            <Search className="w-5 h-5 text-slate-400 shrink-0 mr-3" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onFocus={() => setShowSug(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIdx(-1);
                setShowSug(true);
              }}
              onKeyDown={handleKeyDown}
              placeholder={t.placeholder}
              className="w-full bg-transparent text-base sm:text-lg text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSuggestions([]);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onStartVoice}
              className="p-2 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title={t.voiceBtn}
            >
              <Mic className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onOpenCamera}
              className="p-2 text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title={t.camBtn}
            >
              <Camera className="w-5 h-5" />
            </button>
            <button
              type="submit"
              className="ml-1 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white shrink-0 transition"
              aria-label={t.searchBtn}
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {showSug && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden z-30 text-left">
              {suggestions.map((s, idx) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setQuery(s);
                    setShowSug(false);
                    onSearch(s);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition ${
                    idx === activeIdx
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{s}</span>
                </button>
              ))}
            </div>
          )}

          {/* Action Row */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-medium transition"
            >
              {t.searchBtn}
            </button>
            <button
              type="button"
              onClick={onLucky}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              {t.luckyBtn}
            </button>
            <button
              type="button"
              onClick={onOpenTranslateTool}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 transition"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {t.transBtn}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('layers')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 text-sm font-medium text-blue-700 dark:text-blue-300 transition"
            >
              <Layers className="w-3.5 h-3.5" />
              {t.layersNav}
            </button>
          </div>
        </form>

        {/* Quick Topics — clean text links */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          {QUICK_TOPICS.map((topic) => (
            <button
              key={topic.query}
              type="button"
              onClick={() => onSearch(topic.query)}
              className="hover:text-blue-600 dark:hover:text-blue-400 underline-offset-4 hover:underline transition"
            >
              {lang === 'ta' ? topic.labelTa : topic.labelEn}
            </button>
          ))}
        </div>
      </section>

      {/* Daily Rates & Live IST Clock */}
      <section className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium">
            {t.dailySyncNote} · {metals.source} · {formatDate(metals.date)}
          </span>
          <button
            type="button"
            onClick={onRefreshMetals}
            disabled={metalsLoading}
            className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${metalsLoading ? 'animate-spin' : ''}`} />
            {t.refreshRates}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onOpenMetalModal('silver')}
            className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-600 transition"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-200">{t.silverTitle}</span>
              <span>999 · INR</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                ₹{metals.silver1g.toLocaleString('en-IN')}
                <span className="text-xs font-sans font-normal text-slate-500">/g</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                1kg: ₹{(metals.silver1g * 1000).toLocaleString('en-IN')}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenMetalModal('gold')}
            className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-400 dark:hover:border-amber-700 transition"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                {t.goldTitle}
              </span>
              <span className="text-amber-700 dark:text-amber-400 font-medium">916 · Calc</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                ₹{metals.gold22.toLocaleString('en-IN')}
                <span className="text-xs font-sans font-normal text-slate-500">/g</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                24K: ₹{metals.gold24.toLocaleString('en-IN')}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSearch('current time')}
            className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-700 transition"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                {t.timeTitle}
              </span>
              <span className="font-mono">IST</span>
            </div>
            <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {clock.time}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{clock.date}</div>
          </button>
        </div>
      </section>

      {/* India & World News Feed */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {t.newsFeedTitle}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {filteredNews.length}
            </span>
            <button
              type="button"
              onClick={onRefreshNews}
              disabled={newsLoading}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
              title="Refresh news"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${newsLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5 border border-slate-200 dark:border-slate-800">
              {(['all', 'country', 'world'] as NewsRegion[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChangeNewsRegion(r)}
                  className={`px-2.5 py-1 rounded-md font-medium transition ${
                    newsRegion === r
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {r === 'all' ? t.filterAll : r === 'country' ? t.filterCountry : t.filterWorld}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-900 p-0.5 border border-slate-200 dark:border-slate-800">
              {(['both', 'ta', 'en'] as NewsLangFilter[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => onChangeNewsLang(l)}
                  className={`px-2.5 py-1 rounded-md font-medium transition ${
                    newsLang === l
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {l === 'both' ? t.filterBothLang : l === 'ta' ? 'தமிழ்' : 'EN'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredNews.slice(0, 12).map((item) => (
            <article
              key={item.id}
              className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-800 transition flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {item.source} · {item.region === 'country' ? t.filterCountry : t.filterWorld} ·{' '}
                  {item.lang === 'ta' ? 'தமிழ்' : 'EN'}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNewsReader(item)}
                  className="text-left text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 leading-snug line-clamp-2 transition"
                >
                  {item.title}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onOpenNewsReader(item)}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {t.openArticle}
                </button>
                {item.searchTopic && (
                  <button
                    type="button"
                    onClick={() => onSearch(item.searchTopic!)}
                    className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 truncate max-w-[180px]"
                  >
                    {item.searchTopic} →
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
