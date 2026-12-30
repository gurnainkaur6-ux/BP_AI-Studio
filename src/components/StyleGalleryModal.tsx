import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Link2,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  isSafeReferenceUrl,
  VISUAL_STYLES,
  type VisualStylePreset,
  type VoiceLanguageCode,
} from '../lib/visual-styles.ts';
import { StylePreviewCard } from './StylePreviewCard.tsx';

type GalleryTab = 'All' | 'Whiteboard' | '2D Animated' | '3D Animated';
type WhiteboardSubTab = 'All' | 'Sketch' | 'Canvas' | 'Studio' | 'Pen in Hand';

const GALLERY_TABS: GalleryTab[] = ['All', 'Whiteboard', '2D Animated', '3D Animated'];
const WHITEBOARD_SUBTABS: WhiteboardSubTab[] = [
  'All',
  'Sketch',
  'Canvas',
  'Studio',
  'Pen in Hand',
];

function getVariantLabel(style: VisualStylePreset): 'Compact' | 'Expanded' | null {
  if (style.id === 'sketch-whiteboard' || style.id === 'neon-chalkboard') return 'Expanded';
  if (style.id === 'data-infographic' || style.id === 'comic-novel') return 'Compact';
  return null;
}

function matchesGalleryTab(style: VisualStylePreset, tab: GalleryTab): boolean {
  if (tab === 'All') return true;
  if (tab === 'Whiteboard') {
    return (
      style.recommendedEngine === 'whiteboard' ||
      style.id === 'sketch-whiteboard' ||
      style.id === 'neon-chalkboard' ||
      style.id === 'paper-cutout' ||
      style.id === 'comic-novel' ||
      style.id === 'stop-motion'
    );
  }
  if (tab === '2D Animated') {
    return (
      style.id === 'flat-vector' ||
      style.id === 'kinetic-typography' ||
      style.id === 'character-story' ||
      style.id === 'data-infographic' ||
      style.id === 'pixel-art' ||
      style.id === 'screenlife-pov' ||
      style.id === 'ai-avatar'
    );
  }
  if (tab === '3D Animated') {
    return style.id === 'animation-3d' || style.id === 'isometric-25d';
  }
  return true;
}

function matchesWhiteboardSubTab(style: VisualStylePreset, sub: WhiteboardSubTab): boolean {
  if (sub === 'All') return true;
  if (sub === 'Sketch') {
    return style.id === 'sketch-whiteboard' || style.id === 'comic-novel' || style.id === 'neon-chalkboard';
  }
  if (sub === 'Canvas') {
    return style.id === 'sketch-whiteboard' || style.id === 'data-infographic' || style.id === 'paper-cutout';
  }
  if (sub === 'Studio') {
    return style.id === 'stop-motion' || style.id === 'paper-cutout' || style.id === 'comic-novel';
  }
  if (sub === 'Pen in Hand') {
    return style.id === 'sketch-whiteboard' || style.id === 'neon-chalkboard';
  }
  return true;
}

interface StyleGalleryModalProps {
  selectedStyleId: string;
  voiceLanguage: VoiceLanguageCode;
  referenceUrl?: string;
  onSelectStyle: (style: VisualStylePreset, applySample: boolean, customOptions?: {
    referenceUrl?: string;
    customStyleName?: string;
    penInHand?: boolean;
    canvasVariant?: 'compact' | 'expanded';
  }) => void;
  onUploadStyleReference?: () => void;
  onClose: () => void;
}

