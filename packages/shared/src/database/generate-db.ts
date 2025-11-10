import Database from 'better-sqlite3';
import { ALL_TABLES } from '@waterways/shared/src/database/schema';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Create database in current directory
const dbPath = join(__dirname, 'waterways.db');

console.log(`Creating database at: ${dbPath}\n`);

const db = new Database(dbPath);

try {
  // Enable WAL mode for better performance
  db.pragma('journal_mode = WAL');

  // Execute all table and index creation statements
  db.exec(ALL_TABLES.join('\n'));

  console.log('✓ Database created successfully!\n');

  // Verify tables were created
  const tables = db.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='table' 
    ORDER BY name
  `).all();

  console.log('Tables created:');
  tables.forEach(table => console.log(`  - ${table.name}`));

  // Verify indexes were created
  const indexes = db.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='index' AND name LIKE 'idx_%'
    ORDER BY name
  `).all();

  console.log('\nIndexes created:');
  indexes.forEach(index => console.log(`  - ${index.name}`));

  console.log(`\n✓ Database file ready at: ${dbPath}`);
  console.log('You can now open this file with your SQLite viewer!');

} catch (error) {
  console.error('✗ Error creating database:', error);
  process.exit(1);
} finally {
  db.close();
}
