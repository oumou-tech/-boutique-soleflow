import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatDate } from '../lib/format';
import type { AppNotification } from '../types';

export function NotificationsBell() {
  const { user } = useStore();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiRequest<{ unreadCount: number; notifications: AppNotification[] }>(
        '/notifications'
      );
      setItems(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // silent
    }
  }, [user]);

  useEffect(() => {
    load();
    if (!user) return;
    const timer = setInterval(load, 45000);
    return () => clearInterval(timer);
  }, [load, user]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  if (!user) return null;

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const handleClick = async (notif: AppNotification) => {
    if (!notif.isRead) {
      apiRequest(`/notifications/${notif.id}/read`, { method: 'PATCH' }).catch(() => {});
      setItems((prev) => prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setOpen(false);
    if (notif.link) navigate(notif.link);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) load();
        }}
        aria-label="Notifications"
        className="relative p-2 rounded-full hover:bg-[#ECEAE4] transition-colors cursor-pointer"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E14D2A] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="animate-fade-up absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-[#E5E2DB] shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFECE6]">
            <h3 className="font-display font-bold text-sm">Notifications</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E14D2A] hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Tout lire
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[#EFECE6]">
            {items.length === 0 ? (
              <p className="py-10 px-4 text-center text-xs text-[#62605A]">
                Aucune notification pour le moment.
              </p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleClick(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-[#F8F7F4] transition-colors cursor-pointer ${
                    n.isRead ? 'opacity-70' : 'bg-[#E14D2A]/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="font-display font-semibold text-xs text-[#111110] flex items-center gap-1.5">
                      {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-[#E14D2A]" />}
                      {n.title}
                    </span>
                    <span className="text-[10px] text-[#78756E] shrink-0">
                      {formatDate(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#55534D] leading-relaxed">{n.message}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
