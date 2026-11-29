// Storage layer. Two drivers with the same interface:
//   - MySQL, used when MYSQL_HOST is set (see server/schema.sql)
//   - JSON file (data/db.json), the default when MySQL is not configured
// Every row is { id, created_date, updated_date, ...fields } with ISO date strings.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SEED_PANCHAYATS, SEED_SCHEMES } from '../src/lib/seedData.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export const COLLECTIONS = ['reports', 'comments', 'panchayats', 'schemes', 'files', 'managers', 'citizens', 'messages', 'sessions', 'subscriptions'];

export const DEFAULTS = {
  reports: {
    status: 'pending', priority: 'medium', votes: 0, duplicate_count: 0, confirmation_count: 0,
    trust_score: 50, escalation_level: 0, resident_confirmed: false, is_duplicate: false, status_history: [],
  },
  comments: {},
  panchayats: {},
  schemes: { is_active: true, state: 'Karnataka' },
  files: {},
  managers: { active: true },
  citizens: {},
  messages: {},
  sessions: {},
  subscriptions: {},
};

export function seedRows(coll, now) {
  const list = coll === 'panchayats' ? SEED_PANCHAYATS : coll === 'schemes' ? SEED_SCHEMES : [];
  return list.map(item => ({
    id: crypto.randomUUID(), created_date: now, updated_date: now,
    ...DEFAULTS[coll], ...item, source: 'sample',
  }));
}

export function sortRows(rows, sort = '-created_date') {
  const desc = sort.startsWith('-');
  const field = desc ? sort.slice(1) : sort;
  return [...rows].sort((a, b) => {
    const av = a[field] ?? '';
    const bv = b[field] ?? '';
    if (av < bv) return desc ? 1 : -1;
    if (av > bv) return desc ? -1 : 1;
    return 0;
  });
}

// ---------- JSON file driver ----------

function jsonDriver() {
  const read = () => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DB_FILE)) {
      const now = new Date().toISOString();
      const db = { reports: [], comments: [], panchayats: seedRows('panchayats', now), schemes: seedRows('schemes', now), files: [] };
      write(db);
      return db;
    }
    const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    for (const c of COLLECTIONS) if (!Array.isArray(db[c])) db[c] = [];
    return db;
  };
  const write = (db) => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  };

  return {
    name: 'json (data/db.json)',
    async init() { read(); },
    async ping() { read(); return true; },
    async ensureSeeds() {
      const db = read();
      let changed = false;
      for (const coll of ['panchayats', 'schemes']) {
        if (db[coll].length === 0) { db[coll] = seedRows(coll, new Date().toISOString()); changed = true; }
      }
      if (changed) write(db);
    },
    async list(coll, { sort = '-created_date', limit = 100 } = {}) {
      return sortRows(read()[coll], sort).slice(0, limit);
    },
    async get(coll, id) {
      return read()[coll].find(r => r.id === id) || null;
    },
    async insert(coll, row) {
      const db = read();
      db[coll].push(row);
      write(db);
      return row;
    },
    async delete(coll, id) {
      const db = read();
      const before = db[coll].length;
      db[coll] = db[coll].filter(r => r.id !== id);
      write(db);
      return db[coll].length < before;
    },
    async remove(coll, id) {
      const db = read();
      const before = db[coll].length;
      db[coll] = db[coll].filter(r => r.id !== id);
      write(db);
      return db[coll].length < before;
    },
    async update(coll, id, changes) {
      const db = read();
      const i = db[coll].findIndex(r => r.id === id);
      if (i === -1) return null;
      db[coll][i] = { ...db[coll][i], ...changes };
      write(db);
      return db[coll][i];
    },
  };
}

// ---------- MySQL driver ----------

