// Load environment variables from .env file
import 'dotenv/config';

export const config = {
  appName: 'Waterways',
  version: '1.0.0',
};

// Export Supabase client and types
export { supabase } from './supabase/client';
export type { Database, Tables, TablesInsert, TablesUpdate } from './models/database-types';
