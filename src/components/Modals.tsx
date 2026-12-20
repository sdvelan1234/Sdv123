import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { I18N } from '../data/i18n';
import { fetchFullWikiArticle, translateLongText } from '../lib/searchApi';
import { ImageItem, Lang, MetalRates, ReaderPayload, VideoItem } from '../types';

/* ------------------- Image Lightbox Modal ------------------- */
export const ImageLightboxModal: React.FC<{
  item: ImageItem | null;
  lang: Lang;
  onClose: () => void;
  onOpenReader: (payload: ReaderPayload) => void;
}> = ({ item, lang, onClose, onOpenReader }) => {
  if (!item) return null;
  const t = I18N[lang];
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold text-sm sm:text-base truncate pr-4">{item.title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 bg-slate-50 dark:bg-slate-950 flex items-center justify-center min-h-[200px]">
          <img
            src={item.src}
            alt={item.title}
            referrerPolicy="no-referrer"
            className="max-h-[55vh] w-auto rounded-lg object-contain"
          />
        </div>
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
            {item.desc || item.source}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              ↗
            </a>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenReader({
                  title: item.title,
                  source: item.source,
                  content: item.desc || item.title,
                  url: item.url,
                  image: item.src,
                  wikiTitle: item.wikiTitle,
                  wikiLang: item.wikiLang,
                });
              }}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
            >
              {t.openArticle}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ------------------- Camera / Visual Search Modal ------------------- */
