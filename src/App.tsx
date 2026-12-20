import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Layers, Search, Wrench } from 'lucide-react';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { LayersStudio } from './components/LayersStudio';
import {
  CameraSearchModal,
  ImageLightboxModal,
  MetalModal,
  ReaderModal,
  SyncCodeModal,
  VideoPlayerModal,
} from './components/Modals';
import { ResultsView } from './components/ResultsView';
import { SavedView } from './components/SavedView';
import { ToolsView } from './components/ToolsView';
import { DEFAULT_METAL_RATES, FALLBACK_NEWS_ITEMS, I18N, QUICK_TOPICS } from './data/i18n';
import {
  decodeSyncCode,
  encodeSyncCode,
  fetchLiveMetalRates,
  fetchLiveNews,
  fetchTopicNews,
  fetchTopicVideos,
  getTodayIsoIST,
  loadStorage,
  performMultiSearch,
  saveStorage,
} from './lib/searchApi';
import {
  DirectAnswer,
  ImageItem,
  InstantAnswer,
  KnowledgeCard,
  Lang,
  MetalRates,
  NewsItem,
  NewsLangFilter,
  NewsRegion,
  ReaderPayload,
  ResultTab,
  SavedItem,
  SavedLayerDesign,
  SearchResultItem,
  VideoItem,
  ViewMode,
} from './types';

