import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { requireLogin, requireRole } from './auth.js';
import { errorHandler } from './http.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import categoryRoutes from './routes/categories.js';
import bookRoutes from './routes/books.js';
import memberRoutes from './routes/members.js';
import borrowingRoutes from './routes/borrowings.js';
import acquisitionRoutes from './routes/acquisitions.js';
import dashboardRoutes from './routes/dashboard.js';
import reportRoutes from './routes/reports.js';

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

app.use('/api/auth', authRoutes);
app.use('/api', requireLogin); // everything below needs a login
app.use('/api/users', requireRole('admin'), userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/borrowings', borrowingRoutes);
app.use('/api/acquisitions', acquisitionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));

// After "npm run build", this server also serves the React app.
const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist }));
}

app.use(errorHandler);
