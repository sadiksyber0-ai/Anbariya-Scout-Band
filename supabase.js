import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://xqlknlvlbgjhuavxsdhv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_-bJPXRKCJ7XmJkDkvjxLtQ_hpJsLzVk';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);