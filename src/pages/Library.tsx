import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, trackActivity } from '../api';
import type { Book, Bookmark, ReadingProgress } from '../types';
import { BookCover, EmptyState, Spinner, Stars } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';

export default function Library() {
  const { user } = useAuth();
  const { push } = useToast();
  const [books, setBooks] = useState<Book[]>([]);
  const [owned, setOwned] = useState<number[]>([]);
  const [progress, setProgress] = useState<ReadingProgress[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const b = await api<{ books: Book[] }>('/api/books?sort=rating', { auth: false });
        if (cancelled) return;
        setBooks(b.books);
        if (user) {
          const [lib, prog, marks] = await Promise.all([
            api<{ ownedBookIds: number[] }>('/api/library/my'),
            api<{ progress: ReadingProgress[] }>('/api/progress/my'),
            api<{ bookmarks: Bookmark[] }>('/api/bookmarks/my'),
          ]);
          if (cancelled) return;
          setOwned(lib.ownedBookIds);
          setProgress(prog.progress);
          setBookmarks(marks.bookmarks);
          trackActivity({ lastViewedCatalog: 'Digital Library', lastAction: 'Opened the Digital Library' });
        }
      } catch (e) {
        if (!cancelled) push('error', e instanceof Error ? e.message : 'Could not load your library.');
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [user, push]);

  if (loading) return <div className="container"><Spinner label="Loading your library…" /></div>;

  const progressByBook = new Map(progress.map((p) => [p.bookId, p]));
  const inProgress = books.filter((b) => progressByBook.has(b.id));
  const ownedBooks = books.filter((b) => owned.includes(b.id));
  const discover = books.slice(0, 8);
  const pagesToday = progress.reduce((s, p) => {
    const today = new Date().toISOString().slice(0, 10);
    return s + (p.lastReadDate === today ? p.pagesReadToday : 0);
  }, 0);

  return (
    <div className="container page">
      <h1 className="section-title">Digital Library</h1>
      <p className="section-sub">
        Your purchased editions, reading progress, bookmarks and notes — all in one shelf. Every page you turn updates your live activity.
      </p>

      {user ? (
        <div className="kpi-grid mt-6">
          <div className="kpi-card"><div className="kpi-label">Books owned</div><div className="kpi-value">{owned.length}</div><div className="kpi-sub">From your completed orders</div></div>
          <div className="kpi-card"><div className="kpi-label">Currently reading</div><div className="kpi-value">{inProgress.length}</div><div className="kpi-sub">Titles with saved progress</div></div>
          <div className="kpi-card"><div className="kpi-label">Bookmarks</div><div className="kpi-value">{bookmarks.length}</div><div className="kpi-sub">Saved pages &amp; notes</div></div>
          <div className="kpi-card highlight"><div className="kpi-label">Pages read today</div><div className="kpi-value">{pagesToday}</div><div className="kpi-sub">Daily goal: {user.dailyGoalPages} pages</div></div>
        </div>
      ) : (
        <div className="alert alert-info mt-6">
          You are browsing as a guest. <Link to="/login">Log in</Link> to sync progress, bookmarks and goals across sessions — or <Link to="/signup">create an account</Link>.
        </div>
      )}

      {inProgress.length > 0 && (
        <>
          <h2 className="section-title mt-8" style={{ fontSize: '1.4rem' }}>Continue reading</h2>
          <div className="grid-2 mt-4">
            {inProgress.map((b) => {
              const p = progressByBook.get(b.id)!;
              const pct = p.totalPages ? Math.min(100, Math.round((p.currentPage / p.totalPages) * 100)) : 0;
              return (
                <div key={b.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <Link to={`/reader/${b.id}`}><BookCover book={b} size="sm" /></Link>
                  <div className="grow">
                    <Link to={`/reader/${b.id}`}><b>{b.title}</b></Link>
                    <div className="muted small">{b.author} · {b.category}</div>
                    <div className="progress-bar mt-2" style={{ maxWidth: 320 }}>
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="small muted mt-2">Page {p.currentPage} of {p.totalPages} · {pct}% finished</div>
                  </div>
                  <Link to={`/reader/${b.id}`} className="btn btn-primary btn-sm">Read</Link>
                </div>
              );
            })}
          </div>
        </>
      )}

      {ownedBooks.length > 0 && (
        <>
          <h2 className="section-title mt-8" style={{ fontSize: '1.4rem' }}>Your purchased books</h2>
          <div className="book-grid mt-4">
            {ownedBooks.map((b) => (
              <div key={b.id} className="card" style={{ padding: '1rem' }}>
                <BookCover book={b} />
                <h3 className="mt-4" style={{ fontSize: '1rem' }}>{b.title}</h3>
                <p className="muted small">{b.author}</p>
                <span className="badge badge-green">Owned</span>
                <Link to={`/reader/${b.id}`} className="btn btn-primary btn-block mt-4">Open Reader</Link>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="section-title mt-8" style={{ fontSize: '1.4rem' }}>Discover to read next</h2>
      <p className="muted small">Preview any catalog title in the reader. Buy it from Browse to own it permanently.</p>
      <div className="book-grid mt-4">
        {discover.map((b) => (
          <div key={b.id} className="card" style={{ padding: '1rem' }}>
            <Link to={`/reader/${b.id}`}><BookCover book={b} /></Link>
            <h3 className="mt-4" style={{ fontSize: '1rem' }}>{b.title}</h3>
            <p className="muted small" style={{ margin: 0 }}>{b.author} · {b.category}</p>
            <Stars rating={b.rating} />
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.8rem' }}>
              <Link to={`/reader/${b.id}`} className="btn btn-dark btn-sm" style={{ flex: 1 }}>Read</Link>
              <Link to={`/book/${b.id}`} className="btn btn-outline btn-sm" style={{ flex: 1 }}>Details</Link>
            </div>
          </div>
        ))}
      </div>

      {bookmarks.length > 0 && (
        <>
          <h2 className="section-title mt-8" style={{ fontSize: '1.4rem' }}>Recent bookmarks &amp; notes</h2>
          <div className="card mt-4">
            {bookmarks.slice(0, 8).map((bm) => (
              <div key={bm.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', padding: '0.6rem 0', borderBottom: '1px solid var(--line)' }}>
                <div>
                  <Link to={`/reader/${bm.bookId}`}><b>{bm.bookTitle}</b></Link> <span className="muted small">— page {bm.page}, {bm.chapterTitle}</span>
                  {bm.note && <div className="small muted">“{bm.note}”</div>}
                </div>
                <Link to={`/reader/${bm.bookId}`} className="btn btn-outline btn-sm">Open</Link>
              </div>
            ))}
          </div>
        </>
      )}

      {books.length === 0 && <EmptyState title="The shelves are empty" action={<Link to="/browse" className="btn btn-primary">Browse Books</Link>} />}
    </div>
  );
}
