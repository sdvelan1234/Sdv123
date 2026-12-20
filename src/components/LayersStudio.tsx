import React, { useEffect, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Grid,
  Layers,
  Loader2,
  Palette,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import { I18N } from '../data/i18n';
import { SVG_STARTER_TEMPLATES } from '../data/svgTemplates';
import { Lang, SavedLayerDesign, SvgColorInfo, SvgLayerInfo, SvgTextInfo } from '../types';

interface LayersStudioProps {
  lang: Lang;
  initialPrompt?: string;
  initialDesign?: SavedLayerDesign | null;
  savedDesigns: SavedLayerDesign[];
  onSaveDesign: (design: SavedLayerDesign) => void;
  onDeleteDesign: (id: string) => void;
  onToast: (msg: string) => void;
}

function parseSvgDoc(rawSvg: string): Document {
  const sanitized = DOMPurify.sanitize(rawSvg, { USE_PROFILES: { svg: true } });
  const parser = new DOMParser();
  return parser.parseFromString(sanitized, 'image/svg+xml');
}

function serializeSvgDoc(doc: Document): string {
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return '';
  const serialized = new XMLSerializer().serializeToString(svgEl);
  return DOMPurify.sanitize(serialized, { USE_PROFILES: { svg: true } });
}

function extractLayers(svgMarkup: string): SvgLayerInfo[] {
  const doc = parseSvgDoc(svgMarkup);
  const svg = doc.querySelector('svg');
  if (!svg) return [];
  const groups = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
  return groups.map((g, idx) => {
    const id = g.getAttribute('id') || `layer-${idx + 1}`;
    const label = g.getAttribute('data-label') || id.replace(/^layer-/i, '').replace(/[-_]/g, ' ');
    const display = g.getAttribute('display');
    const styleStr = g.getAttribute('style') || '';
    const hidden = display === 'none' || /display\s*:\s*none/i.test(styleStr);
    const opAttr = g.getAttribute('opacity');
    const opacity = opAttr ? Math.max(0, Math.min(1, Number(opAttr))) : 1;
    return {
      id,
      label,
      visible: !hidden,
      opacity: Number.isFinite(opacity) ? opacity : 1,
      elementCount: g.querySelectorAll('*').length,
    };
  });
}

function extractTexts(svgMarkup: string): SvgTextInfo[] {
  const doc = parseSvgDoc(svgMarkup);
  const textEls = Array.from(doc.querySelectorAll('text'));
  return textEls.map((el, idx) => ({
    id: el.getAttribute('id') || `txt-${idx}`,
    text: el.textContent || '',
    fill: el.getAttribute('fill') || '#0f172a',
    fontSize: el.getAttribute('font-size') || '20',
  }));
}

function extractColors(svgMarkup: string): SvgColorInfo[] {
  const doc = parseSvgDoc(svgMarkup);
  const counts = new Map<string, number>();
  const elems = Array.from(doc.querySelectorAll('*'));
  for (const el of elems) {
    for (const attr of ['fill', 'stroke', 'stop-color']) {
      const val = (el.getAttribute(attr) || '').trim().toLowerCase();
      if (/^#[0-9a-f]{3,6}$/.test(val)) {
        counts.set(val, (counts.get(val) || 0) + 1);
      }
    }
  }
  return Array.from(counts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
}

function ensureGroupIds(svgMarkup: string): string {
  const doc = parseSvgDoc(svgMarkup);
  const svg = doc.querySelector('svg');
  if (!svg) return svgMarkup;
  const groups = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
  groups.forEach((g, idx) => {
    if (!g.getAttribute('id')) g.setAttribute('id', `layer-${idx + 1}`);
  });
  const texts = Array.from(doc.querySelectorAll('text'));
  texts.forEach((tx, idx) => {
    if (!tx.getAttribute('id')) tx.setAttribute('id', `txt-${idx}`);
  });
  return serializeSvgDoc(doc);
}

export const LayersStudio: React.FC<LayersStudioProps> = ({
  lang,
  initialPrompt = '',
  initialDesign = null,
  savedDesigns,
  onSaveDesign,
  onDeleteDesign,
  onToast,
}) => {
  const t = I18N[lang];
  const [prompt, setPrompt] = useState(initialPrompt);
  const [stylePreset, setStylePreset] = useState<'infographic' | 'diagram' | 'poster' | 'minimal'>('infographic');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '4:3' | '1:1' | '3:4'>('16:9');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [title, setTitle] = useState(SVG_STARTER_TEMPLATES[0].titleTa);
  const [svgMarkup, setSvgMarkup] = useState(() => ensureGroupIds(SVG_STARTER_TEMPLATES[0].svg));
  const [inspectorTab, setInspectorTab] = useState<'layers' | 'text' | 'colors'>('layers');
  const [checkerBg, setCheckerBg] = useState(false);

  useEffect(() => {
    if (initialPrompt) {
      setPrompt(initialPrompt);
    }
  }, [initialPrompt]);

  useEffect(() => {
    if (initialDesign) {
      setSvgMarkup(ensureGroupIds(initialDesign.svg));
      setTitle(initialDesign.title);
    }
  }, [initialDesign]);

  const safeSvg = useMemo(
    () => DOMPurify.sanitize(svgMarkup, { USE_PROFILES: { svg: true } }),
    [svgMarkup]
  );
  const layers = useMemo(() => extractLayers(safeSvg), [safeSvg]);
  const textItems = useMemo(() => extractTexts(safeSvg), [safeSvg]);
  const colors = useMemo(() => extractColors(safeSvg), [safeSvg]);

  const updateSvg = (mutator: (doc: Document, svg: SVGSVGElement) => void) => {
    const doc = parseSvgDoc(svgMarkup);
    const svg = doc.querySelector('svg') as SVGSVGElement | null;
    if (!svg) return;
    mutator(doc, svg);
    setSvgMarkup(serializeSvgDoc(doc));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setGenerating(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/layers/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          style: stylePreset,
          lang,
          aspectRatio,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to generate layered graphic.');
      if (!data.svg) throw new Error('No SVG returned.');
      setSvgMarkup(ensureGroupIds(data.svg));
      setTitle(prompt.trim().slice(0, 48));
      onToast(lang === 'ta' ? 'அடுக்கு வரைபடம் தயாராக உள்ளது!' : 'Layered SVG generated!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate diagram.');
    } finally {
      setGenerating(false);
    }
  };

  const toggleLayerVisibility = (layerId: string) => {
    updateSvg((doc) => {
      const g = doc.getElementById(layerId);
      if (!g) return;
      const isHidden = g.getAttribute('display') === 'none';
      if (isHidden) g.removeAttribute('display');
      else g.setAttribute('display', 'none');
    });
  };

  const setLayerOpacity = (layerId: string, val: number) => {
    updateSvg((doc) => {
      const g = doc.getElementById(layerId);
      if (!g) return;
      g.setAttribute('opacity', val.toFixed(2));
    });
  };

  const moveLayer = (layerId: string, direction: 'up' | 'down') => {
    updateSvg((doc, svg) => {
      const groups = Array.from(svg.children).filter((el) => el.tagName.toLowerCase() === 'g');
      const idx = groups.findIndex((g) => g.getAttribute('id') === layerId);
      if (idx === -1) return;
      if (direction === 'up' && idx < groups.length - 1) {
        // Move forward in paint order (rendered on top)
        svg.insertBefore(groups[idx + 1], groups[idx]);
      } else if (direction === 'down' && idx > 0) {
        svg.insertBefore(groups[idx], groups[idx - 1]);
      }
    });
  };

  const deleteLayer = (layerId: string) => {
    updateSvg((doc) => {
      const g = doc.getElementById(layerId);
      if (g?.parentNode) g.parentNode.removeChild(g);
    });
  };

  const addTextLayer = () => {
    updateSvg((doc, svg) => {
      const vb = (svg.getAttribute('viewBox') || '0 0 960 540').split(/\s+/).map(Number);
      const cx = Math.round((vb[2] || 960) / 2);
      const cy = Math.round((vb[3] || 540) / 2);
      const uid = Date.now().toString(36);
      const g = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('id', `layer-note-${uid}`);
      g.setAttribute('data-label', lang === 'ta' ? 'புதிய உரை' : 'Custom Text');
      const text = doc.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('id', `txt-${uid}`);
      text.setAttribute('x', String(cx));
      text.setAttribute('y', String(cy));
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('font-family', 'Plus Jakarta Sans, Noto Sans Tamil, sans-serif');
      text.setAttribute('font-size', '28');
      text.setAttribute('font-weight', '700');
      text.setAttribute('fill', '#1d4ed8');
      text.textContent = lang === 'ta' ? 'புதிய உரையை இங்கே திருத்துக' : 'Edit this label';
      g.appendChild(text);
      svg.appendChild(g);
    });
    setInspectorTab('text');
  };

  const updateTextContent = (textId: string, nextVal: string) => {
    updateSvg((doc) => {
      const el = doc.getElementById(textId);
      if (el) el.textContent = nextVal;
    });
  };

  const updateTextColor = (textId: string, nextColor: string) => {
    updateSvg((doc) => {
      const el = doc.getElementById(textId);
      if (el) el.setAttribute('fill', nextColor);
    });
  };

  const replacePaletteColor = (oldColor: string, newColor: string) => {
    updateSvg((doc) => {
      const elems = Array.from(doc.querySelectorAll('*'));
      for (const el of elems) {
        for (const attr of ['fill', 'stroke', 'stop-color']) {
          const val = (el.getAttribute(attr) || '').trim().toLowerCase();
          if (val === oldColor.toLowerCase()) {
            el.setAttribute(attr, newColor);
          }
        }
      }
    });
  };

  const exportSvg = () => {
    const blob = new Blob([safeSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^\w\u0B80-\u0BFF-]+/g, '_') || 'thedal_layers'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(lang === 'ta' ? 'SVG கோப்பு பதிவிறக்கம் செய்யப்பட்டது!' : 'SVG exported!');
  };

  const exportPng = () => {
    const doc = parseSvgDoc(safeSvg);
    const svgEl = doc.querySelector('svg');
    const vb = (svgEl?.getAttribute('viewBox') || '0 0 960 540').split(/\s+/).map(Number);
    const width = vb[2] || 960;
    const height = vb[3] || 540;
    const img = new Image();
    const svgBlob = new Blob([safeSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width * 2;
      canvas.height = height * 2;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(2, 2);
        ctx.drawImage(img, 0, 0, width, height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `${title.replace(/[^\w\u0B80-\u0BFF-]+/g, '_') || 'thedal_layers'}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
      onToast(lang === 'ta' ? 'PNG படம் பதிவிறக்கம் செய்யப்பட்டது!' : 'PNG exported!');
    };
    img.src = url;
  };

  const handleSave = () => {
    const doc = parseSvgDoc(safeSvg);
    const svgEl = doc.querySelector('svg');
    const vb = (svgEl?.getAttribute('viewBox') || '0 0 960 540').split(/\s+/).map(Number);
    onSaveDesign({
      id: `design-${Date.now()}`,
      title: title.trim() || 'Untitled Layers',
      svg: safeSvg,
      width: vb[2] || 960,
      height: vb[3] || 540,
      updatedAt: Date.now(),
    });
    onToast(lang === 'ta' ? 'வடிவமைப்பு சேமிக்கப்பட்டது!' : 'Design saved locally!');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <Layers className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>{t.layersTitle}</span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">{t.layersSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition"
          >
            <Save className="w-3.5 h-3.5" />
            {t.save}
          </button>
          <button
            type="button"
            onClick={exportSvg}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold transition"
          >
            <Download className="w-3.5 h-3.5" />
            SVG
          </button>
          <button
            type="button"
            onClick={exportPng}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
          >
            <Download className="w-3.5 h-3.5" />
            PNG
          </button>
        </div>
      </div>

      {/* Prompt Generator Bar */}
      <form
        onSubmit={handleGenerate}
        className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t.layersPromptPlaceholder}
            className="flex-1 min-w-0 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 text-sm focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={generating || !prompt.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60 shrink-0 transition"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {t.generateSvgBtn}
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500 font-medium">{lang === 'ta' ? 'பாணி:' : 'Style:'}</span>
            {(['infographic', 'diagram', 'poster', 'minimal'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStylePreset(s)}
                className={`px-2.5 py-1 rounded-md font-medium capitalize transition ${
                  stylePreset === s
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">{lang === 'ta' ? 'விகிதம்:' : 'Ratio:'}</span>
            {(['16:9', '4:3', '1:1', '3:4'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setAspectRatio(r)}
                className={`px-2 py-1 rounded-md font-mono transition ${
                  aspectRatio === r
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        {errorMsg && (
          <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg px-3 py-2">
            {errorMsg}
          </p>
        )}
      </form>

      {/* Starter Templates Row */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 font-medium mr-1">
          {lang === 'ta' ? 'மாதிரிகள்:' : 'Templates:'}
        </span>
        {SVG_STARTER_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => {
              setSvgMarkup(ensureGroupIds(tpl.svg));
              setTitle(lang === 'ta' ? tpl.titleTa : tpl.titleEn);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 font-medium transition"
          >
            {lang === 'ta' ? tpl.titleTa : tpl.titleEn}
          </button>
        ))}
      </div>

      {/* Main Workspace: Canvas + Layer Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-sm font-bold text-slate-800 dark:text-slate-100 border-b border-transparent focus:border-blue-500 focus:outline-none py-1"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={addTextLayer}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'ta' ? 'உரை சேர்' : 'Add Text'}
              </button>
              <button
                type="button"
                onClick={() => setCheckerBg((c) => !c)}
                className={`p-1.5 rounded-lg border transition ${
                  checkerBg
                    ? 'border-blue-500 text-blue-600 bg-blue-50 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
                title="Toggle checkerboard backdrop"
              >
                <Grid className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className={`rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 min-h-[340px] flex items-center justify-center overflow-auto ${
              checkerBg ? 'checkerboard-bg' : 'bg-white dark:bg-slate-900'
            }`}
          >
            <div
              className="w-full max-w-full [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-[60vh] [&>svg]:mx-auto [&>svg]:rounded-lg"
              dangerouslySetInnerHTML={{ __html: safeSvg }}
            />
          </div>
        </div>

        {/* Inspector Sidebar */}
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
          <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setInspectorTab('layers')}
              className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition ${
                inspectorTab === 'layers'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{lang === 'ta' ? 'அடுக்கு' : 'Layers'}</span>
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('text')}
              className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition ${
                inspectorTab === 'text'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>{lang === 'ta' ? 'உரை' : 'Text'}</span>
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('colors')}
              className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition ${
                inspectorTab === 'colors'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>{lang === 'ta' ? 'நிறம்' : 'Colors'}</span>
            </button>
          </div>

          <div className="p-3.5 max-h-[500px] overflow-y-auto space-y-2.5 flex-1">
            {inspectorTab === 'layers' &&
              (layers.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  {lang === 'ta' ? 'அடுக்குகள் எதுவும் இல்லை' : 'No <g> layers found in this SVG.'}
                </p>
              ) : (
                // Display top-most paint layer first
                [...layers].reverse().map((layer, revIdx) => (
                  <div
                    key={layer.id}
                    className={`p-2.5 rounded-xl border transition space-y-2 ${
                      layer.visible
                        ? 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60'
                        : 'border-dashed border-slate-300 dark:border-slate-700 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleLayerVisibility(layer.id)}
                        className="p-1 text-slate-600 dark:text-slate-300 hover:text-blue-600 shrink-0"
                        title="Toggle visibility"
                      >
                        {layer.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <span className="flex-1 text-xs font-semibold truncate">{layer.label}</span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveLayer(layer.id, 'up')}
                          disabled={revIdx === 0}
                          className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                          title="Bring forward"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveLayer(layer.id, 'down')}
                          disabled={revIdx === layers.length - 1}
                          className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                          title="Send backward"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteLayer(layer.id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Delete layer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pl-1">
                      <span className="text-[11px] text-slate-400 w-12">Opacity</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={layer.opacity}
                        onChange={(e) => setLayerOpacity(layer.id, Number(e.target.value))}
                        className="flex-1 accent-blue-600 h-1.5"
                      />
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 w-8 text-right">
                        {Math.round(layer.opacity * 100)}%
                      </span>
                    </div>
                  </div>
                ))
              ))}

            {inspectorTab === 'text' &&
              (textItems.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  {lang === 'ta' ? 'உரை கூறுகள் இல்லை' : 'No <text> elements found.'}
                </p>
              ) : (
                textItems.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2"
                  >
                    <input
                      type="text"
                      value={tx.text}
                      onChange={(e) => updateTextContent(tx.id, e.target.value)}
                      className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs focus:outline-none focus:border-blue-500"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Font size: {tx.fontSize}</span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <span>Fill</span>
                        <input
                          type="color"
                          value={/^#[0-9a-fA-F]{6}$/.test(tx.fill) ? tx.fill : '#0f172a'}
                          onChange={(e) => updateTextColor(tx.id, e.target.value)}
                          className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                ))
              ))}

            {inspectorTab === 'colors' &&
              (colors.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No hex colors detected.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {colors.map((c) => (
                    <label
                      key={c.value}
                      className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 cursor-pointer"
                    >
                      <input
                        type="color"
                        value={
                          c.value.length === 4
                            ? `#${c.value[1]}${c.value[1]}${c.value[2]}${c.value[2]}${c.value[3]}${c.value[3]}`
                            : c.value
                        }
                        onChange={(e) => replacePaletteColor(c.value, e.target.value)}
                        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-mono uppercase truncate">{c.value}</div>
                        <div className="text-[10px] text-slate-400">{c.count} uses</div>
                      </div>
                    </label>
                  ))}
                </div>
              ))}
          </div>
        </aside>
      </div>

      {/* Saved Designs Gallery */}
      {savedDesigns.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'ta' ? 'சேமித்த வடிவமைப்புகள்' : 'Saved Layer Designs'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {savedDesigns.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSvgMarkup(ensureGroupIds(d.svg));
                    setTitle(d.title);
                  }}
                  className="p-3 bg-slate-50 dark:bg-slate-950 flex items-center justify-center aspect-video overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:object-contain"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(d.svg, { USE_PROFILES: { svg: true } }),
                  }}
                />
                <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setSvgMarkup(ensureGroupIds(d.svg));
                      setTitle(d.title);
                    }}
                    className="font-semibold truncate hover:text-blue-600"
                  >
                    {d.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDesign(d.id)}
                    className="text-slate-400 hover:text-rose-600 shrink-0"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
