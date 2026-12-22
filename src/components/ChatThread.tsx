import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { formatDate, type ChatConversation, type ChatMessage } from '../types';
import { useToast } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';

/**
 * A live chat thread. Polls every 2.5s while mounted so Buyer ↔ Seller/Admin
 * messages appear without refreshing. Marking incoming messages read happens
 * server-side on every fetch.
 */
export default function ChatThread({
  conversation,
  pollMs = 2500,
  onRead,
}: {
  conversation: ChatConversation;
  pollMs?: number;
  onRead?: () => void;
}) {
  const { user } = useAuth();
  const { push } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async (first = false) => {
      try {
        const d = await api<{ messages: ChatMessage[] }>(`/api/chat/messages/${conversation.id}`);
        if (cancelled) return;
        setMessages(d.messages);
        if (d.messages.some((m) => m.receiverId === user?.id && !m.isRead)) onRead?.();
        if (first) setLoading(false);
      } catch {
        if (first && !cancelled) setLoading(false);
      }
    };
    load(true);
    const timer = window.setInterval(() => load(false), pollMs);
    return () => { cancelled = true; window.clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    // Optimistic bubble
    const optimistic: ChatMessage = {
      id: -Date.now(), conversationId: conversation.id,
      senderId: user?.id || 0, senderName: user?.name || 'You', senderRole: user?.role || 'buyer',
      receiverId: 0, receiverRole: '', message: text, isRead: false, createdAt: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);
    setDraft('');
    try {
      const d = await api<{ messageRow: ChatMessage }>('/api/chat/send', {
        method: 'POST', body: { conversationId: conversation.id, message: text },
      });
      setMessages((m) => m.map((x) => (x.id === optimistic.id ? d.messageRow : x)));
    } catch (e) {
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
      setDraft(text);
      push('error', e instanceof Error ? e.message : 'Could not send that message.');
    } finally { setSending(false); }
  };

  return (
    <div className="chat-thread">
      <div className="chat-messages" ref={scrollRef} aria-live="polite">
        {loading ? (
          <p className="muted small text-center">Loading messages…</p>
        ) : messages.length === 0 ? (
          <p className="muted small text-center">No messages yet — say Assalam-o-Alaikum and ask about this book or your order.</p>
        ) : messages.map((m) => {
          const mine = m.senderId === user?.id;
          return (
            <div key={m.id} className={`chat-bubble-row${mine ? ' mine' : ''}`}>
              <div className={`chat-bubble${mine ? ' mine' : ''}`}>
                {!mine && <div className="chat-sender">{m.senderName} · {m.senderRole}</div>}
                <div className="chat-text">{m.message}</div>
                <div className="chat-meta">{formatDate(m.createdAt)}{mine ? (m.isRead ? ' · Read ✓✓' : ' · Sent') : ''}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="chat-input-row">
        <input
          className="input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder="Type your message…"
          aria-label="Type your message"
          maxLength={2000}
        />
        <button type="button" className="btn btn-primary" disabled={sending || !draft.trim()} onClick={send}>
          {sending ? '…' : 'Send'}
        </button>
      </div>
    </div>
  );
}
