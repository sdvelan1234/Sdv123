import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  Clock,
  Layers,
  Mic,
  Moon,
  Search,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { I18N } from '../data/i18n';
import { Lang, ViewMode } from '../types';

interface HeaderProps {
  lang: Lang;
  dark: boolean;
  view: ViewMode;
  savedCount: number;
  autoVoice: boolean;
  history: string[];
  query: string;
  onNavigate: (view: ViewMode) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onToggleAutoVoice: () => void;
  onSearch: (q: string) => void;
  onOpenCamera: () => void;
  onStartVoice: () => void;
  onRemoveHistory: (item: string) => void;
  onClearHistory: () => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  dark,
  view,
  savedCount,
  autoVoice,
  history,
  query,
  onNavigate,
  onToggleLang,
  onToggleTheme,
  onToggleAutoVoice,
  onSearch,
  onOpenCamera,
  onStartVoice,
  onRemoveHistory,
  onClearHistory,
  searchInputRef,
}) => {
  const t = I18N[lang];
  const [historyOpen, setHistoryOpen] = useState(false);
  const [localQ, setLocalQ] = useState(query);
  const historyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalQ(query);
  }, [query]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (historyRef.current && !historyRef.current.contains(e.target as Node)) {
        setHistoryOpen(false);
      }
    };
    if (historyOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [historyOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localQ.trim()) onSearch(localQ.trim());
  };

  const navItems: Array<{ id: ViewMode; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'home', label: t.searchNav, icon: <Search className="w-4 h-4" /> },
    { id: 'layers', label: t.layersNav, icon: <Layers className="w-4 h-4" /> },
    { id: 'tools', label: t.toolsNav, icon: <Wrench className="w-4 h-4" /> },
    { id: 'saved', label: t.savedNav, icon: <Bookmark className="w-4 h-4" />, badge: savedCount },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white/90 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-1.5 shrink-0 whitespace-nowrap focus:outline-none group"
          title={t.brand}
        >
          <span className="text-xl sm:text-2xl font-extrabold tracking-tight leading-none">
            <span className="text-blue-600 dark:text-blue-400">தே</span>
            <span className="text-rose-600 dark:text-rose-400">ட</span>
            <span className="text-amber-500 dark:text-amber-400">ல்</span>
          </span>
          <span className="hidden sm:inline text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
            Thedal
          </span>
        </button>

        {/* Zone 2: Primary nav (desktop) or compact search when viewing results */}
        {view === 'results' ? (
          <form onSubmit={handleSubmit} className="hidden md:flex flex-1 max-w-xl mx-2">
            <div className="flex items-center w-full h-9 rounded-full border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 transition">
              <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
              <input
                ref={searchInputRef}
                type="text"
                value={localQ}
                onChange={(e) => setLocalQ(e.target.value)}
                placeholder={t.placeholder}
                className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
              />
              {localQ && (
                <button
                  type="button"
                  onClick={() => setLocalQ('')}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Clear"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onStartVoice}
                className="p-1 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400"
                title={t.voiceBtn}
              >
                <Mic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenCamera}
                className="p-1 text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                title={t.camBtn}
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
          </form>
        ) : (
          <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      ({item.badge})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Zone 3: Compact utility cluster */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 relative" ref={historyRef}>
          <button
            type="button"
            onClick={onToggleLang}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap transition"
          >
            {lang === 'ta' ? 'EN' : 'தமிழ்'}
          </button>

          <button
            type="button"
            onClick={onToggleAutoVoice}
            className={`p-2 rounded-lg transition ${
              autoVoice
                ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title={autoVoice ? t.autoVoiceOn : t.autoVoiceOff}
            aria-label={autoVoice ? t.autoVoiceOn : t.autoVoiceOff}
          >
            {autoVoice ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title={t.historyTitle}
            aria-label={t.historyTitle}
          >
            <Clock className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title={dark ? 'Light mode' : 'Dark mode'}
            aria-label="Toggle theme"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {historyOpen && (
            <div className="absolute right-0 top-12 w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-3 z-50">
              <div className="flex items-center justify-between mb-2 px-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.historyTitle}
                </span>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    {t.clearAll}
                  </button>
                )}
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">{t.noHistory}</p>
              ) : (
                <ul className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                  {history.map((item) => (
                    <li key={item} className="flex items-center justify-between gap-2 py-1.5 px-1">
                      <button
                        type="button"
                        onClick={() => {
                          setHistoryOpen(false);
                          onSearch(item);
                        }}
                        className="flex-1 text-left text-sm text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 truncate"
                      >
                        {item}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveHistory(item)}
                        className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                        aria-label="Remove history item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact mobile results search bar */}
      {view === 'results' && (
        <form onSubmit={handleSubmit} className="md:hidden px-4 pb-2.5">
          <div className="flex items-center w-full h-9 rounded-full border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3">
            <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
            <input
              type="text"
              value={localQ}
              onChange={(e) => setLocalQ(e.target.value)}
              placeholder={t.placeholder}
              className="w-full bg-transparent text-sm focus:outline-none"
            />
            {localQ && (
              <button type="button" onClick={() => setLocalQ('')} className="p-1 text-slate-400">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </form>
      )}
    </header>
  );
};
