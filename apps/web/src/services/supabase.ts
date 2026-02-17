import { createClient } from '@supabase/supabase-js';
import type { Database } from '@waterways/shared/src/models/database-types';




function getSupabaseEnv() {
  // Only reference import.meta.env in environments that support it
  try {
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      // @ts-ignore
      return {
        supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
        supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
      };
    }
  } catch {
    // ignore
  }
  // Fallback for Jest/Node
  return {
    supabaseUrl: process.env.VITE_SUPABASE_URL || '',
    supabaseAnonKey: process.env.VITE_SUPABASE_ANON_KEY || '',
  };
}

const { supabaseUrl, supabaseAnonKey } = getSupabaseEnv();

if (!supabaseUrl || !supabaseAnonKey) {
  console.error(
    'Missing Supabase environment variables. Please check your .env file contains VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  );
}

/**
 * Supabase client for web app with sessionStorage for session persistence.
 */
const authStorage = typeof window !== 'undefined' ? window.sessionStorage : undefined;

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storage: authStorage,
  },
});

export type { Database };
