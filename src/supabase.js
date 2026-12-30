import { createClient } from '@supabase/supabase-js';

function readConfig() {
  const fromWindow = typeof window !== 'undefined' ? window.SUPABASE_CONFIG : null;
  const url = (fromWindow?.url || import.meta.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = (fromWindow?.anonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const ready = url.startsWith('https://') && anonKey.length > 20 && !url.includes('YOUR_PROJECT') && !anonKey.includes('YOUR_ANON');
  return { url, anonKey, ready };
}

export const supabaseConfig = readConfig();

export const supabase = supabaseConfig.ready
  ? createClient(supabaseConfig.url, supabaseConfig.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  : null;
