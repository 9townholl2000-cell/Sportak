export const config = {
  port: Number(process.env.PORT || 3000),
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseKey: process.env.SUPABASE_ANON_KEY,
  cacheTtl: Number(process.env.CACHE_TTL_SECONDS || 60),
};

if (!config.supabaseUrl || !config.supabaseKey) {
  console.error('[config] Не заданы SUPABASE_URL и SUPABASE_ANON_KEY');
  process.exit(1);
}
