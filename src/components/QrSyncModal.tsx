import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ShieldCheck, Smartphone, X } from 'lucide-react';
import { DayData, ThemeMode, YearMilestone } from '../types/planner';
import { createSyncUrl } from '../utils/sync';
import { formatReadableDate } from '../utils/time';

interface QrSyncModalProps {
  isOpen: boolean;
  day: DayData;
  milestones: YearMilestone[];
  completedDays: string[];
  theme: ThemeMode;
  onClose: () => void;
}

export function QrSyncModal({
  isOpen,
  day,
  milestones,
  completedDays,
  theme,
  onClose,
}: QrSyncModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [syncUrl, setSyncUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setError('');
    setCopied(false);

    void (async () => {
      try {
        const url = await createSyncUrl(day, milestones, completedDays);
        if (!active) return;
        setSyncUrl(url);
        const dataUrl = await QRCode.toDataURL(url, {
          width: 260,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: {
            dark: theme === 'dark' ? '#F4F4F0' : '#18181B',
            light: theme === 'dark' ? '#141417' : '#FFFFFF',
          },
        });
        if (active) setQrDataUrl(dataUrl);
      } catch {
        if (active) {
          setError('Schedule is too large for a single QR code. Use JSON export instead.');
          setQrDataUrl(null);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [isOpen, day, milestones, completedDays, theme]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isLocalhost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  const handleCopy = async () => {
    if (!syncUrl) return;
    try {
      await navigator.clipboard.writeText(syncUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      return;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(12, 12, 14, 0.45)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-modal)',
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Sync to phone via QR code"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
            <h2 className="text-base font-semibold tracking-tight">Sync to Phone</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg transition-opacity hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            aria-label="Close sync modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs mb-4 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Scan this QR code with your phone camera to transfer{' '}
          <strong>{formatReadableDate(day.dateKey)}</strong> and your 2027 milestones instantly.
        </p>

        <div
          className="flex items-center justify-center rounded-2xl border p-4 mb-4 min-h-[268px]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {error ? (
            <p className="text-xs text-center px-4" style={{ color: 'var(--accent-now)' }}>
              {error}
            </p>
          ) : qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR code to sync schedule to phone"
              width={240}
              height={240}
              className="rounded-lg"
            />
          ) : (
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Generating QR...
            </span>
          )}
        </div>

        {syncUrl && (
          <button
            type="button"
            onClick={handleCopy}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border text-xs font-medium cursor-pointer mb-3 transition-colors"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Sync Link Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Direct Sync Link
              </>
            )}
          </button>
        )}

        <div
          className="flex items-start gap-2 rounded-xl px-3 py-2.5 text-[11px] leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--text-muted)',
          }}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Zero-server transfer via local URL hash. Your schedule never touches any cloud server.
            {isLocalhost ? ' Deploy to GitHub Pages so your phone can open this link.' : ''}
          </span>
        </div>
      </div>
    </div>
  );
}
