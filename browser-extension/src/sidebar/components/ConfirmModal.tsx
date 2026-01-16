import { AlertTriangle, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!isOpen) return null;

  const accentColor = variant === 'danger' ? 'var(--accent-red)' : 'var(--accent-yellow)';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-sm rounded-lg bg-[var(--bg-primary)] p-4 shadow-xl mx-4">
        <div className="flex items-start gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: `color-mix(in srgb, ${accentColor} 15%, transparent)` }}
          >
            <AlertTriangle className="h-5 w-5" style={{ color: accentColor }} />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-[var(--text-primary)]">{title}</h3>
              <button
                onClick={onCancel}
                className="p-1 rounded text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{message}</p>
          </div>
        </div>

        <div className="mt-4 flex gap-2 justify-end">
          <button
            onClick={onCancel}
            className={cn(
              'px-4 py-2 rounded-lg border border-[var(--border-default)]',
              'text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            )}
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={cn(
              'px-4 py-2 rounded-lg text-sm font-medium text-white',
              variant === 'danger'
                ? 'bg-[var(--accent-red)] hover:bg-[var(--accent-red)]/90'
                : 'bg-[var(--accent-yellow)] hover:bg-[var(--accent-yellow)]/90'
            )}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
