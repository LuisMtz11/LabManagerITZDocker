import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Check, AlertCircle, AlertTriangle, HelpCircle, Info, X } from 'lucide-react';

// Estado global para capturar el último elemento interactuado (botón o parámetro/input)
let lastInteractedElement = null;
let lastInteractedRect = null;

if (typeof window !== 'undefined') {
  const recordInteraction = (e) => {
    // Ignorar clics dentro de las mismas alertas
    if (e.target && e.target.closest && e.target.closest('[data-custom-alert]')) return;

    const control = e.target.closest
      ? e.target.closest('button, input, select, textarea, [role="button"], a, label')
      : null;
    const el = control || e.target;
    if (el) {
      lastInteractedElement = el;
      if (typeof el.getBoundingClientRect === 'function') {
        lastInteractedRect = el.getBoundingClientRect();
      }
    }
  };

  window.addEventListener('pointerdown', recordInteraction, true);
  window.addEventListener('click', recordInteraction, true);
  window.addEventListener('focusin', recordInteraction, true);
}

let alertDispatch = null;
let closeAllDispatch = null;

/**
 * Contenedor global de alertas montado en la raíz de la aplicación (App.jsx)
 */
export const CustomAlertContainer = () => {
  // 1. Notificación de éxito flotante (Toast)
  const [toast, setToast] = useState(null);
  const toastResolver = useRef(null);

  // 2. Diálogo modal/popover que requiere acción (Idéntico a Eliminar en Users.jsx y Cerrar Sesión en NavBar)
  const [actionModal, setActionModal] = useState(null);
  const modalResolver = useRef(null);

  // 3. Alerta de error o advertencia anclada justo debajo del botón/parámetro
  const [anchoredError, setAnchoredError] = useState(null);
  const errorResolver = useRef(null);

  // ── Cierres ──
  const closeToast = useCallback((confirmed = true) => {
    setToast(null);
    if (toastResolver.current) {
      toastResolver.current({ isConfirmed: Boolean(confirmed), isDismissed: !confirmed });
      toastResolver.current = null;
    }
  }, []);

  const closeActionModal = useCallback((confirmed = false) => {
    setActionModal(null);
    if (modalResolver.current) {
      modalResolver.current({
        isConfirmed: Boolean(confirmed),
        isDenied: false,
        isDismissed: !confirmed,
        value: Boolean(confirmed),
      });
      modalResolver.current = null;
    }
  }, []);

  const closeAnchoredError = useCallback(() => {
    setAnchoredError(null);
    if (errorResolver.current) {
      errorResolver.current({ isConfirmed: false, isDismissed: true });
      errorResolver.current = null;
    }
  }, []);

  // ── Dispatcher central ──
  useEffect(() => {
    alertDispatch = (options, resolve) => {
      const isAction = Boolean(
        options.showCancelButton ||
        options.requireAction ||
        options.icon === 'question'
      );

      const isSuccessNotification = Boolean(
        !isAction && (
          options.icon === 'success' ||
          (options.title && /éxito|exito|guardado|actualizado|creado|descargado|completado|eliminad[oa]/i.test(options.title))
        )
      );

      // CASO 1: Requiere acción -> Popover con animate-fade-in anclado al botón (estilo Users.jsx y Cerrar Sesión)
      if (isAction) {
        if (modalResolver.current) {
          modalResolver.current({ isConfirmed: false, isDismissed: true });
        }
        modalResolver.current = resolve;

        let targetEl = options.target
          ? (typeof options.target === 'string' ? document.querySelector(options.target) : options.target)
          : lastInteractedElement;

        let rect = null;
        if (targetEl && typeof targetEl.getBoundingClientRect === 'function' && document.body.contains(targetEl)) {
          rect = targetEl.getBoundingClientRect();
        } else if (lastInteractedRect && lastInteractedRect.width > 0) {
          rect = lastInteractedRect;
        }

        setActionModal({
          ...options,
          rect,
        });
        return;
      }

      // CASO 2: Éxito -> Notificación flotante (Toast) en la esquina superior
      if (isSuccessNotification) {
        if (toastResolver.current) {
          toastResolver.current({ isConfirmed: true, isDismissed: false });
        }
        toastResolver.current = resolve;
        setToast(options);
        setAnchoredError(null);
        return;
      }

      // CASO 3: Errores / advertencias -> Anclado justo debajo del botón o parámetro que causó el error
      if (errorResolver.current) {
        errorResolver.current({ isConfirmed: false, isDismissed: true });
      }
      errorResolver.current = resolve;

      let targetEl = null;
      if (options.target) {
        targetEl = typeof options.target === 'string'
          ? document.querySelector(options.target)
          : options.target;
      }
      if (!targetEl) {
        targetEl = lastInteractedElement;
      }

      let rect = null;
      if (targetEl && typeof targetEl.getBoundingClientRect === 'function' && document.body.contains(targetEl)) {
        rect = targetEl.getBoundingClientRect();
      } else if (lastInteractedRect && lastInteractedRect.width > 0) {
        rect = lastInteractedRect;
      }

      setAnchoredError({
        ...options,
        rect,
      });
    };

    closeAllDispatch = () => {
      closeToast();
      closeActionModal();
      closeAnchoredError();
    };

    return () => {
      alertDispatch = null;
      closeAllDispatch = null;
    };
  }, [closeToast, closeActionModal, closeAnchoredError]);

  // Timer para Toast de éxito
  useEffect(() => {
    if (!toast) return;
    const duration = toast.timer || 3000;
    const id = setTimeout(() => closeToast(true), duration);
    return () => clearTimeout(id);
  }, [toast, closeToast]);

  // Timer para Error anclado
  useEffect(() => {
    if (!anchoredError) return;
    const duration = anchoredError.timer || 4500;
    const id = setTimeout(() => closeAnchoredError(), duration);
    return () => clearTimeout(id);
  }, [anchoredError, closeAnchoredError]);

  // Tecla Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (actionModal) closeActionModal(false);
        if (anchoredError) closeAnchoredError();
        if (toast) closeToast();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actionModal, anchoredError, toast, closeActionModal, closeAnchoredError, closeToast]);

  // Estilo del botón confirmar en modal de acción (como Cerrar Sesión y Users.jsx)
  const getActionConfirmClass = (opts) => {
    const color = (opts?.confirmButtonColor || '').toLowerCase();
    const title = (opts?.title || '').toLowerCase();
    const text = (opts?.text || '').toLowerCase();
    const btnText = (opts?.confirmButtonText || '').toLowerCase();

    if (color === '#16a34a' || color === '#22c55e' || color.includes('green') || btnText.includes('aprobar')) {
      return 'text-emerald-600 hover:bg-emerald-50';
    }

    if (
      color === '#dc2626' || color === '#ef4444' || color === '#d33' || color.includes('red') ||
      title.includes('eliminar') || title.includes('rechazar') || title.includes('cerrar') || title.includes('baja') ||
      text.includes('eliminar') || text.includes('permanente') ||
      btnText.includes('eliminar') || btnText.includes('rechazar') || btnText.includes('salir')
    ) {
      return 'text-red-600 hover:bg-red-50';
    }

    return 'text-blue-600 hover:bg-blue-50';
  };

  // Posicionamiento dinámico del popover de confirmación (estilo Users.jsx con animate-fade-in)
  const getActionAnchorStyle = (rect) => {
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      return {
        overlayClass: 'fixed inset-0 bg-slate-900/25 backdrop-blur-[1px] animate-fade-in z-[9998]',
        cardStyle: {
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '14rem',
        },
      };
    }

    const popoverWidth = 224; // 14rem = 224px (w-56)
    const spaceBelow = window.innerHeight - rect.bottom;
    const showAbove = spaceBelow < 130 && rect.top > 130;

    // Alinear con el borde derecho del botón (como `absolute right-0 top-full mt-2 w-56` en Users.jsx)
    let left = rect.right - popoverWidth;
    left = Math.max(12, Math.min(window.innerWidth - popoverWidth - 12, left));

    const cardStyle = {
      position: 'fixed',
      left: `${left}px`,
      width: `${popoverWidth}px`,
    };

    if (showAbove) {
      cardStyle.bottom = `${window.innerHeight - rect.top + 6}px`;
    } else {
      cardStyle.top = `${rect.bottom + 6}px`;
    }

    return {
      overlayClass: 'fixed inset-0 z-[9998]', // Overlay invisible para cerrar al hacer clic fuera, igual que en Users.jsx
      cardStyle,
    };
  };

  // Posicionamiento dinámico del error anclado
  const getErrorAnchorStyle = (rect) => {
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      return {
        style: {
          bottom: '24px',
          left: '50%',
          transform: 'translateX(-50%)',
          maxWidth: '340px',
        },
        showAbove: false,
        arrowLeft: 0,
      };
    }

    const spaceBelow = window.innerHeight - rect.bottom;
    const showAbove = spaceBelow < 120 && rect.top > 120;
    const cardWidth = Math.min(320, window.innerWidth - 32);

    let left = rect.left + rect.width / 2 - cardWidth / 2;
    left = Math.max(16, Math.min(window.innerWidth - cardWidth - 16, left));

    const targetCenter = rect.left + rect.width / 2;
    const arrowLeft = Math.max(16, Math.min(cardWidth - 28, targetCenter - left - 6));

    const style = {
      position: 'fixed',
      left: `${left}px`,
      width: `${cardWidth}px`,
    };

    if (showAbove) {
      style.bottom = `${window.innerHeight - rect.top + 8}px`;
    } else {
      style.top = `${rect.bottom + 8}px`;
    }

    return { style, showAbove, arrowLeft, isAnchored: true };
  };

  return (
    <>
      {/* ═════════════════════════════════════════════════════════════════
          1. NOTIFICACIÓN DE ÉXITO (Toast Flotante en la esquina superior)
          ═════════════════════════════════════════════════════════════════ */}
      {toast && (
        <div
          data-custom-alert="toast"
          className="fixed top-5 right-5 z-[9999] pointer-events-auto animate-fade-in"
        >
          <div className="flex items-start gap-3 bg-white border border-emerald-200/90 shadow-xl rounded-xl p-3.5 pr-4 min-w-[280px] max-w-sm">
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
              <Check size={16} strokeWidth={2.5} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800 leading-tight">
                {toast.title}
              </p>
              {toast.text && (
                <p className="text-xs text-slate-500 mt-0.5 leading-snug break-words">
                  {toast.text}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => closeToast(true)}
              className="text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors cursor-pointer"
              title="Cerrar notificación"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════
          2. ACCIÓN REQUERIDA (Popover idéntico al botón Eliminar de Users.jsx)
          ═════════════════════════════════════════════════════════════════ */}
      {actionModal && (() => {
        const { overlayClass, cardStyle } = getActionAnchorStyle(actionModal.rect);

        return (
          <div data-custom-alert="action" className="pointer-events-auto">
            {/* Overlay invisible para cerrar el popover al hacer clic fuera */}
            <div
              className={overlayClass}
              onClick={() => {
                if (actionModal.allowOutsideClick !== false) {
                  closeActionModal(false);
                }
              }}
            />

            {/* Tarjeta con animate-fade-in idéntica al componente Eliminar de Users.jsx */}
            <div
              style={cardStyle}
              className="bg-white rounded-lg shadow-lg border border-slate-200 z-[9999] animate-fade-in overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-semibold text-slate-800">
                  {actionModal.title}
                </p>
                {actionModal.text && (
                  <p className="text-xs text-slate-500 mt-0.5 leading-normal break-words">
                    {actionModal.text}
                  </p>
                )}
              </div>
              <div className="flex">
                <button
                  type="button"
                  onClick={() => closeActionModal(false)}
                  className="flex-1 px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors border-r border-slate-100 cursor-pointer text-center"
                >
                  {actionModal.cancelButtonText || 'Cancelar'}
                </button>
                <button
                  type="button"
                  onClick={() => closeActionModal(true)}
                  className={`flex-1 px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer text-center ${getActionConfirmClass(actionModal)}`}
                >
                  {actionModal.confirmButtonText || 'Eliminar'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ═════════════════════════════════════════════════════════════════
          3. ALERTA DE ERROR / PARÁMETRO (Justo debajo del botón/parámetro)
          ═════════════════════════════════════════════════════════════════ */}
      {anchoredError && (() => {
        const { style, showAbove, arrowLeft, isAnchored } = getErrorAnchorStyle(anchoredError.rect);
        const isWarning = anchoredError.icon === 'warning';

        return (
          <div
            data-custom-alert="error"
            style={style}
            className={`fixed z-[9999] bg-white rounded-lg shadow-2xl p-3.5 animate-fade-in text-left pointer-events-auto border ${
              isWarning ? 'border-amber-200' : 'border-red-200'
            }`}
          >
            {/* Flecha indicadora apuntando directamente al botón o parámetro */}
            {isAnchored && (
              <div
                style={{ left: `${arrowLeft}px` }}
                className={`absolute w-3 h-3 bg-white transform rotate-45 ${
                  showAbove
                    ? `-bottom-1.5 border-b border-r ${isWarning ? 'border-amber-200' : 'border-red-200'}`
                    : `-top-1.5 border-t border-l ${isWarning ? 'border-amber-200' : 'border-red-200'}`
                }`}
              />
            )}

            <div className="flex items-start gap-2.5 relative z-10">
              <div
                className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                  isWarning ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600'
                }`}
              >
                {isWarning ? (
                  <AlertTriangle size={15} strokeWidth={2.5} />
                ) : (
                  <AlertCircle size={15} strokeWidth={2.5} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p
                  className={`text-xs font-bold leading-tight ${
                    isWarning ? 'text-amber-800' : 'text-red-700'
                  }`}
                >
                  {anchoredError.title}
                </p>
                {anchoredError.text && (
                  <p className="text-xs text-slate-600 mt-1 leading-snug break-words">
                    {anchoredError.text}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeAnchoredError}
                className="text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors cursor-pointer"
                title="Cerrar"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        );
      })()}
    </>
  );
};

/**
 * Función principal compatible con Swal.fire() y llamadas directas
 */
export const showAlert = (titleOrOptions, maybeText, maybeIcon) => {
  return new Promise((resolve) => {
    let opts = {};
    if (typeof titleOrOptions === 'object' && titleOrOptions !== null) {
      opts = { ...titleOrOptions };
    } else {
      opts = {
        title: titleOrOptions || '',
        text: maybeText || '',
        icon: maybeIcon || '',
      };
    }

    if (alertDispatch) {
      alertDispatch(opts, resolve);
    } else {
      console.warn('[CustomAlert] CustomAlertContainer no está montado en la aplicación.');
      resolve({ isConfirmed: true, isDenied: false, isDismissed: false });
    }
  });
};

export const Swal = {
  fire: showAlert,
  close: () => {
    if (closeAllDispatch) {
      closeAllDispatch();
    }
  },
  // Accesos directos convenientes
  toast: (title, text) => showAlert({ icon: 'success', title, text }),
  success: (title, text) => showAlert({ icon: 'success', title, text }),
  error: (title, text, target) => showAlert({ icon: 'error', title, text, target }),
  confirm: (title, text, options = {}) =>
    showAlert({ title, text, showCancelButton: true, ...options }),
};

export default Swal;
