import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { formatDate, type ChatConversation, type ChatRecipient } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';
import ChatThread from './ChatThread';

interface OpenChatDetail { staffId?: number; bookId?: number; bookTitle?: string }

/** Floating Buyer ↔ Seller/Admin chat. Visible to logged-in Buyers only. */
export default function ChatWidget() {
  const { user } = useAuth();
  const { push } = useToast();
  const [open, setOpen] = useState(false);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [recipients, setRecipients] = useState<ChatRecipient[]>([]);
  const [active, setActive] = useState<ChatConversation | null>(null);
  const [pendingBookId, setPendingBookId] = useState(0);
  const [pendingBookTitle, setPendingBookTitle] = useState('');

  const isBuyer = user?.role === 'buyer';

  const loadConversations = useCallback(async () => {
    if (!isBuyer) return;
    try {
      const d = await api<{ conversations: ChatConversation[] }>('/api/chat/conversations');
      setConversations(d.conversations);
      setActive((cur) => (cur ? d.conversations.find((c) => c.id === cur.id) || cur : cur));
    } catch { /* polling is best-effort */ }
  }, [isBuyer]);

  const loadRecipients = useCallback(async () => {
    if (!isBuyer) return;
    try {
      const d = await api<{ recipients: ChatRecipient[] }>('/api/chat/recipients');
      setRecipients(d.recipients);
    } catch { /* best-effort */ }
  }, [isBuyer]);

  // Badges + lists: poll conversations while closed (5s) and open (2.5s).
  useEffect(() => {
    if (!isBuyer) return;
    loadConversations();
    loadRecipients();
    const timer = window.setInterval(loadConversations, open ? 2500 : 5000);
    return () => window.clearInterval(timer);
  }, [isBuyer, open, loadConversations, loadRecipients]);

  const openThreadFor = useCallback(async (detail: OpenChatDetail) => {
    if (!isBuyer || !detail.staffId) return;
    try {
      const d = await api<{ conversation: ChatConversation }>('/api/chat/conversations', {
        method: 'POST', body: { staffId: detail.staffId, bookId: detail.bookId || 0 },
      });
      setActive(d.conversation);
      setOpen(true);
      loadConversations();
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not open that chat.');
    }
  }, [isBuyer, push, loadConversations]);

  // BookDetail “Chat with Seller” buttons dispatch this event.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<OpenChatDetail>).detail || {};
      if (detail.bookId) { setPendingBookId(detail.bookId); setPendingBookTitle(detail.bookTitle || ''); }
      setOpen(true);
      if (detail.staffId) openThreadFor(detail);
    };
    window.addEventListener('smartbook:open-chat', handler);
    return () => window.removeEventListener('smartbook:open-chat', handler);
  }, [openThreadFor]);

  const startWith = async (r: ChatRecipient) => {
    await openThreadFor({ staffId: r.id, bookId: pendingBookId || undefined, bookTitle: pendingBookTitle || undefined });
    setPendingBookId(0); setPendingBookTitle('');
  };

  if (!isBuyer) return null;

  const totalUnread = conversations.reduce((s, c) => s + (c.unreadCount || 0), 0);

  return (
    <>
      {open && (
        <div className="chat-panel" role="dialog" aria-label="SmartBook live chat">
          <div className="chat-panel-head">
            {active ? (
              <>
                <button type="button" className="chat-back" onClick={() => setActive(null)} aria-label="Back to conversations">←</button>
                <div className="grow">
                  <b>{active.staffName}</b>
                  <div className="small" style={{ opacity: 0.85 }}>
                    {active.staffRole === 'admin' ? 'System Admin · Support Desk' : 'Book Seller'}
                    {active.bookTitle ? ` · re: ${active.bookTitle}` : ''}
                  </div>
                </div>
              </>
            ) : (
              <div className="grow">
                <b>💬 Live Chat</b>
                <div className="small" style={{ opacity: 0.85 }}>Message the Admin or a Seller — replies arrive live.</div>
              </div>
            )}
            <button type="button" className="chat-close" onClick={() => setOpen(false)} aria-label="Close chat">×</button>
          </div>

          {active ? (
            <ChatThread conversation={active} pollMs={2500} onRead={loadConversations} />
          ) : (
            <div className="chat-home">
              <p className="small muted" style={{ margin: '0.2rem 0 0.6rem' }}>
                <b>New message</b>{pendingBookTitle ? <> about <b>{pendingBookTitle}</b></> : ''} — choose who to message:
              </p>
              <div className="chat-recipients">
                {recipients.map((r) => (
                  <button key={r.id} type="button" className="recipient-row" onClick={() => startWith(r)}>
                    <span className="recipient-avatar">{r.name.slice(0, 1)}</span>
                    <span className="grow">
                      <b>{r.name}</b>
                      <span className="muted small" style={{ display: 'block' }}>{r.email}</span>
                    </span>
                    <span className={`badge ${r.role === 'admin' ? 'badge-purple' : 'badge-blue'}`}>{r.role === 'admin' ? 'Admin' : 'Seller'}</span>
                  </button>
                ))}
                {recipients.length === 0 && <p className="muted small">No sellers available yet.</p>}
              </div>

              {conversations.length > 0 && (
                <>
                  <p className="small muted" style={{ margin: '1rem 0 0.5rem' }}><b>Recent conversations</b></p>
                  <div className="chat-conv-list">
                    {conversations.map((c) => (
                      <button key={c.id} type="button" className="recipient-row" onClick={() => setActive(c)}>
                        <span className="recipient-avatar">{c.staffName.slice(0, 1)}</span>
                        <span className="grow">
                          <b>{c.staffName}</b>
                          <span className="muted small" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 230 }}>
                            {c.bookTitle ? `${c.bookTitle} · ` : ''}{c.lastMessage || 'Start the conversation…'}
                          </span>
                          <span className="muted" style={{ fontSize: '0.72rem' }}>{c.lastMessageAt ? formatDate(c.lastMessageAt) : ''}</span>
                        </span>
                        {c.unreadCount > 0 && <span className="chat-unread-badge">{c.unreadCount}</span>}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        className={`chat-fab${open ? ' open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label={totalUnread ? `Open live chat, ${totalUnread} unread messages` : 'Open live chat'}
      >
        <span aria-hidden="true">{open ? '×' : '💬'}</span>
        {!open && <span className="chat-fab-label">Chat</span>}
        {totalUnread > 0 && !open && <span className="chat-fab-badge">{totalUnread > 9 ? '9+' : totalUnread}</span>}
      </button>
    </>
  );
}
