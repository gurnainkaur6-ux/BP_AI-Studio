import {
  BellRing,
  CheckCircle2,
  Cpu,
  Gamepad2,
  Layers,
  Lock,
  MapPin,
  MessageSquare,
  Monitor,
  Shield,
  Smartphone,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  type AspectRatioCode,
  getVoiceLanguageLabel,
  type VisualStylePreset,
  type VoiceLanguageCode,
} from '../lib/visual-styles.ts';

interface StylePreviewCardProps {
  stylePreset: VisualStylePreset;
  voiceLanguage: VoiceLanguageCode;
  aspectRatio: AspectRatioCode;
  onApplySample: () => void;
}

export function StylePreviewCard({
  stylePreset,
  voiceLanguage,
  aspectRatio,
  onApplySample,
}: StylePreviewCardProps) {
  const headers = stylePreset.keywordHeaders;

  const renderCanvas = () => {
    switch (stylePreset.id) {
      case 'sketch-whiteboard':
        return (
          <div className="bg-[#f6efe2] text-stone-900 rounded-md p-4 border border-stone-300 shadow-inner">
            <div className="grid grid-cols-2 gap-3">
              {headers.slice(0, 4).map((header, idx) => (
                <div
                  key={header}
                  className="rounded border border-dashed border-stone-500/60 bg-[#fcf8f0] px-2.5 py-2"
                >
                  <p className="text-[11px] font-black tracking-wide uppercase underline decoration-2 decoration-stone-900 underline-offset-2">
                    {header}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5 text-stone-700">
                    {idx === 0 && <Smartphone className="w-3.5 h-3.5" />}
                    {idx === 1 && <Users className="w-3.5 h-3.5" />}
                    {idx === 2 && <Lock className="w-3.5 h-3.5" />}
                    {idx === 3 && <Shield className="w-3.5 h-3.5" />}
                    <span className="h-1 flex-1 rounded-full bg-stone-400/70" />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[10px] text-stone-600 font-medium">
              <span>Cream paper · Bold ink strokes</span>
              <span className="text-emerald-700 font-semibold">No watermark</span>
            </div>
          </div>
        );

      case 'neon-chalkboard':
        return (
          <div className="bg-[#070b14] text-cyan-200 rounded-md p-4 border border-cyan-500/40">
            <div className="grid grid-cols-2 gap-2.5">
              {headers.slice(0, 4).map((header, i) => (
                <div
                  key={header}
                  className={`rounded border px-2.5 py-2 text-center text-[11px] font-semibold tracking-wider ${
                    i % 2 === 0
                      ? 'border-cyan-400/70 text-cyan-200'
                      : 'border-amber-400/70 text-amber-200'
                  }`}
                >
                  {header}
                </div>
              ))}
            </div>
          </div>
        );

      case 'comic-novel':
        return (
          <div className="bg-amber-300 text-stone-950 rounded-md p-3 border-2 border-stone-950">
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white border-2 border-stone-950 p-2">
                <p className="text-[10px] font-black">{headers[0] ?? 'TRAP LINK!'}</p>
                <p className="text-[9px] mt-1 bg-stone-100 rounded-full px-1.5 py-0.5 inline-block border border-stone-900">
                  “Click fast!”
                </p>
              </div>
              <div className="bg-red-500 text-white border-2 border-stone-950 p-2 flex flex-col justify-between">
                <p className="text-xs font-black italic">{headers[1] ?? 'ALERT!'}</p>
                <Shield className="w-4 h-4 self-end" />
              </div>
              <div className="col-span-2 bg-sky-200 border-2 border-stone-950 px-2.5 py-1.5 flex items-center justify-between">
                <span className="text-[10px] font-black">{headers[2] ?? '2FA SHIELD'}</span>
                <span className="text-[10px] font-black text-emerald-900">
                  {headers[3] ?? 'BLOCKED!'}
                </span>
              </div>
            </div>
          </div>
        );

      case 'pixel-art':
        return (
          <div className="bg-indigo-950 text-emerald-300 rounded-md p-4 border-2 border-emerald-400/70 font-mono">
            <div className="flex items-center justify-between text-[10px] mb-2">
              <span className="inline-flex items-center gap-1">
                <Gamepad2 className="w-3.5 h-3.5" />
                HP 100/100
              </span>
              <span className="text-amber-300">{headers[3] ?? 'LEVEL UP!'}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-[10px]">
              {headers.slice(0, 3).map((h) => (
                <div
                  key={h}
                  className="border border-emerald-400/50 bg-indigo-900/70 px-1.5 py-2 text-center"
                >
                  {h}
                </div>
              ))}
            </div>
          </div>
        );

      case 'kinetic-typography':
        return (
          <div className="bg-stone-950 rounded-md p-4 border border-amber-400/40 text-center space-y-1">
            <p className="text-lg font-black tracking-tight text-amber-400 uppercase leading-none">
              {headers[0] ?? '2FA ON KARO'}
            </p>
            <p className="text-base font-extrabold tracking-tight text-stone-100 uppercase leading-none">
              {headers[1] ?? 'LOCATION OFF'}
            </p>
            <p className="text-xs font-semibold tracking-[0.2em] text-stone-400 uppercase pt-1">
              {headers[2] ?? 'AUDIT TAGS'} · {headers[3] ?? 'STAY PRIVATE'}
            </p>
          </div>
        );

      case 'screenlife-pov':
        return (
          <div className="bg-stone-900 rounded-md p-3 border border-stone-700 space-y-2">
            <div className="flex items-center justify-between text-[10px] text-stone-400 px-1">
              <span>9:41</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <BellRing className="w-3 h-3" /> 2 Alerts
              </span>
            </div>
            <div className="rounded bg-stone-950 border border-stone-700 px-2.5 py-1.5 text-xs flex items-center gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate text-stone-200">{headers[0]} · Photo tagged live</span>
            </div>
            <div className="rounded bg-red-950/60 border border-red-500/50 px-2.5 py-1.5 text-xs flex items-center justify-between">
              <span className="text-red-200">{headers[1] ?? 'LOGIN ALERT'}</span>
              <span className="text-[10px] font-semibold text-emerald-300">
                {headers[3] ?? 'LOCKED'}
              </span>
            </div>
          </div>
        );

      case 'paper-cutout':
        return (
          <div className="bg-[#e8dcc8] text-stone-900 rounded-md p-4 border border-stone-400">
            <div className="flex flex-wrap gap-2">
              {headers.slice(0, 4).map((h, i) => (
                <span
                  key={h}
                  className={`px-2.5 py-1 text-[11px] font-bold border border-stone-700/40 shadow-sm ${
                    i % 2 === 0 ? 'bg-[#fdf8ef] -rotate-1' : 'bg-amber-200 rotate-1'
                  }`}
                >
                  {h}
                </span>
              ))}
            </div>
          </div>
        );

      case 'flat-vector':
        return (
          <div className="bg-slate-900 rounded-md p-4 border border-sky-500/30 flex items-center justify-around gap-2">
            <div className="flex flex-col items-center gap-1 text-sky-300">
              <Smartphone className="w-5 h-5" />
              <span className="text-[10px]">{headers[0]}</span>
            </div>
            <div className="flex flex-col items-center gap-1 text-amber-300">
              <MapPin className="w-5 h-5" />
              <span className="text-[10px]">{headers[1]}</span>
            </div>
            <div className="flex flex-col items-center gap-1 text-emerald-300">
              <Lock className="w-5 h-5" />
              <span className="text-[10px]">{headers[2]}</span>
            </div>
          </div>
        );

      case 'data-infographic':
        return (
          <div className="bg-slate-950 rounded-md p-4 border border-slate-700">
            <div className="flex items-center justify-between gap-1 text-[10px]">
              {headers.slice(0, 4).map((h, idx) => (
                <div key={h} className="flex items-center gap-1 min-w-0">
                  <span className="rounded bg-slate-800 border border-amber-400/40 px-2 py-1 text-stone-100 truncate">
                    {h}
                  </span>
                  {idx < 3 && <span className="text-amber-400">→</span>}
                </div>
              ))}
            </div>
            <div className="mt-3 h-1.5 w-full rounded bg-slate-800 overflow-hidden flex">
              <span className="h-full w-1/4 bg-amber-400" />
              <span className="h-full w-1/4 bg-sky-400" />
              <span className="h-full w-2/4 bg-emerald-400" />
            </div>
          </div>
        );

      case 'screencast-ui':
        return (
          <div className="bg-stone-900 rounded-md p-3 border border-stone-700 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] text-stone-400">
              <Monitor className="w-3.5 h-3.5" />
              <span>Settings → Privacy & Security</span>
            </div>
            <div className="rounded bg-stone-950 border border-stone-800 px-3 py-2 flex items-center justify-between text-xs">
              <span className="text-stone-200">{headers[2] ?? 'ENABLE 2FA'}</span>
              <span className="inline-flex items-center gap-1 text-emerald-400 text-[10px] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> ON
              </span>
            </div>
          </div>
        );

      case 'isometric-25d':
        return (
          <div className="bg-slate-900 rounded-md p-4 border border-teal-500/30 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-teal-200 text-xs">
              <Cpu className="w-4 h-4" />
              <span>{headers[1] ?? 'CLOUD NODES'}</span>
            </div>
            <Layers className="w-5 h-5 text-amber-300" />
            <div className="flex items-center gap-1.5 text-emerald-300 text-xs">
              <Shield className="w-4 h-4" />
              <span>{headers[3] ?? 'ENCRYPTED'}</span>
            </div>
          </div>
        );

      case 'ai-avatar':
      case 'talking-head-broll':
        return (
          <div className="bg-stone-900 rounded-md p-3 border border-stone-700 grid grid-cols-12 gap-3 items-center">
            <div className="col-span-4 rounded bg-stone-800 h-16 flex flex-col items-center justify-center text-amber-300">
              <UserCheck className="w-5 h-5" />
              <span className="text-[10px] mt-1 text-stone-300">Presenter</span>
            </div>
            <div className="col-span-8 space-y-1">
              {headers.slice(0, 3).map((h) => (
                <p key={h} className="text-[11px] text-stone-200 border-l-2 border-amber-400 pl-2">
                  {h}
                </p>
              ))}
            </div>
          </div>
        );

      default:
        return (
          <div className="bg-stone-900 rounded-md p-4 border border-stone-700">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-medium mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{stylePreset.shortLabel}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {headers.slice(0, 4).map((h) => (
                <span
                  key={h}
                  className="rounded border border-stone-700 bg-stone-950 px-2 py-1 text-[10px] text-stone-200"
                >
                  {h}
                </span>
              ))}
            </div>
          </div>
        );
    }
  };

  return (
    <div className="rounded-md border border-stone-800 bg-stone-950/80 p-3.5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-stone-100">{stylePreset.label}</p>
          <p className="text-[11px] text-stone-400 mt-0.5">{stylePreset.bestFor}</p>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-stone-300 shrink-0">
          <span>{aspectRatio}</span>
          <span>·</span>
          <span>{getVoiceLanguageLabel(voiceLanguage)} VO</span>
        </div>
      </div>

      {renderCanvas()}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-stone-400 flex-1 min-w-[180px] leading-snug">
          {stylePreset.description}
        </p>
        <button
          type="button"
          onClick={onApplySample}
          className="px-2.5 py-1 rounded border border-amber-500/40 hover:bg-amber-500/15 text-[11px] font-medium text-amber-200 shrink-0 transition-colors"
        >
          Use sample brief
        </button>
      </div>
    </div>
  );
}
