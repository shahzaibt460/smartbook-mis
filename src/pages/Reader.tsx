import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, trackActivity } from '../api';
import type { Book, Bookmark, ReadingProgress } from '../types';
import { paginate } from '../lib/pagination';
import { Spinner } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';

export default function Reader() {
  const { id } = useParams();
  const { user } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [note, setNote] = useState('');
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [fontScale, setFontScale] = useState(1);
  const lastReported = useRef(-1);

  const pages = useMemo(() => (book ? paginate(book.chapters) : []), [book]);
  const totalPages = pages.length;

  // Load book, then restore saved progress page.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const d = await api<{ book: Book }>(`/api/books/${id}`);
        if (cancelled) return;
        setBook(d.book);
        if (user) {
          try {
            const [prog, marks] = await Promise.all([
              api<{ progress: ReadingProgress[] }>('/api/progress/my'),
              api<{ bookmarks: Bookmark[] }>('/api/bookmarks/my'),
            ]);
            if (cancelled) return;
            setBookmarks(marks.bookmarks.filter((b) => b.bookId === d.book.id));
            const mine = prog.progress.find((p) => p.bookId === d.book.id);
            if (mine) {
              const restored = Math.max(0, Math.min(totalPagesFor(d.book) - 1, mine.currentPage));
              setPage(restored);
            }
          } catch { /* progress is best-effort */ }
        }
      } catch (e) {
        if (!cancelled) push('error', e instanceof Error ? e.message : 'Could not open this book.');
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function totalPagesFor(b: Book): number {
    return paginate(b.chapters).length || 1;
  }

  const current = pages[Math.min(page, Math.max(0, totalPages - 1))];

  // Report progress + live activity on every page turn.
  useEffect(() => {
    if (!book || totalPages === 0 || !current) return;
    if (lastReported.current === page) return;
    lastReported.current = page;
    if (!user) return;
    trackActivity({
      currentBookTitle: book.title,
      currentPage: page + 1,
      totalPages,
      lastViewedCatalog: book.category,
      lastAction: `Reading “${book.title}” — page ${page + 1} of ${totalPages} (${current.chapterTitle})`,
    });
    api('/api/progress', {
      method: 'POST',
      body: { bookId: book.id, bookTitle: book.title, currentPage: page + 1, totalPages },
    }).catch(() => undefined);
  }, [page, book, totalPages, current, user]);

  const go = useCallback((p: number) => {
    setPage(Math.max(0, Math.min(Math.max(0, totalPages - 1), p)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [totalPages]);

  const saveBookmark = async () => {
    if (!book || !current) return;
    if (!user) {
      push('info', 'Log in to save bookmarks and notes.');
      navigate('/login', { state: { from: `/reader/${book.id}` } });
      return;
    }
    try {
      const d = await api<{ bookmark: Bookmark }>('/api/bookmarks', {
        method: 'POST',
        body: { bookId: book.id, bookTitle: book.title, page: page + 1, chapterTitle: current.chapterTitle, note },
      });
      setBookmarks((b) => [d.bookmark, ...b]);
      setNote('');
      push('success', `Bookmarked page ${page + 1}${note ? ' with your note' : ''}.`);
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not save bookmark.');
    }
  };

  const removeBookmark = async (bid: number) => {
    try {
      await api(`/api/bookmarks/${bid}`, { method: 'DELETE' });
      setBookmarks((b) => b.filter((x) => x.id !== bid));
      push('success', 'Bookmark removed.');
    } catch (e) {
      push('error', e instanceof Error ? e.message : 'Could not remove bookmark.');
    }
  };

  if (loading) return <div className="container"><Spinner label="Opening your book…" /></div>;
  if (!book || !current) {
    return (
      <div className="container page">
        <div className="alert alert-error">This book could not be opened.</div>
        <Link to="/browse" className="btn btn-outline">← Back to Browse</Link>
      </div>
    );
  }

  const pct = totalPages ? Math.round(((page + 1) / totalPages) * 100) : 0;
  const paragraphs = current.text.split('\n\n').filter(Boolean);

  return (
    <div className="container page">
      <div className="reader-shell">
        <div className="reader-topbar">
          <div>
            <p className="small muted" style={{ margin: 0 }}><Link to={`/book/${book.id}`}>{book.title}</Link> · {book.author}</p>
            <h1>{current.chapterTitle}</h1>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setFontScale((s) => Math.max(0.85, +(s - 0.1).toFixed(2)))}>A−</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setFontScale((s) => Math.min(1.4, +(s + 0.1).toFixed(2)))}>A+</button>
            <Link to="/library" className="btn btn-outline btn-sm">My Library</Link>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', marginBottom: '1rem' }}>
          <div className="progress-bar" style={{ flex: 1 }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="small" style={{ fontWeight: 700 }}>Page {page + 1} of {totalPages} · {pct}%</span>
        </div>

        <article className="reader-page" style={{ fontSize: `${fontScale}rem` }}>
          {current.isChapterStart && <h2>{current.chapterTitle}</h2>}
          {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          <p className="page-num">— {page + 1} —</p>
        </article>

        <div className="reader-nav">
          <button type="button" className="btn btn-outline" disabled={page <= 0} onClick={() => go(page - 1)}>← Previous Page</button>
          <span className="small muted">Chapter {current.chapterIndex + 1} of {book.chapters.length}</span>
          <button type="button" className="btn btn-primary" disabled={page >= totalPages - 1} onClick={() => go(page + 1)}>
            {page >= totalPages - 1 ? 'Finished ✓' : 'Next Page →'}
          </button>
        </div>

        <div className="grid-2 mt-6">
          <div className="card">
            <h3>Bookmark this page</h3>
            <p className="muted small">Add an optional note. Bookmarks sync to your dashboard and survive between sessions.</p>
            <div className="field">
              <label htmlFor="note">Note for page {page + 1} (optional)</label>
              <textarea id="note" className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why does this page matter? A question to revisit…" />
            </div>
            <button type="button" className="btn btn-primary" onClick={saveBookmark}>🔖 Save Bookmark</button>
            {!user && <p className="small muted mt-2">You are reading as a guest — log in to save bookmarks, notes and progress.</p>}
          </div>

          <div className="card">
            <h3>Chapters</h3>
            <div className="chapter-list mt-2">
              {book.chapters.map((c, i) => {
                const firstPage = pages.findIndex((p) => p.chapterIndex === i);
                return (
                  <button
                    key={i}
                    type="button"
                    className={`chapter-item${current.chapterIndex === i ? ' active' : ''}`}
                    onClick={() => go(firstPage >= 0 ? firstPage : 0)}
                  >
                    Chapter {i + 1}: {c.title}
                    <small>Starts on page {(firstPage >= 0 ? firstPage : 0) + 1}</small>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {bookmarks.length > 0 && (
          <div className="card mt-6">
            <h3>Your bookmarks in this book</h3>
            <div className="mt-2">
              {bookmarks.map((b) => (
                <div key={b.id} className="list-row" style={{ boxShadow: 'none' }}>
                  <div className="grow">
                    <b>Page {b.page}</b> · {b.chapterTitle}
                    {b.note && <div className="muted small">“{b.note}”</div>}
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => go(b.page - 1)}>Go to page</button>
                  <button type="button" className="btn btn-ghost-danger btn-sm" onClick={() => removeBookmark(b.id)}>Remove</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
