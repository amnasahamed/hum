import { useNavigate } from 'react-router-dom';
import { Music, Mic, Palette, Drama, Wrench, MapPin, Clock, Users, Coffee, Sparkles, Instagram } from 'lucide-react';

const typeIcons = {
  jam_session: Music,
  open_mic: Mic,
  art_walk: Palette,
  street_performance: Drama,
  workshop: Wrench,
  venue_spotlight: Coffee,
  cultural_pick: Sparkles,
};

const typeLabels = {
  jam_session: 'Jam Session',
  open_mic: 'Open Mic',
  art_walk: 'Art Walk',
  street_performance: 'Street Performance',
  workshop: 'Workshop',
  venue_spotlight: 'Venue Spotlight',
  cultural_pick: 'Cultural Pick',
};

function formatDistance(m) {
  if (m == null) return '';
  return m < 1000 ? `${Math.round(m)}m away` : `${(m / 1000).toFixed(1)}km away`;
}

function getTimeLabel(startTime, endTime, isLive) {
  const now = new Date();
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (isLive || (now >= start && now < end)) return { text: 'Happening now', isNow: true };
  const diff = Math.round((start - now) / 60000);
  if (diff < 1) return { text: 'Starting now', isNow: true };
  if (diff < 60) return { text: `Starts in ${diff} min`, isNow: false };
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  return { text: `Starts in ${hrs}h${mins > 0 ? ` ${mins}m` : ''}`, isNow: false };
}

export default function EventCard({ event }) {
  const navigate = useNavigate();
  const Icon = typeIcons[event.type] || Music;
  const time = getTimeLabel(event.start_time, event.end_time, event.is_live);
  const attendanceLabel = event.max_people
    ? `${event.attendee_count}/${event.max_people} spots`
    : `${event.attendee_count} going`;
  const isIG = event.source === 'instagram';
  const BACKEND = process.env.REACT_APP_BACKEND_URL;
  const imgUrl = event.ig_image_url && event.ig_image_url.startsWith('/api/') ? `${BACKEND}${event.ig_image_url}` : event.ig_image_url;

  return (
    <button
      onClick={() => navigate(`/event/${event.id}`)}
      className="w-full text-left bg-[#1A1A1A] rounded-xl p-4 border border-white/[0.04] hover:border-amber-500/25 transition-all group"
      data-testid={`event-card-${event.id}`}
    >
      {isIG && imgUrl && (
        <div className="aspect-[16/9] -m-4 mb-3 overflow-hidden rounded-t-xl bg-black/40">
          <img src={imgUrl} alt="" className="w-full h-full object-cover" loading="lazy" />
        </div>
      )}
      <div className="flex items-start justify-between mb-2.5">
        <h3 className="font-display text-[17px] leading-snug text-[#F5F5F5] group-hover:text-amber-500 transition-colors pr-3">
          {event.title}
        </h3>
        {(event.is_live || time.isNow) && (
          <span className="relative flex h-2.5 w-2.5 mt-1.5 flex-shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 text-[11px] text-[#9CA3AF] mb-3 flex-wrap">
        <span className="flex items-center gap-1">
          <Icon className="w-3 h-3 text-amber-500/70" />
          {typeLabels[event.type] || event.type}
        </span>
        {isIG && event.host_name && (
          <span
            role="link"
            tabIndex={0}
            onClick={(e) => { e.stopPropagation(); navigate(`/host/${event.host_name.replace(/^@/, '')}`); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); navigate(`/host/${event.host_name.replace(/^@/, '')}`); } }}
            className="flex items-center gap-1 text-amber-400 hover:underline cursor-pointer"
            data-testid={`event-card-host-${event.id}`}
          >
            <Instagram className="w-3 h-3" />
            {event.host_name}
          </span>
        )}
        {event.distance_meters != null && (
          <span className="flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            {formatDistance(event.distance_meters)}
          </span>
        )}
        <span className={`flex items-center gap-1 ${time.isNow ? 'text-green-400' : ''}`}>
          <Clock className="w-3 h-3" />
          {time.text}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {event.vibe_tags?.map(tag => (
          <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-[#252525] text-[#777]">
            {tag}
          </span>
        ))}
        {!isIG && (
          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500/80" data-testid={`event-card-attendance-${event.id}`}>
            <Users className="w-3 h-3" />
            {attendanceLabel}
          </span>
        )}
      </div>
    </button>
  );
}
