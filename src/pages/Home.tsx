import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, trackActivity } from '../api';
import type { Book } from '../types';
import BookCard, { BookCover, Spinner } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';

interface CatCount { name: string; count: number }

export default function Home() {
  const [books, setBooks] = useState<Book[]>([]);
  const [cats, setCats] = useState<CatCount[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { push } = useToast();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [b, c] = await Promise.all([
          api<{ books: Book[] }>('/api/books?sort=rating', { auth: false }),
          api<{ categories: CatCount[] }>('/api/books/categories', { auth: false }),
        ]);
        if (!cancelled) { setBooks(b.books); setCats(c.categories); }
      } catch (e) {
        if (!cancelled) push('error', e instanceof Error ? e.message : 'Could not load books.');
      } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [push]);

  const featured = books.slice(0, 8);
  const totalStock = books.reduce((s, b) => s + b.stock, 0);

  return (
    <div>
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <h1>Buy, sell, exchange and <span className="accent">read</span> — all in one library.</h1>
            <p>
              SmartBook is a complete book MIS: a real catalog with live stock, peer-to-peer exchanges,
              a digital reader with bookmarks and goals, and dashboards that track every reader in real time.
            </p>
            <div className="hero-actions">
              <Link to="/browse" className="btn btn-amber">Browse the Catalog</Link>
              <Link to="/library" className="btn btn-outline">Open Digital Library</Link>
            </div>
            <div className="hero-stats">
              <div><b>{books.length || '—'}</b><span>Catalog titles</span></div>
              <div><b>{cats.length || '—'}</b><span>Categories</span></div>
              <div><b>{totalStock || '—'}</b><span>Books in stock</span></div>
            </div>
          </div>
          <div className="hero-stack" aria-hidden="true">
            {books.slice(0, 3).map((b, i) => (
              <div key={b.id} className={`hero-book hb${i + 1}`}><BookCover book={b} /></div>
            ))}
          </div>
        </div>
      </section>

      <div className="container page">
        <h2 className="section-title">Explore by category</h2>
        <p className="section-sub">Every category filter you tap is recorded against your account — pick one and watch the Admin MIS Live Monitor in action.</p>
        <div className="cat-chips mt-4">
          <Link
            to="/browse"
            className="cat-chip"
            onClick={() => trackActivity({ lastViewedCatalog: 'All Books', lastAction: 'Browsed All Books from Home' })}
          >
            All Books <span className="count">{books.length}</span>
          </Link>
          {cats.map((c) => (
            <Link
              key={c.name}
              to={`/browse?category=${encodeURIComponent(c.name)}`}
              className="cat-chip"
              onClick={() => trackActivity({ lastViewedCatalog: c.name, lastAction: `Selected category: ${c.name}` })}
            >
              {c.name} <span className="count">{c.count}</span>
            </Link>
          ))}
        </div>

        <div className="feature-grid mt-8">
          <div className="feature-card">
            <div className="f-icon">🛒</div>
            <h3>Buy with live stock</h3>
            <p>Checkout creates a real order in SQLite and deducts stock instantly. Sellers confirm, ship and deliver from their dashboard.</p>
          </div>
          <div className="feature-card">
            <div className="f-icon">⇄</div>
            <h3>Exchange peer-to-peer</h3>
            <p>Offer a book you own, request someone else&apos;s, and track the request from Pending to Completed.</p>
          </div>
          <div className="feature-card">
            <div className="f-icon">📖</div>
            <h3>Read anywhere</h3>
            <p>Multi-chapter digital editions with page-turn progress, bookmarks, personal notes and daily page goals.</p>
          </div>
          <div className="feature-card">
            <div className="f-icon">📊</div>
            <h3>Live MIS tracking</h3>
            <p>Admins see every reader&apos;s current book, exact page and catalog — updated the moment it happens.</p>
          </div>
        </div>

        <div className="mt-8" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 className="section-title">Featured books</h2>
            <p className="section-sub" style={{ margin: 0 }}>The highest-rated titles across Computer Science, Literature, Business, Science and History.</p>
          </div>
          <Link to="/browse" className="btn btn-outline">View all books →</Link>
        </div>

        <div className="mt-6">
          {loading ? <Spinner label="Loading the catalog…" /> : (
            <div className="book-grid">
              {featured.map((b) => <BookCard key={b.id} book={b} />)}
            </div>
          )}
        </div>

        {!user && (
          <div className="card mt-8 text-center" style={{ background: 'var(--green)', borderColor: 'var(--green)' }}>
            <h2 style={{ color: '#fff' }}>Create your free account</h2>
            <p style={{ color: '#d7e8dd', maxWidth: '34rem', margin: '0 auto 1.3rem' }}>
              Register as a Buyer to shop, read and exchange — or as a Seller to publish listings and track your earnings. No demo accounts: every member signs up properly.
            </p>
            <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/signup" className="btn btn-amber">Sign Up Free</Link>
              <Link to="/login" className="btn btn-outline">Log In</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
