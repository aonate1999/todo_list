require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const USE_MYSQL = 'mysql';

const app = express();
app.use(cors());
app.use(express.json());

let dbSqlite = null;
let mysqlPool = null;

async function initSqlite() {
  const sqlite3 = require('sqlite3').verbose();
  const DB_FILE = path.join(__dirname, 'todo_list_db.sqlite');
  dbSqlite = new sqlite3.Database(DB_FILE, (err) => {
    if (err) {
      console.error('Error opening SQLite DB', err);
      process.exit(1);
    }
  });

  dbSqlite.serialize(() => {
    dbSqlite.run(`CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      text TEXT,
      completed INTEGER DEFAULT 0,
      created_at INTEGER,
      external_id TEXT
    )`);
  });
}

async function initMysql() {
  const mysql = require('mysql2/promise');
  const host = 'localhost';
  const user = 'dbeaver';
  const password =  '1234';
  const database =  'todo_list_db';
  const port =  3306;

  mysqlPool = mysql.createPool({ host, user, password, database, port, waitForConnections: true, connectionLimit: 10 });

  // Ensure table exists and has ExternalID column
  const createSql = `CREATE TABLE IF NOT EXISTS Tareas (
    ID_Tarea INT AUTO_INCREMENT PRIMARY KEY,
    Titulo VARCHAR(255) NOT NULL,
    Descripcion TEXT,
    Fecha_Vencimiento DATE,
    Estado VARCHAR(50) DEFAULT 'Pendiente',
    ExternalID VARCHAR(255)
  )`;
  const conn = await mysqlPool.getConnection();
  try {
    await conn.query(createSql);
  } finally {
    conn.release();
  }
}

async function init() {
  if (USE_MYSQL) {
    await initMysql();
    console.log('Using MySQL backend');
  } else {
    await initSqlite();
    console.log('Using SQLite backend');
  }
}

function mapRowToTask(row, source) {
  if (source === 'mysql') {
    // Prefer ExternalID if present, otherwise use ID_Tarea as string
    const id = row.ExternalID || String(row.ID_Tarea);
    return { id, text: row.Titulo, description: row.Descripcion || '', due_date: row.Fecha_Vencimiento || null, status: row.Estado, completed: (row.Estado && row.Estado.toLowerCase() !== 'pendiente') };
  }
  // sqlite
  return { id: row.id, text: row.text, completed: !!row.completed, created_at: row.created_at };
}

// Get all tasks
app.get('/tasks', async (req, res) => {
  try {
    if (USE_MYSQL) {
      const conn = await mysqlPool.getConnection();
      const [rows] = await conn.query('SELECT ID_Tarea, Titulo, Descripcion, Fecha_Vencimiento, Estado, ExternalID FROM Tareas ORDER BY ID_Tarea DESC');
      conn.release();
      const tasks = rows.map(r => mapRowToTask(r, 'mysql'));
      return res.json(tasks);
    }
    dbSqlite.all('SELECT id, text, completed, created_at FROM tasks ORDER BY created_at DESC', [], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      const tasks = rows.map(r => mapRowToTask(r, 'sqlite'));
      res.json(tasks);
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Replace all tasks (bulk write)
app.post('/tasks/bulk', async (req, res) => {
  const tasks = Array.isArray(req.body) ? req.body : [];
  try {
    if (USE_MYSQL) {
      const conn = await mysqlPool.getConnection();
      try {
        await conn.query('START TRANSACTION');
        await conn.query('DELETE FROM Tareas');
        const insertSql = 'INSERT INTO Tareas (Titulo, Descripcion, Fecha_Vencimiento, Estado, ExternalID) VALUES (?, ?, ?, ?, ?)';
        for (const t of tasks) {
          const estado = t.completed ? 'Completada' : 'Pendiente';
          await conn.query(insertSql, [t.text || t.title || '', '', null, estado, t.id]);
        }
        await conn.query('COMMIT');
        res.json({ ok: true });
      } catch (err) {
        await conn.query('ROLLBACK');
        throw err;
      } finally {
        conn.release();
      }
      return;
    }

    dbSqlite.serialize(() => {
      dbSqlite.run('BEGIN TRANSACTION');
      dbSqlite.run('DELETE FROM tasks');
      const stmt = dbSqlite.prepare('INSERT INTO tasks (id, text, completed, created_at, external_id) VALUES (?, ?, ?, ?, ?)');
      for (const t of tasks) {
        stmt.run(t.id, t.text, t.completed ? 1 : 0, t.created_at || Date.now(), t.id);
      }
      stmt.finalize();
      dbSqlite.run('COMMIT', (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ ok: true });
      });
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Create single task
app.post('/tasks', async (req, res) => {
  const { id, text, completed } = req.body;
  try {
    if (USE_MYSQL) {
      const conn = await mysqlPool.getConnection();
      const estado = completed ? 'Completada' : 'Pendiente';
      const [result] = await conn.query('INSERT INTO Tareas (Titulo, Descripcion, Fecha_Vencimiento, Estado, ExternalID) VALUES (?, ?, ?, ?, ?)', [text, '', null, estado, id]);
      conn.release();
      return res.json({ id: id || String(result.insertId), text, completed: !!completed });
    }
    const created_at = Date.now();
    dbSqlite.run('INSERT OR REPLACE INTO tasks (id, text, completed, created_at, external_id) VALUES (?, ?, ?, ?, ?)', [id, text, completed ? 1 : 0, created_at, id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: id || String(created_at), text, completed: !!completed, created_at });
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Update task
app.put('/tasks/:id', async (req, res) => {
  const id = req.params.id;
  const { text, completed } = req.body;
  try {
    if (USE_MYSQL) {
      const conn = await mysqlPool.getConnection();
      const estado = completed ? 'Completada' : 'Pendiente';
      // Prefer update by ExternalID if matches, otherwise by ID_Tarea numeric
      await conn.query('UPDATE Tareas SET Titulo = ?, Estado = ? WHERE ExternalID = ? OR ID_Tarea = ?', [text, estado, id, id]);
      conn.release();
      return res.json({ ok: true });
    }
    dbSqlite.run('UPDATE tasks SET text = ?, completed = ? WHERE id = ?', [text, completed ? 1 : 0, id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Delete task
app.delete('/tasks/:id', async (req, res) => {
  const id = req.params.id;
  try {
    if (USE_MYSQL) {
      const conn = await mysqlPool.getConnection();
      await conn.query('DELETE FROM Tareas WHERE ExternalID = ? OR ID_Tarea = ?', [id, id]);
      conn.release();
      return res.json({ ok: true });
    }
    dbSqlite.run('DELETE FROM tasks WHERE id = ?', [id], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Clear completed
app.post('/tasks/clear_completed', async (req, res) => {
  try {
    if (USE_MYSQL) {
      const conn = await mysqlPool.getConnection();
      await conn.query("DELETE FROM Tareas WHERE Estado <> 'Pendiente'");
      conn.release();
      return res.json({ ok: true });
    }
    dbSqlite.run('DELETE FROM tasks WHERE completed = 1', [], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ ok: true });
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
init().then(() => {
  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Failed to initialize database', err);
  process.exit(1);
});