async function mysqlDriver() {
  const mysqlModule = await import('mysql2/promise');
  const mysql = mysqlModule.default ?? mysqlModule;
  const pool = mysql.createPool({
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD ?? '',
    database: process.env.MYSQL_DATABASE || 'gramseva',
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
    timezone: 'Z', // Date values are read and written as UTC
    // Hosted databases (such as TiDB Cloud) require an encrypted connection: set MYSQL_SSL=true.
    ssl: process.env.MYSQL_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
  });

  // Table names come only from COLLECTIONS, never from user input.
  const table = (coll) => {
    if (!COLLECTIONS.includes(coll)) throw new Error(`Unknown collection ${coll}`);
    return `\`${coll}\``;
  };
  const parseDoc = (v) => (typeof v === 'string' ? JSON.parse(v) : (v || {}));
  const toIso = (d) => (d instanceof Date ? d : new Date(d)).toISOString();
  const toRow = (r) => ({
    ...parseDoc(r.doc),
    id: r.id,
    created_date: toIso(r.created_date),
    updated_date: toIso(r.updated_date),
  });

  const insert = async (coll, row) => {
    await pool.query(
      `INSERT INTO ${table(coll)} (id, created_date, updated_date, doc) VALUES (?, ?, ?, ?)`,
      [row.id, new Date(row.created_date), new Date(row.updated_date), JSON.stringify(stripMeta(row))],
    );
    return row;
  };

  return {
    name: `mysql (${process.env.MYSQL_HOST}/${process.env.MYSQL_DATABASE || 'gramseva'})`,

    async init() {
      for (const coll of COLLECTIONS) {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS ${table(coll)} (
            id CHAR(36) NOT NULL PRIMARY KEY,
            created_date DATETIME(3) NOT NULL,
            updated_date DATETIME(3) NOT NULL,
            doc JSON NOT NULL,
            INDEX idx_${coll}_created (created_date),
            INDEX idx_${coll}_updated (updated_date)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      }
      // First run: load the sample panchayats and schemes.
      for (const coll of ['panchayats', 'schemes']) {
        const [[{ n }]] = await pool.query(`SELECT COUNT(*) AS n FROM ${table(coll)}`);
        if (Number(n) === 0) {
          for (const row of seedRows(coll, new Date().toISOString())) await insert(coll, row);
        }
      }
    },

    async ping() {
      await pool.query('SELECT 1');
      return true;
    },

    async ensureSeeds() {
      for (const coll of ['panchayats', 'schemes']) {
        const [[{ n }]] = await pool.query(`SELECT COUNT(*) AS n FROM ${table(coll)}`);
        if (Number(n) === 0) {
          for (const row of seedRows(coll, new Date().toISOString())) await insert(coll, row);
        }
      }
    },

    async list(coll, { sort = '-created_date', limit = 100 } = {}) {
      const desc = sort.startsWith('-');
      const field = desc ? sort.slice(1) : sort;
      if (field === 'created_date' || field === 'updated_date') {
        // Safe to put in SQL: the field name is one of two fixed values.
        const [rows] = await pool.query(
          `SELECT id, created_date, updated_date, doc FROM ${table(coll)} ORDER BY ${field} ${desc ? 'DESC' : 'ASC'} LIMIT ?`,
          [Number(limit)],
        );
        return rows.map(toRow);
      }
      const [rows] = await pool.query(`SELECT id, created_date, updated_date, doc FROM ${table(coll)}`);
      return sortRows(rows.map(toRow), sort).slice(0, limit);
    },

    async get(coll, id) {
      const [rows] = await pool.query(
        `SELECT id, created_date, updated_date, doc FROM ${table(coll)} WHERE id = ? LIMIT 1`,
        [id],
      );
      return rows.length ? toRow(rows[0]) : null;
    },

    insert,

    async delete(coll, id) {
      const [res] = await pool.query(`DELETE FROM ${table(coll)} WHERE id = ?`, [id]);
      return res.affectedRows > 0;
    },

    async remove(coll, id) {
      const [res] = await pool.query(`DELETE FROM ${table(coll)} WHERE id = ?`, [id]);
      return res.affectedRows > 0;
    },

    async update(coll, id, changes) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [rows] = await conn.query(
          `SELECT id, created_date, updated_date, doc FROM ${table(coll)} WHERE id = ? FOR UPDATE`,
          [id],
        );
        if (!rows.length) { await conn.rollback(); return null; }
        const current = toRow(rows[0]);
        const next = { ...current, ...changes, id: current.id, created_date: current.created_date, updated_date: new Date().toISOString() };
        await conn.query(
          `UPDATE ${table(coll)} SET doc = ?, updated_date = ? WHERE id = ?`,
          [JSON.stringify(stripMeta(next)), new Date(next.updated_date), id],
        );
        await conn.commit();
        return next;
      } catch (err) {
        await conn.rollback().catch(() => {});
        throw err;
      } finally {
        conn.release();
      }
    },
  };
}

function stripMeta({ id, created_date, updated_date, ...doc }) {
  return doc;
}

// ---------- public ----------

let driver = null;
let ready = null;

export function getStore() {
  if (!ready) {
    ready = (async () => {
      try {
        driver = process.env.MYSQL_HOST ? await mysqlDriver() : jsonDriver();
        await driver.init();
        return driver;
      } catch (err) {
        // Forget the failure so the next request retries (for example after fixing .env.local).
        ready = null;
        driver = null;
        throw err;
      }
    })();
  }
  return ready;
}

// A short, actionable message for common database errors (shown in the app).
export function databaseErrorMessage(err) {
  switch (err?.code) {
    case 'ER_ACCESS_DENIED_ERROR':
      return 'Database login failed. Check MYSQL_USER and MYSQL_PASSWORD in .env.local, then restart npm run dev.';
    case 'ER_BAD_DB_ERROR':
      return 'Database not found. Create it with: CREATE DATABASE gramseva; (see the setup steps).';
    case 'ECONNREFUSED':
    case 'ENOTFOUND':
    case 'PROTOCOL_CONNECTION_LOST':
      return 'Cannot reach MySQL. Check that the MySQL84 service is running and MYSQL_HOST / MYSQL_PORT are correct.';
    case 'ER_NO_SUCH_TABLE':
      return 'A table is missing. Restart npm run dev so the tables are created.';
    default:
      return null;
  }
}

export { stripMeta };