export default function App() {
  const [lang, setLang] = useState<Lang>(() => loadStorage<Lang>('thedal_lang', 'ta'));
  const [dark, setDark] = useState<boolean>(() => loadStorage<boolean>('thedal_dark', false));
  const [autoVoice, setAutoVoice] = useState<boolean>(() => loadStorage<boolean>('thedal_auto_voice', false));
  const [view, setView] = useState<ViewMode>('home');
  const [toolsInitialTab, setToolsInitialTab] = useState<'calc' | 'translate'>('calc');

  // Persistent user data
  const [history, setHistory] = useState<string[]>(() => loadStorage<string[]>('thedal_history', []));
  const [savedItems, setSavedItems] = useState<SavedItem[]>(() => loadStorage<SavedItem[]>('thedal_saved', []));
  const [savedDesigns, setSavedDesigns] = useState<SavedLayerDesign[]>(() =>
    loadStorage<SavedLayerDesign[]>('thedal_designs', [])
  );
  const [notes, setNotes] = useState<string>(() => loadStorage<string>('thedal_notes', ''));

  // Metals & News
  const [metals, setMetals] = useState<MetalRates>({
    ...DEFAULT_METAL_RATES,
    date: getTodayIsoIST(),
  });
  const [metalsLoading, setMetalsLoading] = useState(false);
  const [newsItems, setNewsItems] = useState<NewsItem[]>(FALLBACK_NEWS_ITEMS);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsRegion, setNewsRegion] = useState<NewsRegion>('all');
  const [newsLang, setNewsLang] = useState<NewsLangFilter>('both');

  // Search State
  const [query, setQuery] = useState('');
  const [resultTab, setResultTab] = useState<ResultTab>('all');
  const [searchLoading, setSearchLoading] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [images, setImages] = useState<ImageItem[]>([]);
  const [topicNews, setTopicNews] = useState<NewsItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeCard | null>(null);
  const [directAnswer, setDirectAnswer] = useState<DirectAnswer | null>(null);
  const [instant, setInstant] = useState<InstantAnswer | null>(null);

  // Layers handoff prompt & active design
  const [layersPrompt, setLayersPrompt] = useState('');
  const [activeLayerDesign, setActiveLayerDesign] = useState<SavedLayerDesign | null>(null);

  // Modals & Toast
  const [cameraOpen, setCameraOpen] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<ImageItem | null>(null);
  const [readerPayload, setReaderPayload] = useState<ReaderPayload | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [metalModalKind, setMetalModalKind] = useState<'gold' | 'silver' | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 2600);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    saveStorage('thedal_dark', dark);
  }, [dark]);

  useEffect(() => {
    document.documentElement.lang = lang;
    saveStorage('thedal_lang', lang);
  }, [lang]);

  useEffect(() => saveStorage('thedal_auto_voice', autoVoice), [autoVoice]);
  useEffect(() => saveStorage('thedal_history', history), [history]);
  useEffect(() => saveStorage('thedal_saved', savedItems), [savedItems]);
  useEffect(() => saveStorage('thedal_designs', savedDesigns), [savedDesigns]);
  useEffect(() => saveStorage('thedal_notes', notes), [notes]);

  // Initial Metals & News load
  const loadMetals = useCallback(
    async (force = false) => {
      setMetalsLoading(true);
      const { rates, updated } = await fetchLiveMetalRates(force);
      setMetals(rates);
      setMetalsLoading(false);
      if (force) {
        showToast(
          updated
            ? lang === 'ta'
              ? 'தங்கம் & வெள்ளி விலை புதுப்பிக்கப்பட்டது!'
              : 'Gold & Silver rates updated!'
            : lang === 'ta'
              ? 'சென்னை குறிப்பு விலை காட்டப்படுகிறது'
              : 'Showing Chennai reference rates'
        );
      }
    },
    [lang, showToast]
  );

  const loadNews = useCallback(
    async (force = false) => {
      setNewsLoading(true);
      const items = await fetchLiveNews(force);
      setNewsItems(items);
      setNewsLoading(false);
      if (force) showToast(lang === 'ta' ? 'செய்திகள் புதுப்பிக்கப்பட்டன!' : 'News updated!');
    },
    [lang, showToast]
  );

  useEffect(() => {
    loadMetals(false);
    loadNews(false);
  }, [loadMetals, loadNews]);

  // Keyboard shortcuts: / focuses search, Escape closes modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCameraOpen(false);
        setLightboxImg(null);
        setReaderPayload(null);
        setActiveVideo(null);
        setMetalModalKind(null);
        setSyncOpen(false);
      } else if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const speakText = useCallback((text: string, targetLang: Lang) => {
    if (!('speechSynthesis' in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text.slice(0, 800));
    utt.lang = targetLang === 'ta' ? 'ta-IN' : 'en-IN';
    window.speechSynthesis.speak(utt);
  }, []);

  const runSearch = useCallback(
    async (rawQ: string) => {
      const q = rawQ.trim();
      if (!q) return;
      setQuery(q);
      setView('results');
      setResultTab('all');
      setSearchLoading(true);
      setHistory((prev) => [q, ...prev.filter((item) => item !== q)].slice(0, 20));
      window.scrollTo({ top: 0, behavior: 'smooth' });

      const bundle = await performMultiSearch(q, lang, 36);
      setResults(bundle.results);
      setImages(bundle.images);
      setKnowledge(bundle.knowledge);
      setDirectAnswer(bundle.directAnswer);
      setInstant(bundle.instant);
      setElapsedSec(bundle.elapsedSec);
      setSearchLoading(false);

      if (autoVoice && (bundle.instant?.value || bundle.directAnswer?.body)) {
        speakText(bundle.instant?.value || bundle.directAnswer?.body || '', lang);
      }

      // Fetch news & videos in background
      fetchTopicNews(q, lang).then(setTopicNews).catch(() => {});
      fetchTopicVideos(q).then(setVideos).catch(() => {});
    },
    [lang, autoVoice, speakText]
  );

  const startVoiceSearch = useCallback(() => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast(lang === 'ta' ? 'இந்த உலாவியில் குரல் தேடல் இல்லை' : 'Voice search unavailable in this browser');
      return;
    }
    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      start: () => void;
    };
    rec.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript;
      if (spoken) runSearch(spoken);
    };
    rec.onerror = () => {
      showToast(lang === 'ta' ? 'குரல் கேட்க முடியவில்லை' : 'Could not recognize voice');
    };
    showToast(lang === 'ta' ? 'பேசுங்கள்...' : 'Listening...');
    rec.start();
  }, [lang, runSearch, showToast]);

  const savedUrls = useMemo(() => new Set(savedItems.map((s) => s.url)), [savedItems]);

  const toggleSaveItem = (item: Omit<SavedItem, 'savedAt'>) => {
    setSavedItems((prev) => {
      if (prev.some((s) => s.url === item.url)) {
        return prev.filter((s) => s.url !== item.url);
      }
      return [{ ...item, savedAt: Date.now() }, ...prev];
    });
  };

  const handleExportBackup = () => {
    const payload = { history, savedItems, notes, savedDesigns, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thedal-backup-${getTodayIsoIST()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(lang === 'ta' ? 'Backup பதிவிறக்கம் செய்யப்பட்டது!' : 'Backup exported!');
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed.history)) setHistory(parsed.history);
        if (Array.isArray(parsed.savedItems)) setSavedItems(parsed.savedItems);
        if (typeof parsed.notes === 'string') setNotes(parsed.notes);
        if (Array.isArray(parsed.savedDesigns)) setSavedDesigns(parsed.savedDesigns);
        showToast(lang === 'ta' ? 'தரவு மீட்டெடுக்கப்பட்டது!' : 'Backup restored!');
      } catch {
        showToast(lang === 'ta' ? 'தவறான JSON கோப்பு' : 'Invalid backup file');
      }
    };
    reader.readAsText(file);
  };

  const syncCodeString = useMemo(() => {
    try {
      return encodeSyncCode({ history, savedItems, notes });
    } catch {
      return '';
    }
  }, [history, savedItems, notes]);

  const handleApplySyncCode = (code: string) => {
    try {
      const parsed = decodeSyncCode<{ history?: string[]; savedItems?: SavedItem[]; notes?: string }>(code);
      if (Array.isArray(parsed.history)) setHistory(parsed.history);
      if (Array.isArray(parsed.savedItems)) setSavedItems(parsed.savedItems);
      if (typeof parsed.notes === 'string') setNotes(parsed.notes);
      setSyncOpen(false);
      showToast(lang === 'ta' ? 'Sync Code ஏற்றப்பட்டது!' : 'Sync data applied!');
    } catch {
      showToast(lang === 'ta' ? 'தவறான Sync Code' : 'Invalid sync code');
    }
  };

  const t = I18N[lang];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16 md:pb-0 transition-colors">
      <Header
        lang={lang}
        dark={dark}
        view={view}
        savedCount={savedItems.length}
        autoVoice={autoVoice}
        history={history}
        query={query}
        onNavigate={(v) => {
          if (v === 'tools') setToolsInitialTab('calc');
          setView(v);
        }}
        onToggleLang={() => setLang((l) => (l === 'ta' ? 'en' : 'ta'))}
        onToggleTheme={() => setDark((d) => !d)}
        onToggleAutoVoice={() => setAutoVoice((v) => !v)}
        onSearch={runSearch}
        onOpenCamera={() => setCameraOpen(true)}
        onStartVoice={startVoiceSearch}
        onRemoveHistory={(item) => setHistory((prev) => prev.filter((x) => x !== item))}
        onClearHistory={() => setHistory([])}
        searchInputRef={searchInputRef}
      />

      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            lang={lang}
            metals={metals}
            metalsLoading={metalsLoading}
            newsItems={newsItems}
            newsLoading={newsLoading}
            newsRegion={newsRegion}
            newsLang={newsLang}
            history={history}
            onSearch={runSearch}
            onLucky={() => {
              const pick = QUICK_TOPICS[Math.floor(Math.random() * QUICK_TOPICS.length)];
              runSearch(pick.query);
            }}
            onOpenCamera={() => setCameraOpen(true)}
            onStartVoice={startVoiceSearch}
            onOpenTranslateTool={() => {
              setToolsInitialTab('translate');
              setView('tools');
            }}
            onNavigate={setView}
            onRefreshMetals={() => loadMetals(true)}
            onOpenMetalModal={setMetalModalKind}
            onRefreshNews={() => loadNews(true)}
            onChangeNewsRegion={setNewsRegion}
            onChangeNewsLang={setNewsLang}
            onOpenNewsReader={(item) =>
              setReaderPayload({
                title: item.title,
                source: item.source,
                content: item.desc || item.title,
                url: item.url,
                image: item.thumb,
              })
            }
            searchInputRef={searchInputRef}
          />
        )}

        {view === 'results' && (
          <ResultsView
            lang={lang}
            query={query}
            activeTab={resultTab}
            loading={searchLoading}
            elapsedSec={elapsedSec}
            results={results}
            images={images}
            news={topicNews}
            videos={videos}
            knowledge={knowledge}
            directAnswer={directAnswer}
            instant={instant}
            savedUrls={savedUrls}
            onChangeTab={setResultTab}
            onOpenReader={setReaderPayload}
            onToggleSave={toggleSaveItem}
            onOpenImage={setLightboxImg}
            onOpenVideo={setActiveVideo}
            onSpeak={speakText}
            onCreateLayersFromQuery={(topic) => {
              setLayersPrompt(
                lang === 'ta'
                  ? `${topic} பற்றிய எளிய அடுக்கு விளக்க வரைபடம்`
                  : `Educational layered infographic diagram about ${topic}`
              );
              setView('layers');
            }}
            onToast={showToast}
          />
        )}

        {view === 'layers' && (
          <LayersStudio
            lang={lang}
            initialPrompt={layersPrompt}
            initialDesign={activeLayerDesign}
            savedDesigns={savedDesigns}
            onSaveDesign={(design) => setSavedDesigns((prev) => [design, ...prev])}
            onDeleteDesign={(id) => setSavedDesigns((prev) => prev.filter((d) => d.id !== id))}
            onToast={showToast}
          />
        )}

        {view === 'tools' && (
          <ToolsView
            lang={lang}
            initialTab={toolsInitialTab}
            notes={notes}
            onChangeNotes={setNotes}
            onSpeak={speakText}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onOpenSyncModal={() => setSyncOpen(true)}
            onToast={showToast}
          />
        )}

        {view === 'saved' && (
          <SavedView
            lang={lang}
            savedItems={savedItems}
            savedDesigns={savedDesigns}
            onRemoveItem={(url) => setSavedItems((prev) => prev.filter((s) => s.url !== url))}
            onClearAll={() => setSavedItems([])}
            onOpenDesign={(design) => {
              setActiveLayerDesign(design);
              setView('layers');
            }}
            onDeleteDesign={(id) => setSavedDesigns((prev) => prev.filter((d) => d.id !== id))}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800/80 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
        {t.footerNote}
      </footer>

      {/* Mobile Bottom Navigation (compact single bar) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4"
        aria-label="Mobile navigation"
      >
        {(
          [
            { id: 'home', label: t.searchNav, icon: <Search className="w-4 h-4" /> },
            { id: 'layers', label: t.layersNav, icon: <Layers className="w-4 h-4" /> },
            { id: 'tools', label: t.toolsNav, icon: <Wrench className="w-4 h-4" /> },
            { id: 'saved', label: t.savedNav, icon: <Bookmark className="w-4 h-4" /> },
          ] as const
        ).map((item) => {
          const active = view === item.id || (item.id === 'home' && view === 'results');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
                active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-18 md:bottom-6 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* Modals */}
      <ImageLightboxModal
        item={lightboxImg}
        lang={lang}
        onClose={() => setLightboxImg(null)}
        onOpenReader={setReaderPayload}
      />
      <CameraSearchModal
        open={cameraOpen}
        lang={lang}
        onClose={() => setCameraOpen(false)}
        onSearch={runSearch}
      />
      <ReaderModal
        payload={readerPayload}
        lang={lang}
        onClose={() => setReaderPayload(null)}
        onSpeak={speakText}
        onToast={showToast}
      />
      <VideoPlayerModal
        video={activeVideo}
        lang={lang}
        onClose={() => setActiveVideo(null)}
      />
      <MetalModal
        kind={metalModalKind}
        rates={metals}
        lang={lang}
        onClose={() => setMetalModalKind(null)}
        onRefresh={() => loadMetals(true)}
        onSearchMore={runSearch}
      />
      <SyncCodeModal
        open={syncOpen}
        lang={lang}
        initialCode={syncCodeString}
        onClose={() => setSyncOpen(false)}
        onApply={handleApplySyncCode}
        onToast={showToast}
      />
    </div>
  );
}
