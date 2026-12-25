import React from 'react';
import { ArrowRight } from 'lucide-react';

const PIPELINE_STEPS = [
  {
    number: '01',
    title: 'The app reports the hovered region',
    detail:
      'When you move the mouse over a border, text field, or link, Windows sends a hit-test event (WM_NCHITTEST / WM_SETCURSOR), or on the web the CSS cursor property.',
  },
  {
    number: '02',
    title: 'Windows checks your active scheme',
    detail:
      'The OS looks up the matching slot inside HKCU\\Control Panel\\Cursors (for example Arrow, IBeam, SizeWE, Wait, or Hand).',
  },
  {
    number: '03',
    title: 'Reads the .cur / .ani file and Hotspot',
    detail:
      'Windows loads the static image (.cur) or animated frame sequence (.ani) and aligns its exact click coordinate (Hotspot x, y) with your pointer.',
  },
  {
    number: '04',
    title: 'Renders on the hardware cursor plane',
    detail:
      'The pointer draws on a dedicated system layer across File Explorer, Discord, and browsers with zero lag and no background app required.',
  },
];

const ZIP_CONTENTS = [
  {
    file: '01-Normal-Select.cur … 12-Link-Select.cur',
    type: 'Cursor binary',
    purpose: 'All 12 static (.cur) or animated (.ani) pointer files with scaled hotspots baked in.',
  },
  {
    file: 'Install.bat + Install.ps1',
    type: 'One-click installer',
    purpose: 'Copies cursors to %LOCALAPPDATA% (no admin prompt), registers the scheme, and applies live via Win32 SystemParametersInfo.',
  },
  {
    file: 'Uninstall.bat + Uninstall.ps1',
    type: 'One-click restore',
    purpose: 'Restores the default Windows aero cursors immediately and deletes your pack folder.',
  },
  {
    file: 'Install.inf',
    type: 'Manual installer',
    purpose: 'Classic right-click Windows scheme definition using the 17-slot HKCU registry order.',
  },
  {
    file: 'README.txt',
    type: 'Quick guide',
    purpose: 'Plain-text instructions with your pack name, export resolution, and animated state list.',
  },
  {
    file: 'cursorlab-backup.json',
    type: 'Editable backup',
    purpose: 'Full serialized snapshot of your sprites, hotspots, and .ani frames so you can re-import anytime.',
  },
];

const TECH_OPTIONS = [
  {
    approach: 'Native Windows (.cur / .ani + scripts)',
    idealFor: 'Daily use across your entire PC (Explorer, Discord, Chrome)',
    tech: 'CursorLab .ZIP (Install.bat / Uninstall.bat / Install.inf)',
    needsCode: 'No — files & native install',
    verdict: 'Recommended',
  },
  {
    approach: 'Video editing (Post-production)',
    idealFor: 'Ultra-smooth Reels / TikTok edits with zoom and bounce',
    tech: 'After Effects, DaVinci Resolve, or Remotion overlays',
    needsCode: 'Optional',
    verdict: 'Best for video',
  },
  {
    approach: 'Interactive web demo (this app)',
    idealFor: 'Previewing and calibrating cursors before installing',
    tech: 'React + TypeScript + CSS cursor: none + translate3d',
    needsCode: 'Yes (HTML/CSS/JS)',
    verdict: 'Browser only',
  },
  {
    approach: 'Desktop overlay app',
    idealFor: 'Effects Windows cannot do natively (trails, live scaling)',
    tech: 'Tauri / Electron or C++ / Python using SetSystemCursor',
    needsCode: 'Yes (advanced)',
    verdict: 'Special cases',
  },
];

interface TechGuideSectionProps {
  embedded?: boolean;
  onOpenExport?: () => void;
}

