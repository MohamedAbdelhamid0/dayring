import {
  CATEGORIES,
  CATEGORY_IDS,
  DayData,
  PlannerState,
  ThemeMode,
} from '../types/planner';
import {
  formatDuration,
  formatMinutes,
  formatReadableDate,
  parseDateKey,
} from './time';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsDateTime(dateKey: string, minutes: number): string {
  const base = parseDateKey(dateKey);
  const clamped = Math.max(0, Math.min(1440, minutes));
  const date = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate(),
    Math.floor(clamped / 60),
    clamped % 60,
    0
  );
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}00`;
}

export function exportDayAsIcs(day: DayData): void {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dayring//Local Planner//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const block of day.blocks) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${escapeIcsText(block.id)}@dayring.local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${formatIcsDateTime(day.dateKey, block.startMinutes)}`);
    lines.push(`DTEND:${formatIcsDateTime(day.dateKey, block.endMinutes)}`);
    lines.push(`SUMMARY:${escapeIcsText(block.title)}`);
    lines.push(`CATEGORIES:${escapeIcsText(CATEGORIES[block.category].label)}`);
    if (block.notes) {
      lines.push(`DESCRIPTION:${escapeIcsText(block.notes)}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  triggerDownload(blob, `dayring-${day.dateKey}.ics`);
}

export function exportStateAsJson(state: PlannerState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `dayring-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export function downloadSummaryCard(day: DayData, theme: ThemeMode): void {
  const size = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = theme === 'dark';
  const bg = isDark ? '#0C0C0E' : '#FAF9F6';
  const surface = isDark ? '#141417' : '#FFFFFF';
  const textPrimary = isDark ? '#F4F4F0' : '#18181B';
  const textSecondary = isDark ? '#A1A1AA' : '#57534E';
  const textMuted = isDark ? '#71717A' : '#8C877E';
  const track = isDark ? '#1D1D23' : '#ECEAE2';
  const border = isDark ? '#26262D' : '#E5E2D9';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(48, 48, size - 96, size - 96, 36);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textMuted;
  ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DAYRING · 24H SCHEDULE', 104, 128);

  ctx.fillStyle = textPrimary;
  ctx.font = '600 42px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(formatReadableDate(day.dateKey), 104, 182);

  if (day.intention) {
    ctx.fillStyle = textSecondary;
    ctx.font = 'italic 24px Georgia, serif';
    const clipped =
      day.intention.length > 62 ? `${day.intention.slice(0, 62)}...` : day.intention;
    ctx.fillText(`"${clipped}"`, 104, 226);
  }

  const cx = size / 2;
  const cy = 585;
  const radius = 250;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = track;
  ctx.lineWidth = 54;
  ctx.stroke();

  for (let hour = 0; hour < 24; hour++) {
    const rad = ((hour * 60) / 1440) * Math.PI * 2 - Math.PI / 2;
    const isMajor = hour % 6 === 0;
    const r1 = radius + 42;
    const r2 = radius + (isMajor ? 58 : 50);
    ctx.beginPath();
    ctx.moveTo(cx + r1 * Math.cos(rad), cy + r1 * Math.sin(rad));
    ctx.lineTo(cx + r2 * Math.cos(rad), cy + r2 * Math.sin(rad));
    ctx.strokeStyle = isMajor ? textSecondary : border;
    ctx.lineWidth = isMajor ? 3 : 2;
    ctx.stroke();

    if (isMajor) {
      const lr = radius + 82;
      ctx.fillStyle = textSecondary;
      ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        String(hour).padStart(2, '0'),
        cx + lr * Math.cos(rad),
        cy + lr * Math.sin(rad)
      );
    }
  }

  for (const block of day.blocks) {
    const meta = CATEGORIES[block.category];
    const color = isDark ? meta.colorDark : meta.colorLight;
    const span = block.endMinutes - block.startMinutes;
    const inset = span > 24 ? 3 : 0;
    const startRad = ((block.startMinutes + inset) / 1440) * Math.PI * 2 - Math.PI / 2;
    const endRad = ((block.endMinutes - inset) / 1440) * Math.PI * 2 - Math.PI / 2;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, startRad, endRad);
    ctx.strokeStyle = color;
    ctx.lineWidth = 48;
    ctx.lineCap = 'round';
    ctx.globalAlpha = block.completed ? 0.55 : 0.95;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const totalMinutes = day.blocks.reduce(
    (sum, b) => sum + (b.endMinutes - b.startMinutes),
    0
  );
  const completedCount = day.blocks.filter((b) => b.completed).length;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textMuted;
  ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('PLANNED', cx, cy - 38);

  ctx.fillStyle = textPrimary;
  ctx.font = '600 62px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(formatDuration(totalMinutes), cx, cy + 16);

  ctx.fillStyle = textSecondary;
  ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${completedCount}/${day.blocks.length} blocks done`, cx, cy + 72);

  let legendX = 104;
  const legendY = 1040;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (const id of CATEGORY_IDS) {
    const mins = day.blocks
      .filter((b) => b.category === id)
      .reduce((sum, b) => sum + (b.endMinutes - b.startMinutes), 0);
    if (mins === 0) continue;
    const meta = CATEGORIES[id];
    const color = isDark ? meta.colorDark : meta.colorLight;

    ctx.beginPath();
    ctx.arc(legendX + 8, legendY, 7, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    ctx.fillStyle = textPrimary;
    ctx.font = '500 20px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    const text = `${meta.label} · ${formatDuration(mins)}`;
    ctx.fillText(text, legendX + 24, legendY);
    legendX += ctx.measureText(text).width + 54;
    if (legendX > size - 240) break;
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = textMuted;
  ctx.font = '500 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${day.dateKey} · ${formatMinutes(totalMinutes)}`, size - 104, 1104);

  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, `dayring-${day.dateKey}.png`);
  }, 'image/png');
}
