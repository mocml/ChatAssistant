import React, { useState, useEffect } from 'react';
import { CheckCircle } from 'lucide-react';

interface ToastMessage {
  id: string;
  message: string;
}

export const Toast: React.FC = () => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const handleShowToast = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      const id = Math.random().toString(36).substring(2, 9);
      const message = customEvent.detail;
      
      setToasts((prev) => [...prev, { id, message }]);

      // Automatically remove toast after 3 seconds
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    };

    window.addEventListener('show-toast', handleShowToast);
    return () => window.removeEventListener('show-toast', handleShowToast);
  }, []);

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 md:left-auto md:right-6 md:translate-x-0 z-[9999] flex flex-col gap-2 pointer-events-none select-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-center gap-2.5 px-4 py-3 bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 shadow-xl rounded-2xl animate-in slide-in-from-bottom-5 fade-in duration-300 pointer-events-auto backdrop-blur-md"
        >
          <CheckCircle className="size-4 text-emerald-500 shrink-0" />
          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50 leading-none">
            {toast.message}
          </span>
        </div>
      ))}
    </div>
  );
};

export const showToast = (message: string) => {
  window.dispatchEvent(new CustomEvent('show-toast', { detail: message }));
};
