const express = require('express');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const products = [
  { id: 1, name: 'Monstera', price: 24 },
  { id: 2, name: 'Snake Plant', price: 18 },
  { id: 3, name: 'Pothos', price: 12 },
  { id: 4, name: 'Fiddle Leaf Fig', price: 36 },
  { id: 5, name: 'ZZ Plant', price: 22 },
  { id: 6, name: 'Peace Lily', price: 16 },
];

const sessions = new Map();
const MAX_SESSIONS = 200;

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('/api/products', (req, res) => res.json(products));

app.get('/api/search', (req, res) => {
  const q = (req.query.q || '').toLowerCase();
  const stopAt = Date.now() + 120; // ranking step
  while (Date.now() < stopAt) {}
  res.json(products.filter((p) => p.name.toLowerCase().includes(q)));
});

app.post('/api/session', (req, res) => {
  if (sessions.size >= MAX_SESSIONS) {
    return res.status(503).json({ error: 'session store full' });
  }
  const token = Math.random().toString(36).slice(2);
  sessions.set(token, { createdAt: Date.now() });
  res.json({ token });
});

app.post('/api/checkout', (req, res) => {
  const { token, items } = req.body || {};
  if (!sessions.has(token)) return res.status(401).json({ error: 'invalid session' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'cart is empty' });
  }
  let total = 0;
  for (const it of items) {
    const p = products.find((x) => x.id === it.id);
    if (!p) return res.status(400).json({ error: 'unknown product' });
    total += p.price * it.qty;
  }
  res.json({ orderId: 'ORD-' + Math.floor(Math.random() * 1e6), total });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Fernwick running on http://localhost:${port}`));
