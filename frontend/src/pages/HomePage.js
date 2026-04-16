import { useState, useEffect, useMemo } from 'react';
import { api } from '@/lib/api';
import Header from '@/components/Header';
import HappeningNow from '@/components/HappeningNow';
import EventMap from '@/components/EventMap';
import EventCard from '@/components/EventCard';
import DiscoveryFilters from '@/components/DiscoveryFilters';

export default function HomePage({ location, isDefault }) {
  const [nearby, setNearby] = useState([]);
  const [happeningNow, setHappeningNow] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState('all');
  const [selectedVibes, setSelectedVibes] = useState([]);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const filters = useMemo(() => ({
    search: debouncedSearch || undefined,
    eventType: selectedType !== 'all' ? selectedType : undefined,
    vibeTags: selectedVibes,
  }), [debouncedSearch, selectedType, selectedVibes]);

  useEffect(() => {
    if (!location) return;
    let isMounted = true;
    const { lat, lng } = location;
    setLoading(true);
    setError('');

    Promise.all([
      api.getNearby(lat, lng, 10000, 50, filters),
      api.getHappeningNow(lat, lng, 10000, filters),
    ])
      .then(([n, h]) => {
        if (!isMounted) return;
        setNearby(n);
        setHappeningNow(h);
      })
      .catch((err) => {
        console.error(err);
        if (!isMounted) return;
        setError(err.message || 'We could not load events right now.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [location, filters]);

  const hasActiveFilters = Boolean(searchTerm.trim() || selectedType !== 'all' || selectedVibes.length);

  const toggleVibe = (tag) => {
    setSelectedVibes((current) => (
      current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]
    ));
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedType('all');
    setSelectedVibes([]);
  };

  return (
    <div className="min-h-screen bg-[#0F0F0F]" data-testid="home-page">
      <Header />

      {isDefault && (
        <div className="px-4 py-2 bg-amber-500/[0.08] text-amber-500/80 text-[11px] text-center border-b border-amber-500/10" data-testid="default-location-banner">
          Using Bangalore as default location. Allow location access for better results.
        </div>
      )}

      <DiscoveryFilters
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        selectedType={selectedType}
        onTypeChange={setSelectedType}
        selectedVibes={selectedVibes}
        onVibeToggle={toggleVibe}
        onClear={clearFilters}
        resultCount={nearby.length}
        liveCount={happeningNow.length}
      />

      <HappeningNow events={happeningNow} />

      <div className="h-[40vh] min-h-[250px] relative border-y border-white/[0.04]" data-testid="event-map">
        {!loading && <EventMap events={nearby} userLocation={location} />}
      </div>

      <div className="px-4 py-5 space-y-3 pb-24" data-testid="event-feed">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[10px] uppercase tracking-[0.15em] text-[#666] font-semibold">
            Nearby Events
          </h2>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-[11px] text-amber-500/80 hover:text-amber-400 transition-colors"
              data-testid="clear-empty-state-filters-button"
            >
              Clear filters
            </button>
          )}
        </div>
        {error && (
          <p className="rounded-2xl border border-red-500/15 bg-red-500/[0.05] px-4 py-3 text-sm text-red-200" data-testid="event-feed-error">
            {error}
          </p>
        )}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-[100px] bg-[#1A1A1A] rounded-xl animate-pulse" />
            ))}
          </div>
        ) : nearby.length === 0 ? (
          <div className="rounded-[28px] border border-white/[0.06] bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.08),transparent_42%),#171717] px-5 py-10 text-center space-y-3" data-testid="no-events-state">
            <p className="text-[#F5F5F5] text-base font-display">
              {hasActiveFilters ? 'No events match these filters yet.' : 'No events nearby right now.'}
            </p>
            <p className="text-[#777] text-sm">
              {hasActiveFilters ? 'Try broadening the vibe, type, or search terms.' : 'Be the first to host one!'}
            </p>
          </div>
        ) : (
          nearby.map(event => <EventCard key={event.id} event={event} />)
        )}
      </div>
    </div>
  );
}
