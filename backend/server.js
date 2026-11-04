const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 6000;

// CORS: allow same-origin (VPS01 + Vite dev) + production domain. Override via CORS_ORIGIN env.
const allowedOrigins = (process.env.CORS_ORIGIN || 'https://todo.asphp.xyz,http://localhost:6177,http://localhost:6000').split(',').map(s => s.trim());
const baseCors = cors({
  origin: function (origin, cb) {
    // Allow same-origin / curl / no-origin requests
    if (!origin) return cb(null, true);
    if (allowedOrigins.indexOf(origin) !== -1) return cb(null, true);
    return cb(new Error('CORS: origin not allowed: ' + origin));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
});
// AI open API: any origin (API-key auth, no cookies; key must be sent explicitly)
const aiCors = cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
});
app.use((req, res, next) => {
  if (req.path.startsWith('/api/ai')) return aiCors(req, res, next);
  return baseCors(req, res, next);
});
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

const { router: authRouter, authMiddleware } = require('./routes/auth');
const tasksRouter = require('./routes/tasks');
const contactsRouter = require('./routes/contacts');
const domainsRouter = require('./routes/domains');
const settingsRouter = require('./routes/settings');
const adminRouter = require('./routes/admin');

app.use('/api/auth', authRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/contacts', contactsRouter);
app.use('/api/domains', domainsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/ai', require('./routes/ai-api'));
app.use('/api/feishu/card-action', require('./routes/feishu-card'));
app.use('/api/admin', authMiddleware, adminRouter);

app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: '服务器内部错误' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Todolist API running on port ${PORT}`);
  // Start reminder scheduler (check every 30s)
  const { startScheduler } = require('./scheduler');
  startScheduler(30000);
});
