import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, HeartHandshake, X } from 'lucide-react';

interface DonationLinks {
  paypalUrl: string | null;
  mercadoPagoUrl: string | null;
  mercadoPagoAlias: string | null;
}

interface DonationModalProps {
  open: boolean;
  onClose: () => void;
}

function isSafeHttpsUrl(rawUrl: string | null): rawUrl is string {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const DonationModal: React.FC<DonationModalProps> = ({ open, onClose }) => {
  const [links, setLinks] = useState<DonationLinks>({
    paypalUrl: null,
    mercadoPagoUrl: null,
    mercadoPagoAlias: null,
  });
  const [loading, setLoading] = useState(false);
  const [copiedAlias, setCopiedAlias] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setCopiedAlias(false);

    fetch('/api/donation-links')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('HTTP error'))))
      .then((data: Partial<DonationLinks>) => {
        if (!active) return;
        setLinks({
          paypalUrl: isSafeHttpsUrl(data.paypalUrl ?? null) ? data.paypalUrl ?? null : null,
          mercadoPagoUrl: isSafeHttpsUrl(data.mercadoPagoUrl ?? null)
            ? data.mercadoPagoUrl ?? null
            : null,
          mercadoPagoAlias:
            typeof data.mercadoPagoAlias === 'string' && data.mercadoPagoAlias.length > 0
              ? data.mercadoPagoAlias
              : null,
        });
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleCopyAlias = async () => {
    if (!links.mercadoPagoAlias) return;
    try {
      await navigator.clipboard.writeText(links.mercadoPagoAlias);
      setCopiedAlias(true);
      window.setTimeout(() => setCopiedAlias(false), 2500);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donation-modal-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#142a21] border border-emerald-700/70 rounded-2xl p-5 sm:p-6 shadow-2xl flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-amber-300 flex items-center gap-1.5 mb-1">
              <HeartHandshake className="w-4 h-4 text-amber-400" />
              <span>Colaboración voluntaria</span>
            </p>
            <h2
              id="donation-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-[#f5f1e6]"
            >
              Apoyar nuevos proyectos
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
          Si disfrutas <strong>Rescatando animalitos del acecho de cazadores furtivos</strong>, puedes colaborar para crear más juegos concientizadores y de educación ambiental.
        </p>

        {loading ? (
          <p className="text-xs text-emerald-200/75 py-4 text-center">
            Cargando medios de donación...
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {/* PayPal Option */}
            <div className="bg-[#0f221b] border border-sky-700/50 rounded-xl p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-sky-300">PayPal</span>
                <span className="text-[11px] text-emerald-200/70">Donación internacional</span>
              </div>
              {links.paypalUrl ? (
                <a
                  href={links.paypalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors flex items-center justify-center gap-2"
                >
                  <span>Donar con PayPal</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <p className="text-xs text-emerald-200/70 leading-relaxed">
                  Enlace pendiente de configuración por el creador (variable{' '}
                  <code className="font-mono-tabular text-sky-200">PAYPAL_DONATE_URL</code>).
                </p>
              )}
            </div>

            {/* Mercado Pago Option */}
            <div className="bg-[#0f221b] border border-cyan-600/50 rounded-xl p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-bold text-cyan-300">Mercado Pago</span>
                <span className="text-[11px] text-emerald-200/70">Latinoamérica · Link o Alias</span>
              </div>

              {links.mercadoPagoUrl ? (
                <a
                  href={links.mercadoPagoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-sm transition-colors flex items-center justify-center gap-2"
                >
                  <span>Donar con Mercado Pago</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : null}

              {links.mercadoPagoAlias ? (
                <div className="flex items-center justify-between gap-2 bg-[#142a21] border border-emerald-800/60 rounded-lg px-3 py-2">
                  <div className="min-w-0">
                    <span className="block text-[10px] text-emerald-200/70">Alias Mercado Pago</span>
                    <span className="font-mono-tabular text-xs font-semibold text-[#f5f1e6] truncate block">
                      {links.mercadoPagoAlias}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyAlias}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-xs font-semibold text-cyan-200 flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    {copiedAlias ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              ) : null}

              {!links.mercadoPagoUrl && !links.mercadoPagoAlias ? (
                <p className="text-xs text-emerald-200/70 leading-relaxed">
                  Enlace o alias pendiente de configuración por el creador (variables{' '}
                  <code className="font-mono-tabular text-cyan-200">MERCADOPAGO_DONATE_URL</code> o{' '}
                  <code className="font-mono-tabular text-cyan-200">MERCADOPAGO_ALIAS</code>).
                </p>
              ) : null}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] py-2.5 px-4 rounded-xl border border-emerald-800/70 text-emerald-100 hover:bg-emerald-900/40 text-xs font-medium transition-colors"
        >
          Volver al juego
        </button>
      </div>
    </div>
  );
};
