import React from 'react';
import DOMPurify from 'dompurify';
import { Bookmark, ExternalLink, Layers, Trash2 } from 'lucide-react';
import { Lang, SavedItem, SavedLayerDesign } from '../types';

interface SavedViewProps {
  lang: Lang;
  savedItems: SavedItem[];
  savedDesigns: SavedLayerDesign[];
  onRemoveItem: (url: string) => void;
  onClearAll: () => void;
  onOpenDesign: (design: SavedLayerDesign) => void;
  onDeleteDesign: (id: string) => void;
}

export const SavedView: React.FC<SavedViewProps> = ({
  lang,
  savedItems,
  savedDesigns,
  onRemoveItem,
  onClearAll,
  onOpenDesign,
  onDeleteDesign,
}) => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Bookmark className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>{lang === 'ta' ? 'சேமித்தவை' : 'Saved Library'}</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {savedItems.length} {lang === 'ta' ? 'இணைப்புகள்' : 'bookmarks'} · {savedDesigns.length}{' '}
            {lang === 'ta' ? 'அடுக்கு வடிவமைப்புகள்' : 'layer designs'}
          </p>
        </div>
        {savedItems.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
          >
            {lang === 'ta' ? 'அனைத்தையும் அழி' : 'Clear bookmarks'}
          </button>
        )}
      </div>

      {/* Bookmarks */}
      <section className="space-y-3">
        {savedItems.length === 0 ? (
          <div className="p-10 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-500">
            {lang === 'ta'
              ? 'நீங்கள் இன்னும் எந்தக் கட்டுரையையும் சேமிக்கவில்லை.'
              : 'No saved articles yet. Bookmark results while searching to keep them here.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedItems.map((item) => (
              <article
                key={item.url}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-xs text-slate-500">{item.source}</div>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm sm:text-base font-semibold text-blue-700 dark:text-blue-400 hover:underline line-clamp-2"
                  >
                    {item.title}
                  </a>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{item.snippet}</p>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {lang === 'ta' ? 'திற' : 'Open'}
                  </a>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.url)}
                    className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {lang === 'ta' ? 'நீக்கு' : 'Remove'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Saved Layer Designs */}
      {savedDesigns.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>{lang === 'ta' ? 'சேமித்த SVG வடிவமைப்புகள்' : 'Saved Layer Designs'}</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {savedDesigns.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => onOpenDesign(d)}
                  className="w-full p-3 bg-slate-50 dark:bg-slate-950 aspect-video flex items-center justify-center overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:object-contain"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(d.svg, { USE_PROFILES: { svg: true } }),
                  }}
                />
                <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold truncate">{d.title}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteDesign(d.id)}
                    className="text-slate-400 hover:text-rose-600"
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
