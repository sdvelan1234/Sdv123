import React, { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Loader2,
  Newspaper,
  Play,
  Search,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { I18N } from '../data/i18n';
import {
  DirectAnswer,
  ImageItem,
  InstantAnswer,
  KnowledgeCard,
  Lang,
  NewsItem,
  ReaderPayload,
  ResultTab,
  SavedItem,
  SearchResultItem,
  VideoItem,
} from '../types';

interface ResultsViewProps {
  lang: Lang;
  query: string;
  activeTab: ResultTab;
  loading: boolean;
  elapsedSec: number;
  results: SearchResultItem[];
  images: ImageItem[];
  news: NewsItem[];
  videos: VideoItem[];
  knowledge: KnowledgeCard | null;
  directAnswer: DirectAnswer | null;
  instant: InstantAnswer | null;
  savedUrls: Set<string>;
  onChangeTab: (tab: ResultTab) => void;
  onOpenReader: (payload: ReaderPayload) => void;
  onToggleSave: (item: Omit<SavedItem, 'savedAt'>) => void;
  onOpenImage: (img: ImageItem) => void;
  onOpenVideo: (vid: VideoItem) => void;
  onSpeak: (text: string, lang: Lang) => void;
  onCreateLayersFromQuery: (topic: string) => void;
  onToast: (msg: string) => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  lang,
  query,
  activeTab,
  loading,
  elapsedSec,
  results,
  images,
  news,
  videos,
  knowledge,
  directAnswer,
  instant,
  savedUrls,
  onChangeTab,
  onOpenReader,
  onToggleSave,
  onOpenImage,
  onOpenVideo,
  onSpeak,
  onCreateLayersFromQuery,
  onToast,
}) => {
  const t = I18N[lang];
  const [sectionFilter, setSectionFilter] = useState<'all' | 'wiki' | 'research' | 'book' | 'web'>('all');
  const [aiText, setAiText] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [followup, setFollowup] = useState('');
  const [followupAnswer, setFollowupAnswer] = useState('');
  const [followupLoading, setFollowupLoading] = useState(false);

  const filteredResults = results.filter((r) => {
    if (sectionFilter === 'all') return true;
    return r.section === sectionFilter || (sectionFilter === 'web' && r.section === 'fact');
  });

  const buildContext = () => {
    const parts: string[] = [];
    if (directAnswer?.body) parts.push(`${directAnswer.title}: ${directAnswer.body}`);
    results.slice(0, 6).forEach((r) => {
      parts.push(`- ${r.title} (${r.source}): ${r.snippet}`);
    });
    return parts.join('\n').slice(0, 5000);
  };

  const handleGenerateAi = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/gemini/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: query,
          context: buildContext(),
          lang,
          mode: 'overview',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Request failed');
      setAiText(data.text || '');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate AI overview.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followup.trim()) return;
    setFollowupLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/gemini/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${query} — ${followup.trim()}`,
          context: `${buildContext()}\n\nPrevious overview:\n${aiText}`,
          lang,
          mode: 'followup',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Request failed');
      setFollowupAnswer(data.text || '');
      setFollowup('');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Follow-up request failed.');
    } finally {
      setFollowupLoading(false);
    }
  };

  const tabs: Array<{ id: ResultTab; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'all', label: t.tabAll, icon: <Search className="w-3.5 h-3.5" />, count: results.length },
    { id: 'images', label: t.tabImages, icon: <ImageIcon className="w-3.5 h-3.5" />, count: images.length },
    { id: 'news', label: t.tabNews, icon: <Newspaper className="w-3.5 h-3.5" />, count: news.length },
    { id: 'videos', label: t.tabVideos, icon: <Play className="w-3.5 h-3.5" />, count: videos.length },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
      {/* Sub-navigation tabs */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition ${
                  active
                    ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">{tab.count}</span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onCreateLayersFromQuery(query)}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 my-1.5 rounded-lg text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 whitespace-nowrap shrink-0 transition"
        >
          <Layers className="w-3.5 h-3.5" />
          {t.visualizeLayersBtn}
        </button>
      </div>

      {/* Meta line */}
      {!loading && (
        <div className="py-3 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>
            {results.length} {lang === 'ta' ? 'முடிவுகள்' : 'results'} ·{' '}
            <span className="font-mono tabular-nums">{elapsedSec.toFixed(2)}s</span>
          </span>
          {activeTab === 'all' && (
            <div className="flex items-center gap-3">
              {(['all', 'wiki', 'research', 'book', 'web'] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSectionFilter(sec)}
                  className={`font-medium transition ${
                    sectionFilter === sec
                      ? 'text-blue-600 dark:text-blue-400 underline underline-offset-4'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {sec === 'all'
                    ? t.filterAll
                    : sec === 'wiki'
                      ? 'Wikipedia'
                      : sec === 'research'
                        ? lang === 'ta'
                          ? 'ஆய்வு'
                          : 'Research'
                        : sec === 'book'
                          ? lang === 'ta'
                            ? 'நூல்கள்'
                            : 'Books'
                          : 'Web'}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 py-6">
          <div className="lg:col-span-8 space-y-4">
            {[1, 2, 3, 4].map((k) => (
              <div
                key={k}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse space-y-2.5"
              >
                <div className="h-3 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-5 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
                <div className="h-3.5 w-5/6 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-4">
            <div className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          </div>
        </div>
      )}

      {/* ALL TAB */}
      {!loading && activeTab === 'all' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            {/* Instant Answer Card */}
            {instant && (
              <div className="p-5 rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/60 dark:bg-blue-950/25 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                    {instant.title}
                    {instant.detail ? ` · ${instant.detail}` : ''}
                  </div>
                  <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {instant.value}
                  </div>
                </div>
                {instant.url && (
                  <a
                    href={instant.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition"
                  >
                    <span>{lang === 'ta' ? 'தளம் திற' : 'Open site'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}

            {/* AI Overview Synthesis Panel */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {t.aiOverviewTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  {aiText && (
                    <button
                      type="button"
                      onClick={() => onSpeak(aiText, lang)}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Listen"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGenerateAi}
                    disabled={aiLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold disabled:opacity-60 transition"
                  >
                    {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {aiText ? (lang === 'ta' ? 'மீண்டும் உருவாக்கு' : 'Regenerate') : t.aiGenerateBtn}
                  </button>
                </div>
              </div>

              {aiError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg px-3 py-2">
                  {aiError}
                </p>
              )}

              {aiText ? (
                <div className="space-y-3">
                  <div className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                    {aiText}
                  </div>
                  {followupAnswer && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                      {followupAnswer}
                    </div>
                  )}
                  <form onSubmit={handleFollowup} className="flex items-center gap-2 pt-2">
                    <input
                      type="text"
                      value={followup}
                      onChange={(e) => setFollowup(e.target.value)}
                      placeholder={t.aiFollowupPlaceholder}
                      className="flex-1 min-w-0 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={followupLoading}
                      className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-60 shrink-0 transition"
                    >
                      {followupLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      {t.aiAskBtn}
                    </button>
                  </form>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'ta'
                    ? 'தேடல் முடிவுகளை அடிப்படையாகக் கொண்டு தமிழ் அல்லது ஆங்கிலத்தில் உடனடி சுருக்கத்தைப் பெறுங்கள்.'
                    : 'Synthesize a clear bilingual overview grounded in the search results below.'}
                </p>
              )}
            </div>

            {/* Result Cards */}
            {filteredResults.length === 0 ? (
              <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-sm text-slate-500">
                {t.noResults}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredResults.map((item) => {
                  const isSaved = savedUrls.has(item.url);
                  return (
                    <article
                      key={item.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 transition flex gap-4"
                    >
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                          <span className="truncate font-medium">{item.source}</span>
                          {item.section && <span>· {item.section}</span>}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenReader({
                              title: item.title,
                              source: item.source,
                              content: item.snippet,
                              url: item.url,
                              image: item.thumb,
                              wikiTitle: item.wikiTitle,
                              wikiLang: item.wikiLang,
                            })
                          }
                          className="text-left text-base font-semibold text-blue-700 dark:text-blue-400 hover:underline leading-snug"
                        >
                          {item.title}
                        </button>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                          {item.snippet}
                        </p>
                        <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenReader({
                                title: item.title,
                                source: item.source,
                                content: item.snippet,
                                url: item.url,
                                image: item.thumb,
                                wikiTitle: item.wikiTitle,
                                wikiLang: item.wikiLang,
                              })
                            }
                            className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200 hover:text-blue-600"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            {t.openArticle}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onToggleSave({
                                id: item.id,
                                title: item.title,
                                url: item.url,
                                snippet: item.snippet,
                                source: item.source,
                                thumb: item.thumb,
                              });
                              onToast(isSaved ? (lang === 'ta' ? 'நீக்கப்பட்டது' : 'Removed') : t.saved);
                            }}
                            className={`inline-flex items-center gap-1 font-medium transition ${
                              isSaved
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                            {isSaved ? t.saved : t.save}
                          </button>
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{lang === 'ta' ? 'வெளி இணைப்பு' : 'Source'}</span>
                          </a>
                        </div>
                      </div>

                      {item.thumb && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenImage({
                              id: `res-img-${item.id}`,
                              title: item.title,
                              src: item.thumb!,
                              desc: item.snippet,
                              url: item.url,
                              source: item.source,
                              wikiTitle: item.wikiTitle,
                              wikiLang: item.wikiLang,
                            })
                          }
                          className="hidden sm:block w-24 h-24 shrink-0 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                        >
                          <img
                            src={item.thumb}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.currentTarget.parentElement as HTMLElement).style.display = 'none';
                            }}
                          />
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Knowledge Sidebar */}
          <aside className="lg:col-span-4 space-y-4">
            {knowledge && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                {knowledge.image && (
                  <div className="aspect-[16/10] w-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
                    <img
                      src={knowledge.image}
                      alt={knowledge.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget.parentElement as HTMLElement).style.display = 'none';
                      }}
                    />
                  </div>
                )}
                <div className="p-4 space-y-3">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {knowledge.subtitle}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                      {knowledge.title}
                    </h3>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-6">
                    {knowledge.description}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReader({
                          title: knowledge.title,
                          source: knowledge.subtitle || 'Wikipedia',
                          content: knowledge.description,
                          url: knowledge.url,
                          image: knowledge.image,
                          wikiTitle: knowledge.wikiTitle,
                          wikiLang: knowledge.wikiLang,
                        })
                      }
                      className="flex-1 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition text-center"
                    >
                      {t.readFullBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSpeak(knowledge.description, knowledge.wikiLang || lang)}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      title="Listen"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Quick action to build an editable diagram for this query */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                {t.layersNav}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'ta'
                  ? `"${query}" பற்றி திருத்தக்கூடிய அடுக்கு வரைபடம் அல்லது கல்வி போஸ்டர் உருவாக்குங்கள்.`
                  : `Turn "${query}" into an editable layered SVG diagram or study infographic.`}
              </p>
              <button
                type="button"
                onClick={() => onCreateLayersFromQuery(query)}
                className="w-full py-2 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/50 transition"
              >
                {t.visualizeLayersBtn}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* IMAGES TAB */}
      {!loading && activeTab === 'images' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-2">
          {images.length === 0 ? (
            <div className="col-span-full p-10 text-center text-sm text-slate-500">{t.noResults}</div>
          ) : (
            images.map((img) => (
              <button
                key={img.id}
                type="button"
                onClick={() => onOpenImage(img)}
                className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-blue-400 transition"
              >
                <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
                  <img
                    src={img.src}
                    alt={img.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    onError={(e) => {
                      (e.currentTarget.parentElement?.parentElement as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
                <div className="p-2.5">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {img.title}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">{img.source}</div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* NEWS TAB */}
      {!loading && activeTab === 'news' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {news.length === 0 ? (
            <div className="col-span-full p-10 text-center text-sm text-slate-500">{t.noResults}</div>
          ) : (
            news.map((item) => (
              <article
                key={item.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-800 transition flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400">{item.source}</div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenReader({
                        title: item.title,
                        source: item.source,
                        content: item.desc || item.title,
                        url: item.url,
                        image: item.thumb,
                      })
                    }
                    className="text-left text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 leading-snug"
                  >
                    {item.title}
                  </button>
                  {item.desc && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{item.desc}</p>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenReader({
                        title: item.title,
                        source: item.source,
                        content: item.desc || item.title,
                        url: item.url,
                        image: item.thumb,
                      })
                    }
                    className="text-blue-600 dark:text-blue-400 font-medium hover:underline"
                  >
                    {t.openArticle}
                  </button>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    ↗
                  </a>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* VIDEOS TAB */}
      {!loading && activeTab === 'videos' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {videos.length === 0 ? (
            <div className="col-span-full p-10 text-center text-sm text-slate-500">{t.noResults}</div>
          ) : (
            videos.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onOpenVideo(v)}
                className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-blue-400 transition flex flex-col"
              >
                <div className="relative aspect-video w-full bg-slate-900 flex items-center justify-center overflow-hidden">
                  {v.thumb ? (
                    <img
                      src={v.thumb}
                      alt={v.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="text-slate-400 text-xs font-medium">{v.source}</div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/40 transition">
                    <span className="w-11 h-11 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shadow">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </div>
                </div>
                <div className="p-3 space-y-1 flex-1">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {v.source}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">
                    {v.title}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};
