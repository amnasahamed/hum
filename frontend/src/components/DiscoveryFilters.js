import { Search, Sparkles, X } from 'lucide-react';

const typeOptions = [
  { value: 'all', label: 'All events' },
  { value: 'jam_session', label: 'Jam Session' },
  { value: 'open_mic', label: 'Open Mic' },
  { value: 'art_walk', label: 'Art Walk' },
  { value: 'street_performance', label: 'Street Performance' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'venue_spotlight', label: 'Venue Spotlight' },
  { value: 'cultural_pick', label: 'Cultural Pick' },
];

const vibeTags = ['chill', 'loud', 'free', 'ticketed', 'intimate', 'outdoor', 'indoor'];

export default function DiscoveryFilters({
  searchTerm,
  onSearchChange,
  selectedType,
  onTypeChange,
  selectedVibes,
  onVibeToggle,
  onClear,
  resultCount,
  liveCount,
}) {
  const hasActiveFilters = Boolean(searchTerm.trim() || selectedType !== 'all' || selectedVibes.length);

  return (
    <section className="px-4 pt-4 pb-2" data-testid="discovery-filters-panel">
      <div className="rounded-[28px] border border-white/[0.06] bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.12),transparent_38%),radial-gradient(circle_at_bottom_right,rgba(194,112,62,0.14),transparent_42%),#151515] p-4 sm:p-5 space-y-4 overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] text-amber-500/70 mb-2">Discover your next stop</p>
            <div className="flex flex-wrap gap-2 text-sm text-[#E7E5E4]" data-testid="filtered-results-count">
              <span>{resultCount} nearby</span>
              <span className="text-[#5EE58A]">• {liveCount} happening now</span>
            </div>
          </div>
          {hasActiveFilters && (
            <button
              onClick={onClear}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300 hover:bg-amber-500/15 transition-colors"
              data-testid="clear-filters-button"
            >
              <X className="w-3 h-3" /> Reset
            </button>
          )}
        </div>

        <div className="relative" data-testid="event-search-wrapper">
          <Search className="w-4 h-4 text-[#7C7C7C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={searchTerm}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search by title, host, or neighborhood"
            className="w-full h-12 rounded-2xl border border-white/[0.06] bg-[#101010] pl-10 pr-4 text-sm text-[#F5F5F5] outline-none transition-colors focus:border-amber-500/40"
            data-testid="event-search-input"
          />
        </div>

        <div className="space-y-2" data-testid="event-type-filters">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#7C7C7C]">Type</p>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {typeOptions.map((option) => {
              const active = selectedType === option.value;
              return (
                <button
                  key={option.value}
                  onClick={() => onTypeChange(option.value)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-sm transition-all ${active ? 'bg-amber-500 text-black font-medium' : 'bg-[#1B1B1B] text-[#A3A3A3] hover:bg-[#242424]'}`}
                  data-testid={`event-type-filter-${option.value}`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2" data-testid="event-vibe-filters">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#7C7C7C]">Vibe</p>
          <div className="flex flex-wrap gap-2">
            {vibeTags.map((tag) => {
              const active = selectedVibes.includes(tag);
              return (
                <button
                  key={tag}
                  onClick={() => onVibeToggle(tag)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm transition-all ${active ? 'bg-[#F6D365] text-black' : 'bg-[#1B1B1B] text-[#A3A3A3] hover:bg-[#242424]'}`}
                  data-testid={`event-vibe-filter-${tag}`}
                >
                  <Sparkles className="w-3 h-3" />
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}