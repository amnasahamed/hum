import { useNavigate } from 'react-router-dom';
import { Music, Mic, Palette, Drama, Wrench } from 'lucide-react';

const typeIcons = {
  jam_session: Music,
  open_mic: Mic,
  art_walk: Palette,
  street_performance: Drama,
  workshop: Wrench,
};

export default function HappeningNow({ events }) {
  const navigate = useNavigate();

  if (!events?.length) return null;

  return (
    <div className="px-4 py-3" data-testid="happening-now-strip">
      <h2 className="text-[10px] uppercase tracking-[0.15em] text-green-500 font-semibold mb-2.5 flex items-center gap-2">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
        </span>
        Happening Now
      </h2>
      <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory -mx-4 px-4">
        {events.map(event => {
          const Icon = typeIcons[event.type] || Music;
          return (
            <button
              key={event.id}
              onClick={() => navigate(`/event/${event.id}`)}
              className="flex-shrink-0 snap-start bg-[#1A1A1A] border border-green-500/15 rounded-lg px-3 py-2.5 flex items-center gap-2.5 hover:border-green-500/30 transition-all min-w-[200px] group"
              data-testid={`happening-now-card-${event.id}`}
            >
              <div className="w-7 h-7 rounded-md bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                <Icon className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <span className="text-[13px] text-[#F5F5F5] truncate group-hover:text-amber-500 transition-colors">{event.title}</span>
              <span className="relative flex h-2 w-2 ml-auto flex-shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
