const dotenv = require('dotenv');

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

// --- JWT Secret Validation ---
// In production, JWT secrets MUST be explicitly set and strong.
// In development, weak fallbacks are allowed for convenience.
const PLACEHOLDER_SECRETS = ['dev_access_secret', 'dev_refresh_secret', 'replace_with_strong_access_secret', 'replace_with_strong_refresh_secret'];

function requireSecret(envVar, name) {
  const value = process.env[envVar] || '';
  if (isProduction) {
    if (!value || value.length < 32 || PLACEHOLDER_SECRETS.includes(value)) {
      console.error(`FATAL: ${name} (${envVar}) is missing, too short (min 32 chars), or set to a placeholder value.`);
      console.error('Generate a strong secret with: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"');
      process.exit(1);
    }
  }
  return value || 'dev_' + name.toLowerCase().replace(/\s+/g, '_');
}

const accessSecret = requireSecret('JWT_ACCESS_SECRET', 'JWT Access Secret');
const refreshSecret = requireSecret('JWT_REFRESH_SECRET', 'JWT Refresh Secret');

module.exports = {
  port: Number(process.env.PORT || 3000),
  nodeEnv,
  isProduction,
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'smartoffice',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  },
  jwt: {
    accessSecret,
    refreshSecret,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  },
  allowedOrigins: process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
    : null
};
