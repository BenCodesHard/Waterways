// Set process.env for Supabase in tests
process.env.VITE_SUPABASE_URL = 'http://localhost:54321';
process.env.VITE_SUPABASE_ANON_KEY = 'test-key';
// Mock import.meta.env for Vite variables in Jest
if (typeof import.meta === 'object') {
	(import.meta as any).env = {
		VITE_SUPABASE_URL: 'http://localhost:54321',
		VITE_SUPABASE_ANON_KEY: 'test-key',
	};
}

// Mock window for SSR/test environments
if (typeof window === 'undefined') {
	(global as any).window = {
		sessionStorage: {
			getItem: () => null,
			setItem: () => {},
			removeItem: () => {},
			clear: () => {},
		},
	};
}
/// <reference types="jest" />

// This file ensures Jest types are available globally in test files
