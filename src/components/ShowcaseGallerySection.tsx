import { useState } from 'react';
import { Bookmark, Play, Sparkles, Trash2 } from 'lucide-react';
import {
  SHOWCASE_SAMPLE_VIDEOS,
  type ShowcaseCategory,
  type ShowcaseSampleVideo,
  STARTER_TEMPLATES,
  type StarterTemplate,
  type WorkspaceTemplateRecord,
} from '../lib/templates.ts';
import { getVisualStylePreset } from '../lib/visual-styles.ts';

interface ShowcaseGallerySectionProps {
  workspaceTemplates: WorkspaceTemplateRecord[];
  canEdit: boolean;
  busy: boolean;
  onPlaySample: (sample: ShowcaseSampleVideo) => void;
  onUseSampleAsDraft: (sample: ShowcaseSampleVideo) => void;
  onApplyStarterTemplate: (tpl: StarterTemplate) => void;
  onApplyWorkspaceTemplate: (tpl: WorkspaceTemplateRecord) => void;
  onSaveCurrentAsTemplate: (name: string) => Promise<void>;
  onDeleteWorkspaceTemplate: (templateId: string) => Promise<void>;
}

const CATEGORIES: ShowcaseCategory[] = ['All', 'Whiteboard', '2D Animated', '3D Animated'];

export function ShowcaseGallerySection({
  workspaceTemplates,
  canEdit,
  busy,
  onPlaySample,
  onUseSampleAsDraft,
  onApplyStarterTemplate,
  onApplyWorkspaceTemplate,
  onSaveCurrentAsTemplate,
  onDeleteWorkspaceTemplate,
}: ShowcaseGallerySectionProps) {
  const [category, setCategory] = useState<ShowcaseCategory>('All');
  const [showSaveTpl, setShowSaveTpl] = useState(false);
  const [tplName, setTplName] = useState('');

  const filteredSamples =
    category === 'All'
      ? SHOWCASE_SAMPLE_VIDEOS
      : SHOWCASE_SAMPLE_VIDEOS.filter((s) => s.category === category);

  return (
    <div className="space-y-8 pt-2">
      {/* Playable Sample Showcase */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-stone-100">Made with Brilliant P</h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Play live animated samples or load any example into your composer.
            </p>
          </div>
          <div className="inline-flex items-center rounded-lg border border-stone-800 bg-stone-900/60 p-1 gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  category === cat
                    ? 'bg-stone-100 text-stone-950'
                    : 'text-stone-300 hover:text-stone-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSamples.map((sample) => {
            const preset = getVisualStylePreset(sample.visualStyle);
            return (
              <article
                key={sample.id}
                className="rounded-xl border border-stone-800 bg-stone-950/70 overflow-hidden flex flex-col justify-between group"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onPlaySample(sample)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPlaySample(sample);
                    }
                  }}
                  className={`relative h-36 bg-gradient-to-br ${sample.accentBg} p-4 flex flex-col justify-between cursor-pointer`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-[11px] font-semibold uppercase tracking-wide opacity-80 ${sample.accentFg}`}>
                      {sample.category} · {sample.aspectRatio}
                    </span>
                    <span className={`text-[11px] font-mono opacity-80 ${sample.accentFg}`}>
                      {sample.durationSeconds}s
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className={`text-base font-bold leading-snug line-clamp-2 ${sample.accentFg}`}>
                      {sample.title}
                    </p>
                  </div>

                  <div className="absolute right-3 bottom-3 w-9 h-9 rounded-full bg-black/75 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </div>
                </div>

                <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <p className="text-xs text-stone-300 leading-relaxed line-clamp-2">
                      {sample.description}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {preset.shortLabel} · {sample.scenes.length} scenes
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onPlaySample(sample)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Watch
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onUseSampleAsDraft(sample)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-700 hover:border-amber-400 text-xs text-stone-200 transition-colors"
                      >
                        <Sparkles className="w-3 h-3" />
                        Use as draft
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* One-Click Starter Templates & Saved Workspace Templates */}
      <section className="rounded-xl border border-stone-800 bg-stone-900/40 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-stone-100">
              Starter templates &amp; reusable presets
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Load format-ready settings for Reels, YouTube, Lessons, or save your own workspace preset.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowSaveTpl((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-stone-700 hover:border-amber-400 text-xs text-stone-200"
            >
              <Bookmark className="w-3.5 h-3.5" />
              Save current as template
            </button>
          )}
        </div>

        {showSaveTpl && canEdit && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tplName.trim()) return;
              void onSaveCurrentAsTemplate(tplName.trim()).then(() => {
                setTplName('');
                setShowSaveTpl(false);
              });
            }}
            className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-800 bg-stone-950/70 p-3"
          >
            <input
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="e.g. Weekly Security Reel Preset"
              aria-label="Workspace template name"
              className="flex-1 min-w-[200px] bg-stone-900 border border-stone-700 rounded px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <button
              type="submit"
              disabled={busy || tplName.trim().length < 2}
              className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold disabled:opacity-50"
            >
              Save template
            </button>
          </form>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {STARTER_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              disabled={!canEdit}
              onClick={() => onApplyStarterTemplate(tpl)}
              className="text-left rounded-lg border border-stone-800 bg-stone-950/70 hover:border-purple-400/70 p-3 space-y-1 transition-colors disabled:opacity-50"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-stone-100 truncate">{tpl.label}</span>
                <span className="text-[11px] text-amber-300 shrink-0">{tpl.formatTag}</span>
              </div>
              <p className="text-[11px] text-stone-400 truncate">
                {getVisualStylePreset(tpl.visualStyle).shortLabel} · {tpl.playlistName}
              </p>
            </button>
          ))}
        </div>

        {workspaceTemplates.length > 0 && (
          <div className="pt-3 border-t border-stone-800 space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-stone-400">
              Saved workspace templates ({workspaceTemplates.length})
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {workspaceTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-lg border border-stone-800 bg-stone-950/70 p-3 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => onApplyWorkspaceTemplate(tpl)}
                    className="text-left min-w-0 flex-1 disabled:opacity-50"
                  >
                    <p className="text-xs font-semibold text-stone-100 hover:text-amber-300 truncate">
                      {tpl.name}
                    </p>
                    <p className="text-[11px] text-stone-400 truncate">
                      {tpl.engineType} · {tpl.specJson.aspectRatio ?? '16:9'} ·{' '}
                      {tpl.specJson.targetDurationSeconds ?? 60}s
                    </p>
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Delete template ${tpl.name}`}
                      onClick={() => void onDeleteWorkspaceTemplate(tpl.id)}
                      className="p-1 rounded text-stone-500 hover:text-red-300 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
