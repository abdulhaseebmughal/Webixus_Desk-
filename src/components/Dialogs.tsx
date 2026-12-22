import type { ConfirmDialogState, UndoAction } from '../types';
import { CloseIcon } from './Icons';

export function ConfirmDialog({
  dialog,
  onCancel,
}: {
  dialog: ConfirmDialogState | null;
  onCancel: () => void;
}) {
  if (!dialog) return null;

  return (
    <div
      className="wd-modal-backdrop"
      style={{ zIndex: 65 }}
      data-confirm-dialog="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div className="wd-modal" style={{ maxWidth: 460 }}>
        <div className="wd-row-between">
          <h2 id="confirm-title" className="wd-h2">
            {dialog.title}
          </h2>
          <button
            type="button"
            className="wd-btn wd-btn-sm"
            aria-label="Close confirmation"
            onClick={onCancel}
          >
            <CloseIcon />
          </button>
        </div>
        <p style={{ margin: 0 }}>{dialog.message}</p>
        <div className="wd-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="wd-btn" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="wd-btn wd-btn-danger"
            onClick={() => {
              dialog.onConfirm();
            }}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function UndoBar({
  undo,
  onUndo,
  onDismiss,
}: {
  undo: UndoAction | null;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  if (!undo) return null;

  return (
    <div className="wd-undo-bar" role="status" aria-live="polite">
      <span>{undo.label}</span>
      <button type="button" className="wd-undo-btn" onClick={onUndo}>
        Undo
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        style={{
          border: 'none',
          background: 'transparent',
          color: 'inherit',
          display: 'inline-flex',
          padding: 4,
        }}
      >
        <CloseIcon />
      </button>
    </div>
  );
}
