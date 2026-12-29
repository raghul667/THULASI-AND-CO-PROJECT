import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ToastContext = createContext(null);

let nextToastId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ type = 'info', title, message, duration = 4500 }) => {
      const id = nextToastId++;
      setToasts((prev) => [...prev, { id, type, title, message }]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }

      return id;
    },
    [removeToast]
  );

  useEffect(() => {
    const onNetworkError = (event) => {
      const detail = event?.detail || {};
      showToast({
        type: 'error',
        title: detail.title || 'Connectivity Notice',
        message: detail.message || "Unable to communicate with Srii Thulasi Trader's API server.",
        duration: 6000,
      });
    };
    window.addEventListener('thulasy:network-error', onNetworkError);
    return () => window.removeEventListener('thulasy:network-error', onNetworkError);
  }, [showToast]);

  const success = useCallback(
    (message, title = 'Success') => showToast({ type: 'success', title, message }),
    [showToast]
  );

  const error = useCallback(
    (message, title = 'Action Required') =>
      showToast({ type: 'error', title, message, duration: 5500 }),
    [showToast]
  );

  const info = useCallback(
    (message, title = 'Notice') => showToast({ type: 'info', title, message }),
    [showToast]
  );

  return (
    <ToastContext.Provider
      value={{ toasts, showToast, removeToast, success, error, info }}
    >
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
