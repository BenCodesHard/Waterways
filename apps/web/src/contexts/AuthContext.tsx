/* global setTimeout */
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  ReactNode,
} from 'react';
import { supabase } from '../services/supabase';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { getUserProjects } from '../api/projects';
// Use browser setTimeout instead of Node.js timers

interface User {
  id: string;
  name: string;
  email: string;
  showNameOnMap: boolean;
  isAdmin: boolean;
  role?: string | null;
  projects?: Array<{ id: string; name: string }>;
}

interface AuthContextType {
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing session on mount
    const checkSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user) {
          await updateUserFromSupabase(session.user);
        }
      } catch (error) {
        console.error('Error checking session:', error);
        // Clear stale session if update fails
        await supabase.auth.signOut();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkSession();

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        try {
          await updateUserFromSupabase(session.user);
        } catch (error) {
          console.error('Error updating user from auth state change:', error);
          // Clear stale session if update fails
          await supabase.auth.signOut();
          setUser(null);
        }
      } else {
        setUser(null);
      }
    });

    // Handle page visibility change to refresh user data when tab comes back into focus
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session?.user) {
            await updateUserFromSupabase(session.user);
          }
        } catch (error) {
          console.error('Error refreshing user data on page focus:', error);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      subscription.unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const updateUserFromSupabase = async (supabaseUser: SupabaseUser) => {
    console.log('updateUserFromSupabase called with', supabaseUser);

    const userId = supabaseUser.id;

    // Set user immediately with default values (not admin) to avoid blocking the UI
    setUser({
      id: userId,
      name: supabaseUser.user_metadata?.name || supabaseUser.email?.split('@')[0] || 'User',
      email: supabaseUser.email || '',
      showNameOnMap: true,
      isAdmin: false, // Default to false, will update when role query completes
      role: null,
      projects: [],
    });

    // Fetch role/status in the background without blocking
    const fetchRoleAndStatus = async () => {
      try {
        const res: any = await supabase.from('users').select('role, status').eq('id', userId);
        const currentUser = res?.data?.[0];

        if (!currentUser) {
          console.log('No user record found in database');
          return;
        }

        const role = typeof currentUser.role === 'string' ? currentUser.role : null;
        const status = typeof currentUser.status === 'string' ? currentUser.status : null;

        console.log('role lookup finished, role/status =', role, status);

        // If the user is banned in the DB, immediately sign them out
        if (status === 'banned') {
          console.log('User is banned, signing out...');
          try {
            await supabase.auth.signOut();
          } catch (e) {
            console.warn('Error signing out banned user:', e);
          }
          setUser(null);
          return;
        }

        const isAdmin = role === 'admin';

        // Update user with the fetched role
        setUser((prev) => (prev && prev.id === userId ? { ...prev, isAdmin, role } : prev));
      } catch (err: any) {
        console.warn('Could not read user role/status:', err?.message ?? err);
        // Don't block on role lookup failures - user remains logged in
      }
    };

    void fetchRoleAndStatus();

    // Load projects in the background
    const loadProjects = async () => {
      try {
        const res: any = await getUserProjects(userId);
        const projects = (res?.data || []).map((p: { name: string }) => p.name);
        setUser((prev) => (prev && prev.id === userId ? { ...prev, projects } : prev));
      } catch (err) {
        console.warn('Failed to load user projects in AuthContext:', err);
      }
    };

    void loadProjects();
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    if (data.user) {
      await updateUserFromSupabase(data.user);
    }
  };

  const signUp = async (name: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
        },
      },
    });

    if (error) {
      throw error;
    }

    if (data.user) {
      await updateUserFromSupabase(data.user);
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
    setUser(null);
  };

  const value = useMemo(() => ({ user, signIn, signUp, signOut, loading }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