export const CameraSearchModal: React.FC<{
  open: boolean;
  lang: Lang;
  onClose: () => void;
  onSearch: (query: string) => void;
}> = ({ open, lang, onClose, onSearch }) => {
  const t = I18N[lang];
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [liveMode, setLiveMode] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState('');
  const [aiQuery, setAiQuery] = useState('');
  const [aiExplanation, setAiExplanation] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setLiveMode(false);
  };

  useEffect(() => {
    if (!open) {
      stopStream();
      setCapturedUrl('');
      setAiQuery('');
      setAiExplanation('');
      setErrorMsg('');
    }
    return () => stopStream();
  }, [open]);

  if (!open) return null;

  const startCamera = async () => {
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCapturedUrl('');
      setLiveMode(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setErrorMsg(
        lang === 'ta'
          ? 'கேமராவைத் திறக்க முடியவில்லை. தயவுசெய்து கேலரி படத்தைத் தேர்ந்தெடுக்கவும்.'
          : 'Unable to access camera. Please upload an image from your device.'
      );
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const v = videoRef.current;
    const c = canvasRef.current;
    const maxW = 960;
    const scale = v.videoWidth > maxW ? maxW / v.videoWidth : 1;
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.drawImage(v, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL('image/jpeg', 0.85);
      setCapturedUrl(dataUrl);
      stopStream();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopStream();
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedUrl(reader.result);
        setAiQuery('');
        setAiExplanation('');
      }
    };
    reader.readAsDataURL(file);
  };

  const identifyWithAi = async () => {
    if (!capturedUrl) return;
    setAnalyzing(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/gemini/vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl: capturedUrl, lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Analysis failed');
      setAiQuery(data.query || '');
      setAiExplanation(data.explanation || '');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to identify image.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold text-base flex items-center gap-2">
            <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t.cameraTitle}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition"
            >
              <Camera className="w-4 h-4" />
              <span>{t.openCamBtn}</span>
            </button>
            <label className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-sm font-medium cursor-pointer transition">
              <Upload className="w-4 h-4" />
              <span>{t.uploadImgBtn}</span>
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
          </div>

          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 min-h-[210px] flex items-center justify-center overflow-hidden p-2">
            {liveMode && (
              <video ref={videoRef} autoPlay playsInline muted className="max-h-[45vh] rounded-lg" />
            )}
            {!liveMode && capturedUrl && (
              <img src={capturedUrl} alt="Captured" className="max-h-[45vh] rounded-lg object-contain" />
            )}
            {!liveMode && !capturedUrl && (
              <p className="text-xs text-slate-500 text-center px-4">
                {lang === 'ta'
                  ? 'கேமரா மூலம் படம் எடுக்கவும் அல்லது கேலரியிலிருந்து படத்தைத் தேர்ந்தெடுக்கவும்.'
                  : 'Capture a photo or upload an image to identify objects, text, or math problems.'}
              </p>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {liveMode && (
            <button
              type="button"
              onClick={capturePhoto}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition"
            >
              {t.captureBtn}
            </button>
          )}

          {errorMsg && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          {capturedUrl && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={identifyWithAi}
                  disabled={analyzing}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold disabled:opacity-60 transition"
                >
                  {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {t.aiIdentifyBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCapturedUrl('');
                    setAiQuery('');
                    setAiExplanation('');
                  }}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  title="Reset"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {aiExplanation && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                  {aiExplanation}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (aiQuery.trim()) {
                    onClose();
                    onSearch(aiQuery.trim());
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  placeholder={lang === 'ta' ? 'பொருளின் பெயர்...' : 'Object keyword...'}
                  className="flex-1 min-w-0 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="px-4 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 transition"
                >
                  {t.searchBtn}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ------------------- In-App Article & Web Reader Modal ------------------- */
export const ReaderModal: React.FC<{
  payload: ReaderPayload | null;
  lang: Lang;
  onClose: () => void;
  onSpeak: (text: string, lang: Lang) => void;
  onToast: (msg: string) => void;
}> = ({ payload, lang, onClose, onSpeak, onToast }) => {
  const t = I18N[lang];
  const [content, setContent] = useState('');
  const [fontSize, setFontSize] = useState(16);
  const [webMode, setWebMode] = useState(false);
  const [loadingFull, setLoadingFull] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [summary, setSummary] = useState('');
  const [summarizing, setSummarizing] = useState(false);
  const [summaryErr, setSummaryErr] = useState('');

  useEffect(() => {
    setContent(payload?.content || '');
    setWebMode(false);
    setSummary('');
    setSummaryErr('');
  }, [payload]);

  if (!payload) return null;

  const handleLoadFull = async () => {
    if (!payload.wikiTitle || !payload.wikiLang) return;
    setLoadingFull(true);
    const full = await fetchFullWikiArticle(payload.wikiTitle, payload.wikiLang);
    if (full?.text) {
      setContent(full.text);
    } else {
      onToast(lang === 'ta' ? 'முழு கட்டுரையைப் பெற முடியவில்லை' : 'Could not fetch full article');
    }
    setLoadingFull(false);
  };

  const handleTranslate = async () => {
    if (!content.trim()) return;
    setTranslating(true);
    const isTamil = /[\u0B80-\u0BFF]/.test(content);
    const sl: Lang = isTamil ? 'ta' : 'en';
    const tl: Lang = isTamil ? 'en' : 'ta';
    const tr = await translateLongText(content, sl, tl, 3000);
    if (tr) setContent(tr);
    else onToast(lang === 'ta' ? 'மொழிபெயர்ப்பு தோல்வி' : 'Translation failed');
    setTranslating(false);
  };

  const handleSummarize = async () => {
    setSummarizing(true);
    setSummaryErr('');
    try {
      const res = await fetch('/api/gemini/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: payload.title,
          context: content,
          lang,
          mode: 'summary',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to summarize');
      setSummary(data.text || '');
    } catch (err) {
      setSummaryErr(err instanceof Error ? err.message : 'Unable to summarize.');
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl max-w-3xl w-full h-[88vh] sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400 truncate">
              {payload.source}
            </div>
            <h3 className="font-bold text-sm sm:text-base truncate">{payload.title}</h3>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(13, s - 2))}
              className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              title="Smaller text"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(24, s + 2))}
              className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              title="Larger text"
            >
              A+
            </button>
            <button
              type="button"
              onClick={handleTranslate}
              disabled={translating}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
            >
              {translating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">TA/EN</span>
            </button>
            <button
              type="button"
              onClick={() => setWebMode((w) => !w)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                webMode
                  ? 'bg-blue-600 text-white'
                  : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
              }`}
            >
              {webMode ? (lang === 'ta' ? 'உரை' : 'Reader') : lang === 'ta' ? 'தளம்' : 'Web'}
            </button>
            <button
              type="button"
              onClick={() => onSpeak(content, /[\u0B80-\u0BFF]/.test(content) ? 'ta' : 'en')}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              title="Read aloud"
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {webMode ? (
            <iframe
              src={payload.url}
              title={payload.title}
              className="w-full h-[58vh] rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
            />
          ) : (
            <>
              {payload.image && (
                <img
                  src={payload.image}
                  alt={payload.title}
                  referrerPolicy="no-referrer"
                  className="max-h-60 w-auto mx-auto rounded-xl object-contain bg-slate-100 dark:bg-slate-800"
                />
              )}

              {summaryErr && (
                <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg px-3 py-2">
                  {summaryErr}
                </p>
              )}

              {summary && (
                <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    {t.summarizeAiBtn}
                  </div>
                  <div className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
                    {summary}
                  </div>
                </div>
              )}

              <div
                style={{ fontSize: `${fontSize}px` }}
                className="leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-line"
              >
                {content}
              </div>
            </>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(payload.url);
                onToast(lang === 'ta' ? 'இணைப்பு நகலெடுக்கப்பட்டது' : 'Link copied');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 font-medium hover:bg-slate-300 dark:hover:bg-slate-700 transition"
            >
              <Copy className="w-3.5 h-3.5" />
              {lang === 'ta' ? 'நகலெடு' : 'Copy'}
            </button>
            <a
              href={payload.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 font-medium hover:bg-slate-300 dark:hover:bg-slate-700 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {lang === 'ta' ? 'திற' : 'Open'}
            </a>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSummarize}
              disabled={summarizing}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 font-semibold disabled:opacity-60"
            >
              {summarizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {t.summarizeAiBtn}
            </button>
            {payload.wikiTitle && (
              <button
                type="button"
                onClick={handleLoadFull}
                disabled={loadingFull}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-60"
              >
                {loadingFull && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t.readFullBtn}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ------------------- Video Player Modal ------------------- */
export const VideoPlayerModal: React.FC<{
  video: VideoItem | null;
  lang: Lang;
  onClose: () => void;
}> = ({ video, lang, onClose }) => {
  const [portrait, setPortrait] = useState(false);
  if (!video) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`bg-white dark:bg-slate-900 rounded-2xl w-full ${portrait ? 'max-w-sm' : 'max-w-2xl'} max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 transition-all`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400 truncate">
              {video.source}
            </div>
            <h3 className="font-bold text-sm truncate">{video.title}</h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPortrait((p) => !p)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              {portrait ? 'Wide' : 'Portrait'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="bg-black flex items-center justify-center min-h-[260px] p-2">
          {video.videoUrl ? (
            <video src={video.videoUrl} controls autoPlay playsInline className="w-full max-h-[65vh] rounded-lg" />
          ) : (
            <div className="text-center p-6 text-white space-y-3 max-w-md">
              {video.thumb && (
                <img src={video.thumb} alt={video.title} referrerPolicy="no-referrer" className="max-h-44 mx-auto rounded-xl" />
              )}
              <div className="text-sm font-semibold">{video.title}</div>
              {video.desc && <p className="text-xs text-slate-300">{video.desc}</p>}
              <a
                href={video.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {lang === 'ta' ? 'YouTube-ல் திற' : 'Open on YouTube'}
              </a>
            </div>
          )}
        </div>
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 flex items-center justify-end">
          <a
            href={video.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {lang === 'ta' ? 'மூலத்தில் திற' : 'Open Source'}
          </a>
        </div>
      </div>
    </div>
  );
};

/* ------------------- Gold & Silver Calculator Modal ------------------- */
export const MetalModal: React.FC<{
  kind: 'gold' | 'silver' | null;
  rates: MetalRates;
  lang: Lang;
  onClose: () => void;
  onRefresh: () => void;
  onSearchMore: (q: string) => void;
}> = ({ kind, rates, lang, onClose, onRefresh, onSearchMore }) => {
  const t = I18N[lang];
  const [weight, setWeight] = useState(8);
  const [purity, setPurity] = useState<'gold22' | 'gold24' | 'gold18' | 'silver999'>('gold22');
  const [makingPct, setMakingPct] = useState(0);

  useEffect(() => {
    if (kind === 'silver') setPurity('silver999');
    else if (kind === 'gold') setPurity('gold22');
  }, [kind]);

  if (!kind) return null;

  const perGram =
    purity === 'gold22'
      ? rates.gold22
      : purity === 'gold24'
        ? rates.gold24
        : purity === 'gold18'
          ? rates.gold18
          : rates.silver1g;

  const baseCost = weight * perGram;
  const makingCost = baseCost * (makingPct / 100);
  const gstCost = (baseCost + makingCost) * 0.03;
  const totalCost = Math.round(baseCost + makingCost + gstCost);

  const cards =
    kind === 'gold'
      ? [
          { label: '22K Gold (1g)', val: `₹${rates.gold22.toLocaleString('en-IN')}` },
          { label: '22K Gold (8g / 1 சவரன்)', val: `₹${(rates.gold22 * 8).toLocaleString('en-IN')}` },
          { label: '24K Gold (1g)', val: `₹${rates.gold24.toLocaleString('en-IN')}` },
          { label: '18K Gold (1g)', val: `₹${rates.gold18.toLocaleString('en-IN')}` },
        ]
      : [
          { label: '999 Silver (1g)', val: `₹${rates.silver1g.toLocaleString('en-IN')}` },
          { label: '999 Silver (10g)', val: `₹${(rates.silver1g * 10).toLocaleString('en-IN')}` },
          { label: '999 Silver (100g)', val: `₹${(rates.silver1g * 100).toLocaleString('en-IN')}` },
          { label: '999 Silver (1kg)', val: `₹${(rates.silver1g * 1000).toLocaleString('en-IN')}` },
        ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h3 className="font-bold text-base sm:text-lg">
              {kind === 'gold'
                ? lang === 'ta'
                  ? 'தங்கம் விலை விவரம்'
                  : 'Gold Rate Details'
                : lang === 'ta'
                  ? 'வெள்ளி விலை விவரம்'
                  : 'Silver Rate Details'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {rates.source} · {rates.date}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {cards.map((c) => (
            <div key={c.label} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">{c.label}</div>
              <div className="text-base font-bold font-mono tabular-nums mt-0.5">{c.val}</div>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">{t.metalCalcTitle}</div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500 block">{t.metalWtLabel}</span>
              <input
                type="number"
                min={0.1}
                step={0.5}
                value={weight}
                onChange={(e) => setWeight(Math.max(0.1, Number(e.target.value) || 0))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 block">{t.metalPurityLabel}</span>
              <select
                value={purity}
                onChange={(e) => setPurity(e.target.value as typeof purity)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2"
              >
                <option value="gold22">22K (916)</option>
                <option value="gold24">24K (999)</option>
                <option value="gold18">18K (750)</option>
                <option value="silver999">999 Silver</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-slate-500 block">{t.metalMakingLabel}</span>
              <input
                type="number"
                min={0}
                max={40}
                step={0.5}
                value={makingPct}
                onChange={(e) => setMakingPct(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 font-mono"
              />
            </label>
          </div>
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-baseline justify-between">
            <span className="text-xs text-slate-500">
              Base: ₹{Math.round(baseCost).toLocaleString('en-IN')} · Making: ₹
              {Math.round(makingCost).toLocaleString('en-IN')} · GST: ₹{Math.round(gstCost).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="text-xl font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            ₹{totalCost.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              onClose();
              onSearchMore(kind === 'gold' ? 'gold rate Chennai today' : 'silver rate Chennai today');
            }}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            {lang === 'ta' ? 'மேலும் தேடுக' : 'Search more'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ------------------- Sync Code Modal ------------------- */
export const SyncCodeModal: React.FC<{
  open: boolean;
  lang: Lang;
  initialCode: string;
  onClose: () => void;
  onApply: (code: string) => void;
  onToast: (msg: string) => void;
}> = ({ open, lang, initialCode, onClose, onApply, onToast }) => {
  const t = I18N[lang];
  const [code, setCode] = useState(initialCode);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCode(initialCode);
    setCopied(false);
  }, [initialCode, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 space-y-3 shadow-2xl border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base">{t.syncModalTitle}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.syncDesc}</p>
        <textarea
          rows={4}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono focus:outline-none focus:border-blue-500 resize-none"
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(code);
              setCopied(true);
              onToast(lang === 'ta' ? 'குறியீடு நகலெடுக்கப்பட்டது' : 'Sync code copied');
              window.setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {t.copySyncBtn}
          </button>
          <button
            type="button"
            onClick={() => onApply(code)}
            className="py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            {t.applySyncBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
