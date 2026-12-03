// Cloudflare Worker: passes every request (database, login, live updates) through to Supabase.
// Put it on your own domain (e.g. db.example.com), then set SUPABASE_PROXY_URL in public/config.js to that address.
const SUPABASE = 'rpeyrnsjprenwisbrxag.supabase.co';
export default {
  async fetch(request) {
    const url = new URL(request.url);
    url.hostname = SUPABASE; url.protocol = 'https:'; url.port = '';
    return fetch(new Request(url, request));
  }
};
