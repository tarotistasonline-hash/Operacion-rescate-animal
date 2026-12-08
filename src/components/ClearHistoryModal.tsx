import React from 'react';
import { Trash2, X } from 'lucide-react';

interface ClearHistoryModalProps {
  open: boolean;
  highScore: number;
  totalSavedAllTime: number;
  onConfirm: () => void;
  onClose: () => void;
}

export const ClearHistoryModal: React.FC<ClearHistoryModalProps> = ({
  open,
  highScore,
  totalSavedAllTime,
  onConfirm,
  onClose,
}) => {
  if (!open) return null;

  const handleConfirm = () => {
    onConfirm();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-history-modal-title"
    >
      <div className="w-full max-w-md bg-[#142a21] border border-rose-800/70 rounded-2xl p-5 sm:p-6 shadow-2xl flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-rose-300 flex items-center gap-1.5 mb-1">
              <Trash2 className="w-4 h-4 text-rose-400" />
              <span>Restablecer progreso local</span>
            </p>
            <h2
              id="clear-history-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-[#f5f1e6]"
            >
              ¿Limpiar historial y récords?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-emerald-800/70 text-emerald-200 hover:bg-emerald-900/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
          Se borrarán tu récord actual (
          <strong className="font-mono-tabular text-amber-300">
            {highScore.toLocaleString('es-ES')} pts
          </strong>
          ) y el total de fauna salvada (
          <strong className="font-mono-tabular text-emerald-300">
            {totalSavedAllTime}
          </strong>
          ) guardados en este dispositivo.
        </p>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleConfirm}
            className="flex-1 min-h-[42px] py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>Sí, limpiar historial</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] py-2.5 px-4 rounded-xl border border-emerald-800/70 text-emerald-100 hover:bg-emerald-900/40 text-xs sm:text-sm font-medium transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};
