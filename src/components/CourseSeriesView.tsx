import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Palette,
  Pencil,
  Play,
  Plus,
  Scissors,
  X,
} from 'lucide-react';
import {
  AUDIENCE_LEVELS,
  buildBulkCertificatesHtml,
  buildCourseBookletHtml,
  buildFlashcardsHtml,
  buildStudentWorksheetHtml,
  buildTeacherAnswerKeyHtml,
  formatChapterTimestamp,
  parseCurriculumCsv,
  type ParsedCurriculumEpisode,
  type ProjectSpec,
  SAMPLE_CURRICULUM_CSV,
  type StoryboardScene,
  SUBJECT_TRACKS,
  type WorkspaceBrandKit,
} from '../lib/visual-styles.ts';

export interface CourseSeriesProject {
  id: string;
  title: string;
  engineType: 'topic' | 'whiteboard' | 'manim' | 'trim';
  status: string;
  durationSeconds?: number | null;
  createdAt?: string;
  specJson?: Partial<ProjectSpec>;
}

interface CourseSeriesViewProps {
  projects: CourseSeriesProject[];
  canEdit: boolean;
  brandKit?: WorkspaceBrandKit;
  onOpenBrandKit?: () => void;
  onCreateShort?: (project: CourseSeriesProject) => Promise<void> | void;
  onImportCsvEpisodes?: (episodes: ParsedCurriculumEpisode[]) => Promise<boolean>;
  onPlayProject: (project: CourseSeriesProject) => void;
  onEditProject: (project: CourseSeriesProject) => void;
  onAssignPlaylist: (project: CourseSeriesProject) => void;
  onCreateNew: () => void;
}

