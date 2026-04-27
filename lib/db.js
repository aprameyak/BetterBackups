import * as SQLite from 'expo-sqlite';

let db;

const CURRENT_SCHEMA_VERSION = 2;

// Each entry in MIGRATIONS is applied once when upgrading from that version index.
// Index 0 = upgrade from version 0 → 1 (initial schema creation)
// Index 1 = upgrade from version 1 → 2
const MIGRATIONS = [
  // v0 → v1: create all tables
  [
    `CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      email TEXT NOT NULL,
      used_bytes INTEGER DEFAULT 0,
      total_bytes INTEGER DEFAULT 0,
      needs_reauth INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS photos (
      id TEXT PRIMARY KEY,
      uri TEXT NOT NULL,
      hash TEXT,
      filename TEXT,
      size_bytes INTEGER DEFAULT 0,
      status TEXT DEFAULT 'pending',
      account_id TEXT,
      uploaded_at INTEGER,
      created_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS photo_hashes (
      hash TEXT PRIMARY KEY,
      photo_id TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`,
  ],
  // v1 → v2: add sharpness_score column
  [
    `ALTER TABLE photos ADD COLUMN sharpness_score REAL DEFAULT NULL`,
  ],
];

export async function initDB() {
  db = await SQLite.openDatabaseAsync('freepack.db');
  await db.execAsync('PRAGMA journal_mode = WAL;');

  // Determine current schema version from the settings table if it exists.
  let version = 0;
  try {
    const row = await db.getFirstAsync(
      "SELECT value FROM settings WHERE key = 'schemaVersion'"
    );
    version = row ? parseInt(row.value, 10) : 0;
  } catch {
    version = 0; // settings table doesn't exist yet
  }

  // Apply each pending migration in order.
  for (let v = version; v < CURRENT_SCHEMA_VERSION; v++) {
    for (const stmt of MIGRATIONS[v]) {
      try {
        await db.execAsync(stmt + ';');
      } catch (err) {
        // Ignore "duplicate column" errors so ALTER TABLE is idempotent on re-run.
        if (!err.message?.includes('duplicate column')) throw err;
      }
    }
    await db.runAsync(
      `INSERT OR REPLACE INTO settings (key, value) VALUES ('schemaVersion', ?)`,
      [String(v + 1)]
    );
  }

  return db;
}

export function getDB() {
  if (!db) throw new Error('DB not initialized — call initDB() first');
  return db;
}

// ── Settings ────────────────────────────────────────────────────────────────

export async function getSetting(key) {
  const row = await getDB().getFirstAsync(
    'SELECT value FROM settings WHERE key = ?',
    [key]
  );
  return row?.value ?? null;
}

export async function setSetting(key, value) {
  await getDB().runAsync(
    'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
    [key, String(value)]
  );
}

// ── Accounts ────────────────────────────────────────────────────────────────

export async function getAccounts() {
  return getDB().getAllAsync('SELECT * FROM accounts ORDER BY created_at ASC');
}

export async function upsertAccount(account) {
  await getDB().runAsync(
    `INSERT OR REPLACE INTO accounts
       (id, provider, email, used_bytes, total_bytes, needs_reauth, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      account.id,
      account.provider,
      account.email,
      account.usedBytes ?? 0,
      account.totalBytes ?? 0,
      account.needsReauth ? 1 : 0,
      account.createdAt ?? Date.now(),
    ]
  );
}

export async function deleteAccount(id) {
  await getDB().runAsync('DELETE FROM accounts WHERE id = ?', [id]);
}

// ── Photos ───────────────────────────────────────────────────────────────────

export async function upsertPhoto(photo) {
  await getDB().runAsync(
    `INSERT OR REPLACE INTO photos
       (id, uri, hash, filename, size_bytes, status, account_id, uploaded_at, created_at, sharpness_score)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      photo.id,
      photo.uri,
      photo.hash ?? null,
      photo.filename ?? null,
      photo.sizeBytes ?? 0,
      photo.status ?? 'pending',
      photo.accountId ?? null,
      photo.uploadedAt ?? null,
      photo.createdAt ?? Date.now(),
      photo.sharpnessScore ?? null,
    ]
  );
}

export async function getUploadedStats() {
  const row = await getDB().getFirstAsync(
    `SELECT COUNT(*) as count, SUM(size_bytes) as totalBytes
     FROM photos WHERE status = 'uploaded'`
  );
  return { count: row?.count ?? 0, totalBytes: row?.totalBytes ?? 0 };
}

// ── Hashes ───────────────────────────────────────────────────────────────────

export async function hashExists(hash) {
  const row = await getDB().getFirstAsync(
    'SELECT hash FROM photo_hashes WHERE hash = ?',
    [hash]
  );
  return !!row;
}

export async function insertHash(hash, photoId) {
  await getDB().runAsync(
    'INSERT OR IGNORE INTO photo_hashes (hash, photo_id, created_at) VALUES (?, ?, ?)',
    [hash, photoId, Date.now()]
  );
}

export async function clearLocalIndex() {
  await getDB().runAsync('DELETE FROM photos');
  await getDB().runAsync('DELETE FROM photo_hashes');
}
