const mysql = require('mysql2/promise');
const env = require('./env');

const pool = mysql.createPool(env.db);

async function query(sql, params = []) {
  const isSchemaChange = sql.trim().toUpperCase().startsWith('ALTER TABLE') || 
                         sql.trim().toUpperCase().startsWith('CREATE TABLE');
  try {
    // Schema changes must use .query instead of .execute in mysql2
    const [rows] = isSchemaChange 
      ? await pool.query(sql, params)
      : await pool.execute(sql, params);
    return rows;
  } catch (error) {
    if (isSchemaChange) {
      console.warn('Ignoring schema migration error:', error.message);
      return [];
    }
    throw error;
  }
}

module.exports = {
  pool,
  query
};
