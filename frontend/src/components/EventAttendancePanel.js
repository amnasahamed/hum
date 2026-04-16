import { Users, Ticket, CircleCheck } from 'lucide-react';

export const EventAttendancePanel = ({ attendeeCount, maxPeople, spotsLeft, hasJoined, isHost }) => {
  const capacityLabel = maxPeople ? `${attendeeCount}/${maxPeople} spots claimed` : `${attendeeCount} people going`;
  const spotsLabel = maxPeople ? `${spotsLeft} spots left` : 'Open attendance';

  return (
    <section className="rounded-[26px] border border-white/[0.06] bg-[#161616] p-4 space-y-3" data-testid="event-attendance-panel">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#7C7C7C] mb-1">Attendance</p>
          <p className="text-[#F5F5F5] font-display text-2xl" data-testid="event-attendance-count">{capacityLabel}</p>
        </div>
        {(hasJoined || isHost) && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-3 py-1.5 text-xs text-green-300" data-testid="event-attendance-status">
            <CircleCheck className="w-3.5 h-3.5" />
            {isHost ? 'You are hosting' : 'You are on the list'}
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div className="rounded-2xl bg-[#1F1F1F] px-4 py-3" data-testid="event-attendance-going-card">
          <p className="text-[#7C7C7C] mb-1 inline-flex items-center gap-2"><Users className="w-4 h-4" /> Going</p>
          <p className="text-[#F5F5F5]">{attendeeCount}</p>
        </div>
        <div className="rounded-2xl bg-[#1F1F1F] px-4 py-3" data-testid="event-attendance-spots-card">
          <p className="text-[#7C7C7C] mb-1 inline-flex items-center gap-2"><Ticket className="w-4 h-4" /> Capacity</p>
          <p className="text-[#F5F5F5]">{spotsLabel}</p>
        </div>
      </div>
    </section>
  );
};