// supabaseClient.js — exposes `supabase` for modules
const SUPABASE_URL = "https://ixguqgayqdlvhrdrmrjj.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml4Z3VxZ2F5cWRsdmhyZHJtcmpqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgzNjE0OTksImV4cCI6MjA4MzkzNzQ5OX0.R_JG7V5prQzFfmt6RfEG5nwWEwf6lbMAZxIsyk4orfA";

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
