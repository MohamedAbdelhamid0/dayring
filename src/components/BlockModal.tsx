import { useEffect, useMemo, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_IDS,
  CategoryId,
  ThemeMode,
  TimeBlock,
} from '../types/planner';
import {
  createId,
  formatDuration,
  formatMinutes,
  parseTimeInput,
} from '../utils/time';

interface BlockModalProps {
  isOpen: boolean;
  theme: ThemeMode;
  initialBlock: TimeBlock | null;
  initialRange: { startMinutes: number; endMinutes: number } | null;
  existingBlocks: TimeBlock[];
  onClose: () => void;
  onSave: (block: TimeBlock) => void;
  onDelete: (id: string) => void;
}

const DURATION_PRESETS = [
  { label: '30m', minutes: 30 },
  { label: '1h', minutes: 60 },
  { label: '1.5h', minutes: 90 },
  { label: '2h', minutes: 120 },
];

export function BlockModal({
  isOpen,
  theme,
  initialBlock,
  initialRange,
  existingBlocks,
  onClose,
  onSave,
  onDelete,
}: BlockModalProps) {
  const [title, setTitle] = useState('');
  const [startText, setStartText] = useState('09:00');
  const [endText, setEndText] = useState('10:30');
  const [category, setCategory] = useState<CategoryId>('deep');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialBlock) {
      setTitle(initialBlock.title);
      setStartText(formatMinutes(initialBlock.startMinutes));
      setEndText(formatMinutes(initialBlock.endMinutes));
      setCategory(initialBlock.category);
      setNotes(initialBlock.notes);
    } else if (initialRange) {
      setTitle('');
      setStartText(formatMinutes(initialRange.startMinutes));
      setEndText(formatMinutes(initialRange.endMinutes));
      setCategory('deep');
      setNotes('');
    } else {
      setTitle('');
      setStartText('09:00');
      setEndText('10:30');
      setCategory('deep');
      setNotes('');
    }
  }, [isOpen, initialBlock, initialRange]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const parsedStart = parseTimeInput(startText);
  const parsedEnd = parseTimeInput(endText);

  const overlappingBlock = useMemo(() => {
    if (parsedStart === null || parsedEnd === null || parsedEnd <= parsedStart) {
      return null;
    }
    return (
      existingBlocks.find(
        (b) =>
          b.id !== initialBlock?.id &&
          b.startMinutes < parsedEnd &&
          b.endMinutes > parsedStart
      ) ?? null
    );
  }, [existingBlocks, initialBlock, parsedStart, parsedEnd]);

  if (!isOpen) return null;

  const applyDuration = (minutes: number) => {
    const start = parsedStart ?? 540;
    const end = Math.min(1440, start + minutes);
    setEndText(formatMinutes(end));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Give this time block a short title.');
      return;
    }
    if (parsedStart === null || parsedEnd === null) {
      setError('Use valid 24-hour times like 09:00 and 11:30.');
      return;
    }
    if (parsedEnd <= parsedStart) {
      setError('End time must be after start time.');
      return;
    }

    onSave({
      id: initialBlock?.id ?? createId(),
      title: trimmed.slice(0, 100),
      startMinutes: parsedStart,
      endMinutes: parsedEnd,
      category,
      completed: initialBlock?.completed ?? false,
      notes: notes.trim().slice(0, 400),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(12, 12, 14, 0.45)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={initialBlock ? 'Edit time block' : 'New time block'}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold tracking-tight">
            {initialBlock ? 'Edit Block' : 'New Time Block'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg transition-colors hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="block-title"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Title
            </label>
            <input
              id="block-title"
              type="text"
              autoFocus
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Deep work, reading, evening run..."
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm transition-colors"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="block-start"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Start (24h)
              </label>
              <input
                id="block-start"
                type="text"
                inputMode="numeric"
                value={startText}
                onChange={(e) => setStartText(e.target.value)}
                placeholder="09:00"
                className="w-full font-mono-num rounded-xl border px-3.5 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
            <div>
              <label
                htmlFor="block-end"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                End (24h)
              </label>
              <input
                id="block-end"
                type="text"
                inputMode="numeric"
                value={endText}
                onChange={(e) => setEndText(e.target.value)}
                placeholder="10:30"
                className="w-full font-mono-num rounded-xl border px-3.5 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyDuration(preset.minutes)}
                  className="font-mono-num text-[11px] px-2.5 py-1 rounded-lg border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {parsedStart !== null && parsedEnd !== null && parsedEnd > parsedStart && (
              <span
                className="font-mono-num text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                {formatDuration(parsedEnd - parsedStart)}
              </span>
            )}
          </div>

          {overlappingBlock && (
            <p
              className="text-xs rounded-xl px-3 py-2 border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-secondary)',
              }}
            >
              Overlaps with "{overlappingBlock.title}" ({formatMinutes(overlappingBlock.startMinutes)}–{formatMinutes(overlappingBlock.endMinutes)})
            </p>
          )}

          <div>
            <span
              className="block text-xs font-medium mb-2"
              style={{ color: 'var(--text-secondary)' }}
            >
              Category
            </span>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_IDS.map((id) => {
                const meta = CATEGORIES[id];
                const color = theme === 'dark' ? meta.colorDark : meta.colorLight;
                const soft = theme === 'dark' ? meta.softDark : meta.softLight;
                const active = category === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCategory(id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer"
                    style={{
                      backgroundColor: active ? soft : 'transparent',
                      borderColor: active ? color : 'var(--border-subtle)',
                      color: active ? color : 'var(--text-secondary)',
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="block-notes"
              className="block text-xs font-medium mb-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              Notes (optional)
            </label>
            <textarea
              id="block-notes"
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="One key detail to keep in mind..."
              className="w-full rounded-xl border px-3.5 py-2 text-sm resize-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {error && (
            <p className="text-xs font-medium" style={{ color: 'var(--accent-now)' }}>
              {error}
            </p>
          )}

          <div className="flex items-center justify-between pt-2">
            {initialBlock ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(initialBlock.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl transition-opacity hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--accent-now)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-medium px-4 py-2 rounded-xl border cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="text-xs font-medium px-4 py-2 rounded-xl cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--text-primary)',
                  color: 'var(--bg-canvas)',
                }}
              >
                {initialBlock ? 'Save Changes' : 'Add to Ring'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
