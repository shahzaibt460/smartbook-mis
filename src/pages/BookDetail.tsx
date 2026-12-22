import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, trackActivity } from '../api';
import { formatPKR, type Book } from '../types';
import { BookCover, Spinner, Stars } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useCart, useToast } from '../context/AppContext';

export default function BookDetail() {
  const { id } = useParams();
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const { user } = useAuth();
  const { add } = useCart();
  const { push } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api<{ book: Book }>(`/api/books/${id}`)
      .then((d) => { if (!cancelled) setBook(d.book); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Book not found.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  if (loading) return <div className="container"><Spinner label="Opening this book…" /></div>;
  if (error || !book) {
    return (
      <div className="container page">
        <div className="alert alert-error">{error || 'Book not found.'}</div>
        <Link to="/browse" className="btn btn-outline">← Back to Browse</Link>
      </div>
    );
  }

  const out = book.stock <= 0;
  const discount = book.originalPrice > book.price ? Math.round(((book.originalPrice - book.price) / book.originalPrice) * 100) : 0;

  const addToCart = () => {
    if (out) { push('error', 'This book is out of stock.'); return; }
    add({ bookId: book.id, title: book.title, price: book.price, coverColor: book.coverColor }, qty);
    push('success', `Added ${qty} × “${book.title}” to your cart.`);
    trackActivity({ currentBookTitle: book.title, lastAction: `Added “${book.title}” to cart` });
  };

  const buyNow = () => {
    addToCart();
    navigate('/cart');
  };

  const requestExchange = () => {
    if (!user) { navigate('/login', { state: { from: `/book/${book.id}` } }); return; }
    navigate(`/exchange?book=${book.id}`);
  };

  return (
    <div className="container page">
      <p className="small"><Link to="/browse">← Browse</Link> · {book.category}</p>
      <div className="detail-grid mt-2">
        <div className="detail-cover">
          <BookCover book={book} size="lg" />
          {discount > 0 && (
            <div className="alert alert-success mt-4">You save {formatPKR(book.originalPrice - book.price)} ({discount}% off the list price) on this copy.</div>
          )}
        </div>

        <div>
          <span className="book-cat">{book.category} · {book.condition}</span>
          <h1 style={{ fontSize: '2rem', marginTop: '0.3rem' }}>{book.title}</h1>
          <p className="muted">by <b style={{ color: 'var(--ink)' }}>{book.author}</b> · Sold by {book.sellerName}</p>
          <Stars rating={book.rating} />
          <p className="mt-4">{book.description || 'A quality edition available through SmartBook sellers.'}</p>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.8rem', flexWrap: 'wrap' }}>
            <span className="price" style={{ fontSize: '1.9rem' }}>{formatPKR(book.price)}</span>
            {book.originalPrice > book.price && <span className="price-old" style={{ fontSize: '1.15rem' }}>{formatPKR(book.originalPrice)}</span>}
          </div>
          <p className={out ? 'small' : 'small'} style={{ color: out ? 'var(--red)' : 'var(--green)', fontWeight: 700 }}>
            {out ? 'Currently out of stock' : `In stock — ${book.stock} available`}
          </p>

          <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', flexWrap: 'wrap', marginTop: '1rem' }}>
            <span className="qty-picker" aria-label="Quantity">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">−</button>
              <span>{qty}</span>
              <button type="button" onClick={() => setQty((q) => Math.min(Math.max(1, book.stock), q + 1))} aria-label="Increase quantity">+</button>
            </span>
            <button type="button" className="btn btn-outline" onClick={addToCart} disabled={out}>Add to Cart</button>
            <button type="button" className="btn btn-primary" onClick={buyNow} disabled={out}>Buy Now</button>
          </div>

          <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', marginTop: '0.9rem' }}>
            <Link to={`/reader/${book.id}`} className="btn btn-dark">📖 Read in Digital Library</Link>
            <button type="button" className="btn btn-amber" onClick={requestExchange}>⇄ Request Exchange</button>
            {user && user.role === 'buyer' && book.sellerId !== user.id && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  trackActivity({ currentBookTitle: book.title, lastAction: `Opened chat with seller about “${book.title}”` });
                  window.dispatchEvent(new CustomEvent('smartbook:open-chat', { detail: { staffId: book.sellerId, bookId: book.id, bookTitle: book.title } }));
                }}
              >
                💬 Chat with Seller
              </button>
            )}
          </div>
          {!user && <p className="small muted mt-4">You can browse and read a preview without an account. Log in to buy, exchange, or to have your reading progress tracked live.</p>}

          <div className="meta-list">
            <div className="meta-item"><div className="m-label">ISBN</div><div className="m-value">{book.isbn || '—'}</div></div>
            <div className="meta-item"><div className="m-label">Category</div><div className="m-value">{book.category}</div></div>
            <div className="meta-item"><div className="m-label">Condition</div><div className="m-value">{book.condition}</div></div>
            <div className="meta-item"><div className="m-label">Digital pages</div><div className="m-value">{book.totalPages}</div></div>
            <div className="meta-item"><div className="m-label">Chapters</div><div className="m-value">{book.chapters?.length || 0}</div></div>
            <div className="meta-item"><div className="m-label">Seller</div><div className="m-value">{book.sellerName}</div></div>
          </div>

          {book.chapters && book.chapters.length > 0 && (
            <div className="card mt-6">
              <h3>Inside this edition</h3>
              <div className="chapter-list mt-2">
                {book.chapters.map((c, i) => (
                  <Link key={i} to={`/reader/${book.id}`} className="chapter-item" style={{ display: 'block' }}>
                    Chapter {i + 1}: {c.title}
                    <small>{c.paragraphs.length} section{c.paragraphs.length === 1 ? '' : 's'} · tap to start reading</small>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
