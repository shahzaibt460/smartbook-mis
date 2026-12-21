import { Link } from 'react-router-dom';
import type { Book } from '../types';
import { formatPKR } from '../types';
import { useCart, useToast } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export function BookCover({ book, size = 'md' }: { book: Pick<Book, 'title' | 'author' | 'coverColor' | 'coverUrl' | 'category'>; size?: 'sm' | 'md' | 'lg' }) {
  const initials = book.title.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <div className={`book-cover cover-${size}`} style={{ background: book.coverColor }} aria-hidden="true">
      <div className="cover-spine" />
      <div className="cover-inner">
        <span className="cover-cat">{book.category}</span>
        <span className="cover-title">{book.title}</span>
        <span className="cover-rule" />
        <span className="cover-author">{book.author}</span>
        <span className="cover-badge">{initials}</span>
      </div>
    </div>
  );
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="stars" title={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <span key={s} className={rating >= s - 0.25 ? 'star filled' : 'star'}>★</span>
      ))}
      <span className="stars-num">{rating.toFixed(1)}</span>
    </span>
  );
}

export default function BookCard({ book }: { book: Book }) {
  const { add } = useCart();
  const { push } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const out = book.stock <= 0;
  const discount = book.originalPrice > book.price
    ? Math.round(((book.originalPrice - book.price) / book.originalPrice) * 100)
    : 0;

  const addToCart = () => {
    if (out) { push('error', 'This book is currently out of stock.'); return; }
    add({ bookId: book.id, title: book.title, price: book.price, coverColor: book.coverColor });
    push('success', `“${book.title}” added to your cart.`);
  };

  return (
    <article className="book-card">
      <Link to={`/book/${book.id}`} className="book-card-cover" aria-label={`View ${book.title}`}>
        <BookCover book={book} />
        {discount > 0 && <span className="discount-pill">−{discount}%</span>}
        {out && <span className="oos-pill">Out of stock</span>}
      </Link>
      <div className="book-card-body">
        <span className="book-cat">{book.category} · {book.condition}</span>
        <Link to={`/book/${book.id}`} className="book-title-link"><h3>{book.title}</h3></Link>
        <p className="book-author">by {book.author}</p>
        <Stars rating={book.rating} />
        <div className="book-price-row">
          <span className="price">{formatPKR(book.price)}</span>
          {book.originalPrice > book.price && <span className="price-old">{formatPKR(book.originalPrice)}</span>}
        </div>
        <p className="book-stock">{out ? 'Out of stock' : `${book.stock} in stock`} · {book.totalPages || '—'} pages</p>
        <div className="book-card-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={addToCart} disabled={out}>Add to Cart</button>
          <Link to={`/reader/${book.id}`} className="btn btn-outline btn-sm">Read</Link>
        </div>
        {user && book.sellerId === user.id && <span className="own-badge">Your listing</span>}
        {user && user.role === 'buyer' && (
          <button
            type="button"
            className="exchange-hint"
            onClick={() => navigate(`/exchange?book=${book.id}`)}
          >
            ⇄ Exchange available
          </button>
        )}
      </div>
    </article>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="spinner-wrap" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">📚</div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