export function StyleGalleryModal({
  selectedStyleId,
  voiceLanguage,
  referenceUrl = '',
  onSelectStyle,
  onUploadStyleReference,
  onClose,
}: StyleGalleryModalProps) {
  const [activeTab, setActiveTab] = useState<GalleryTab>('All');
  const [subTab, setSubTab] = useState<WhiteboardSubTab>('All');
  const [search, setSearch] = useState('');
  const [copyUrl, setCopyUrl] = useState(referenceUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [describeOpen, setDescribeOpen] = useState(false);
  const [customDescription, setCustomDescription] = useState('');
  const [previewStyleId, setPreviewStyleId] = useState<string>(selectedStyleId);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return VISUAL_STYLES.filter((style) => {
      if (!matchesGalleryTab(style, activeTab)) return false;
      if (activeTab === 'Whiteboard' && !matchesWhiteboardSubTab(style, subTab)) return false;
      if (!q) return true;
      return (
        style.label.toLowerCase().includes(q) ||
        style.shortLabel.toLowerCase().includes(q) ||
        style.description.toLowerCase().includes(q) ||
        style.accentTag.toLowerCase().includes(q)
      );
    });
  }, [activeTab, subTab, search]);

  const previewStyle =
    VISUAL_STYLES.find((s) => s.id === previewStyleId) ?? visible[0] ?? VISUAL_STYLES[0]!;

  const handleCreateFromUrl = () => {
    setUrlError(null);
    const trimmed = copyUrl.trim();
    if (!trimmed) {
      setUrlError('Paste a public YouTube, TikTok, or Instagram link first.');
      return;
    }
    if (!isSafeReferenceUrl(trimmed)) {
      setUrlError('Use a valid public https:// or http:// link.');
      return;
    }
    onSelectStyle(previewStyle, false, {
      referenceUrl: trimmed,
      customStyleName: customDescription.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="style-gallery-title"
    >
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-xl border border-stone-700 bg-stone-950 text-stone-100 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-800 flex items-center justify-between gap-4 bg-stone-950">
          <h2 id="style-gallery-title" className="text-lg font-semibold text-stone-100">
            Choose a style for your video
          </h2>
          <button
            type="button"
            aria-label="Close style gallery"
            onClick={onClose}
            className="p-1.5 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-4 border-b border-stone-800 bg-stone-900/50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-stone-100 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-purple-300" />
                Copy any style
              </p>
              <p className="text-xs text-stone-400 mt-0.5">
                Start with a video link (saved as metadata only), upload a reference image, or describe your custom look.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[240px]">
              <Link2 className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={copyUrl}
                onChange={(e) => {
                  setCopyUrl(e.target.value);
                  setUrlError(null);
                }}
                placeholder="Paste a video URL (YouTube, TikTok, Instagram, etc.)"
                className="w-full bg-stone-950 border border-stone-700 rounded-md pl-8 pr-3 py-2 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>
            <button
              type="button"
              onClick={handleCreateFromUrl}
              className="px-4 py-2 rounded-md bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition-colors"
            >
              Create style
            </button>
            {onUploadStyleReference && (
              <button
                type="button"
                onClick={() => {
                  onUploadStyleReference();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-stone-700 hover:border-stone-500 text-xs text-stone-200"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload
              </button>
            )}
            <button
              type="button"
              onClick={() => setDescribeOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs transition-colors ${
                describeOpen
                  ? 'border-purple-400 bg-purple-500/15 text-purple-100'
                  : 'border-stone-700 hover:border-stone-500 text-stone-200'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              Describe
            </button>
          </div>
          {urlError && <p className="text-xs text-red-300">{urlError}</p>}
          {describeOpen && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                maxLength={60}
                value={customDescription}
                onChange={(e) => setCustomDescription(e.target.value)}
                placeholder="Name your custom style (e.g. Clean Teal Whiteboard)"
                className="flex-1 min-w-[220px] bg-stone-950 border border-stone-700 rounded-md px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
              <button
                type="button"
                onClick={() => {
                  onSelectStyle(previewStyle, false, {
                    customStyleName: customDescription.trim() || undefined,
                  });
                  onClose();
                }}
                className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
              >
                Apply custom name
              </button>
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3 bg-stone-950">
          <div className="flex flex-wrap items-center gap-1.5">
            {GALLERY_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  setSubTab('All');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === tab
                    ? 'bg-purple-600/20 text-purple-200 border border-purple-400/50'
                    : 'text-stone-400 hover:text-stone-100 border border-transparent'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search styles…"
              aria-label="Search styles"
              className="w-full bg-stone-900 border border-stone-700 rounded-md pl-8 pr-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>
        </div>

        {activeTab === 'Whiteboard' && (
          <div className="px-6 py-2.5 border-b border-stone-800 flex flex-wrap items-center gap-2 bg-stone-950/80 text-xs">
            <span className="text-purple-300 font-medium">Whiteboard styles</span>
            {WHITEBOARD_SUBTABS.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setSubTab(sub)}
                className={`px-2.5 py-1 rounded border transition-colors ${
                  subTab === sub
                    ? 'border-purple-400 bg-purple-500/15 text-purple-100'
                    : 'border-stone-800 text-stone-400 hover:text-stone-100'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 min-h-0 grid lg:grid-cols-12 overflow-hidden">
          <div className="lg:col-span-8 p-5 overflow-y-auto grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5 content-start">
            {visible.length === 0 ? (
              <p className="sm:col-span-2 xl:col-span-3 text-sm text-stone-400 py-8 text-center">
                No styles match your search.
              </p>
            ) : (
              visible.map((style) => {
                const isSelected = style.id === selectedStyleId;
                const isPreviewed = style.id === previewStyle.id;
                const variant = getVariantLabel(style);
                return (
                  <div
                    key={style.id}
                    className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 transition-colors ${
                      isPreviewed
                        ? 'border-purple-400 bg-purple-500/10'
                        : isSelected
                          ? 'border-amber-400/70 bg-amber-500/5'
                          : 'border-stone-800 bg-stone-900/40 hover:border-stone-600'
                    }`}
                  >
                    <div
                      onClick={() => setPreviewStyleId(style.id)}
                      className="text-left space-y-2 w-full cursor-pointer"
                    >
                      <StylePreviewCard
                        stylePreset={style}
                        voiceLanguage={voiceLanguage}
                        aspectRatio={style.defaultAspectRatio}
                        onApplySample={() => setPreviewStyleId(style.id)}
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewStyleId(style.id);
                        }}
                        className="block w-full text-left px-0.5 space-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 rounded"
                      >
                        <p className="text-xs font-semibold text-stone-100 truncate">
                          {style.shortLabel}
                        </p>
                        <p className="text-[11px] text-stone-400 truncate">
                          {style.accentTag}
                          {variant ? ` · ${variant}` : ''}
                        </p>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectStyle(style, false, {
                          penInHand: subTab === 'Pen in Hand' ? true : undefined,
                          canvasVariant: variant === 'Expanded' ? 'expanded' : variant === 'Compact' ? 'compact' : undefined,
                        });
                        onClose();
                      }}
                      className={`w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      Use this style
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-stone-800 bg-stone-900/30 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
            <div className="space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                Style Preview
              </p>
              <StylePreviewCard
                stylePreset={previewStyle}
                voiceLanguage={voiceLanguage}
                aspectRatio={previewStyle.defaultAspectRatio}
                onApplySample={() => {
                  onSelectStyle(previewStyle, true);
                  onClose();
                }}
              />
              <div className="space-y-1.5">
                <h3 className="text-lg font-semibold text-stone-100">{previewStyle.label}</h3>
                <p className="text-xs text-stone-400">
                  {previewStyle.category} · Best for {previewStyle.bestFor}
                </p>
                <p className="text-xs text-stone-300 leading-relaxed pt-1">
                  {previewStyle.description}
                </p>
              </div>
              <div className="text-xs text-stone-400 space-y-1 border-t border-stone-800 pt-3">
                <p>
                  Recommended engine:{' '}
                  <span className="text-stone-200 capitalize">{previewStyle.recommendedEngine}</span>
                </p>
                <p>
                  Default ratio:{' '}
                  <span className="text-stone-200">{previewStyle.defaultAspectRatio}</span>
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onSelectStyle(previewStyle, false);
                  onClose();
                }}
                className="w-full py-2.5 rounded-md bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold transition-colors"
              >
                Use this style
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectStyle(previewStyle, true);
                  onClose();
                }}
                className="w-full py-2 rounded-md border border-stone-700 hover:border-stone-500 text-stone-200 text-xs font-medium transition-colors"
              >
                Use style + sample brief
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
