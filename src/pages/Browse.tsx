import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, trackActivity } from '../api';
import { CATEGORIES, type Book } from '../types';
import BookCard, { EmptyState, Spinner } from '../components/BookCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/AppContext';

const CONDITIONS = ['All', 'New', 'Like New', 'Good', 'Fair'];
const SORTS = [
  { value: 'featured', label: 'Featured (top rated)' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'newest', label: 'Newest listings' },
];

export default function Browse() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const { push } = useToast();

  const [category, setCategory] = useState(params.get('category') || 'All');
  const [q, setQ] = useState(params.get('q') || '');
  const [condition, setCondition] = useState('All');
  const [sort, setSort] = useState('featured');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);

  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const qpCategory = params.get('category');
    if (qpCategory && qpCategory !== category) setCategory(qpCategory);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get('category')]);

  useEffect(() => {
    if (!user) return;
    const label = category === 'All' ? 'All Books' : category;
    trackActivity({
      lastViewedCatalog: label,
      lastAction: q.trim()
        ? `Searched catalog for “${q.trim()}” (${label})`
        : `Browsing catalog: ${label}`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, user]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs = new URLSearchParams();
    if (category !== 'All') qs.set('category', category);
    if (q.trim()) qs.set('q', q.trim());
    if (condition !== 'All') qs.set('condition', condition);
    if (sort) qs.set('sort', sort);
    if (maxPrice) qs.set('maxPrice', maxPrice);
    if (inStockOnly) qs.set('inStock', '1');
    api<{ books: Book[] }>(`/api/books?${qs.toString()}`, { auth: false })
      .then((d) => { if (!cancelled) setBooks(d.books); })
      .catch((e) => { if (!cancelled) push('error', e instanceof Error ? e.message : 'Could not load books.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [category, q, condition, sort, maxPrice, inStockOnly, push]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    books.forEach((b) => m.set(b.category, (m.get(b.category) || 0) + 1));
    return m;
  }, [books]);

  const applyCategory = (c: string) => {
    setCategory(c);
    const next = new URLSearchParams(params);
    if (c === 'All') next.delete('category'); else next.set('category', c);
    setParams(next, { replace: true });
  };

  return (
    <div className="container page">
      <h1 className="section-title">Browse the Catalog</h1>
      <p className="section-sub">
        Search titles, authors and ISBNs, or filter by category and condition. Your filters are recorded in your live activity.
      </p>

      <div className="cat-chips mt-4" role="tablist" aria-label="Categories">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={category === c}
            className={`cat-chip${category === c ? ' active' : ''}`}
            onClick={() => applyCategory(c)}
          >
            {c === 'All' ? 'All Books' : c}
            {c !== 'All' && counts.has(c) && <span className="count">{counts.get(c)}</span>}
          </button>
        ))}
      </div>

      <div className="toolbar mt-4">
        <div className="field grow">
          <label htmlFor="search">Search title, author or ISBN</label>
          <input
            id="search" type="search" className="input" placeholder="e.g. Algorithms, Austen, 9780…"
            value={q} onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="condition">Condition</label>
          <select id="condition" className="input" value={condition} onChange={(e) => setCondition(e.target.value)}>
            {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="sort">Sort by</label>
          <select id="sort" className="input" value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="maxPrice">Max price (PKR)</label>
          <input
            id="maxPrice" type="number" min="0" className="input" placeholder="Any"
            value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>
        <div className="field" style={{ paddingBottom: '0.55rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', margin: 0 }}>
            <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
            In stock only
          </label>
        </div>
      </div>

      <div className="mt-6">
        {loading ? <Spinner label="Searching the shelves…" /> : books.length === 0 ? (
          <EmptyState title="No books match those filters">
            Try a different category, or clear the search box. New seller listings appear here instantly.
          </EmptyState>
        ) : (
          <>
            <p className="muted small">{books.length} book{books.length === 1 ? '' : 's'} found</p>
            <div className="book-grid mt-2">
              {books.map((b) => <BookCard key={b.id} book={b} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
