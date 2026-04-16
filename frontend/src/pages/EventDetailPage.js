import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { EventAttendancePanel } from '@/components/EventAttendancePanel';
import { EventShareActions } from '@/components/EventShareActions';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import L from 'leaflet';
import {
  Music, Mic, Palette, Drama, Wrench,
  ArrowLeft, MapPin, Clock, Users, Navigation, Trash2, Radio
} from 'lucide-react';
import { toast } from 'sonner';

const typeIcons = {
  jam_session: Music, open_mic: Mic, art_walk: Palette,
  street_performance: Drama, workshop: Wrench,
};
const typeLabels = {
  jam_session: 'Jam Session', open_mic: 'Open Mic', art_walk: 'Art Walk',
  street_performance: 'Street Performance', workshop: 'Workshop',
};

const markerIcon = L.divIcon({
  className: '',
  html: '<div style="width:22px;height:22px;background:#F59E0B;border-radius:50%;border:3px solid #0F0F0F;box-shadow:0 0 12px rgba(245,158,11,0.4);"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

function formatTime(iso) {
  const d = new Date(iso);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const tmrw = new Date(now);
  tmrw.setDate(tmrw.getDate() + 1);
  const isTomorrow = d.toDateString() === tmrw.toDateString();
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (isToday) return `Today at ${time}`;
  if (isTomorrow) return `Tomorrow at ${time}`;
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + ` at ${time}`;
}

export default function EventDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rsvpLoading, setRsvpLoading] = useState(false);

  useEffect(() => {
    api.getEvent(id)
      .then(setEvent)
      .catch(() => toast.error('Event not found'))
      .finally(() => setLoading(false));
  }, [id]);

  const isHost = user && event && user.id === event.host_id;

  const handleRsvp = async () => {
    if (!event) return;
    if (!isAuthenticated) {
      toast.error('Log in to save your spot.');
      navigate('/login');
      return;
    }

    setRsvpLoading(true);
    try {
      const updated = event.has_joined ? await api.cancelRsvp(id) : await api.rsvpEvent(id);
      setEvent(updated);
      toast.success(event.has_joined ? 'RSVP removed.' : 'You are on the list.');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setRsvpLoading(false);
    }
  };

  const handleCheckin = async () => {
    try {
      const updated = await api.checkin(id);
      setEvent(updated);
      toast.success("You're live! Event is now happening.");
    } catch (e) {
      toast.error(e.message);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this event? This cannot be undone.')) return;
    try {
      await api.deleteEvent(id);
      toast.success('Event deleted');
      navigate('/');
    } catch (e) {
      toast.error(e.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0F0F0F] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-[#0F0F0F] flex flex-col items-center justify-center gap-4">
        <p className="text-[#666] text-sm">Event not found</p>
        <Button variant="ghost" className="text-amber-500" onClick={() => navigate('/')}>
          Back to Home
        </Button>
      </div>
    );
  }

  const Icon = typeIcons[event.type] || Music;
  const [lng, lat] = event.location.coordinates;
  const durHrs = Math.floor(event.duration_minutes / 60);
  const durMins = event.duration_minutes % 60;
  const durationStr = `${durHrs > 0 ? `${durHrs} hour${durHrs > 1 ? 's' : ''}` : ''}${durMins > 0 ? ` ${durMins} min` : ''}`.trim();

  return (
    <div className="min-h-screen bg-[#0F0F0F]" data-testid="event-detail-page">
      <div className="sticky top-0 z-40 bg-[#0F0F0F]/90 backdrop-blur-lg border-b border-white/[0.06] px-4 py-3 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="h-8 w-8" data-testid="back-button">
          <ArrowLeft className="w-4 h-4 text-[#F5F5F5]" />
        </Button>
        <span className="font-display text-lg text-amber-500">hum</span>
      </div>

      <div className="px-4 py-6 space-y-6 max-w-2xl mx-auto">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-md bg-amber-500/10 flex items-center justify-center">
              <Icon className="w-4 h-4 text-amber-500" />
            </div>
            <span className="text-[11px] text-[#9CA3AF] uppercase tracking-wider">{typeLabels[event.type]}</span>
            {event.is_live && (
              <span className="flex items-center gap-1.5 text-[11px] text-green-400 ml-auto font-medium" data-testid="live-badge">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>
                LIVE
              </span>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#F5F5F5] leading-tight" data-testid="event-title">
            {event.title}
          </h1>
        </div>

        <div className="space-y-2.5 text-sm text-[#9CA3AF]">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-500/60 flex-shrink-0" />
            <span>{formatTime(event.start_time)} &middot; {durationStr}</span>
          </div>
          {event.address && (
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-amber-500/60 flex-shrink-0" />
              <span>{event.address}</span>
            </div>
          )}
          {event.max_people && (
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-amber-500/60 flex-shrink-0" />
              <span>{event.max_people} spots</span>
            </div>
          )}
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-amber-500/60 flex-shrink-0" />
            <span>Hosted by <span className="text-[#F5F5F5]">{event.host_name}</span></span>
          </div>
        </div>

        {event.vibe_tags?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {event.vibe_tags.map(tag => (
              <span key={tag} className="text-xs px-3 py-1 rounded-full bg-[#1E1E1E] text-[#9CA3AF] border border-white/[0.04]">
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="h-[200px] rounded-xl overflow-hidden border border-white/[0.06]" data-testid="event-detail-map">
          <MapContainer center={[lat, lng]} zoom={15} className="h-full w-full" zoomControl={false} attributionControl={false}>
            <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
            <Marker position={[lat, lng]} icon={markerIcon} />
          </MapContainer>
        </div>

        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-3.5 bg-[#C2703E] hover:bg-[#b5643a] text-white rounded-xl font-medium transition-colors text-sm"
          data-testid="get-directions-btn"
        >
          <Navigation className="w-4 h-4" /> Get Directions
        </a>

        <EventAttendancePanel
          attendeeCount={event.attendee_count}
          maxPeople={event.max_people}
          spotsLeft={event.spots_left}
          hasJoined={event.has_joined}
          isHost={isHost}
        />

        {!isHost && (
          <Button
            onClick={handleRsvp}
            disabled={rsvpLoading || (event.is_full && !event.has_joined)}
            className={`w-full rounded-xl h-12 font-medium text-sm ${event.has_joined ? 'bg-[#242424] hover:bg-[#2C2C2C] text-[#F5F5F5]' : 'bg-amber-500 hover:bg-amber-600 text-black'} ${event.is_full && !event.has_joined ? 'opacity-60 cursor-not-allowed' : ''}`}
            data-testid="event-rsvp-button"
          >
            {rsvpLoading
              ? 'Saving...'
              : event.has_joined
                ? 'Cancel RSVP'
                : event.is_full
                  ? 'Event Full'
                  : 'RSVP for this event'}
          </Button>
        )}

        <EventShareActions event={event} />

        {isHost && (
          <div className="space-y-2.5 pt-4 border-t border-white/[0.06]">
            {!event.is_live && (
              <Button
                onClick={handleCheckin}
                className="w-full bg-green-600 hover:bg-green-700 text-white rounded-xl h-12 font-medium"
                data-testid="checkin-btn"
              >
                <Radio className="w-4 h-4 mr-2" /> Check In — I'm Here
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={handleDelete}
              className="w-full text-red-400/80 hover:text-red-300 hover:bg-red-500/10 rounded-xl h-10"
              data-testid="delete-event-btn"
            >
              <Trash2 className="w-4 h-4 mr-2" /> Delete Event
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
