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
  buyerPhone: string;
  totalAmount: number; paymentMethod: string; status: string; shippingAddress: string;
  expectedDeliveryDate: string; trackingNote: string;
  buyerConfirmedReceived: boolean; receivedAt: string;
  createdAt: string; updatedAt: string; items: OrderItem[];
}

export interface ChatRecipient { id: number; name: string; email: string; role: Role }

export interface ChatConversation {
  id: number; buyerId: number; buyerName: string; buyerEmail: string;
  staffId: number; staffName: string; staffEmail: string; staffRole: string;
  bookId: number; bookTitle: string;
  lastMessage: string; lastMessageAt: string;
  unreadCount: number; isAdminSupport: boolean;
  createdAt: string; updatedAt: string;
}

export interface ChatMessage {
  id: number; conversationId: number;
  senderId: number; senderName: string; senderRole: string;
  receiverId: number; receiverRole: string;
  message: string; isRead: boolean; createdAt: string;
}

export interface AppNotification {
  id: number; userId: number; title: string; message: string;
  channel: 'in-app' | 'email' | 'whatsapp' | 'chat' | string;
  orderId: number; isRead: boolean; createdAt: string;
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
export const ORDER_STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'] as const;

export const DELIVERY_STEPS = ['Order Placed', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered'] as const;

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

/** Pakistan-friendly wa.me number: 0300… -> 92300…, keeps international digits. */
export function whatsappNumber(phone: string): string {
  const digits = (phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  return digits;
}

export function whatsappLink(phone: string, text: string): string {
  const n = whatsappNumber(phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export function orderWhatsAppText(order: Order): string {
  const titles = order.items.map((i) => `${i.title} ×${i.qty}`).join(', ');
  const eta = order.expectedDeliveryDate || 'to be confirmed by the seller';
  return `Assalam-o-Alaikum! I am checking my SmartBook order ${order.orderNumber}. Books: ${titles}. Total: PKR ${order.totalAmount}. Expected delivery: ${eta}. Status: ${order.status}.`;
}
