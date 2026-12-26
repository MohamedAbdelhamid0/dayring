import { useEffect, useState } from 'react';
import { Check, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { CATEGORIES, ThemeMode, TimeBlock } from '../types/planner';
import { playCompletionChime } from '../utils/sound';

interface FocusOverlayProps {
  block: TimeBlock | null;
  theme: ThemeMode;
  onClose: () => void;
  onCompleteBlock: (id: string) => void;
}

const PRESET_MINUTES = [25, 45, 60];

export function FocusOverlay({
  block,
  theme,
  onClose,
  onCompleteBlock,
}: FocusOverlayProps) {
  const [totalSeconds, setTotalSeconds] = useState(1500);
  const [remainingSeconds, setRemainingSeconds] = useState(1500);
  const [running, setRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    if (!block) return;
    const blockSeconds = Math.max(
      300,
      Math.min(7200, (block.endMinutes - block.startMinutes) * 60)
    );
    setTotalSeconds(blockSeconds);
    setRemainingSeconds(blockSeconds);
    setRunning(true);
  }, [block]);

  useEffect(() => {
    if (!block || !running) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (soundEnabled) playCompletionChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [block, running, soundEnabled]);

  useEffect(() => {
    if (!block) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.code === 'Space') {
        e.preventDefault();
        setRunning((r) => !r);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [block, onClose]);

  if (!block) return null;

  const meta = CATEGORIES[block.category];
  const color = theme === 'dark' ? meta.colorDark : meta.colorLight;
  const radius = 128;
  const circumference = 2 * Math.PI * radius;
  const progress = totalSeconds > 0 ? 1 - remainingSeconds / totalSeconds : 1;
  const dashOffset = circumference * (1 - progress);

  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const timeDisplay = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const selectPreset = (minutes: number) => {
    const secsVal = minutes * 60;
    setTotalSeconds(secsVal);
    setRemainingSeconds(secsVal);
    setRunning(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6"
      style={{
        backgroundColor: 'var(--bg-canvas)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Focus timer"
    >
      <div className="absolute top-6 right-6 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSoundEnabled((s) => !s)}
          className="p-2.5 rounded-xl border transition-colors cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          aria-label={soundEnabled ? 'Mute chime' : 'Enable chime'}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-2.5 rounded-xl border transition-colors cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          aria-label="Exit focus mode"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <span
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-medium mb-3"
        style={{ color }}
      >
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
        {meta.label}
      </span>

      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-center max-w-md mb-8">
        {block.title}
      </h2>

      <div className="relative w-[300px] h-[300px] flex items-center justify-center mb-8">
        <svg viewBox="0 0 300 300" className="w-full h-full -rotate-90">
          <circle
            cx="150"
            cy="150"
            r={radius}
            fill="none"
            stroke="var(--ring-track)"
            strokeWidth="12"
          />
          <circle
            cx="150"
            cy="150"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 600ms linear' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono-num text-5xl font-semibold tracking-tight">
            {timeDisplay}
          </span>
          <span
            className="text-xs mt-2 uppercase tracking-[0.16em]"
            style={{ color: 'var(--text-muted)' }}
          >
            {remainingSeconds === 0 ? 'Complete' : running ? 'In Focus' : 'Paused'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-6">
        {PRESET_MINUTES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => selectPreset(m)}
            className="font-mono-num text-xs px-3 py-1.5 rounded-full border cursor-pointer transition-colors"
            style={{
              backgroundColor: totalSeconds === m * 60 ? 'var(--bg-subtle)' : 'transparent',
              borderColor:
                totalSeconds === m * 60 ? 'var(--border-strong)' : 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {m}m
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setRemainingSeconds(totalSeconds);
            setRunning(false);
          }}
          className="p-3 rounded-xl border cursor-pointer"
          style={{
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
          aria-label="Reset timer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-medium cursor-pointer transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--text-primary)',
            color: 'var(--bg-canvas)',
          }}
        >
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {running ? 'Pause' : 'Resume'}
        </button>

        <button
          type="button"
          onClick={() => {
            onCompleteBlock(block.id);
            onClose();
          }}
          className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border text-sm font-medium cursor-pointer"
          style={{
            borderColor: color,
            color,
          }}
        >
          <Check className="w-4 h-4" />
          Done
        </button>
      </div>

      {block.notes && (
        <p
          className="text-sm font-editorial italic mt-8 max-w-md text-center"
          style={{ color: 'var(--text-secondary)' }}
        >
          "{block.notes}"
        </p>
      )}
    </div>
  );
}
