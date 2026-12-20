import { useEffect, useState } from 'react';
import { CloseIcon, StarIcon } from './Icons';

export interface ToastNotice {
  id: string;
  label: string;
  title: string;
  description: string;
}

interface AchievementToastProps {
  items: ToastNotice[];
  onDismiss: (id: string) => void;
}

function ToastCard({ item, onDismiss }: { item: ToastNotice; onDismiss: (id: string) => void }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => {
      onDismiss(item.id);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [item.id, onDismiss, paused]);

  return (
    <div
      className="ach-toast"
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="ach-toast-icon">
        <StarIcon size={18} filled />
      </div>
      <div className="ach-toast-content">
        <div className="ach-toast-label">{item.label}</div>
        <div className="ach-toast-title">{item.title}</div>
        <p className="ach-toast-desc">{item.description}</p>
      </div>
      <button
        type="button"
        className="ach-toast-close"
        aria-label="Cerrar aviso"
        onClick={() => onDismiss(item.id)}
      >
        <CloseIcon size={15} />
      </button>
    </div>
  );
}

export function AchievementToast({ items, onDismiss }: AchievementToastProps) {
  if (items.length === 0) return null;

  return (
    <div className="ach-toast-stack" aria-label="Avisos de progreso">
      {items.map((item) => (
        <ToastCard key={item.id} item={item} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
