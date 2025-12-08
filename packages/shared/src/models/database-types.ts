// Minimal supabase types so the app compiles.
// This is intentionally generic – if you want full per-table typing,
// you can later replace this with the generated file from `supabase gen types`.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      [table: string]: {
        Row: any;
        Insert: any;
        Update: any;
        Relationships: never[];
      };
    };
    Views: {
      [view: string]: {
        Row: any;
        Relationships: never[];
      };
    };
    Functions: {
      [fn: string]: {
        Args: any;
        Returns: any;
      };
    };
    Enums: {
      [enumName: string]: string;
    };
    CompositeTypes: {
      [typeName: string]: any;
    };
  };
};

// Helper types matching Supabase’s usual generator API
export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];

export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];

export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];
