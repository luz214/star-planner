// Fill these two values from Supabase > Project Settings > API.
// The anon key is safe to publish; row-level security protects the data.
window.PLANNER_CONFIG = {
  SUPABASE_URL: 'https://rpeyrnsjprenwisbrxag.supabase.co',
  // Relay that works in China without VPN (see supabase/relay-worker.js). Leave empty to talk to Supabase directly.
  SUPABASE_PROXY_URL: '',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJwZXlybnNqcHJlbndpc2JyeGFnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxODM5NjQsImV4cCI6MjExMTc1OTk2NH0._L9FxNJVHKhXxSwJpjDfPAMHk0zrbIh9K58HFWb8uLc',
  // 和风天气 (QWeather): API KEY and API Host from console.qweather.com. Leave empty to use Open-Meteo only.
  QWEATHER_KEY: '',
  QWEATHER_HOST: ''
};
