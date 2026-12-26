import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Plus, Trash2 } from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_IDS,
  CategoryId,
  DayData,
  ThemeMode,
  YearMilestone,
} from '../types/planner';
import {
  createId,
  formatDateKey,
  formatReadableDate,
  getDateFromDayOfYear,
  getDaysInYear,
  polarToCartesian,
} from '../utils/time';

interface YearRing2027Props {
  year: number;
  theme: ThemeMode;
  days: Record<string, DayData>;
  milestones: YearMilestone[];
  completedDays: string[];
  onToggleCompletedDay: (dateKey: string) => void;
  onAddMilestone: (milestone: YearMilestone) => void;
  onDeleteMilestone: (id: string) => void;
  onOpenDayInPlanner: (dateKey: string) => void;
}

const CENTER = 230;
const INNER_R = 136;
const OUTER_R = 176;
const MONTH_LABEL_R = 205;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function YearRing2027({
  year,
  theme,
  days,
  milestones,
  completedDays,
  onToggleCompletedDay,
  onAddMilestone,
  onDeleteMilestone,
  onOpenDayInPlanner,
}: YearRing2027Props) {
  const totalDays = getDaysInYear(year);
  const todayKey = formatDateKey(new Date());
  const defaultSelected = todayKey.startsWith(`${year}-`) ? todayKey : `${year}-01-01`;

  const [selectedDateKey, setSelectedDateKey] = useState<string>(defaultSelected);
  const [hoveredDateKey, setHoveredDateKey] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(`${year}-01-15`);
  const [newCategory, setNewCategory] = useState<CategoryId>('deep');

  const completedSet = useMemo(() => new Set(completedDays), [completedDays]);

  const milestoneByDate = useMemo(() => {
    const map = new Map<string, YearMilestone>();
    for (const m of milestones) {
      if (m.dateKey.startsWith(`${year}-`)) {
        map.set(m.dateKey, m);
      }
    }
    return map;
  }, [milestones, year]);

  const yearMilestones = useMemo(
    () =>
      milestones
        .filter((m) => m.dateKey.startsWith(`${year}-`))
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
    [milestones, year]
  );

  const dayEntries = useMemo(() => {
    return Array.from({ length: totalDays }, (_, index) => {
      const date = getDateFromDayOfYear(year, index);
      const dateKey = formatDateKey(date);
      const angle = (index / totalDays) * 360 - 90;
      const isMonthStart = date.getDate() === 1;
      const inner = polarToCartesian(CENTER, CENTER, isMonthStart ? INNER_R - 7 : INNER_R, angle);
      const outer = polarToCartesian(CENTER, CENTER, OUTER_R, angle);
      const dotPos = polarToCartesian(CENTER, CENTER, OUTER_R + 10, angle);
      return { index, dateKey, angle, isMonthStart, inner, outer, dotPos };
    });
  }, [year, totalDays]);

  const monthMarkers = useMemo(() => {
    return MONTHS.map((label, monthIndex) => {
      const firstOfMonth = new Date(year, monthIndex, 15);
      const startOfYear = new Date(year, 0, 1);
      const dayOffset = Math.floor(
        (firstOfMonth.getTime() - startOfYear.getTime()) / 86400000
      );
      const angle = (dayOffset / totalDays) * 360 - 90;
      const pos = polarToCartesian(CENTER, CENTER, MONTH_LABEL_R, angle);
      return { label, pos };
    });
  }, [year, totalDays]);

  const completedInYear = useMemo(
    () => completedDays.filter((k) => k.startsWith(`${year}-`)).length,
    [completedDays, year]
  );

  const activeKey = hoveredDateKey ?? selectedDateKey;
  const activeMilestone = milestoneByDate.get(activeKey);
  const activeDayPlan = days[activeKey];
  const isSelectedCompleted = completedSet.has(selectedDateKey);

  const handleMilestoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || !newDate.startsWith(`${year}-`)) return;
    onAddMilestone({
      id: createId(),
      dateKey: newDate,
      title: trimmed.slice(0, 80),
      category: newCategory,
    });
    setNewTitle('');
    setSelectedDateKey(newDate);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center">
        <div className="relative w-full max-w-[460px] aspect-square select-none">
          <svg
            viewBox="0 0 460 460"
            className="w-full h-full overflow-visible"
            role="img"
            aria-label={`${year} radial year ring`}
          >
            {monthMarkers.map(({ label, pos }) => (
              <text
                key={label}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                className="font-mono-num"
                fill="var(--text-muted)"
                fontSize="10"
                fontWeight="600"
                letterSpacing="0.08em"
              >
                {label}
              </text>
            ))}

            {dayEntries.map(({ dateKey, isMonthStart, inner, outer, dotPos }) => {
              const milestone = milestoneByDate.get(dateKey);
              const isCompleted = completedSet.has(dateKey);
              const hasBlocks = (days[dateKey]?.blocks.length ?? 0) > 0;
              const isSelected = dateKey === selectedDateKey;
              const isToday = dateKey === todayKey;

              let stroke = isMonthStart ? 'var(--ring-tick-major)' : 'var(--ring-tick)';
              if (milestone) {
                const meta = CATEGORIES[milestone.category];
                stroke = theme === 'dark' ? meta.colorDark : meta.colorLight;
              } else if (isCompleted) {
                stroke = 'var(--text-primary)';
              } else if (hasBlocks) {
                stroke = theme === 'dark' ? '#5E8FE6' : '#3B6EC4';
              }

              return (
                <g
                  key={dateKey}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredDateKey(dateKey)}
                  onMouseLeave={() => setHoveredDateKey(null)}
                  onClick={() => setSelectedDateKey(dateKey)}
                >
                  <line
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    stroke={isSelected ? 'var(--accent-now)' : stroke}
                    strokeWidth={isSelected ? 3 : milestone || isCompleted ? 2.1 : 1.15}
                    strokeLinecap="round"
                    opacity={isSelected || milestone || isCompleted || hasBlocks ? 1 : 0.6}
                  />
                  {milestone && (
                    <circle cx={dotPos.x} cy={dotPos.y} r="3.4" fill={stroke} />
                  )}
                  {isToday && !milestone && (
                    <circle cx={dotPos.x} cy={dotPos.y} r="3" fill="var(--accent-now)" />
                  )}
                </g>
              );
            })}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex flex-col items-center text-center px-8 max-w-[220px]">
              <span
                className="font-mono-num text-[11px] uppercase tracking-[0.2em]"
                style={{ color: 'var(--text-muted)' }}
              >
                Year Ring
              </span>
              <span className="font-mono-num text-4xl font-semibold tracking-tight mt-0.5">
                {year}
              </span>
              <span
                className="text-xs font-medium mt-2"
                style={{ color: 'var(--text-primary)' }}
              >
                {formatReadableDate(activeKey)}
              </span>
              {activeMilestone ? (
                <span
                  className="text-xs mt-1 font-medium line-clamp-1"
                  style={{
                    color:
                      theme === 'dark'
                        ? CATEGORIES[activeMilestone.category].colorDark
                        : CATEGORIES[activeMilestone.category].colorLight,
                  }}
                >
                  {activeMilestone.title}
                </span>
              ) : (
                <span
                  className="font-mono-num text-[11px] mt-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {activeDayPlan && activeDayPlan.blocks.length > 0
                    ? `${activeDayPlan.blocks.length} blocks planned`
                    : `${completedInYear} / ${totalDays} days checked`}
                </span>
              )}
            </div>
          </div>
        </div>

        <div
          className="mt-4 flex flex-wrap items-center justify-center gap-3 rounded-2xl border px-4 py-3 w-full max-w-[460px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex-1 min-w-[140px]">
            <p className="text-xs font-semibold">{formatReadableDate(selectedDateKey)}</p>
            <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {selectedDateKey}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleCompletedDay(selectedDateKey)}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl border cursor-pointer"
            style={{
              backgroundColor: isSelectedCompleted ? 'var(--text-primary)' : 'transparent',
              borderColor: isSelectedCompleted ? 'var(--text-primary)' : 'var(--border-strong)',
              color: isSelectedCompleted ? 'var(--bg-canvas)' : 'var(--text-primary)',
            }}
          >
            <Check className="w-3.5 h-3.5" />
            {isSelectedCompleted ? 'Checked' : 'Check Day'}
          </button>
          <button
            type="button"
            onClick={() => onOpenDayInPlanner(selectedDateKey)}
            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-xl cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            Plan Day
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <aside
        className="lg:col-span-5 rounded-2xl border p-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">{year} Milestones</h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Anchor your year with a handful of clear dates
            </p>
          </div>
          <span
            className="font-mono-num text-xs px-2 py-0.5 rounded-md"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {yearMilestones.length}
          </span>
        </div>

        <form onSubmit={handleMilestoneSubmit} className="space-y-2.5 mb-5 pb-5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <input
            type="text"
            maxLength={80}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Ship v1, marathon, graduation..."
            className="w-full rounded-xl border px-3 py-2 text-sm"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <div className="flex items-center gap-2">
            <input
              type="date"
              min={`${year}-01-01`}
              max={`${year}-12-31`}
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="flex-1 font-mono-num rounded-xl border px-3 py-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as CategoryId)}
              className="rounded-xl border px-2.5 py-2 text-xs"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              aria-label="Milestone category"
            >
              {CATEGORY_IDS.map((id) => (
                <option key={id} value={id}>
                  {CATEGORIES[id].label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--text-primary)',
                color: 'var(--bg-canvas)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>

        <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
          {yearMilestones.length === 0 ? (
            <p className="text-xs text-center py-6" style={{ color: 'var(--text-muted)' }}>
              No milestones yet for {year}. Add one above to light up the ring.
            </p>
          ) : (
            yearMilestones.map((milestone) => {
              const meta = CATEGORIES[milestone.category];
              const color = theme === 'dark' ? meta.colorDark : meta.colorLight;
              const isSelected = milestone.dateKey === selectedDateKey;
              return (
                <div
                  key={milestone.id}
                  onClick={() => setSelectedDateKey(milestone.dateKey)}
                  className="group flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--bg-subtle)' : 'transparent',
                    borderColor: isSelected ? 'var(--border-strong)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{milestone.title}</p>
                      <p
                        className="font-mono-num text-[11px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {formatReadableDate(milestone.dateKey)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteMilestone(milestone.id);
                    }}
                    className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label="Delete milestone"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
