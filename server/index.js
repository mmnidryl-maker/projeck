import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

const app = express();
app.use(cors());
app.use(express.json());

// Skema fleksibel menggunakan field 'id' custom dari frontend agar kompatibel 100%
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

// PUT upsert (Tambah atau Update berdasarkan field 'id')
app.put('/api/:store', async (req, res) => {
  const Model = models[req.params.store];
  if (!Model) return res.status(404).json({ error: 'Koleksi tidak ditemukan' });
  const item = req.body;
  await Model.findOneAndUpdate({ id: item.id }, item, { upsert: true, new: true });
  res.json(item);
});

// DELETE item berdasarkan 'id'
app.delete('/api/:store/:id', async (req, res) => {
  const Model = models[req.params.store];
  if (!Model) return res.status(404).json({ error: 'Koleksi tidak ditemukan' });
  await Model.deleteOne({ id: req.params.id });
  res.json({ deleted: true });
});

// DELETE semua koleksi (Reset Data)
app.delete('/api/reset/all', async (_req, res) => {
  await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
  res.json({ cleared: true });
});

// POST bulk import JSON
app.post('/api/import/bulk', async (req, res) => {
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