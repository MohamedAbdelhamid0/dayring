import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Command,
  Download,
  Image as ImageIcon,
  MonitorDown,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';
import { BlockModal } from './components/BlockModal';
import { CommandPalette } from './components/CommandPalette';
import { FocusOverlay } from './components/FocusOverlay';
import { QrSyncModal } from './components/QrSyncModal';
import { RadialClock } from './components/RadialClock';
import { TimelineSidebar } from './components/TimelineSidebar';
import { YearRing2027 } from './components/YearRing2027';
import {
  CategoryId,
  DayData,
  PlannerState,
  TimeBlock,
  ViewMode,
  YearMilestone,
} from './types/planner';
import {
  downloadSummaryCard,
  exportDayAsIcs,
  exportStateAsJson,
} from './utils/export';
import {
  createStarterBlocks,
  loadPlannerState,
  parseImportedState,
  savePlannerState,
} from './utils/storage';
import { mergeSyncedPayload, parseSyncFromHash } from './utils/sync';
import {
  createId,
  formatDateKey,
  formatReadableDate,
  getCurrentMinutes,
  shiftDateKey,
} from './utils/time';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const [state, setState] = useState<PlannerState>(() => loadPlannerState());
  const [viewMode, setViewMode] = useState<ViewMode>('day');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    formatDateKey(new Date())
  );
  const [nowMinutes, setNowMinutes] = useState<number>(() => getCurrentMinutes());
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<TimeBlock | null>(null);
  const [quickRange, setQuickRange] = useState<{
    startMinutes: number;
    endMinutes: number;
  } | null>(null);
  const [focusBlockId, setFocusBlockId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [qrSyncOpen, setQrSyncOpen] = useState(false);
  const [dataMenuOpen, setDataMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    undo?: () => void;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, undo?: () => void) => {
    setToast({ message, undo });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(
      () => setToast(null),
      undo ? 5000 : 3200
    );
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        state.theme === 'dark' ? '#0C0C0E' : '#FAF9F6'
      );
    }
    savePlannerState(state);
  }, [state]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMinutes(getCurrentMinutes());
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const syncFromHash = async () => {
      if (!window.location.hash.startsWith('#sync=')) return;
      const hash = window.location.hash;
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
      const parsed = await parseSyncFromHash(hash);
      if (!parsed) {
        showToast('Sync link could not be verified');
        return;
      }
      setState((prev) => mergeSyncedPayload(prev, parsed));
      setSelectedDateKey(parsed.day.dateKey);
      setViewMode('day');
      showToast('Synced schedule and 2027 milestones');
    };
    void syncFromHash();
  }, [showToast]);

  useEffect(() => {
    const handleInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    return () =>
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
  }, []);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (!isTyping && !modalOpen && !paletteOpen && !focusBlockId && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingBlock(null);
        setQuickRange(null);
        setModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [modalOpen, paletteOpen, focusBlockId]);

  const todayKey = formatDateKey(new Date());
  const isToday = selectedDateKey === todayKey;

  const currentDay: DayData = useMemo(
    () =>
      state.days[selectedDateKey] ?? {
        dateKey: selectedDateKey,
        intention: '',
        blocks: [],
      },
    [state.days, selectedDateKey]
  );

  const focusBlock = useMemo(
    () =>
      focusBlockId
        ? currentDay.blocks.find((b) => b.id === focusBlockId) ?? null
        : null,
    [currentDay.blocks, focusBlockId]
  );

  const updateCurrentDay = useCallback(
    (updater: (day: DayData) => DayData) => {
      setState((prev) => {
        const existing = prev.days[selectedDateKey] ?? {
          dateKey: selectedDateKey,
          intention: '',
          blocks: [],
        };
        const nextDay = updater(existing);
        return {
          ...prev,
          days: {
            ...prev.days,
            [selectedDateKey]: nextDay,
          },
        };
      });
    },
    [selectedDateKey]
  );

  const handleSaveBlock = useCallback(
    (block: TimeBlock) => {
      updateCurrentDay((day) => {
        const exists = day.blocks.some((b) => b.id === block.id);
        const blocks = exists
          ? day.blocks.map((b) => (b.id === block.id ? block : b))
          : [...day.blocks, block];
        return { ...day, blocks };
      });
      setSelectedBlockId(block.id);
    },
    [updateCurrentDay]
  );

  const handleDeleteBlock = useCallback(
    (id: string) => {
      const removed = currentDay.blocks.find((b) => b.id === id);
      updateCurrentDay((day) => ({
        ...day,
        blocks: day.blocks.filter((b) => b.id !== id),
      }));
      setSelectedBlockId((prev) => (prev === id ? null : prev));
      if (removed) {
        showToast(`Removed "${removed.title}"`, () => {
          updateCurrentDay((day) => ({
            ...day,
            blocks: [...day.blocks, removed],
          }));
        });
      }
    },
    [currentDay.blocks, updateCurrentDay, showToast]
  );

  const handleClearDay = useCallback(() => {
    if (currentDay.blocks.length === 0) return;
    const previousBlocks = [...currentDay.blocks];
    updateCurrentDay((day) => ({
      ...day,
      blocks: [],
    }));
    setSelectedBlockId(null);
    showToast('Day cleared', () => {
      updateCurrentDay((day) => ({
        ...day,
        blocks: previousBlocks,
      }));
    });
  }, [currentDay.blocks, updateCurrentDay, showToast]);

  const handleLoadSampleDay = useCallback(() => {
    updateCurrentDay((day) => ({
      ...day,
      intention: day.intention || 'Protect quiet morning hours for meaningful work',
      blocks: createStarterBlocks(),
    }));
    showToast('Sample day loaded');
  }, [updateCurrentDay, showToast]);

  const handleQuickAddTitle = useCallback(
    (title: string) => {
      const sorted = [...currentDay.blocks].sort(
        (a, b) => a.startMinutes - b.startMinutes
      );
      const baseStart = isToday
        ? Math.min(1380, Math.ceil(nowMinutes / 30) * 30)
        : 540;
      let slotStart = baseStart;
      for (const b of sorted) {
        if (b.endMinutes <= slotStart) continue;
        if (b.startMinutes >= slotStart + 60) break;
        slotStart = Math.min(1380, Math.ceil(b.endMinutes / 15) * 15);
      }
      const slotEnd = Math.min(1440, slotStart + 60);
      const lower = title.toLowerCase();
      let category: CategoryId = 'deep';
      if (/(sleep|nap|rest|unwind|recover)/.test(lower)) category = 'rest';
      else if (/(gym|run|walk|workout|yoga|health|swim)/.test(lower)) category = 'health';
      else if (/(design|write|art|music|create|video|sketch)/.test(lower)) category = 'creative';
      else if (/(coffee|lunch|dinner|read|family|call|errand)/.test(lower)) category = 'life';

      handleSaveBlock({
        id: createId(),
        title: title.slice(0, 100),
        startMinutes: slotStart,
        endMinutes: Math.max(slotStart + 15, slotEnd),
        category,
        completed: false,
        notes: '',
      });
      showToast(`Added "${title}"`);
    },
    [currentDay.blocks, isToday, nowMinutes, handleSaveBlock, showToast]
  );

  const handleToggleBlockComplete = useCallback(
    (id: string) => {
      updateCurrentDay((day) => ({
        ...day,
        blocks: day.blocks.map((b) =>
          b.id === id ? { ...b, completed: !b.completed } : b
        ),
      }));
    },
    [updateCurrentDay]
  );

  const handleMarkBlockComplete = useCallback(
    (id: string) => {
      updateCurrentDay((day) => ({
        ...day,
        blocks: day.blocks.map((b) =>
          b.id === id ? { ...b, completed: true } : b
        ),
      }));
      showToast('Focus session completed');
    },
    [updateCurrentDay, showToast]
  );

  const handleQuickAddParsed = useCallback(
    (
      title: string,
      startMinutes: number,
      endMinutes: number,
      category: CategoryId
    ) => {
      handleSaveBlock({
        id: createId(),
        title,
        startMinutes,
        endMinutes,
        category,
        completed: false,
        notes: '',
      });
      setViewMode('day');
      showToast(`Added "${title}"`);
    },
    [handleSaveBlock, showToast]
  );

  const handleToggleCompletedDay = useCallback((dateKey: string) => {
    setState((prev) => {
      const exists = prev.completedDays.includes(dateKey);
      return {
        ...prev,
        completedDays: exists
          ? prev.completedDays.filter((k) => k !== dateKey)
          : [...prev.completedDays, dateKey],
      };
    });
  }, []);

  const handleAddMilestone = useCallback(
    (milestone: YearMilestone) => {
      setState((prev) => ({
        ...prev,
        milestones: [...prev.milestones, milestone],
      }));
      showToast('Milestone added to 2027 ring');
    },
    [showToast]
  );

  const handleDeleteMilestone = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((m) => m.id !== id),
    }));
  }, []);

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const result = parseImportedState(text);
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setState(result.data);
    showToast('Backup validated and restored');
  };

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor:
            state.theme === 'dark'
              ? 'rgba(12, 12, 14, 0.85)'
              : 'rgba(250, 249, 246, 0.85)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
              <circle
                cx="16"
                cy="16"
                r="11"
                fill="none"
                stroke="var(--ring-track)"
                strokeWidth="4"
              />
              <path
                d="M16 5 A11 11 0 0 1 27 16"
                fill="none"
                stroke="#D96B4F"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M27 16 A11 11 0 0 1 16 27"
                fill="none"
                stroke="#4D8F74"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M10.5 25.5 A11 11 0 0 1 6.5 10.5"
                fill="none"
                stroke="#3B6EC4"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
            <span className="text-base font-semibold tracking-tight">dayring</span>
          </div>

          <nav
            className="inline-flex items-center p-1 rounded-full border"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
            aria-label="Primary view"
          >
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer"
              style={{
                backgroundColor: viewMode === 'day' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'day' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: viewMode === 'day' ? 'var(--shadow-soft)' : 'none',
              }}
            >
              Day Ring
            </button>
            <button
              type="button"
              onClick={() => setViewMode('year')}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer"
              style={{
                backgroundColor: viewMode === 'year' ? 'var(--bg-surface)' : 'transparent',
                color: viewMode === 'year' ? 'var(--text-primary)' : 'var(--text-secondary)',
                boxShadow: viewMode === 'year' ? 'var(--shadow-soft)' : 'none',
              }}
            >
              2027 Ring
            </button>
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Command className="w-3.5 h-3.5" />
              <span className="font-mono-num text-[11px]">Ctrl K</span>
            </button>

            {installPrompt && (
              <button
                type="button"
                onClick={async () => {
                  await installPrompt.prompt();
                  setInstallPrompt(null);
                }}
                title="Install Dayring app"
                aria-label="Install Dayring app"
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <MonitorDown className="w-3.5 h-3.5" />
                Install
              </button>
            )}

            <button
              type="button"
              onClick={() => setQrSyncOpen(true)}
              title="Sync to phone via QR code"
              aria-label="Sync to phone via QR code"
              className="p-2 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <QrCode className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                downloadSummaryCard(currentDay, state.theme);
                showToast('Summary card downloaded');
              }}
              title="Download daily summary card"
              aria-label="Download daily summary card"
              className="p-2 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <ImageIcon className="w-4 h-4" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setDataMenuOpen((open) => !open)}
                title="Export or import data"
                aria-label="Export or import data"
                className="p-2 rounded-xl border transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Download className="w-4 h-4" />
              </button>

              {dataMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setDataMenuOpen(false)}
                  />
                  <div
                    className="absolute right-0 mt-2 w-56 rounded-2xl border p-1.5 z-40"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      boxShadow: 'var(--shadow-modal)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setDataMenuOpen(false);
                        exportDayAsIcs(currentDay);
                        showToast('Exported today as .ics');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-left cursor-pointer hover:opacity-80"
                    >
                      <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                      Export Calendar (.ics)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDataMenuOpen(false);
                        exportStateAsJson(state);
                        showToast('Backup saved (.json)');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-left cursor-pointer hover:opacity-80"
                    >
                      <Download className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                      Backup All Data (.json)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDataMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-left cursor-pointer hover:opacity-80"
                    >
                      <Upload className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                      Restore Backup (.json)
                    </button>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              title={state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
              className="p-2 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {state.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7">
        {viewMode === 'day' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDateKey((k) => shiftDateKey(k, -1));
                    setSelectedBlockId(null);
                  }}
                  aria-label="Previous day"
                  className="p-2 rounded-xl border cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div>
                  <h1 className="text-xl sm:text-2xl font-semibold tracking-tight leading-tight">
                    {formatReadableDate(selectedDateKey)}
                  </h1>
                  <p
                    className="font-mono-num text-xs mt-0.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {selectedDateKey}
                    {isToday ? ' · Today' : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDateKey((k) => shiftDateKey(k, 1));
                    setSelectedBlockId(null);
                  }}
                  aria-label="Next day"
                  className="p-2 rounded-xl border cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {!isToday && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDateKey(todayKey);
                    setSelectedBlockId(null);
                  }}
                  className="text-xs font-medium px-3 py-1.5 rounded-full border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Back to Today
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 flex items-center justify-center py-2">
                <RadialClock
                  blocks={currentDay.blocks}
                  theme={state.theme}
                  isToday={isToday}
                  nowMinutes={nowMinutes}
                  selectedBlockId={selectedBlockId}
                  onSelectBlock={setSelectedBlockId}
                  onQuickCreateRange={(startMinutes, endMinutes) => {
                    setEditingBlock(null);
                    setQuickRange({ startMinutes, endMinutes });
                    setModalOpen(true);
                  }}
                  onStartFocus={(block) => setFocusBlockId(block.id)}
                  onEditBlock={(block) => {
                    setEditingBlock(block);
                    setQuickRange(null);
                    setModalOpen(true);
                  }}
                  onToggleComplete={handleToggleBlockComplete}
                  onDeleteBlock={handleDeleteBlock}
                />
              </div>

              <div className="lg:col-span-5">
                <TimelineSidebar
                  blocks={currentDay.blocks}
                  intention={currentDay.intention}
                  theme={state.theme}
                  selectedBlockId={selectedBlockId}
                  onChangeIntention={(value) =>
                    updateCurrentDay((day) => ({ ...day, intention: value }))
                  }
                  onSelectBlock={setSelectedBlockId}
                  onToggleComplete={handleToggleBlockComplete}
                  onEditBlock={(block) => {
                    setEditingBlock(block);
                    setQuickRange(null);
                    setModalOpen(true);
                  }}
                  onDeleteBlock={handleDeleteBlock}
                  onClearDay={handleClearDay}
                  onLoadSampleDay={handleLoadSampleDay}
                  onQuickAddTitle={handleQuickAddTitle}
                  onStartFocus={(block) => setFocusBlockId(block.id)}
                  onOpenNewBlock={() => {
                    setEditingBlock(null);
                    setQuickRange(null);
                    setModalOpen(true);
                  }}
                />
              </div>
            </div>
          </>
        ) : (
          <YearRing2027
            year={2027}
            theme={state.theme}
            days={state.days}
            milestones={state.milestones}
            completedDays={state.completedDays}
            onToggleCompletedDay={handleToggleCompletedDay}
            onAddMilestone={handleAddMilestone}
            onDeleteMilestone={handleDeleteMilestone}
            onOpenDayInPlanner={(dateKey) => {
              setSelectedDateKey(dateKey);
              setSelectedBlockId(null);
              setViewMode('day');
            }}
          />
        )}
      </main>

      <footer
        className="border-t py-4 mt-8"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            100% local-first · Zero servers · Your data stays on your device
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-num hidden sm:inline">
              N: new block · Ctrl+K: commands
            </span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span>
              Built by{' '}
              <a
                href="https://github.com/MohamedAbdelhamid0"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 transition-opacity hover:opacity-80"
                style={{ color: 'var(--text-secondary)' }}
              >
                Mohamed Ahmed Abdelhamid
              </a>
            </span>
          </div>
        </div>
      </footer>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileImport}
        className="hidden"
        aria-hidden="true"
      />

      <BlockModal
        isOpen={modalOpen}
        theme={state.theme}
        initialBlock={editingBlock}
        initialRange={quickRange}
        existingBlocks={currentDay.blocks}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveBlock}
        onDelete={handleDeleteBlock}
      />

      <CommandPalette
        isOpen={paletteOpen}
        theme={state.theme}
        viewMode={viewMode}
        onClose={() => setPaletteOpen(false)}
        onQuickAddParsed={handleQuickAddParsed}
        onOpenNewBlock={() => {
          setEditingBlock(null);
          setQuickRange(null);
          setModalOpen(true);
        }}
        onSwitchView={setViewMode}
        onJumpToday={() => {
          setSelectedDateKey(todayKey);
          setViewMode('day');
        }}
        onToggleTheme={toggleTheme}
        onExportIcs={() => {
          exportDayAsIcs(currentDay);
          showToast('Exported today as .ics');
        }}
        onExportJson={() => {
          exportStateAsJson(state);
          showToast('Backup saved (.json)');
        }}
        onTriggerImport={() => fileInputRef.current?.click()}
        onDownloadCard={() => {
          downloadSummaryCard(currentDay, state.theme);
          showToast('Summary card downloaded');
        }}
        onOpenQrSync={() => setQrSyncOpen(true)}
      />

      <QrSyncModal
        isOpen={qrSyncOpen}
        day={currentDay}
        milestones={state.milestones}
        completedDays={state.completedDays}
        theme={state.theme}
        onClose={() => setQrSyncOpen(false)}
      />

      <FocusOverlay
        block={focusBlock}
        theme={state.theme}
        onClose={() => setFocusBlockId(null)}
        onCompleteBlock={handleMarkBlockComplete}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-full border text-xs font-medium"
          style={{
            backgroundColor: 'var(--text-primary)',
            color: 'var(--bg-canvas)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-modal)',
          }}
        >
          <span>{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
              className="underline underline-offset-2 font-semibold cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
