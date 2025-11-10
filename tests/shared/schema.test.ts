import { ALL_TABLES } from '../../packages/shared/src/database/schema';

describe('Shared Schema', () => {
  it('should export ALL_TABLES array', () => {
    expect(ALL_TABLES).toBeDefined();
    expect(Array.isArray(ALL_TABLES)).toBe(true);
    expect(ALL_TABLES.length).toBeGreaterThan(0);
  });

  it('should contain CREATE TABLE statements', () => {
    const tableStatements = ALL_TABLES.filter(sql => 
      sql.includes('CREATE TABLE')
    );
    expect(tableStatements.length).toBeGreaterThan(0);
  });

  it('should contain CREATE INDEX statements', () => {
    const indexStatements = ALL_TABLES.filter(sql => 
      sql.includes('CREATE INDEX')
    );
    expect(indexStatements.length).toBeGreaterThan(0);
  });
});
