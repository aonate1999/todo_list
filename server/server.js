const express = require('express');
const cors = require('cors');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_FILE = path.join(__dirname, 'todo_list_db.sqlite');
const app = express();
app.use(cors());
app.use(express.json());

const db = new sqlite3.Database(DB_FILE, (err) => {
  if (err) {
    console.error('Error opening DB', err);
    process.exit(1);
  }
});

// Create table if not exists
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    text TEXT,
    completed INTEGER DEFAULT 0,
    created_at INTEGER
  )`);
});

// Get all tasks
app.get('/tasks', (req, res) => {
  db.all('SELECT id, text, completed, created_at FROM tasks ORDER BY created_at DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const tasks = rows.map(r => ({ id: r.id, text: r.text, completed: !!r.completed, created_at: r.created_at }));
    res.json(tasks);
  });
});

// Replace all tasks (bulk write)
app.post('/tasks/bulk', (req, res) => {
  const tasks = Array.isArray(req.body) ? req.body : [];
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    db.run('DELETE FROM tasks');
    const stmt = db.prepare('INSERT INTO tasks (id, text, completed, created_at) VALUES (?, ?, ?, ?)');
    for (const t of tasks) {
      stmt.run(t.id, t.text, t.completed ? 1 : 0, t.created_at || Date.now());
    }
    stmt.finalize();
    db.run('COMMIT', (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  });
});

// Create single task
app.post('/tasks', (req, res) => {
  const { id, text, completed } = req.body;
  const created_at = Date.now();
  const taskId = id || String(created_at);
  db.run('INSERT OR REPLACE INTO tasks (id, text, completed, created_at) VALUES (?, ?, ?, ?)', [taskId, text, completed ? 1 : 0, created_at], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: taskId, text, completed: !!completed, created_at });
  });
});

// Update task
app.put('/tasks/:id', (req, res) => {
  const id = req.params.id;
  const { text, completed } = req.body;
  db.run('UPDATE tasks SET text = ?, completed = ? WHERE id = ?', [text, completed ? 1 : 0, id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ ok: true });
  });
});

// Delete task
app.delete('/tasks/:id', (req, res) => {
  const id = req.params.id;
  db.run('DELETE FROM tasks WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ ok: true });
  });
});

// Clear completed
app.post('/tasks/clear_completed', (req, res) => {
  db.run('DELETE FROM tasks WHERE completed = 1', [], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ ok: true });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
