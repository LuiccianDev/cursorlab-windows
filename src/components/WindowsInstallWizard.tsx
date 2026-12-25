import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  MonitorCheck,
  RotateCcw,
  Terminal,
} from 'lucide-react';

type InstallMethod = 'one-click' | 'manual';

interface WizardStep {
  id: string;
  title: string;
  detail: string;
  copyValue?: string;
  copyLabel?: string;
  tip?: string;
}

interface TroubleshootingItem {
  id: string;
  question: string;
  answer: string;
  command?: string;
  commandLabel?: string;
}

interface WindowsInstallWizardProps {
  packName: string;
}

const TROUBLESHOOTING_ITEMS: TroubleshootingItem[] = [
  {
    id: 'smartscreen',
    question: 'Windows SmartScreen says "Windows protected your PC"',
    answer:
      'Because Install.bat is generated locally in your browser and is not code-signed, Windows SmartScreen displays a standard caution prompt on first run. Click "More info" and then "Run anyway". You can inspect every line of Install.bat and Install.ps1 in the preview pane above before running them.',
  },
  {
    id: 'win11-menu',
    question: 'I do not see "Install" when right-clicking Install.inf on Windows 11',
    answer:
      'Windows 11 hides the legacy Install verb inside the secondary context menu. Right-click Install.inf, select "Show more options" (or press Shift + F10), and then choose "Install".',
  },
  {
    id: 'extract-first',
    question: 'ERROR: Install.ps1 or cursor files not found',
    answer:
      'You cannot run Install.bat directly from inside the .ZIP preview window in File Explorer. Right-click the downloaded .ZIP, choose "Extract All...", open the extracted folder, and run Install.bat from there.',
  },
  {
    id: 'dpi-scale',
    question: 'My cursors look too small or slightly soft on a 1080p / 4K monitor',
    answer:
      'Re-export your pack at 64 px, 96 px, or 128 px for sharper high-DPI artwork. You can also adjust the system pointer size directly in Windows Settings under Accessibility → Mouse pointer and touch.',
    command: 'ms-settings:easeofaccess-mousepointer',
    commandLabel: 'Open pointer size settings',
  },
  {
    id: 'ani-speed',
    question: 'An animated .ani cursor plays too fast or too slow',
    answer:
      'Windows measures .ani timing in jiffies (1/60 second ticks). Open the Sprites & Hotspot tab, adjust the Playback speed slider (2–24 FPS), and re-export the .ZIP to bake the new jiffy rate into the .ani header.',
  },
  {
    id: 'shared-resize',
    question: 'Why do horizontal/vertical and diagonal resize arrows share one icon?',
    answer:
      'This pack defines 12 core cursor states, while a Windows scheme expects 17 registry slots. During installation, Horizontal / Vertical Resize fills both SizeWE and SizeNS, Diagonal Resize fills both SizeNWSE and SizeNESW, and Normal Select fills UpArrow, Pin, and Person so no system pointer looks mismatched.',
  },
  {
    id: 'uninstall',
    question: 'How do I remove the pack and restore default Windows cursors?',
    answer:
      'Double-click Uninstall.bat in the same extracted folder to immediately restore aero default cursors, remove the HKCU scheme entry, and delete your folder in %LOCALAPPDATA%. You can also switch back manually inside classic Mouse Properties.',
    command: 'main.cpl',
    commandLabel: 'Open Mouse Properties command',
  },
];

