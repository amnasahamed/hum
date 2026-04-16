import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Header from '@/components/Header';
import HappeningNow from '@/components/HappeningNow';
import EventMap from '@/components/EventMap';
import EventCard from '@/components/EventCard';

export default function HomePage({ location, isDefault }) {
  const [nearby, setNearby] = useState([]);
  const [happeningNow, setHappeningNow] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!location) return;
    const { lat, lng } = location;
    Promise.all([
      api.getNearby(lat, lng, 10000, 50),
      api.getHappeningNow(lat, lng, 10000),
    ])
      .then(([n, h]) => {
        setNearby(n);
        setHappeningNow(h);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [location]);

  return (
    <div className="min-h-screen bg-[#0F0F0F]" data-testid="home-page">
      <Header />

      {isDefault && (
        <div className="px-4 py-2 bg-amber-500/[0.08] text-amber-500/80 text-[11px] text-center border-b border-amber-500/10" data-testid="default-location-banner">
          Using Bangalore as default location. Allow location access for better results.
        </div>
      )}

      <HappeningNow events={happeningNow} />

      <div className="h-[40vh] min-h-[250px] relative border-y border-white/[0.04]" data-testid="event-map">
        {!loading && <EventMap events={nearby} userLocation={location} />}
      </div>

      <div className="px-4 py-5 space-y-3 pb-24" data-testid="event-feed">
        <h2 className="text-[10px] uppercase tracking-[0.15em] text-[#666] font-semibold">
          Nearby Events
        </h2>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-[100px] bg-[#1A1A1A] rounded-xl animate-pulse" />
            ))}
          </div>
        ) : nearby.length === 0 ? (
          <p className="text-[#666] text-sm text-center py-12">
            No events nearby right now. Be the first to host one!
          </p>
        ) : (
          nearby.map(event => <EventCard key={event.id} event={event} />)
        )}
      </div>
    </div>
  );
}
