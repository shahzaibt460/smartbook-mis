import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { dashboardPath, formatDate, type AppNotification } from '../types';
import { useAuth } from '../context/AuthContext';

/** 🔔 Navbar bell: polls the unread count and lists in-app/chat notifications. */
export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const loadCount = useCallback(async () => {
    if (!user) return;
    try {
      const d = await api<{ unread: number }>('/api/notifications/unread-count');
      setUnread(d.unread);
    } catch { /* best-effort */ }
  }, [user]);

  const loadItems = useCallback(async () => {
    try {
      const d = await api<{ notifications: AppNotification[] }>('/api/notifications');
      setItems(d.notifications.filter((n) => n.channel === 'in-app' || n.channel === 'chat'));
    } catch { /* best-effort */ }
  }, []);

  useEffect(() => {
    if (!user) { setUnread(0); setItems([]); setOpen(false); return; }
    loadCount();
    const timer = window.setInterval(loadCount, 5000);
    return () => window.clearInterval(timer);
  }, [user, loadCount]);

  useEffect(() => {
    if (!open) return;
    loadItems();
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open, loadItems]);

  if (!user) return null;

  const toggle = () => {
    setOpen((v) => !v);
    if (!open) loadItems();
  };

  const openItem = async (n: AppNotification) => {
    try { await api(`/api/notifications/${n.id}/read`, { method: 'PUT' }); } catch { /* best-effort */ }
    setItems((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
    setUnread((u) => Math.max(0, u - (n.channel === 'in-app' && !n.isRead ? 1 : 0)));
    setOpen(false);
    if (n.channel === 'chat') {
      navigate(user.role === 'buyer' ? '/dashboard/buyer' : dashboardPath(user.role));
    } else {
      navigate(dashboardPath(user.role), { state: { tab: 'orders' } });
    }
  };

  const markAll = async () => {
    try {
      await api('/api/notifications/read-all', { method: 'PUT' });
      setItems((list) => list.map((x) => ({ ...x, isRead: true })));
      setUnread(0);
    } catch { /* best-effort */ }
  };

  return (
    <div className="bell-wrap" ref={wrapRef}>
      <button type="button" className="bell-btn" onClick={toggle} aria-label={`Notifications, ${unread} unread`} aria-expanded={open}>
        🔔
        {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="menu" aria-label="Notifications">
          <div className="bell-head">
            <b>Notifications</b>
            <button type="button" className="btn btn-outline btn-sm" onClick={markAll}>Mark all read</button>
          </div>
          <div className="bell-list">
            {items.length === 0 && <p className="muted small" style={{ padding: '0.8rem' }}>No notifications yet. Order updates will appear here instantly.</p>}
            {items.map((n) => (
              <button key={n.id} type="button" className={`bell-item${n.isRead ? '' : ' unread'}`} onClick={() => openItem(n)}>
                <span className="bell-item-icon">{n.channel === 'chat' ? '💬' : '📦'}</span>
                <span className="grow">
                  <b>{n.title}</b>
                  <span className="bell-msg">{n.message}</span>
                  <span className="bell-time">{formatDate(n.createdAt)}</span>
                </span>
                {!n.isRead && <span className="bell-dot" aria-label="Unread" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