export const TechGuideSection: React.FC<TechGuideSectionProps> = ({
  embedded = false,
  onOpenExport,
}) => {
  return (
    <section
      id="tecnologia"
      className={embedded ? 'studio-panel-enter py-1' : 'scroll-mt-20 border-t border-[#E8E1E5] py-16'}
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-[#D6336C]">
            Architecture & reference
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-balance text-[#161115] sm:text-3xl">
            How Windows cursor interactions actually work
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
            You do <strong className="font-semibold text-[#161115]">not</strong> need
            custom code to run these cursors on your PC. Windows already detects when you
            hover over a window border, text field, or link — you simply supply the 12{' '}
            <span className="font-mono text-[#161115]">.cur</span> /{' '}
            <span className="font-mono text-[#161115]">.ani</span> binaries with accurate{' '}
            <strong className="font-semibold text-[#161115]">hotspots</strong> and apply
            them with our installer scripts.
          </p>
        </div>

        {onOpenExport && (
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg bg-[#D6336C] px-4 py-2 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-[#BE185D] sm:self-auto"
          >
            Go to Export & Install
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* 4-step pipeline + Reference video side by side */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
          {PIPELINE_STEPS.map((step) => (
            <div
              key={step.number}
              className="flex flex-col justify-between rounded-2xl border border-[#E8E1E5] bg-white p-5"
            >
              <div>
                <span className="font-mono text-xs font-medium tabular-nums text-[#D6336C]">
                  {step.number}
                </span>
                <h2 className="mt-2 text-sm font-semibold text-[#161115]">
                  {step.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                  {step.detail}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Reference video for direct comparison */}
        <div className="flex flex-col items-center rounded-2xl border border-[#E8E1E5] bg-white p-5 lg:col-span-4">
          <div className="w-full">
            <h2 className="text-xs font-semibold text-[#161115]">Reference clip</h2>
            <p className="mt-0.5 text-[11px] text-[#6B7280]">
              Compare each cursor transition against the live desktop playground.
            </p>
          </div>
          <div className="mt-3 w-[212px] overflow-hidden rounded-xl border border-[#E8E1E5] bg-[#161321]">
            <video
              src="/assets/aistudio/snapgram.io_aouq326zv17c_5481b059.mp4"
              controls
              playsInline
              muted
              loop
              preload="metadata"
              className="aspect-[9/16] w-full object-cover"
              aria-label="Reference video showing custom cursor state transitions on Windows"
            />
          </div>
        </div>
      </div>

      {/* What's inside the exported .ZIP */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-[#E8E1E5] bg-white">
        <div className="border-b border-[#F1ECEF] px-5 py-4">
          <h2 className="text-sm font-semibold text-[#161115]">
            What is included inside your exported .ZIP pack?
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Everything is generated directly in your browser using zero-dependency binary
            encoders — no files are uploaded to any server.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#F1ECEF] bg-[#F8F9FB] text-[#6B7280]">
                <th className="px-5 py-3 font-medium">File(s)</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECEF] text-[#374151]">
              {ZIP_CONTENTS.map((item) => (
                <tr key={item.file} className="align-top">
                  <td className="px-5 py-3 font-mono text-[11.5px] font-medium whitespace-nowrap text-[#161115]">
                    {item.file}
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap text-[#6B7280]">{item.type}</td>
                  <td className="px-5 py-3 leading-relaxed text-[#4B5563]">
                    {item.purpose}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Technology comparison table */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-[#E8E1E5] bg-white">
        <div className="border-b border-[#F1ECEF] px-5 py-4">
          <h2 className="text-sm font-semibold text-[#161115]">
            Which approach fits your goal best?
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#F1ECEF] bg-[#F8F9FB] text-[#6B7280]">
                <th className="px-5 py-3 font-medium">Approach</th>
                <th className="px-5 py-3 font-medium">Best for</th>
                <th className="px-5 py-3 font-medium">Tools / Stack</th>
                <th className="px-5 py-3 font-medium">Needs code?</th>
                <th className="px-5 py-3 font-medium">Verdict</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECEF] text-[#374151]">
              {TECH_OPTIONS.map((row) => (
                <tr key={row.approach} className="align-top">
                  <td className="px-5 py-3.5 font-semibold text-[#161115]">
                    {row.approach}
                  </td>
                  <td className="px-5 py-3.5">{row.idealFor}</td>
                  <td className="px-5 py-3.5 text-[#4B5563]">{row.tech}</td>
                  <td className="px-5 py-3.5">{row.needsCode}</td>
                  <td className="px-5 py-3.5 font-medium whitespace-nowrap text-[#D6336C]">
                    {row.verdict}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Practical best practices + docs reference */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E8E1E5] bg-white p-4">
          <h3 className="text-xs font-semibold text-[#161115]">
            1. Start from crisp artwork
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
            Use transparent PNG or SVG sources at{' '}
            <span className="font-mono">256×256 px</span> or larger and export at{' '}
            <span className="font-mono">64 px</span>–<span className="font-mono">128 px</span>{' '}
            for sharp edges on 1080p and 4K displays.
          </p>
        </div>
        <div className="rounded-xl border border-[#E8E1E5] bg-white p-4">
          <h3 className="text-xs font-semibold text-[#161115]">
            2. Verify each state hotspot
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
            Place the hotspot at the arrow tip for Normal Select, the reticle center for
            Precision, the stem midpoint for Text, and the nib tip for Handwriting.
          </p>
        </div>
        <div className="rounded-xl border border-[#E8E1E5] bg-white p-4">
          <h3 className="text-xs font-semibold text-[#161115]">
            3. Scale up for recordings
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
            For crisp vertical video (9:16), raise pointer size in{' '}
            <em>Settings → Accessibility → Mouse pointer and touch</em> or export at a
            higher resolution.
          </p>
        </div>
      </div>

      <p className="mt-6 text-xs text-[#6B7280]">
        Full technical reference, Win32 slot tables, binary format specs, and offline
        setup guides are also available in the project&apos;s{' '}
        <span className="font-mono text-[#161115]">docs/</span> folder.
      </p>
    </section>
  );
};
