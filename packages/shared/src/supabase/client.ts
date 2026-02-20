import { createClient } from '@supabase/supabase-js';
import type { Database } from '../models/database-types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

// Resolve Supabase credentials from environment / Expo config
const supabaseUrl =
	process.env.EXPO_PUBLIC_SUPABASE_URL ||
	Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_URL;

const supabaseAnonKey =
	process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
	Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
	throw new Error(
		'Missing Supabase environment variables. Please set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in your .env (and ensure they are passed through to Expo).',
	);
}

/**
 * Shared Supabase client instance with typed database schema.
 * Can be used across mobile and web apps.
 */
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storage: AsyncStorage,
  },
});

// Export types for convenience
export type { Database, Tables, TablesInsert, TablesUpdate } from '../models/database-types';
