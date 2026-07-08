const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Load .env from the backend root (one level up from scripts/)
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const sql = fs.readFileSync(path.join(__dirname, 'init_db.sql'), 'utf8');

// Split on semicolons followed by newline or end-of-string, skip comments and blanks
const statements = sql
  .split(';')
  .map(function(s) { return s.trim(); })
  .filter(function(s) { return s.length > 0 && s[0] !== '-'; });

(async function() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: false
  });

  let ok = 0;
  let fail = 0;

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    try {
      await conn.query(stmt);
      ok++;
    } catch (e) {
      // Ignore "duplicate column" errors from ALTER TABLE ADD COLUMN IF NOT EXISTS
      if (e.code === 'ER_DUP_FIELDNAME' || e.message.includes('Duplicate column')) {
        ok++;
      } else {
        console.error('FAIL [' + (i + 1) + ']:', e.message.slice(0, 150));
        fail++;
      }
    }
  }

  await conn.end();
  console.log('Schema init complete. OK:', ok, '| Failed:', fail);
})();