function downloadHtmlFile(html: string, filename: string, mime = 'text/html;charset=utf-8') {
  const blob = new Blob([html], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeSlug(name: string): string {
  return name.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 48) || 'course';
}

function collectSeriesScenes(lessons: CourseSeriesProject[]): StoryboardScene[] {
  const merged: StoryboardScene[] = [];
  for (const p of lessons) {
    const scenes = Array.isArray(p.specJson?.scenes) ? p.specJson!.scenes! : [];
    for (const sc of scenes) {
      merged.push({
        ...sc,
        chapter: sc.chapter ? `${p.title} — ${sc.chapter}` : p.title,
      });
    }
  }
  return merged;
}

function downloadCourseBooklet(courseName: string, lessons: CourseSeriesProject[]) {
  const html = buildCourseBookletHtml(
    courseName,
    lessons.map((p) => ({
      title: p.title,
      durationSeconds: p.durationSeconds ?? p.specJson?.targetDurationSeconds ?? 0,
      audienceLevel: p.specJson?.audienceLevel,
      subjectTrack: p.specJson?.subjectTrack,
      scenes: Array.isArray(p.specJson?.scenes) ? p.specJson!.scenes! : [],
    })),
  );
  downloadHtmlFile(html, `${sanitizeSlug(courseName)}_course_booklet.html`);
}

function computeRuntime(project: CourseSeriesProject): number {
  const scenes = project.specJson?.scenes;
  if (Array.isArray(scenes) && scenes.length > 0) {
    return scenes.reduce((sum, s) => sum + Math.max(2, Math.round(s.durationSeconds || 5)), 0);
  }
  return Math.max(0, Math.round(project.durationSeconds ?? project.specJson?.targetDurationSeconds ?? 0));
}

export function CourseSeriesView({
  projects,
  canEdit,
  brandKit,
  onOpenBrandKit,
  onCreateShort,
  onImportCsvEpisodes,
  onPlayProject,
  onEditProject,
  onAssignPlaylist,
  onCreateNew,
}: CourseSeriesViewProps) {
  const [selectedCourse, setSelectedCourse] = useState<string>('__all__');
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [shortBusyId, setShortBusyId] = useState<string | null>(null);

  const [certGroup, setCertGroup] = useState<{
    label: string;
    episodeCount: number;
    totalSeconds: number;
  } | null>(null);
  const [learnerName, setLearnerName] = useState('');
  const [bulkLearnerNames, setBulkLearnerNames] = useState('');
  const [certMode, setCertMode] = useState<'single' | 'bulk'>('single');
  const [instructorName, setInstructorName] = useState('');
  const [completionDate, setCompletionDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );

  const parsedCsvEpisodes = useMemo(() => parseCurriculumCsv(csvText), [csvText]);
  const brandName = brandKit?.brandName?.trim() || 'Brilliant P';

  useEffect(() => {
    if (!showCsvModal && !certGroup) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (certGroup) {
        e.preventDefault();
        setCertGroup(null);
      } else if (showCsvModal && !csvImporting) {
        e.preventDefault();
        setShowCsvModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCsvModal, certGroup, csvImporting]);

  const groups = useMemo(() => {
    const map = new Map<string, CourseSeriesProject[]>();
    const unassigned: CourseSeriesProject[] = [];
    for (const p of projects) {
      const name = p.specJson?.playlistName?.trim() ?? '';
      if (!name) {
        unassigned.push(p);
        continue;
      }
      const list = map.get(name) ?? [];
      list.push(p);
      map.set(name, list);
    }
    const named = Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, items]) => ({
        key: name,
        label: name,
        isUnassigned: false,
        items: [...items].sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '')),
        totalSeconds: items.reduce((s, p) => s + computeRuntime(p), 0),
        totalScenes: items.reduce(
          (s, p) => s + (Array.isArray(p.specJson?.scenes) ? p.specJson!.scenes!.length : 0),
          0,
        ),
        totalQuizzes: items.reduce(
          (s, p) =>
            s +
            (Array.isArray(p.specJson?.scenes)
              ? p.specJson!.scenes!.filter(
                  (sc) => sc.layout === 'quiz_card' || (sc.quizOptions?.length ?? 0) > 0,
                ).length
              : 0),
          0,
        ),
      }));

    if (unassigned.length > 0) {
      named.push({
        key: '__unassigned__',
        label: 'Unassigned Episodes',
        isUnassigned: true,
        items: unassigned,
        totalSeconds: unassigned.reduce((s, p) => s + computeRuntime(p), 0),
        totalScenes: unassigned.reduce(
          (s, p) => s + (Array.isArray(p.specJson?.scenes) ? p.specJson!.scenes!.length : 0),
          0,
        ),
        totalQuizzes: unassigned.reduce(
          (s, p) =>
            s +
            (Array.isArray(p.specJson?.scenes)
              ? p.specJson!.scenes!.filter(
                  (sc) => sc.layout === 'quiz_card' || (sc.quizOptions?.length ?? 0) > 0,
                ).length
              : 0),
          0,
        ),
      });
    }
    return named;
  }, [projects]);

  const visibleGroups =
    selectedCourse === '__all__' ? groups : groups.filter((g) => g.key === selectedCourse);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-stone-100 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-400" />
            Course Series Planner
          </h2>
          <p className="text-xs sm:text-sm text-stone-400 mt-1">
            Organize multi-episode lessons, import full courses from CSV, customize workspace branding, and export worksheets, answer keys, and completion certificates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenBrandKit && (
            <button
              type="button"
              onClick={onOpenBrandKit}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-700 hover:border-amber-400 bg-stone-900 text-amber-200 text-xs font-medium"
            >
              <Palette className="w-3.5 h-3.5" />
              Brand Kit
            </button>
          )}
          {canEdit && onImportCsvEpisodes && (
            <button
              type="button"
              onClick={() => setShowCsvModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/40 hover:border-emerald-400 bg-emerald-500/10 text-emerald-200 text-xs font-medium"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Import CSV Course
            </button>
          )}
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            New Episode
          </button>
        </div>
      </div>

      {groups.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCourse('__all__')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              selectedCourse === '__all__'
                ? 'bg-purple-600/20 border-purple-400 text-purple-100'
                : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-100'
            }`}
          >
            All Series ({projects.length})
          </button>
          {groups.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setSelectedCourse(g.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                selectedCourse === g.key
                  ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                  : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-100'
              }`}
            >
              {g.label} ({g.items.length})
            </button>
          ))}
        </div>
      )}

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-stone-800 bg-stone-900/50 p-10 text-center space-y-3">
          <FolderOpen className="w-10 h-10 text-stone-600 mx-auto" />
          <p className="text-sm font-medium text-stone-200">No episodes yet</p>
          <p className="text-xs text-stone-400 max-w-md mx-auto">
            Create your first explainer video or import a curriculum CSV to spin up a complete multi-episode course series.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleGroups.map((group) => (
            <div
              key={group.key}
              className="rounded-2xl border border-stone-800 bg-stone-900/60 overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3 bg-stone-900/90">
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-stone-100">
                    {group.label}
                  </h3>
                  <p className="text-[11px] text-stone-400 mt-0.5 font-mono">
                    {group.items.length} episode{group.items.length === 1 ? '' : 's'}
                    {' · '}
                    {formatChapterTimestamp(group.totalSeconds)} total
                    {' · '}
                    {group.totalScenes} scenes
                    {group.totalQuizzes > 0 ? ` · ${group.totalQuizzes} quiz checks` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const merged = collectSeriesScenes(group.items);
                      const first = group.items[0];
                      downloadHtmlFile(
                        buildStudentWorksheetHtml(group.label, merged, {
                          audienceLevel: first?.specJson?.audienceLevel,
                          subjectTrack: first?.specJson?.subjectTrack,
                          brandName,
                          primaryColor: brandKit?.primaryColor,
                          accentColor: brandKit?.accentColor,
                        }),
                        `${sanitizeSlug(group.label)}_student_worksheet.html`,
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-purple-200 border border-stone-700 text-[11px] font-medium"
                  >
                    <Download className="w-3 h-3" />
                    Student Worksheet
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const merged = collectSeriesScenes(group.items);
                      const first = group.items[0];
                      downloadHtmlFile(
                        buildTeacherAnswerKeyHtml(group.label, merged, {
                          audienceLevel: first?.specJson?.audienceLevel,
                          subjectTrack: first?.specJson?.subjectTrack,
                          brandName,
                          primaryColor: brandKit?.primaryColor,
                          accentColor: brandKit?.accentColor,
                        }),
                        `${sanitizeSlug(group.label)}_teacher_key.html`,
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-emerald-200 border border-stone-700 text-[11px] font-medium"
                  >
                    <Download className="w-3 h-3" />
                    Teacher Key
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const merged = collectSeriesScenes(group.items);
                      downloadHtmlFile(
                        buildFlashcardsHtml(group.label, merged, {
                          brandName,
                          primaryColor: brandKit?.primaryColor,
                          accentColor: brandKit?.accentColor,
                        }),
                        `${sanitizeSlug(group.label)}_flashcards.html`,
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-amber-200 border border-stone-700 text-[11px] font-medium"
                  >
                    <Download className="w-3 h-3" />
                    Flashcards
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCertGroup({
                        label: group.label,
                        episodeCount: group.items.length,
                        totalSeconds: group.totalSeconds,
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-sky-200 border border-stone-700 text-[11px] font-medium"
                  >
                    <Award className="w-3 h-3" />
                    Certificate
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadCourseBooklet(group.label, group.items)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Course Booklet
                  </button>
                </div>
              </div>

              <div className="divide-y divide-stone-800/80">
                {group.items.map((project, idx) => {
                  const runtime = computeRuntime(project);
                  const audLabel = AUDIENCE_LEVELS.find(
                    (a) => a.code === project.specJson?.audienceLevel,
                  )?.label;
                  const subjLabel = SUBJECT_TRACKS.find(
                    (s) => s.code === project.specJson?.subjectTrack,
                  )?.label;
                  const sceneCount = Array.isArray(project.specJson?.scenes)
                    ? project.specJson!.scenes!.length
                    : 0;
                  return (
                    <div
                      key={project.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-stone-800/30 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <span className="w-9 h-9 rounded-lg bg-purple-500/15 border border-purple-500/30 flex items-center justify-center font-mono text-xs font-bold text-purple-200 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-stone-100 truncate">
                            {project.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-400 mt-0.5">
                            <span className="font-mono">{formatChapterTimestamp(runtime)}</span>
                            <span>· {sceneCount} scenes</span>
                            {audLabel && (
                              <span className="px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-200 border border-sky-500/25">
                                {audLabel}
                              </span>
                            )}
                            {subjLabel && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-500/25">
                                {subjLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onPlayProject(project)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          Watch
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditProject(project)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-stone-700 hover:border-amber-400 text-stone-200 text-xs"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        {canEdit && onCreateShort && (
                          <button
                            type="button"
                            disabled={shortBusyId === project.id}
                            onClick={() => {
                              setShortBusyId(project.id);
                              void Promise.resolve(onCreateShort(project)).finally(() =>
                                setShortBusyId(null),
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-500/40 hover:border-rose-400 text-rose-200 text-[11px] disabled:opacity-50"
                          >
                            <Scissors className="w-3 h-3" />
                            {shortBusyId === project.id ? 'Creating…' : '60s Short'}
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onAssignPlaylist(project)}
                            className="px-2.5 py-1.5 rounded-md border border-stone-700 hover:border-purple-400 text-[11px] text-purple-200"
                          >
                            {group.isUnassigned ? 'Assign series' : 'Move'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bulk CSV Curriculum Import Modal */}
      {showCsvModal && onImportCsvEpisodes && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Import CSV Course Curriculum"
        >
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-stone-700 bg-stone-950 text-stone-100 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-semibold">Import CSV Curriculum → Course Series</h3>
                  <p className="text-[11px] text-stone-400">
                    Columns: course, episode, chapter, scene_header, narration, visual_prompt, duration, layout, audience, subject, formula_or_code, quiz_options (|), quiz_answer
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                aria-label="Close CSV import"
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadHtmlFile(
                        SAMPLE_CURRICULUM_CSV,
                        'brilliant_p_sample_curriculum.csv',
                        'text/csv;charset=utf-8',
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-700 hover:border-amber-400 text-xs text-amber-200"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Sample CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => setCsvText(SAMPLE_CURRICULUM_CSV)}
                    className="px-3 py-1.5 rounded-lg border border-stone-700 hover:border-emerald-400 text-xs text-emerald-200"
                  >
                    Load Sample
                  </button>
                </div>
                <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-xs text-stone-100">
                  Choose .csv file
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      if (file.size > 1_000_000) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') setCsvText(reader.result);
                      };
                      reader.readAsText(file);
                    }}
                  />
                </label>
              </div>

              <textarea
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="Paste your curriculum CSV rows here (with header row)…"
                className="w-full bg-stone-900 border border-stone-700 rounded-xl p-3 text-xs font-mono text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />

              {parsedCsvEpisodes.length > 0 && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 space-y-2">
                  <p className="text-xs font-semibold text-emerald-200">
                    Preview: {parsedCsvEpisodes.length} episode
                    {parsedCsvEpisodes.length === 1 ? '' : 's'} ready to create
                  </p>
                  <ul className="divide-y divide-stone-800/80 text-xs max-h-40 overflow-y-auto">
                    {parsedCsvEpisodes.map((ep, i) => {
                      const secs = ep.scenes.reduce((s, sc) => s + sc.durationSeconds, 0);
                      return (
                        <li key={`${ep.courseName}-${ep.episodeTitle}-${i}`} className="py-1.5 flex items-center justify-between gap-2">
                          <span className="truncate text-stone-200">
                            <strong className="text-amber-200">{ep.courseName}</strong> · {ep.episodeTitle}
                          </span>
                          <span className="font-mono text-[11px] text-stone-400 shrink-0">
                            {ep.scenes.length} scenes · {formatChapterTimestamp(secs)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {csvError && (
                <p role="alert" className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded-lg px-3 py-2">
                  {csvError}
                </p>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-stone-800 flex items-center justify-end gap-2 bg-stone-950">
              <button
                type="button"
                onClick={() => {
                  setCsvError(null);
                  setShowCsvModal(false);
                }}
                className="px-3.5 py-1.5 rounded-lg border border-stone-700 text-xs text-stone-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={parsedCsvEpisodes.length === 0 || csvImporting}
                onClick={() => {
                  setCsvError(null);
                  setCsvImporting(true);
                  void onImportCsvEpisodes(parsedCsvEpisodes)
                    .then((ok) => {
                      if (ok) {
                        setShowCsvModal(false);
                        setCsvText('');
                      } else {
                        setCsvError('Some or all episodes failed to import. Your CSV is kept above — fix and retry.');
                      }
                    })
                    .catch(() => {
                      setCsvError('CSV import failed. Your CSV is kept above — please try again.');
                    })
                    .finally(() => setCsvImporting(false));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-semibold disabled:opacity-40"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                {csvImporting
                  ? 'Creating Episodes…'
                  : `Create ${parsedCsvEpisodes.length} Episode${parsedCsvEpisodes.length === 1 ? '' : 's'}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Course Completion Certificate Modal */}
      {certGroup && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Download Course Completion Certificate"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-700 bg-stone-950 text-stone-100 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-semibold">Course Completion Certificate</h3>
              </div>
              <button
                type="button"
                onClick={() => setCertGroup(null)}
                aria-label="Close certificate dialog"
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-stone-400">
                Course: <strong className="text-stone-100">{certGroup.label}</strong> ({certGroup.episodeCount} episodes · {formatChapterTimestamp(certGroup.totalSeconds)})
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCertMode('single')}
                  className={`px-3 py-1 rounded-md text-xs font-medium border ${
                    certMode === 'single'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                      : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-100'
                  }`}
                >
                  Single Student
                </button>
                <button
                  type="button"
                  onClick={() => setCertMode('bulk')}
                  className={`px-3 py-1 rounded-md text-xs font-medium border ${
                    certMode === 'bulk'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                      : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-100'
                  }`}
                >
                  Bulk Class Roster
                </button>
              </div>
              {certMode === 'single' ? (
                <label className="block text-xs text-stone-300">
                  <span className="text-[11px] uppercase tracking-wider text-stone-400">
                    Learner / Student Name
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={learnerName}
                    onChange={(e) => setLearnerName(e.target.value)}
                    placeholder="Enter student name"
                    className="mt-1 w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                  />
                </label>
              ) : (
                <label className="block text-xs text-stone-300">
                  <span className="text-[11px] uppercase tracking-wider text-stone-400">
                    Student Names (one per line, max 100)
                  </span>
                  <textarea
                    rows={4}
                    value={bulkLearnerNames}
                    onChange={(e) => setBulkLearnerNames(e.target.value)}
                    placeholder={'Aarav Sharma\nSimran Kaur\nRohan Verma'}
                    className="mt-1 w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                  />
                </label>
              )}
              <label className="block text-xs text-stone-300">
                <span className="text-[11px] uppercase tracking-wider text-stone-400">
                  Instructor / Signatory
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={instructorName}
                  onChange={(e) => setInstructorName(e.target.value)}
                  placeholder={`${brandName} Instructor`}
                  className="mt-1 w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
              </label>
              <label className="block text-xs text-stone-300">
                <span className="text-[11px] uppercase tracking-wider text-stone-400">
                  Completion Date
                </span>
                <input
                  type="date"
                  value={completionDate}
                  onChange={(e) => setCompletionDate(e.target.value)}
                  className="mt-1 w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-400"
                />
              </label>
            </div>
            <div className="px-5 py-3.5 border-t border-stone-800 flex items-center justify-end gap-2 bg-stone-950">
              <button
                type="button"
                onClick={() => setCertGroup(null)}
                className="px-3.5 py-1.5 rounded-lg border border-stone-700 text-xs text-stone-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  certMode === 'bulk' &&
                  bulkLearnerNames
                    .split(/\r?\n/)
                    .map((s) => s.trim())
                    .filter(Boolean).length === 0
                }
                onClick={() => {
                  const names =
                    certMode === 'bulk'
                      ? bulkLearnerNames
                          .split(/\r?\n/)
                          .map((s) => s.trim())
                          .filter(Boolean)
                      : [learnerName.trim() || 'Student Name'];
                  if (names.length === 0) return;
                  const html = buildBulkCertificatesHtml({
                    learnerNames: names,
                    courseName: certGroup.label,
                    instructorName: instructorName.trim() || undefined,
                    completionDate,
                    episodeCount: certGroup.episodeCount,
                    totalRuntimeLabel: formatChapterTimestamp(certGroup.totalSeconds),
                    brandName,
                    primaryColor: brandKit?.primaryColor,
                    accentColor: brandKit?.accentColor,
                  });
                  const suffix =
                    names.length > 1
                      ? `class_${names.length}`
                      : sanitizeSlug(names[0] || 'student');
                  downloadHtmlFile(
                    html,
                    `${sanitizeSlug(certGroup.label)}_certificate_${suffix}.html`,
                  );
                  setCertGroup(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-stone-950 text-xs font-semibold disabled:opacity-40"
              >
                <Award className="w-3.5 h-3.5" />
                {certMode === 'bulk' ? 'Download Class PDF Pack' : 'Download Certificate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
