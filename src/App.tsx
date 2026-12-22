import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ChatWidget from './components/ChatWidget';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Browse from './pages/Browse';
import BookDetail from './pages/BookDetail';
import Exchange from './pages/Exchange';
import Library from './pages/Library';
import Reader from './pages/Reader';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Cart from './pages/Cart';
import BuyerDashboard from './pages/BuyerDashboard';
import SellerDashboard from './pages/SellerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import { Link } from 'react-router-dom';

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <h4>SmartBook</h4>
          <p className="small" style={{ color: '#a9beb0', margin: 0 }}>
            Integrated Book Buying, Selling, Exchange &amp; Reading MIS — powered by React, Express and SQLite.
          </p>
        </div>
        <div>
          <h4>Explore</h4>
          <Link to="/">Home</Link>
          <Link to="/browse">Browse Catalog</Link>
          <Link to="/exchange">Exchange Marketplace</Link>
          <Link to="/library">Digital Library</Link>
        </div>
        <div>
          <h4>Your Account</h4>
          <Link to="/signup">Sign Up</Link>
          <Link to="/login">Login</Link>
          <Link to="/cart">Cart</Link>
          <Link to="/dashboard/buyer">Buyer Dashboard</Link>
        </div>
        <div>
          <h4>Catalog</h4>
          <Link to="/browse?category=Computer%20Science">Computer Science</Link>
          <Link to="/browse?category=Literature">Literature</Link>
          <Link to="/browse?category=Business">Business</Link>
          <Link to="/browse?category=Science">Science</Link>
          <Link to="/browse?category=History">History</Link>
        </div>
      </div>
      <div className="footer-bottom">SmartBook MIS · Buy · Sell · Exchange · Read — with live reader tracking.</div>
    </footer>
  );
}

function NotFound() {
  return (
    <div className="container page text-center">
      <h1 style={{ fontSize: '3rem' }}>404</h1>
      <h2>That page is not on this shelf</h2>
      <p className="muted">The page you requested could not be found.</p>
      <Link to="/" className="btn btn-primary mt-4">Back to Home</Link>
    </div>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-grow">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/book/:id" element={<BookDetail />} />
          <Route path="/exchange" element={<Exchange />} />
          <Route path="/library" element={<Library />} />
          <Route path="/reader/:id" element={<Reader />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Navigate to="/cart" replace />} />
          <Route
            path="/dashboard/buyer"
            element={<ProtectedRoute roles={['buyer']}><BuyerDashboard /></ProtectedRoute>}
          />
          <Route
            path="/dashboard/seller"
            element={<ProtectedRoute roles={['seller']}><SellerDashboard /></ProtectedRoute>}
          />
          <Route
            path="/dashboard/admin"
            element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>}
          />
          {/* Convenience redirects */}
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <ChatWidget />
      <Footer />
    </div>
  );
}
