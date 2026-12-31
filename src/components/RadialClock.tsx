import { useMemo, useRef, useState } from 'react';
import { Check, Pencil, Play, Trash2 } from 'lucide-react';
import { CATEGORIES, ThemeMode, TimeBlock } from '../types/planner';
import {
  angleToMinutes,
  describeArc,
  formatDuration,
  formatMinutes,
  minutesToAngle,
  polarToCartesian,
  snapMinutes,
} from '../utils/time';

interface RadialClockProps {
  blocks: TimeBlock[];
  theme: ThemeMode;
  isToday: boolean;
  nowMinutes: number;
  selectedBlockId: string | null;
  onSelectBlock: (id: string | null) => void;
  onQuickCreateRange: (startMinutes: number, endMinutes: number) => void;
  onStartFocus: (block: TimeBlock) => void;
  onEditBlock: (block: TimeBlock) => void;
  onToggleComplete: (id: string) => void;
  onDeleteBlock: (id: string) => void;
}

const CENTER = 230;
const RING_RADIUS = 158;
const OUTER_TICK_R = 191;
const LABEL_R = 212;

export function RadialClock({
  blocks,
  theme,
  isToday,
  nowMinutes,
  selectedBlockId,
  onSelectBlock,
  onQuickCreateRange,
  onStartFocus,
  onEditBlock,
  onToggleComplete,
  onDeleteBlock,
}: RadialClockProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [dragRange, setDragRange] = useState<{ start: number; end: number } | null>(null);
  const dragOriginRef = useRef<number | null>(null);
  const hasDraggedRef = useRef(false);

  const sortedBlocks = useMemo(
    () => [...blocks].sort((a, b) => a.startMinutes - b.startMinutes),
    [blocks]
  );

  const selectedBlock = useMemo(
    () => (selectedBlockId ? blocks.find((b) => b.id === selectedBlockId) ?? null : null),
    [blocks, selectedBlockId]
  );

  const activeBlock = useMemo(() => {
    if (hoveredId) return blocks.find((b) => b.id === hoveredId) ?? null;
    if (selectedBlock) return selectedBlock;
    if (isToday) {
      return (
        blocks.find((b) => nowMinutes >= b.startMinutes && nowMinutes < b.endMinutes) ??
        null
      );
    }
    return null;
  }, [blocks, hoveredId, selectedBlock, isToday, nowMinutes]);

  const totalPlannedMinutes = useMemo(
    () => blocks.reduce((acc, block) => acc + (block.endMinutes - block.startMinutes), 0),
    [blocks]
  );

  const completedCount = useMemo(
    () => blocks.filter((b) => b.completed).length,
    [blocks]
  );

  const getMinutesFromPointer = (clientX: number, clientY: number): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 460;
    const y = ((clientY - rect.top) / rect.height) * 460;
    const dx = x - CENTER;
    const dy = y - CENTER;
    const distance = Math.hypot(dx, dy);
    if (distance < 95 || distance > 215) return null;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return snapMinutes(angleToMinutes(angle), 15);
  };

  const handleTrackPointerDown = (event: React.PointerEvent<SVGCircleElement>) => {
    const start = getMinutesFromPointer(event.clientX, event.clientY);
    if (start === null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const clampedStart = Math.min(1425, start);
    dragOriginRef.current = clampedStart;
    hasDraggedRef.current = false;
    setDragRange({ start: clampedStart, end: Math.min(1440, clampedStart + 60) });
  };

  const handleTrackPointerMove = (event: React.PointerEvent<SVGCircleElement>) => {
    if (dragOriginRef.current === null) return;
    const current = getMinutesFromPointer(event.clientX, event.clientY);
    if (current === null) return;
    const origin = dragOriginRef.current;
    if (Math.abs(current - origin) >= 15) {
      hasDraggedRef.current = true;
    }
    if (current >= origin) {
      const end = Math.max(origin + 15, Math.min(1440, current));
      setDragRange({ start: origin, end });
    } else {
      const start = Math.max(0, current);
      const end = Math.min(1440, Math.max(start + 15, origin));
      setDragRange({ start, end });
    }
  };

  const handleTrackPointerUp = (event: React.PointerEvent<SVGCircleElement>) => {
    if (dragOriginRef.current === null) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const origin = dragOriginRef.current;
    const finalRange = hasDraggedRef.current
      ? dragRange
      : { start: origin, end: Math.min(1440, origin + 60) };
    dragOriginRef.current = null;
    hasDraggedRef.current = false;
    setDragRange(null);
    if (finalRange && finalRange.end - finalRange.start >= 15) {
      onQuickCreateRange(finalRange.start, finalRange.end);
    }
  };

  const nowAngle = minutesToAngle(nowMinutes);
  const nowInner = polarToCartesian(CENTER, CENTER, RING_RADIUS - 24, nowAngle);
  const nowOuter = polarToCartesian(CENTER, CENTER, RING_RADIUS + 26, nowAngle);
  const nowDot = polarToCartesian(CENTER, CENTER, RING_RADIUS + 29, nowAngle);

  const hourTicks = useMemo(() => {
    return Array.from({ length: 24 }, (_, hour) => {
      const angle = minutesToAngle(hour * 60);
      const isMajor = hour % 6 === 0;
      const isMedium = hour % 3 === 0 && !isMajor;
      const innerR = isMajor ? OUTER_TICK_R - 8 : isMedium ? OUTER_TICK_R - 5 : OUTER_TICK_R - 3;
      const start = polarToCartesian(CENTER, CENTER, innerR, angle);
      const end = polarToCartesian(CENTER, CENTER, OUTER_TICK_R, angle);
      const labelPos = polarToCartesian(CENTER, CENTER, LABEL_R, angle);
      return { hour, isMajor, isMedium, start, end, labelPos };
    });
  }, []);

  const daylightArc = useMemo(
    () => describeArc(CENTER, CENTER, OUTER_TICK_R + 4, 360, 1080),
    []
  );

  const activeCategory = activeBlock ? CATEGORIES[activeBlock.category] : null;
  const activeColor = activeCategory
    ? theme === 'dark'
      ? activeCategory.colorDark
      : activeCategory.colorLight
    : undefined;

  return (
    <div className="relative flex flex-col items-center justify-center w-full select-none">
      <div className="relative w-full max-w-[360px] sm:max-w-[450px] aspect-square">
        <svg
          ref={svgRef}
          viewBox="0 0 460 460"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label="24-hour radial day schedule"
        >
          <path
            d={daylightArc}
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.45"
          />

          {hourTicks.map(({ hour, isMajor, isMedium, start, end, labelPos }) => (
            <g key={hour}>
              <line
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                stroke={isMajor ? 'var(--ring-tick-major)' : 'var(--ring-tick)'}
                strokeWidth={isMajor ? 1.8 : isMedium ? 1.2 : 1}
                strokeLinecap="round"
              />
              {(isMajor || isMedium) && (
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="font-mono-num"
                  fill={isMajor ? 'var(--text-secondary)' : 'var(--text-muted)'}
                  fontSize={isMajor ? '11.5' : '9.5'}
                  fontWeight={isMajor ? '600' : '500'}
                >
                  {String(hour).padStart(2, '0')}
                </text>
              )}
            </g>
          ))}

          <circle
            cx={CENTER}
            cy={CENTER}
            r={RING_RADIUS}
            fill="none"
            stroke="var(--ring-track)"
            strokeWidth="36"
            className="cursor-crosshair touch-none"
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handleTrackPointerMove}
            onPointerUp={handleTrackPointerUp}
            onPointerCancel={handleTrackPointerUp}
          />

          {sortedBlocks.map((block) => {
            const meta = CATEGORIES[block.category];
            const color = theme === 'dark' ? meta.colorDark : meta.colorLight;
            const isSelected = block.id === selectedBlockId;
            const isHovered = block.id === hoveredId;
            const span = block.endMinutes - block.startMinutes;
            const inset = span > 24 ? 3 : 0;
            const d = describeArc(
              CENTER,
              CENTER,
              RING_RADIUS,
              block.startMinutes + inset,
              block.endMinutes - inset
            );
            const midPoint = polarToCartesian(
              CENTER,
              CENTER,
              RING_RADIUS,
              minutesToAngle((block.startMinutes + block.endMinutes) / 2)
            );

            return (
              <g
                key={block.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(block.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === block.id ? null : prev))}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectBlock(isSelected ? null : block.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onStartFocus(block);
                }}
              >
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={isSelected || isHovered ? 38 : 30}
                  strokeLinecap="round"
                  opacity={block.completed && !isHovered && !isSelected ? 0.48 : 0.94}
                  style={{
                    transition: 'stroke-width 180ms ease, opacity 180ms ease',
                  }}
                />
                {block.completed && span >= 45 && (
                  <circle
                    cx={midPoint.x}
                    cy={midPoint.y}
                    r="3"
                    fill="var(--bg-canvas)"
                    opacity="0.9"
                  />
                )}
              </g>
            );
          })}

          {dragRange && (
            <path
              d={describeArc(CENTER, CENTER, RING_RADIUS, dragRange.start, dragRange.end)}
              fill="none"
              stroke="var(--accent-now)"
              strokeWidth="36"
              strokeLinecap="round"
              opacity="0.85"
              className="pointer-events-none"
            />
          )}

          {isToday && (
            <g className="pointer-events-none">
              <line
                x1={nowInner.x}
                y1={nowInner.y}
                x2={nowOuter.x}
                y2={nowOuter.y}
                stroke="var(--accent-now)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx={nowDot.x} cy={nowDot.y} r="4" fill="var(--accent-now)" />
            </g>
          )}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center justify-center text-center px-8 max-w-[225px]">
            {dragRange ? (
              <>
                <span
                  className="text-[11px] uppercase tracking-[0.16em] font-medium mb-1"
                  style={{ color: 'var(--accent-now)' }}
                >
                  New Block
                </span>
                <span className="font-mono-num text-2xl font-semibold tracking-tight">
                  {formatMinutes(dragRange.start)}–{formatMinutes(dragRange.end)}
                </span>
                <span
                  className="font-mono-num text-xs mt-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {formatDuration(dragRange.end - dragRange.start)}
                </span>
              </>
            ) : activeBlock && activeCategory ? (
              <>
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] font-medium mb-1"
                  style={{ color: activeColor }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: activeColor }}
                  />
                  {activeCategory.label}
                </span>
                <p className="text-sm sm:text-base font-semibold leading-snug line-clamp-2">
                  {activeBlock.title}
                </p>
                <span
                  className="font-mono-num text-xs mt-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {formatMinutes(activeBlock.startMinutes)} – {formatMinutes(activeBlock.endMinutes)}
                  {' · '}
                  {formatDuration(activeBlock.endMinutes - activeBlock.startMinutes)}
                </span>
              </>
            ) : (
              <>
                <span
                  className="text-[11px] uppercase tracking-[0.18em] font-medium mb-1"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {isToday ? 'Now' : 'Planned'}
                </span>
                <span className="font-mono-num text-3xl sm:text-4xl font-semibold tracking-tight">
                  {isToday ? formatMinutes(nowMinutes) : formatDuration(totalPlannedMinutes)}
                </span>
                <span
                  className="text-xs mt-2 font-mono-num"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {blocks.length === 0
                    ? 'Tap or drag ring'
                    : `${completedCount}/${blocks.length} done · ${formatDuration(totalPlannedMinutes)}`}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {selectedBlock ? (
        <div
          className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-2xl border px-3.5 py-2.5 w-full max-w-[440px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <button
            type="button"
            onClick={() => onStartFocus(selectedBlock)}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl cursor-pointer"
            style={{
              backgroundColor: 'var(--text-primary)',
              color: 'var(--bg-canvas)',
            }}
          >
            <Play className="w-3.5 h-3.5" />
            Focus
          </button>
          <button
            type="button"
            onClick={() => onToggleComplete(selectedBlock.id)}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl border cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Check className="w-3.5 h-3.5" />
            {selectedBlock.completed ? 'Undo' : 'Done'}
          </button>
          <button
            type="button"
            onClick={() => onEditBlock(selectedBlock)}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl border cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDeleteBlock(selectedBlock.id)}
            aria-label="Delete selected block"
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-xl cursor-pointer"
            style={{ color: 'var(--accent-now)' }}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <p
          className="text-xs mt-2 tracking-wide text-center"
          style={{ color: 'var(--text-muted)' }}
        >
          Tap or drag the ring to add a block · Tap any colored arc to edit or focus
        </p>
      )}
    </div>
  );
}
