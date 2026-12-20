import { createDatabase } from '../src/database/database.js';
import { migrateToLatest } from '../src/database/migrator.js';

export default async function setup(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set for e2e tests');
  }

  const databaseName = new URL(connectionString).pathname.slice(1);
  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `Refusing to run e2e tests against "${databaseName}": database name must end with _test`,
    );
  }

  const db = createDatabase(connectionString);
  try {
    await migrateToLatest(db);
  } finally {
    await db.destroy();
  }
}
