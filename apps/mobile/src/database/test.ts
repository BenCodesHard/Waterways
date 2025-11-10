import * as SQLite from 'expo-sqlite';
import { ALL_TABLES } from '@waterways/shared/src/database/schema';

const DB_NAME = 'waterways_test.db';

async function testDatabase() {
  try {
    console.log('Starting database test...\n');
    
    // Initialize database
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    console.log('✓ Database opened successfully');

    // Execute schema
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      BEGIN TRANSACTION;
      ${ALL_TABLES.join('\n')}
      COMMIT;
    `);
    console.log('✓ Schema created successfully\n');

    // Test each table exists
    const tables = ['trips', 'observations', 'observation_media', 'observation_categories'];
    
    for (const table of tables) {
      const result = await db.getFirstAsync(
        `SELECT name FROM sqlite_master WHERE type='table' AND name=?`,
        [table]
      );
      console.log(result ? `✓ Table '${table}' exists` : `✗ Table '${table}' NOT found`);
    }

    // Test indexes exist
    console.log('\nChecking indexes...');
    const indexes = await db.getAllAsync(
      `SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'idx_%'`
    );
    console.log(`✓ Found ${indexes.length} indexes:`, indexes.map(i => i.name).join(', '));

    // Test insert into trips table
    console.log('\nTesting insert...');
    await db.runAsync(
      `INSERT INTO trips (id, user_id, created_at) VALUES (?, ?, ?)`,
      ['test-trip-1', 'test-user-1', Date.now()]
    );
    console.log('✓ Insert successful');

    // Test select
    const trip = await db.getFirstAsync(`SELECT * FROM trips WHERE id = ?`, ['test-trip-1']);
    console.log('✓ Select successful:', trip);

    // Cleanup
    await db.runAsync(`DELETE FROM trips WHERE id = ?`, ['test-trip-1']);
    console.log('\n✓ All tests passed!');
    
  } catch (error) {
    console.error('✗ Test failed:', error);
    throw error;
  }
}

testDatabase();
