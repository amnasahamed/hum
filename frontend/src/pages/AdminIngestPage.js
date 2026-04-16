import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Instagram, Trash2, RefreshCw, Plus, ArrowLeft, Image as ImageIcon } from 'lucide-react';

export default function AdminIngestPage() {
  const [stats, setStats] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [posts, setPosts] = useState([]);
  const [newHandle, setNewHandle] = useState('');
  const [newLocation, setNewLocation] = useState('bangalore');
  const [filterLocation, setFilterLocation] = useState('');
  const [loading, setLoading] = useState(false);
  const [scraping, setScraping] = useState(false);

  const BACKEND = process.env.REACT_APP_BACKEND_URL;
  const mediaUrl = (u) => (u && u.startsWith('/api/') ? `${BACKEND}${u}` : u);

  const refresh = async () => {
    try {
      setLoading(true);
      const [s, a, p] = await Promise.all([
        api.ingestStats(),
        api.ingestListAccounts(),
        api.ingestListPosts({ location: filterLocation || undefined, limit: 30 }),
      ]);
      setStats(s);
      setAccounts(a.accounts || []);
      setPosts(p.posts || []);
    } catch (e) {
      toast.error(e.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, [filterLocation]);

  const addAccount = async (e) => {
    e.preventDefault();
    if (!newHandle.trim() || !newLocation.trim()) return;
    try {
      const r = await api.ingestAddAccount(newHandle.trim(), newLocation.trim());
      toast.success(r.status === 'exists' ? 'Already exists' : `Added @${r.handle}`);
      setNewHandle('');
      refresh();
    } catch (e) { toast.error(e.message); }
  };

  const removeAccount = async (handle, location) => {
    if (!window.confirm(`Remove @${handle} (${location})?`)) return;
    try {
      await api.ingestDeleteAccount(handle, location);
      toast.success('Removed');
      refresh();
    } catch (e) { toast.error(e.message); }
  };

  const runScrape = async (location) => {
    try {
      setScraping(true);
      toast.info(`Scraping ${location}… may take up to 2 min`);
      const r = await api.ingestScrape(location);
      toast.success(`Scraped ${r.scraped}, new ${r.new_inserted}, events created ${r.events_created || 0}`);
      refresh();
    } catch (e) { toast.error(e.message); }
    finally { setScraping(false); }
  };

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-[#F5F5F5]" data-testid="admin-ingest-page">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-amber-400 mb-6" data-testid="admin-back-link">
          <ArrowLeft size={16} /> Back
        </Link>

        <div className="flex items-center gap-3 mb-8">
          <Instagram className="text-amber-400" size={28} />
          <h1 className="text-3xl font-serif" style={{ fontFamily: "'DM Serif Display', serif" }}>Instagram Ingestion</h1>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-8" data-testid="admin-stats">
            <Stat label="Accounts" value={stats.accounts} />
            <Stat label="Posts ingested" value={stats.posts} />
            <Stat label="Locations" value={Object.keys(stats.posts_by_location || {}).length} />
          </div>
        )}

        {/* Add account */}
        <section className="mb-8 p-5 rounded-lg bg-[#1A1A1A] border border-white/5">
          <h2 className="text-base mb-4 text-white/80">Add account</h2>
          <form onSubmit={addAccount} className="flex flex-wrap gap-3" data-testid="admin-add-form">
            <input
              data-testid="admin-handle-input"
              value={newHandle}
              onChange={e => setNewHandle(e.target.value)}
              placeholder="@handle"
              className="flex-1 min-w-[200px] px-3 py-2 rounded bg-[#0F0F0F] border border-white/10 text-sm outline-none focus:border-amber-400"
            />
            <input
              data-testid="admin-location-input"
              value={newLocation}
              onChange={e => setNewLocation(e.target.value)}
              placeholder="location (e.g. bangalore)"
              className="flex-1 min-w-[200px] px-3 py-2 rounded bg-[#0F0F0F] border border-white/10 text-sm outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              data-testid="admin-add-button"
              className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-black text-sm font-medium inline-flex items-center gap-2"
            >
              <Plus size={14} /> Add
            </button>
          </form>
        </section>

        {/* Accounts list */}
        <section className="mb-10">
          <h2 className="text-base mb-4 text-white/80">Accounts ({accounts.length})</h2>
          <div className="space-y-2" data-testid="admin-accounts-list">
            {accounts.length === 0 && <p className="text-sm text-white/40">No accounts yet. Add one above.</p>}
            {accounts.map(a => (
              <div key={`${a.handle}-${a.location}`} className="flex items-center justify-between p-3 rounded bg-[#1A1A1A] border border-white/5">
                <div>
                  <div className="text-sm font-medium">@{a.handle}</div>
                  <div className="text-xs text-white/50">{a.location} · last scraped: {a.last_scraped_at ? new Date(a.last_scraped_at).toLocaleString() : 'never'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => runScrape(a.location)}
                    disabled={scraping}
                    data-testid={`admin-scrape-${a.handle}`}
                    className="px-3 py-1.5 rounded text-xs bg-white/5 hover:bg-amber-500 hover:text-black inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw size={12} className={scraping ? 'animate-spin' : ''} /> Scrape {a.location}
                  </button>
                  <button
                    onClick={() => removeAccount(a.handle, a.location)}
                    data-testid={`admin-remove-${a.handle}`}
                    className="p-1.5 rounded text-white/40 hover:text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Posts feed */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base text-white/80">Recent ingested posts ({posts.length})</h2>
            <input
              value={filterLocation}
              onChange={e => setFilterLocation(e.target.value)}
              placeholder="filter by location"
              className="px-3 py-1.5 rounded bg-[#1A1A1A] border border-white/10 text-sm outline-none focus:border-amber-400"
              data-testid="admin-filter-location"
            />
          </div>
          {loading && <p className="text-sm text-white/40">Loading…</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="admin-posts-grid">
            {posts.map(p => (
              <article key={p.post_url} className="rounded-lg bg-[#1A1A1A] border border-white/5 overflow-hidden">
                <div className="aspect-video bg-black/40 flex items-center justify-center overflow-hidden">
                  {p.image_url ? (
                    <img src={mediaUrl(p.image_url)} alt="" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <ImageIcon size={32} className="text-white/20" />
                  )}
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <a href={p.post_url} target="_blank" rel="noreferrer" className="text-amber-400 hover:underline">@{p.account}</a>
                    <span className="text-white/40">{p.location}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Chip>{p.category}</Chip>
                    <Chip>{p.vibe}</Chip>
                    <Chip>{p.content_type}</Chip>
                  </div>
                  <p className="text-sm text-white/80 line-clamp-3">{p.summary}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(p.tags || []).slice(0, 6).map(t => (
                      <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-white/50">#{t}</span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="p-4 rounded-lg bg-[#1A1A1A] border border-white/5">
      <div className="text-xs text-white/50">{label}</div>
      <div className="text-2xl font-serif text-amber-400" style={{ fontFamily: "'DM Serif Display', serif" }}>{value ?? '—'}</div>
    </div>
  );
}

function Chip({ children }) {
  return <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">{children}</span>;
}
