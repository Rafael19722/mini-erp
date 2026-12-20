import { existsSync } from 'node:fs';
import { createDatabase } from './database.js';
import { migrateToLatest } from './migrator.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set');
}

const db = createDatabase(connectionString);

try {
  await migrateToLatest(db);
  console.log('Migrations applied');
} finally {
  await db.destroy();
}
