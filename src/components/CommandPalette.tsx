import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Compass,
  Download,
  Image as ImageIcon,
  Moon,
  Plus,
  QrCode,
  Search,
  Sun,
  Upload,
} from 'lucide-react';
import { CategoryId, ThemeMode, ViewMode } from '../types/planner';
import { formatMinutes, parseTimeInput } from '../utils/time';

interface CommandPaletteProps {
  isOpen: boolean;
  theme: ThemeMode;
  viewMode: ViewMode;
  onClose: () => void;
  onQuickAddParsed: (
    title: string,
    startMinutes: number,
    endMinutes: number,
    category: CategoryId
  ) => void;
  onOpenNewBlock: () => void;
  onSwitchView: (mode: ViewMode) => void;
  onJumpToday: () => void;
  onToggleTheme: () => void;
  onExportIcs: () => void;
  onExportJson: () => void;
  onTriggerImport: () => void;
  onDownloadCard: () => void;
  onOpenQrSync: () => void;
}

interface ParsedQuickBlock {
  title: string;
  startMinutes: number;
  endMinutes: number;
  category: CategoryId;
}

function parseQuickInput(input: string): ParsedQuickBlock | null {
  const match = /^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})\s+(.+)$/.exec(input.trim());
  if (!match) return null;
  const start = parseTimeInput(match[1]);
  const end = parseTimeInput(match[2]);
  const title = match[3].trim();
  if (start === null || end === null || end <= start || !title) return null;

  const lower = title.toLowerCase();
  let category: CategoryId = 'deep';
  if (/(sleep|nap|rest|unwind|recover)/.test(lower)) category = 'rest';
  else if (/(gym|run|walk|workout|yoga|health|swim)/.test(lower)) category = 'health';
  else if (/(design|write|art|music|create|video|sketch)/.test(lower)) category = 'creative';
  else if (/(coffee|lunch|dinner|read|family|call|errand)/.test(lower)) category = 'life';

  return { title: title.slice(0, 100), startMinutes: start, endMinutes: end, category };
}

export function CommandPalette({
  isOpen,
  theme,
  viewMode,
  onClose,
  onQuickAddParsed,
  onOpenNewBlock,
  onSwitchView,
  onJumpToday,
  onToggleTheme,
  onExportIcs,
  onExportJson,
  onTriggerImport,
  onDownloadCard,
  onOpenQrSync,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const parsedQuick = useMemo(() => parseQuickInput(query), [query]);

  const actions = useMemo(
    () => [
      {
        id: 'new-block',
        label: 'New time block',
        hint: 'Schedule on 24h ring',
        icon: Plus,
        run: () => onOpenNewBlock(),
      },
      {
        id: 'switch-view',
        label: viewMode === 'day' ? 'Open 2027 Year Ring' : 'Return to 24h Day Ring',
        hint: 'Toggle view',
        icon: Compass,
        run: () => onSwitchView(viewMode === 'day' ? 'year' : 'day'),
      },
      {
        id: 'today',
        label: 'Jump to today',
        hint: 'Current date',
        icon: Calendar,
        run: () => onJumpToday(),
      },
      {
        id: 'theme',
        label: theme === 'dark' ? 'Switch to Paper Light theme' : 'Switch to Obsidian Dark theme',
        hint: 'Appearance',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => onToggleTheme(),
      },
      {
        id: 'qr-sync',
        label: 'Sync to phone via QR code',
        hint: 'Zero-server transfer',
        icon: QrCode,
        run: () => onOpenQrSync(),
      },
      {
        id: 'share-card',
        label: 'Download daily summary card (PNG)',
        hint: 'Shareable visual',
        icon: ImageIcon,
        run: () => onDownloadCard(),
      },
      {
        id: 'export-ics',
        label: 'Export today to Calendar (.ics)',
        hint: 'Apple / Google Calendar',
        icon: Download,
        run: () => onExportIcs(),
      },
      {
        id: 'export-json',
        label: 'Export local backup (.json)',
        hint: 'Full portable data',
        icon: Download,
        run: () => onExportJson(),
      },
      {
        id: 'import-json',
        label: 'Import backup (.json)',
        hint: 'Validated restore',
        icon: Upload,
        run: () => onTriggerImport(),
      },
    ],
    [
      viewMode,
      theme,
      onOpenNewBlock,
      onSwitchView,
      onJumpToday,
      onToggleTheme,
      onDownloadCard,
      onOpenQrSync,
      onExportIcs,
      onExportJson,
      onTriggerImport,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q)
    );
  }, [actions, query]);

  if (!isOpen) return null;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedQuick) {
      onQuickAddParsed(
        parsedQuick.title,
        parsedQuick.startMinutes,
        parsedQuick.endMinutes,
        parsedQuick.category
      );
      onClose();
      return;
    }
    if (filtered.length > 0) {
      filtered[0].run();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] p-4"
      style={{ backgroundColor: 'rgba(12, 12, 14, 0.45)', backdropFilter: 'blur(6px)' }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <form
          onSubmit={handleFormSubmit}
          className="flex items-center gap-3 px-4 py-3.5 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Type a command or "14:00-15:30 Deep Work"...'
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <kbd
            className="font-mono-num text-[10px] px-1.5 py-0.5 rounded border shrink-0"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            ESC
          </kbd>
        </form>

        <div className="p-2 max-h-[340px] overflow-y-auto">
          {parsedQuick && (
            <button
              type="button"
              onClick={() => {
                onQuickAddParsed(
                  parsedQuick.title,
                  parsedQuick.startMinutes,
                  parsedQuick.endMinutes,
                  parsedQuick.category
                );
                onClose();
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer mb-1"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Plus className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-now)' }} />
                <span className="text-sm font-medium truncate">
                  Add "{parsedQuick.title}"
                </span>
              </div>
              <span
                className="font-mono-num text-xs shrink-0"
                style={{ color: 'var(--text-secondary)' }}
              >
                {formatMinutes(parsedQuick.startMinutes)}–{formatMinutes(parsedQuick.endMinutes)}
              </span>
            </button>
          )}

          {filtered.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => {
                  action.run();
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer hover:opacity-90"
                style={{ color: 'var(--text-primary)' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--bg-subtle)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                  <span className="text-sm">{action.label}</span>
                </div>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {action.hint}
                </span>
              </button>
            );
          })}

          {!parsedQuick && filtered.length === 0 && (
            <p
              className="text-xs text-center py-6"
              style={{ color: 'var(--text-muted)' }}
            >
              No matching commands. Try "09:00-11:00 Study" to add a block directly.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
