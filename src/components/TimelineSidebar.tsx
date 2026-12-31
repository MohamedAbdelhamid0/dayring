import { useMemo, useState } from 'react';
import { Check, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_IDS,
  ThemeMode,
  TimeBlock,
} from '../types/planner';
import { formatDuration, formatMinutes } from '../utils/time';

interface TimelineSidebarProps {
  blocks: TimeBlock[];
  intention: string;
  theme: ThemeMode;
  selectedBlockId: string | null;
  onChangeIntention: (value: string) => void;
  onSelectBlock: (id: string | null) => void;
  onToggleComplete: (id: string) => void;
  onEditBlock: (block: TimeBlock) => void;
  onDeleteBlock: (id: string) => void;
  onClearDay: () => void;
  onLoadSampleDay: () => void;
  onQuickAddTitle: (title: string) => void;
  onStartFocus: (block: TimeBlock) => void;
  onOpenNewBlock: () => void;
}

export function TimelineSidebar({
  blocks,
  intention,
  theme,
  selectedBlockId,
  onChangeIntention,
  onSelectBlock,
  onToggleComplete,
  onEditBlock,
  onDeleteBlock,
  onClearDay,
  onLoadSampleDay,
  onQuickAddTitle,
  onStartFocus,
  onOpenNewBlock,
}: TimelineSidebarProps) {
  const [quickTitle, setQuickTitle] = useState('');

  const sortedBlocks = useMemo(
    () => [...blocks].sort((a, b) => a.startMinutes - b.startMinutes),
    [blocks]
  );

  const categoryTotals = useMemo(() => {
    const map: Record<string, number> = {};
    let total = 0;
    for (const block of blocks) {
      const dur = block.endMinutes - block.startMinutes;
      map[block.category] = (map[block.category] ?? 0) + dur;
      total += dur;
    }
    return { map, total };
  }, [blocks]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onQuickAddTitle(trimmed);
    setQuickTitle('');
  };

  return (
    <aside
      className="flex flex-col rounded-2xl border p-4 sm:p-5 h-full"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-soft)',
      }}
    >
      <div className="mb-4 pb-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <label
          htmlFor="daily-intention"
          className="block text-[11px] uppercase tracking-[0.16em] font-medium mb-1.5"
          style={{ color: 'var(--text-muted)' }}
        >
          Daily Intention
        </label>
        <input
          id="daily-intention"
          type="text"
          maxLength={140}
          value={intention}
          onChange={(e) => onChangeIntention(e.target.value)}
          placeholder="What makes today feel meaningful?"
          className="w-full bg-transparent text-base sm:text-sm font-editorial italic outline-none placeholder:opacity-50"
          style={{ color: 'var(--text-primary)' }}
        />
      </div>

      <form onSubmit={handleQuickSubmit} className="flex items-center gap-2 mb-4">
        <input
          type="text"
          maxLength={100}
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Quick add a task..."
          className="flex-1 rounded-xl border px-3 py-2 text-base sm:text-sm"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />
        <button
          type="submit"
          aria-label="Quick add task"
          className="inline-flex items-center justify-center px-3 py-2.5 sm:py-2 rounded-xl text-xs font-medium cursor-pointer shrink-0 transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--text-primary)',
            color: 'var(--bg-canvas)',
          }}
        >
          <Plus className="w-4 h-4" />
        </button>
      </form>

      <div className="flex items-center justify-between mb-3 gap-2">
        <span
          className="text-[11px] uppercase tracking-[0.16em] font-medium"
          style={{ color: 'var(--text-muted)' }}
        >
          Schedule ({blocks.length})
        </span>
        <div className="flex items-center gap-1.5">
          {blocks.length > 0 && (
            <button
              type="button"
              onClick={onClearDay}
              className="text-xs font-medium px-2.5 py-1 rounded-lg transition-opacity hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              Clear Day
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewBlock}
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Custom
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 max-h-[420px]">
        {sortedBlocks.length === 0 ? (
          <div
            className="rounded-xl border border-dashed p-6 text-center my-4"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <p className="text-sm font-medium mb-1">A clean slate</p>
            <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>
              Type a task above, or tap anywhere on the 24-hour ring to schedule.
            </p>
            <button
              type="button"
              onClick={onLoadSampleDay}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              Try Sample Day
            </button>
          </div>
        ) : (
          sortedBlocks.map((block) => {
            const meta = CATEGORIES[block.category];
            const color = theme === 'dark' ? meta.colorDark : meta.colorLight;
            const isSelected = block.id === selectedBlockId;

            return (
              <div
                key={block.id}
                onClick={() => onSelectBlock(isSelected ? null : block.id)}
                className="group relative flex items-start gap-2.5 sm:gap-3 rounded-xl border px-3 py-2.5 transition-all cursor-pointer"
                style={{
                  backgroundColor: isSelected ? 'var(--bg-subtle)' : 'transparent',
                  borderColor: isSelected ? 'var(--border-strong)' : 'var(--border-subtle)',
                }}
              >
                <span
                  className="w-1 self-stretch rounded-full shrink-0 mt-0.5 mb-0.5"
                  style={{
                    backgroundColor: color,
                    opacity: block.completed ? 0.45 : 1,
                  }}
                />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleComplete(block.id);
                  }}
                  aria-label={block.completed ? 'Mark incomplete' : 'Mark complete'}
                  className="mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  style={{
                    borderColor: block.completed ? color : 'var(--border-strong)',
                    backgroundColor: block.completed ? color : 'transparent',
                    color: '#FFFFFF',
                  }}
                >
                  {block.completed && <Check className="w-3 h-3 stroke-[3]" />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-sm font-medium truncate ${
                        block.completed ? 'line-through opacity-55' : ''
                      }`}
                    >
                      {block.title}
                    </p>
                    <span
                      className="font-mono-num text-[11px] shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {formatDuration(block.endMinutes - block.startMinutes)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span
                      className="font-mono-num text-[11px]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {formatMinutes(block.startMinutes)} – {formatMinutes(block.endMinutes)}
                    </span>
                    <span className="text-[11px]" style={{ color }}>
                      {meta.label}
                    </span>
                  </div>
                  {block.notes && (
                    <p
                      className="text-xs mt-1 truncate"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {block.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartFocus(block);
                    }}
                    title="Focus on this block"
                    aria-label="Start focus session"
                    className="p-2 rounded-lg transition-colors cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditBlock(block);
                    }}
                    title="Edit block"
                    aria-label="Edit block"
                    className="p-2 rounded-lg transition-colors cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteBlock(block.id);
                    }}
                    title="Delete block"
                    aria-label="Delete block"
                    className="p-2 rounded-lg transition-colors cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {categoryTotals.total > 0 && (
        <div
          className="mt-4 pt-4 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between text-[11px] mb-2">
            <span style={{ color: 'var(--text-muted)' }}>Day Balance</span>
            <span className="font-mono-num" style={{ color: 'var(--text-secondary)' }}>
              {formatDuration(categoryTotals.total)} / 24h
            </span>
          </div>
          <div
            className="flex h-2 w-full rounded-full overflow-hidden gap-0.5"
            style={{ backgroundColor: 'var(--ring-track)' }}
          >
            {CATEGORY_IDS.map((id) => {
              const mins = categoryTotals.map[id] ?? 0;
              if (mins === 0) return null;
              const meta = CATEGORIES[id];
              const color = theme === 'dark' ? meta.colorDark : meta.colorLight;
              return (
                <div
                  key={id}
                  style={{
                    width: `${(mins / 1440) * 100}%`,
                    backgroundColor: color,
                  }}
                  title={`${meta.label}: ${formatDuration(mins)}`}
                />
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
