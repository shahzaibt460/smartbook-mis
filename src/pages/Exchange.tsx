import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, trackActivity } from '../api';
import type { Book, Exchange } from '../types';
import { BookCover, EmptyState, Spinner } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';

const STATUS_BADGE: Record<string, string> = {
  Pending: 'badge-amber', Accepted: 'badge-green', Rejected: 'badge-red', Completed: 'badge-blue',
};

export default function Exchange() {
  const { user } = useAuth();
  const { push } = useToast();
  const [params] = useSearchParams();
  const preselect = params.get('book');

  const [books, setBooks] = useState<Book[]>([]);
  const [mine, setMine] = useState<Exchange[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Book | null>(null);
  const [offeredBook, setOfferedBook] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const load = async () => {
    try {
      const b = await api<{ books: Book[] }>('/api/books?inStock=1&sort=rating', { auth: false });
      setBooks(b.books);
      if (preselect) {
        const found = b.books.find((x) => x.id === Number(preselect));
        if (found) setSelected(found);
      }
      if (user) {
        const ex = await api<{ exchanges: Exchange[] }>('/api/exchanges/my');
        setMine(ex.exchanges);
      }
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not load exchanges.');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const incoming = useMemo(() => mine.filter((e) => e.ownerId === user?.id), [mine, user]);
  const outgoing = useMemo(() => mine.filter((e) => e.requesterId === user?.id), [mine, user]);
  const available = books.filter((b) => !user || b.sellerId !== user.id);

  const submit = async () => {
    if (!user) { push('info', 'Please log in to send an exchange request.'); return; }
    if (!selected) { push('error', 'Choose the book you would like to receive.'); return; }
    if (offeredBook.trim().length < 2) { push('error', 'Tell the owner which book you are offering in return.'); return; }
    setSending(true);
    try {
      await api('/api/exchanges', {
        method: 'POST',
        body: { requestedBookId: selected.id, offeredBook: offeredBook.trim(), message: message.trim() },
      });
      push('success', `Exchange request sent for “${selected.title}”. The owner can accept or reject it from their dashboard.`);
      setOfferedBook(''); setMessage(''); setSelected(null);
      trackActivity({ currentBookTitle: selected.title, lastAction: `Requested exchange for “${selected.title}”` });
      await load();
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not send that request.');
    } finally { setSending(false); }
  };

  const setStatus = async (id: number, status: Exchange['status']) => {
    try {
      await api(`/api/exchanges/${id}/status`, { method: 'PUT', body: { status } });
      push('success', `Exchange ${status.toLowerCase()}.`);
      await load();
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not update that exchange.');
    }
  };

  if (loading) return <div className="container"><Spinner label="Loading exchange marketplace…" /></div>;

  return (
    <div className="container page">
      <h1 className="section-title">Book Exchange Marketplace</h1>
      <p className="section-sub">
        Found a title you love but would rather trade? Offer a book of your own, send a request, and let the owner accept or decline.
      </p>

      {!user && (
        <div className="alert alert-info mt-4">
          Please <Link to="/login">log in</Link> (or <Link to="/signup">sign up as a Buyer</Link>) to send exchange requests and manage trades.
        </div>
      )}

      <div className="grid-2 mt-6" style={{ alignItems: 'start' }}>
        <div>
          <h2 style={{ fontSize: '1.25rem' }}>Books available for exchange</h2>
          <div className="mt-2" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: 720, overflowY: 'auto', paddingRight: '0.3rem' }}>
            {available.map((b) => (
              <button
                key={b.id}
                type="button"
                className="list-row"
                style={{
                  textAlign: 'left', width: '100%', margin: 0, cursor: 'pointer',
                  borderColor: selected?.id === b.id ? 'var(--green)' : undefined,
                  background: selected?.id === b.id ? 'var(--green-soft)' : undefined,
                }}
                onClick={() => { setSelected(b); trackActivity({ currentBookTitle: b.title, lastViewedCatalog: b.category, lastAction: `Considering exchange for “${b.title}”` }); }}
              >
                <BookCover book={b} size="sm" />
                <span className="grow">
                  <b>{b.title}</b>
                  <span className="muted small" style={{ display: 'block' }}>{b.author} · {b.category} · owned by {b.sellerName}</span>
                </span>
                <span className="badge badge-amber">{b.condition}</span>
              </button>
            ))}
            {available.length === 0 && <EmptyState title="No exchangeable books yet">Seller listings will appear here as soon as they are published.</EmptyState>}
          </div>
        </div>

        <div>
          <div className="card" style={{ position: 'sticky', top: '5.5rem' }}>
            <h3>Send an exchange request</h3>
            {selected ? (
              <>
                <div className="list-row mt-2" style={{ boxShadow: 'none' }}>
                  <BookCover book={selected} size="sm" />
                  <div className="grow">
                    <b>You want:</b> {selected.title}
                    <div className="muted small">Owner: {selected.sellerName} · {selected.category}</div>
                  </div>
                  <Link to={`/book/${selected.id}`} className="btn btn-outline btn-sm">Details</Link>
                </div>
                <div className="field">
                  <label htmlFor="offered">Book you are offering in return *</label>
                  <input id="offered" className="input" value={offeredBook} onChange={(e) => setOfferedBook(e.target.value)} placeholder="e.g. The Alchemist by Paulo Coelho (Good condition)" />
                </div>
                <div className="field">
                  <label htmlFor="msg">Message to the owner (optional)</label>
                  <textarea id="msg" className="input" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Hi! I would love to trade. My copy is in great shape and I can meet on campus…" />
                </div>
                <button type="button" className="btn btn-primary btn-block" disabled={sending || !user} onClick={submit}>
                  {sending ? 'Sending…' : 'Send Exchange Request'}
                </button>
                {!user && <p className="small muted mt-2">Log in above to enable sending.</p>}
              </>
            ) : (
              <p className="muted">Select a book on the left to start a trade. You will tell its owner exactly which of your books you offer in return.</p>
            )}
          </div>
        </div>
      </div>

      {user && (
        <>
          <h2 className="section-title mt-8" style={{ fontSize: '1.4rem' }}>Requests to you (as owner)</h2>
          {incoming.length === 0 ? <p className="muted mt-2">No one has requested your books yet. When they do, accept or reject the trade here.</p> : (
            <div className="mt-4">
              {incoming.map((e) => (
                <ExchangeRow key={e.id} ex={e} onStatus={setStatus} role="incoming" />
              ))}
            </div>
          )}

          <h2 className="section-title mt-8" style={{ fontSize: '1.4rem' }}>Your outgoing requests</h2>
          {outgoing.length === 0 ? <p className="muted mt-2">You have not sent any exchange requests yet.</p> : (
            <div className="mt-4">
              {outgoing.map((e) => (
                <ExchangeRow key={e.id} ex={e} onStatus={setStatus} role="outgoing" />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ExchangeRow({ ex, onStatus, role }: { ex: Exchange; onStatus: (id: number, s: Exchange['status']) => void; role: 'incoming' | 'outgoing' }) {
  return (
    <div className="order-card">
      <div className="order-head">
        <span className="num">“{ex.requestedBookTitle}”</span>
        <span className={`badge ${STATUS_BADGE[ex.status]}`}>{ex.status}</span>
      </div>
      <p className="small" style={{ marginBottom: '0.3rem' }}>
        {role === 'incoming'
          ? <>Requested by <b>{ex.requesterName}</b> ({ex.requesterEmail})</>
          : <>Owner: <b>{ex.ownerName}</b></>}
      </p>
      <p className="small muted" style={{ marginBottom: '0.3rem' }}>Offered in return: <b style={{ color: 'var(--ink)' }}>{ex.offeredBook}</b></p>
      {ex.message && <p className="small muted">“{ex.message}”</p>}
      {ex.status === 'Pending' && role === 'incoming' && (
        <div className="status-actions mt-4">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onStatus(ex.id, 'Accepted')}>Accept Trade</button>
          <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => onStatus(ex.id, 'Rejected')}>Reject</button>
        </div>
      )}
      {ex.status === 'Accepted' && (
        <div className="status-actions mt-4">
          <span className="small muted" style={{ alignSelf: 'center' }}>Trade agreed — mark completed once you have swapped books.</span>
          <button type="button" className="btn btn-dark btn-sm" onClick={() => onStatus(ex.id, 'Completed')}>Mark Completed</button>
        </div>
      )}
    </div>
  );
}
