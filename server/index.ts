import path from 'path';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { seedDatabase } from './db/seed';
import authRoutes from './routes/auth';
import bookRoutes from './routes/books';
import orderRoutes from './routes/orders';
import exchangeRoutes from './routes/exchanges';
import userRoutes from './routes/user';
import adminRoutes from './routes/admin';
import chatRoutes from './routes/chat';
import notificationRoutes from './routes/notifications';
import { optionalAuth } from './middleware/optionalAuth';

dotenv.config({ path: path.join(__dirname, '..', '.env') });

seedDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Attach req.user when a valid token is present, without rejecting guests
// (book detail uses it to record live activity for logged-in readers).
app.use(optionalAuth);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'SmartBook API', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/exchanges', exchangeRoutes);
app.use('/api/user', userRoutes);
app.use('/api', userRoutes); // /api/activity, /api/progress, /api/bookmarks, /api/recommendations
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/notifications', notificationRoutes);

// API 404 for unknown routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// ---- Serve the built React app (production / Arena preview) -------------
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
  console.log(`[server] Serving frontend from ${distDir}`);
} else {
  app.get('/', (_req, res) => {
    res.json({ service: 'SmartBook API', hint: 'Run "npm run build" or start the Vite client with "npm run dev".' });
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] SmartBook API listening on http://0.0.0.0:${PORT}`);
});
