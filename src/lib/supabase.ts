import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = ((import.meta.env["VITE_SUPABASE_URL"] as string) || "").trim();
const supabaseAnonKey = ((import.meta.env["VITE_SUPABASE_ANON_KEY"] as string) || "").trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
