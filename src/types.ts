export type Role = 'buyer' | 'seller' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'suspended';
  dailyGoalPages: number;
  createdAt: string;
}

export interface Chapter { title: string; paragraphs: string[] }

export interface Book {
  id: number;
  sellerId: number;
  sellerName: string;
  title: string;
  author: string;
  isbn: string;
  category: string;
  condition: 'New' | 'Like New' | 'Good' | 'Fair';
  price: number;
  originalPrice: number;
  stock: number;
  coverUrl: string;
  coverColor: string;
  description: string;
  rating: number;
  chapters: Chapter[];
  totalPages: number;
  createdAt: string;
}

export interface OrderItem {
  id: number; orderId: number; bookId: number; title: string; price: number; qty: number; sellerId: number;
}

export interface Order {
  id: number; orderNumber: string; buyerId: number; buyerName: string; buyerEmail: string;
  totalAmount: number; paymentMethod: string; status: string; shippingAddress: string;
  createdAt: string; updatedAt: string; items: OrderItem[];
}

export interface Exchange {
  id: number; ownerId: number; ownerName: string; ownerEmail: string;
  requesterId: number; requesterName: string; requesterEmail: string;
  offeredBook: string; requestedBookId: number; requestedBookTitle: string;
  message: string; status: 'Pending' | 'Accepted' | 'Rejected' | 'Completed';
  createdAt: string; updatedAt: string;
}

export interface CartItem { bookId: number; title: string; price: number; qty: number; coverColor: string }

export interface Bookmark {
  id: number; userId: number; bookId: number; bookTitle: string; page: number;
  chapterTitle: string; note: string; createdAt: string;
}

export interface ReadingProgress {
  userId: number; bookId: number; bookTitle: string; currentPage: number; totalPages: number;
  pagesReadToday: number; lastReadDate: string; updatedAt: string;
}

export interface AdminActivityRow {
  userId: number; name: string; email: string; role: string; status: string; createdAt: string;
  currentBookTitle: string; currentPage: number; totalPages: number;
  lastViewedCatalog: string; lastAction: string; updatedAt: string;
}

export const CATEGORIES = ['All', 'Computer Science', 'Literature', 'Business', 'Science', 'History'] as const;
export const ORDER_STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const;

export function dashboardPath(role: Role): string {
  if (role === 'admin') return '/dashboard/admin';
  if (role === 'seller') return '/dashboard/seller';
  return '/dashboard/buyer';
}

export function formatPKR(n: number): string {
  return `PKR ${new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(n)}`;
}

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  } catch { return iso; }
}