export const WindowsInstallWizard: React.FC<WindowsInstallWizardProps> = ({
  packName,
}) => {
  const [method, setMethod] = useState<InstallMethod>('one-click');
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [openFaqId, setOpenFaqId] = useState<string | null>('smartscreen');
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const installPath = `%LOCALAPPDATA%\\CursorLab\\Cursors\\${packName}`;

  const stepsByMethod: Record<InstallMethod, WizardStep[]> = {
    'one-click': [
      {
        id: 'oc-1',
        title: 'Extract the entire .ZIP archive',
        detail:
          'Right-click the downloaded archive in File Explorer and choose "Extract All...". Always run installers from the extracted folder, never from inside the ZIP viewer.',
      },
      {
        id: 'oc-2',
        title: 'Double-click Install.bat',
        detail:
          'Launches Install.ps1 safely without requiring Administrator privileges. If Windows SmartScreen appears, click "More info" → "Run anyway".',
        tip: 'Your 12 cursors are copied to a safe per-user directory:',
        copyValue: installPath,
        copyLabel: 'Install path',
      },
      {
        id: 'oc-3',
        title: 'Verify live activation across Windows',
        detail:
          'Install.ps1 calls Win32 SystemParametersInfo(SPI_SETCURSORS) so the new scheme activates immediately in File Explorer, Chrome, Discord, and desktop apps.',
      },
      {
        id: 'oc-4',
        title: 'Keep Uninstall.bat handy to revert anytime',
        detail:
          'Double-clicking Uninstall.bat restores default Windows cursors immediately, clears the registry entry, and removes the pack directory.',
      },
    ],
    manual: [
      {
        id: 'mn-1',
        title: 'Extract the entire .ZIP archive',
        detail:
          'Unzip all 12 .cur/.ani files and Install.inf into a regular folder (for example Downloads or Desktop).',
      },
      {
        id: 'mn-2',
        title: 'Right-click Install.inf and choose Install',
        detail:
          'On Windows 11, click "Show more options" first (or press Shift + F10), then click "Install". Windows copies the files into C:\\Windows\\Cursors\\' +
          packName +
          ' and registers the scheme.',
      },
      {
        id: 'mn-3',
        title: 'Open Mouse Properties → Pointers',
        detail:
          'Press Win + R, paste the command below, and press Enter. Open the Pointers tab in the Mouse Properties dialog.',
        copyValue: 'main.cpl',
        copyLabel: 'Run command',
      },
      {
        id: 'mn-4',
        title: `Select "${packName}" and click Apply`,
        detail:
          'Pick your pack from the Scheme dropdown, confirm each state preview looks sharp, and click Apply → OK. You can switch back to "Windows Default (system scheme)" anytime.',
      },
    ],
  };

  const activeSteps = stepsByMethod[method];
  const doneCount = activeSteps.filter((s) => completedSteps[s.id]).length;

  const toggleStep = (id: string) => {
    setCompletedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = async (token: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedToken(token);
      window.setTimeout(() => {
        setCopiedToken((prev) => (prev === token ? null : prev));
      }, 1600);
    } catch {
      setCopiedToken(null);
    }
  };

  return (
    <div className="mt-8 space-y-6">
      {/* Step-by-step interactive wizard */}
      <div className="rounded-2xl border border-[#E8E1E5] bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <MonitorCheck className="h-4 w-4 text-[#D6336C]" />
              <h3 className="text-sm font-semibold text-[#161115]">
                Step-by-step Windows 10 / 11 installation guide
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#6B7280]">
              Check off each step as you go ·{' '}
              <span className="font-mono tabular-nums text-[#161115]">
                {doneCount}/{activeSteps.length} completed
              </span>
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Choose installation method"
            className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg bg-[#EBEEF3] p-1 sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={method === 'one-click'}
              onClick={() => setMethod('one-click')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                method === 'one-click'
                  ? 'bg-white text-[#161115] shadow-xs'
                  : 'text-[#4B5563] hover:text-[#161115]'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              One-click (Install.bat)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={method === 'manual'}
              onClick={() => setMethod('manual')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                method === 'manual'
                  ? 'bg-white text-[#161115] shadow-xs'
                  : 'text-[#4B5563] hover:text-[#161115]'
              }`}
            >
              Manual (Install.inf)
            </button>
          </div>
        </div>

        {/* Hairline progress rail */}
        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-[#F1ECEF]">
          <div
            className="h-full origin-left bg-[#D6336C] transition-transform duration-200 ease-out"
            style={{ transform: `scaleX(${doneCount / activeSteps.length})` }}
          />
        </div>

        <ol className="mt-5 divide-y divide-[#F1ECEF]">
          {activeSteps.map((step, index) => {
            const isDone = Boolean(completedSteps[step.id]);
            return (
              <li
                key={step.id}
                className="flex items-start gap-3.5 py-4 first:pt-1 last:pb-1"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isDone}
                  aria-label={`Mark step ${index + 1} as done`}
                  onClick={() => toggleStep(step.id)}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6336C] ${
                    isDone
                      ? 'border-[#D6336C] bg-[#D6336C] text-white'
                      : 'border-[#D0D5DD] bg-white text-[#4B5563] hover:border-[#D6336C]'
                  }`}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </button>

                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className={`text-left text-xs font-semibold transition-colors sm:text-[13px] ${
                      isDone ? 'text-[#6B7280] line-through' : 'text-[#161115]'
                    }`}
                  >
                    {step.title}
                  </button>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
                    {step.detail}
                  </p>

                  {step.copyValue && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {step.tip && (
                        <span className="text-[11px] text-[#6B7280]">{step.tip}</span>
                      )}
                      <div className="inline-flex max-w-full items-center gap-2 rounded-lg bg-[#F7F5F6] px-2.5 py-1.5">
                        <code className="truncate font-mono text-[11px] text-[#161115]">
                          {step.copyValue}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(step.id, step.copyValue!)}
                          aria-label={`Copy ${step.copyLabel ?? 'value'}`}
                          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#D6336C] hover:text-[#BE185D]"
                        >
                          {copiedToken === step.id ? (
                            <>
                              <Check className="h-3 w-3" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {doneCount > 0 && (
          <div className="mt-3 flex justify-end border-t border-[#F1ECEF] pt-3">
            <button
              type="button"
              onClick={() => setCompletedSteps({})}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#161115]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset checklist
            </button>
          </div>
        )}
      </div>

      {/* Expandable Troubleshooting FAQ */}
      <div className="rounded-2xl border border-[#E8E1E5] bg-white p-5 sm:p-6">
        <div className="max-w-2xl">
          <h3 className="text-sm font-semibold text-[#161115]">
            Troubleshooting & common questions
          </h3>
          <p className="mt-1 text-xs text-[#6B7280]">
            Quick fixes for SmartScreen prompts, Windows 11 menus, DPI scaling, and
            restoring default pointers.
          </p>
        </div>

        <div className="mt-4 divide-y divide-[#F1ECEF]">
          {TROUBLESHOOTING_ITEMS.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div key={item.id} className="py-3 first:pt-1 last:pb-1">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  className="flex w-full items-center justify-between gap-4 py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6336C]"
                >
                  <span className="text-xs font-semibold text-[#161115] sm:text-[13px]">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#6B7280] transition-transform duration-150 ${
                      isOpen ? 'rotate-180 text-[#D6336C]' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="pt-1.5 pr-8 pb-1 text-xs leading-relaxed text-[#4B5563]">
                    <p>{item.answer}</p>
                    {item.command && (
                      <div className="mt-2 inline-flex max-w-full items-center gap-2 rounded-lg bg-[#F7F5F6] px-2.5 py-1.5">
                        <code className="truncate font-mono text-[11px] text-[#161115]">
                          {item.command}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.id, item.command!)}
                          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#D6336C] hover:text-[#BE185D]"
                        >
                          {copiedToken === item.id ? (
                            <>
                              <Check className="h-3 w-3" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
