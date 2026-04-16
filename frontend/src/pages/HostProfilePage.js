import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import { ArrowLeft, Instagram, ExternalLink } from 'lucide-react';
import EventCard from '@/components/EventCard';

export default function HostProfilePage() {
  const { handle } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('events');
  const BACKEND = process.env.REACT_APP_BACKEND_URL;
  const mediaUrl = (u) => (u && u.startsWith('/api/') ? `${BACKEND}${u}` : u);

  useEffect(() => {
    setLoading(true);
    api.getHostProfile(handle)
      .then(setProfile)
      .catch(e => toast.error(e.message))
      .finally(() => setLoading(false));
  }, [handle]);

  if (loading) return <div className="min-h-screen bg-[#0F0F0F] text-white/60 flex items-center justify-center">Loading…</div>;
  if (!profile) {
    return (
      <div className="min-h-screen bg-[#0F0F0F] text-[#F5F5F5] flex items-center justify-center">
        <div className="text-center">
          <p className="text-white/60 mb-3">Host not found.</p>
          <Link to="/" className="text-amber-400 hover:underline">Home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-[#F5F5F5]" data-testid="host-profile-page">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-amber-400 mb-6" data-testid="host-back-link">
          <ArrowLeft size={16} /> Back
        </Link>

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-500/20 to-pink-500/20 border border-amber-500/30 flex items-center justify-center">
            <Instagram className="text-amber-400" size={28} />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-3xl font-serif truncate" style={{ fontFamily: "'DM Serif Display', serif" }} data-testid="host-handle">
              @{profile.handle}
            </h1>
            <a
              href={`https://instagram.com/${profile.handle}`}
              target="_blank" rel="noreferrer"
              className="text-sm text-white/50 hover:text-amber-400 inline-flex items-center gap-1"
            >
              View on Instagram <ExternalLink size={12} />
            </a>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 mb-8">
          <div className="p-4 rounded-lg bg-[#1A1A1A] border border-white/5">
            <div className="text-xs text-white/50 mb-1">Auto-created events</div>
            <div className="text-2xl font-serif text-amber-400" style={{ fontFamily: "'DM Serif Display', serif" }} data-testid="host-event-count">{profile.event_count}</div>
          </div>
          <div className="p-4 rounded-lg bg-[#1A1A1A] border border-white/5">
            <div className="text-xs text-white/50 mb-1">Ingested posts</div>
            <div className="text-2xl font-serif text-amber-400" style={{ fontFamily: "'DM Serif Display', serif" }} data-testid="host-post-count">{profile.post_count}</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-4 border-b border-white/5">
          {['events', 'posts'].map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              data-testid={`host-tab-${t}`}
              className={`px-4 py-2 text-sm capitalize border-b-2 -mb-px transition ${tab === t ? 'border-amber-400 text-amber-400' : 'border-transparent text-white/50 hover:text-white/80'}`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'events' ? (
          <div className="space-y-3" data-testid="host-events-list">
            {profile.events.length === 0 ? (
              <p className="text-sm text-white/40 py-8 text-center">No events yet.</p>
            ) : (
              profile.events.map(ev => <EventCard key={ev.id} event={ev} />)
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="host-posts-list">
            {profile.posts.length === 0 ? (
              <p className="text-sm text-white/40 py-8 text-center col-span-2">No posts yet.</p>
            ) : profile.posts.map(p => (
              <article key={p.post_url} className="rounded-lg bg-[#1A1A1A] border border-white/5 overflow-hidden">
                <a href={p.post_url} target="_blank" rel="noreferrer" className="block">
                  <div className="aspect-video bg-black/40 overflow-hidden">
                    {p.image_url && <img src={mediaUrl(p.image_url)} alt="" className="w-full h-full object-cover" loading="lazy" />}
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">{p.category}</span>
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-white/5 text-white/60">{p.vibe}</span>
                    </div>
                    <p className="text-sm text-white/80 line-clamp-3">{p.summary}</p>
                  </div>
                </a>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
