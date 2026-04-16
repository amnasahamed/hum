import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { ArrowLeft, Calendar, Users, User as UserIcon } from 'lucide-react';
import EventCard from '@/components/EventCard';

export default function ProfilePage() {
  const { userId } = useParams();
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('hosted');

  const targetId = userId || (user && user.id);
  const isMe = user && targetId === user.id;

  useEffect(() => {
    if (!targetId) return;
    setLoading(true);
    api.getUserProfile(targetId)
      .then(setProfile)
      .catch(e => toast.error(e.message))
      .finally(() => setLoading(false));
  }, [targetId]);

  if (!targetId) {
    return (
      <div className="min-h-screen bg-[#0F0F0F] text-[#F5F5F5] flex items-center justify-center">
        <div className="text-center">
          <p className="text-white/60 mb-3">Please log in to view your profile.</p>
          <Link to="/login" className="text-amber-400 hover:underline">Login</Link>
        </div>
      </div>
    );
  }

  if (loading) return <div className="min-h-screen bg-[#0F0F0F] text-white/60 flex items-center justify-center">Loading…</div>;
  if (!profile) return null;

  const list = tab === 'hosted' ? profile.hosted_events : profile.attending_events;

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-[#F5F5F5]" data-testid="profile-page">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-amber-400 mb-6" data-testid="profile-back-link">
          <ArrowLeft size={16} /> Back
        </Link>

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
            <UserIcon className="text-amber-400" size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-serif" style={{ fontFamily: "'DM Serif Display', serif" }} data-testid="profile-name">
              {profile.display_name}
            </h1>
            {isMe && profile.email && <p className="text-sm text-white/50">{profile.email}</p>}
            {profile.created_at && <p className="text-xs text-white/40 mt-1">Member since {new Date(profile.created_at).toLocaleDateString()}</p>}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 mb-8">
          <div className="p-4 rounded-lg bg-[#1A1A1A] border border-white/5">
            <div className="flex items-center gap-2 text-xs text-white/50 mb-1"><Calendar size={12} /> Hosting</div>
            <div className="text-2xl font-serif text-amber-400" style={{ fontFamily: "'DM Serif Display', serif" }} data-testid="profile-hosted-count">{profile.hosted_count}</div>
          </div>
          <div className="p-4 rounded-lg bg-[#1A1A1A] border border-white/5">
            <div className="flex items-center gap-2 text-xs text-white/50 mb-1"><Users size={12} /> Attending</div>
            <div className="text-2xl font-serif text-amber-400" style={{ fontFamily: "'DM Serif Display', serif" }} data-testid="profile-attending-count">{profile.attended_count}</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-4 border-b border-white/5">
          {['hosted', 'attending'].map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              data-testid={`profile-tab-${t}`}
              className={`px-4 py-2 text-sm capitalize border-b-2 -mb-px transition ${tab === t ? 'border-amber-400 text-amber-400' : 'border-transparent text-white/50 hover:text-white/80'}`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Event list */}
        <div className="space-y-3" data-testid="profile-events-list">
          {list && list.length > 0 ? (
            list.map(ev => <EventCard key={ev.id} event={ev} />)
          ) : (
            <p className="text-sm text-white/40 py-8 text-center">No {tab} events yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
