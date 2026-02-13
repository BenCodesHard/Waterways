import { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { supabase } from '../services/supabase';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { getUserProjects } from '../api/projects';

interface User {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  role?: string | null;
  projects?: string[];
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
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          await updateUserFromSupabase(session.user);
        }
      } catch (error) {
        console.error('Error checking session:', error);
      } finally {
        setLoading(false);
      }
    };

    checkSession();

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          await updateUserFromSupabase(session.user);
        } else {
          setUser(null);
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const updateUserFromSupabase = async (supabaseUser: SupabaseUser) => {
    console.log('updateUserFromSupabase called with', supabaseUser);
    // Try to read the user's role from `public.users` with a short timeout.
    // If the lookup fails or times out, fall back to the legacy email check.
    let role: string | null = null;
    let status: string | null = null;
    try {
      // Fetch all users and find the current user (workaround for .eq() issue)
      const rolePromise = supabase.from('users').select('role, status, id');
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('role/status fetch timeout')), 3000));
      const res: any = await Promise.race([rolePromise, timeout]);
      if (res && res.data && res.data.length > 0) {
        const currentUser = res.data.find((u: any) => u.id === supabaseUser.id);
        if (currentUser) {
          if (typeof currentUser.role === 'string') role = currentUser.role;
          if (typeof currentUser.status === 'string') status = currentUser.status;
        }
      }
    } catch (err: any) {
      // Don't block sign-in on role lookup failures; fall back to email check below.
      console.warn('Could not read user role/status (falling back to email):', err?.message ?? err);
    }
    console.log('role lookup finished, role/status =', role, status);

    // If the user is banned in the DB, immediately sign them out and don't set the user.
    if (status === 'banned') {
      console.log('User is banned, signing out...');
      try {
        await supabase.auth.signOut();
      } catch (e) {
        console.warn('Error signing out banned user:', e);
      }
      setUser(null);
      throw new Error('Account banned');
    }

    const isAdmin = role === 'admin';

    // Load projects for this user (non-blocking failures are tolerated)
    let projects: string[] = [];
    try {
      const res = await getUserProjects(supabaseUser.id);
      projects = (res.data || []).map((p) => p.name);
      console.log('AuthContext: loaded projects for user', supabaseUser.id, projects);
    } catch (err) {
      console.warn('Failed to load user projects in AuthContext:', err);
      projects = [];
    }

    setUser({
      id: supabaseUser.id,
      name: supabaseUser.user_metadata?.name || supabaseUser.email?.split('@')[0] || 'User',
      email: supabaseUser.email || '',
      isAdmin,
      role,
      projects,
    });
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

  const value = useMemo(
    () => ({ user, signIn, signUp, signOut, loading }),
    [user, loading]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
