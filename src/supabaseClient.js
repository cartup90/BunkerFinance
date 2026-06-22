import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://jeupmxocuzbsfrpydpge.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpldXBteG9jdXpic2ZycHlkcGdlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUyMTY2NzEsImV4cCI6MjA5MDc5MjY3MX0.rIaYt-Br3i7EjaCA1l1mYAhMf-YO65y6BWRWKPFJYrQ';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
