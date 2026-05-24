const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve('.env') });

async function run() {
  const sql = fs.readFileSync(path.resolve('scripts/migrate_multicompany.sql'), 'utf8');
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true
  });
  await connection.query(sql);
  await connection.end();
  console.log('Multi-company migration completed.');
}

run().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
