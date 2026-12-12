import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

const app = express();
app.use(cors());
app.use(express.json());

// Konfigurasi Kredensial & Secret Token (diambil dari .env / Vercel Environment Variables)
const ADMIN_USER = process.env.ADMIN_USERNAME || 'darryl';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'akademikku2026';
const AUTH_SECRET = process.env.AUTH_SECRET || 'akademikku-secret-key-ganti-di-vercel';

function createAuthToken(username) {
  const payload = JSON.stringify({
    sub: username,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000 // Berlaku 30 hari
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const signature = crypto.createHmac('sha256', AUTH_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyAuthToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, signature] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(encoded).digest('base64url');
  if (signature !== expectedSig) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const user = verifyAuthToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Sesi tidak valid atau belum login' });
  }
  req.user = user;
  next();
}

// Endpoint Login Satu Akun
app.post('/api/login', (req, res) => {
  const { username = '', password = '' } = req.body || {};
  if (username.trim() === ADMIN_USER && password === ADMIN_PASS) {
    const token = createAuthToken(ADMIN_USER);
    return res.json({ token, username: ADMIN_USER });
  }
  return res.status(401).json({ error: 'Username atau password salah' });
});

// Endpoint Cek Validitas Token Sesi
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ authenticated: true, username: req.user.sub });
});

// Skema fleksibel menggunakan field 'id' custom dari frontend
const baseOptions = { strict: false, timestamps: true };
const models = {
  schedules: mongoose.model('Schedule', new mongoose.Schema({ id: { type: String, unique: true, required: true } }, baseOptions)),
  overrides: mongoose.model('Override', new mongoose.Schema({ id: { type: String, unique: true, required: true } }, baseOptions)),
  tasks: mongoose.model('Task', new mongoose.Schema({ id: { type: String, unique: true, required: true } }, baseOptions)),
  notes: mongoose.model('Note', new mongoose.Schema({ id: { type: String, unique: true, required: true } }, baseOptions))
};

// GET semua item per koleksi
app.get('/api/:store', async (req, res) => {
  const Model = models[req.params.store];
  if (!Model) return res.status(404).json({ error: 'Koleksi tidak ditemukan' });
  const items = await Model.find({}, { _id: 0, __v: 0 }).lean();
  res.json(items);
});

// PUT upsert (Wajib Login)
app.put('/api/:store', requireAuth, async (req, res) => {
  const Model = models[req.params.store];
  if (!Model) return res.status(404).json({ error: 'Koleksi tidak ditemukan' });
  const item = req.body;
  await Model.findOneAndUpdate({ id: item.id }, item, { upsert: true, new: true });
  res.json(item);
});

// DELETE item berdasarkan 'id' (Wajib Login)
app.delete('/api/:store/:id', requireAuth, async (req, res) => {
  const Model = models[req.params.store];
  if (!Model) return res.status(404).json({ error: 'Koleksi tidak ditemukan' });
  await Model.deleteOne({ id: req.params.id });
  res.json({ deleted: true });
});

// DELETE semua koleksi / Reset Data (Wajib Login)
app.delete('/api/reset/all', requireAuth, async (_req, res) => {
  await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
  res.json({ cleared: true });
});

// POST bulk import JSON (Wajib Login)
app.post('/api/import/bulk', requireAuth, async (req, res) => {
  const { schedules = [], overrides = [], tasks = [], notes = [] } = req.body;
  await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
  if (schedules.length) await models.schedules.insertMany(schedules);
  if (overrides.length) await models.overrides.insertMany(overrides);
  if (tasks.length) await models.tasks.insertMany(tasks);
  if (notes.length) await models.notes.insertMany(notes);
  res.json({
    schedules: schedules.length,
    overrides: overrides.length,
    tasks: tasks.length,
    notes: notes.length
  });
});

const PORT = process.env.PORT || 5000;
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Terhubung ke MongoDB');
    app.listen(PORT, () => console.log(`API AkademikKu berjalan di http://localhost:${PORT}`));
  })
  .catch((err) => console.error('Gagal koneksi MongoDB:', err.message));