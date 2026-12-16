const express = require('express');
const { Pool } = require('pg');
const path = require('node:path');
const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://lab13:lab13@localhost:5433/lab13' });
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));


const tables = {
  cars: { model: 'text', price: 'number', engine_id: 'integer', equipment_id: 'integer' },
  engines: { model: 'text', cylinders: 'integer', power_hp: 'integer', acceleration: 'number' },
  equipment: { name: 'text', airbags: 'integer', onboard_computer: 'boolean', air_conditioner: 'boolean', climate_control: 'boolean' }
};
function schema(req, res, next) {
  if (!Object.hasOwn(tables, req.params.table)) return res.status(404).json({ error: 'Таблицю не знайдено.' });
  req.fields = tables[req.params.table];
  next();
}
function validate(req, res, next) {
  const body = req.body || {};
  for (const [key, type] of Object.entries(req.fields)) {
    const value = body[key];
    const valid = type === 'text' ? typeof value === 'string' && value.trim().length > 0
      : type === 'boolean' ? typeof value === 'boolean'
      : type === 'integer' ? Number.isSafeInteger(value)
      : typeof value === 'number' && Number.isFinite(value);
    if (!valid) return res.status(400).json({error: `Перевірте значення поля ${key}.`});
  }
  next();
}
function validId(req, res, next) {
  if (!/^\d+$/.test(req.params.id) || Number(req.params.id) < 1 || Number(req.params.id) > 2147483647) return res.status(400).json({error:'Некоректний ID.'});
  next();
}
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
app.get('/api/:table', schema, wrap(async (req, res) => {
  const result = await pool.query(`SELECT * FROM ${req.params.table} ORDER BY id`);
  res.json(result.rows);
}));
app.post('/api/:table', schema, validate, wrap(async (req, res) => {
  const columns = Object.keys(req.fields);
  const values = columns.map(k => req.body[k]);
  const result = await pool.query(`INSERT INTO ${req.params.table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => '$' + (i + 1)).join(', ')}) RETURNING *`, values);
  res.status(201).json(result.rows[0]);
}));
app.put('/api/:table/:id', schema, validId, validate, wrap(async (req, res) => {
  const columns = Object.keys(req.fields);
  const values = columns.map(k => req.body[k]);
  const result = await pool.query(`UPDATE ${req.params.table} SET ${columns.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${columns.length + 1} RETURNING *`, [...values, req.params.id]);
  if (!result.rowCount) return res.status(404).json({error:'Запис не знайдено.'});
  res.json(result.rows[0]);
}));
app.delete('/api/:table/:id', schema, validId, wrap(async (req, res) => {
  const result = await pool.query(`DELETE FROM ${req.params.table} WHERE id = $1`, [req.params.id]);
  if (!result.rowCount) return res.status(404).json({error:'Запис не знайдено.'});
  res.json({ ok: true });
}));
app.use((err, req, res, next) => {
  if (err.code === '23503') return res.status(409).json({error: 'Запис пов’язаний з іншою таблицею. Спочатку змініть або видаліть залежні записи.'});
  if (['23514','23502','22001','22003','22P02'].includes(err.code)) return res.status(400).json({error:'Значення не відповідають обмеженням бази даних.'});
  if (err.status === 400) return res.status(400).json({error:'Некоректні дані запиту.'});
  console.error(err);
  res.status(500).json({error:'Помилка сервера або підключення до бази.'});
});
app.listen(3000, '0.0.0.0', () => console.log('Lab 13 running on port 3000'));
