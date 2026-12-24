import { createClient } from "@supabase/supabase-js";

// Browser client. Session is kept in localStorage. Safe to import in any "use client" file.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);
