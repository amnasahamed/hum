import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';

const typeOptions = [
  { value: 'jam_session', label: 'Jam Session' },
  { value: 'open_mic', label: 'Open Mic' },
  { value: 'art_walk', label: 'Art Walk' },
  { value: 'street_performance', label: 'Street Performance' },
  { value: 'workshop', label: 'Workshop' },
];

const durationOptions = [
  { value: '30', label: '30 minutes' },
  { value: '60', label: '1 hour' },
  { value: '120', label: '2 hours' },
  { value: '180', label: '3 hours' },
  { value: '240', label: '4 hours' },
];

const vibeTags = ['chill', 'loud', 'free', 'ticketed', 'intimate', 'outdoor', 'indoor'];

const pinIcon = L.divIcon({
  className: '',
  html: '<div style="width:24px;height:24px;background:#F59E0B;border-radius:50%;border:3px solid #0F0F0F;box-shadow:0 0 14px rgba(245,158,11,0.5);"></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function LocationPicker({ position, onSelect }) {
  useMapEvents({
    click(e) {
      onSelect({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return position ? <Marker position={[position.lat, position.lng]} icon={pinIcon} /> : null;
}

export default function CreateEventPage() {
  const navigate = useNavigate();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [title, setTitle] = useState('');
  const [type, setType] = useState('');
  const [location, setLocation] = useState(null);
  const [address, setAddress] = useState('');
  const [startTime, setStartTime] = useState('');
  const [duration, setDuration] = useState('60');
  const [maxPeople, setMaxPeople] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) navigate('/login');
  }, [isAuthenticated, authLoading, navigate]);

  useEffect(() => {
    const d = new Date(Date.now() + 30 * 60000);
    d.setSeconds(0, 0);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setStartTime(local);
  }, []);

  const toggleTag = (tag) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0F0F0F] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!type) { toast.error('Select an event type'); return; }
    if (!location) { toast.error('Tap the map to set a location'); return; }
    setSubmitting(true);
    try {
      const event = await api.createEvent({
        title,
        type,
        lat: location.lat,
        lng: location.lng,
        address: address || undefined,
        start_time: new Date(startTime).toISOString(),
        duration_minutes: parseInt(duration),
        max_people: maxPeople ? parseInt(maxPeople) : undefined,
        vibe_tags: selectedTags,
      });
      toast.success('Event created!');
      navigate(`/event/${event.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F0F0F]" data-testid="create-event-page">
      <div className="sticky top-0 z-40 bg-[#0F0F0F]/90 backdrop-blur-lg border-b border-white/[0.06] px-4 py-3 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="h-8 w-8" data-testid="back-from-create">
          <ArrowLeft className="w-4 h-4 text-[#F5F5F5]" />
        </Button>
        <span className="font-display text-lg text-amber-500">Host an Event</span>
      </div>

      <div className="px-4 py-6 max-w-lg mx-auto">
        <form onSubmit={handleSubmit} className="space-y-5" data-testid="create-event-form">
          <div>
            <Label className="text-[#9CA3AF] text-xs">Event Title</Label>
            <Input
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
              placeholder="e.g. Sunset Acoustic Jam"
              className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11 placeholder:text-[#444]"
              data-testid="event-title-input"
            />
          </div>

          <div>
            <Label className="text-[#9CA3AF] text-xs">Type</Label>
            <Select onValueChange={setType} value={type}>
              <SelectTrigger className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11" data-testid="event-type-select">
                <SelectValue placeholder="Select type..." />
              </SelectTrigger>
              <SelectContent className="bg-[#252525] border-white/10" data-testid="event-type-options">
                {typeOptions.map(opt => (
                  <SelectItem key={opt.value} value={opt.value} className="text-[#F5F5F5] focus:bg-amber-500/20 focus:text-amber-500" data-testid={`event-type-option-${opt.value}`}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-[#9CA3AF] text-xs">Location — Tap the map to drop a pin</Label>
            <div className="h-[220px] rounded-xl overflow-hidden border border-white/[0.08] mt-1.5" data-testid="location-picker-map">
              <MapContainer
                center={[12.9716, 77.5946]}
                zoom={12}
                className="h-full w-full"
                zoomControl={false}
                attributionControl={false}
              >
                <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
                <LocationPicker position={location} onSelect={setLocation} />
              </MapContainer>
            </div>
            {location && (
              <p className="text-[11px] text-[#666] mt-1.5">
                Pin: {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
              </p>
            )}
          </div>

          <div>
            <Label className="text-[#9CA3AF] text-xs">Address (optional)</Label>
            <Input
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Human-readable address"
              className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11 placeholder:text-[#444]"
              data-testid="event-address-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-[#9CA3AF] text-xs">Start Time</Label>
              <Input
                type="datetime-local"
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                required
                className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11"
                data-testid="event-start-time-input"
              />
            </div>
            <div>
              <Label className="text-[#9CA3AF] text-xs">Duration</Label>
              <Select onValueChange={setDuration} value={duration}>
                <SelectTrigger className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11" data-testid="event-duration-select">
                  <SelectValue />
                </SelectTrigger>
              <SelectContent className="bg-[#252525] border-white/10" data-testid="event-duration-options">
                  {durationOptions.map(opt => (
                  <SelectItem key={opt.value} value={opt.value} className="text-[#F5F5F5] focus:bg-amber-500/20" data-testid={`event-duration-option-${opt.value}`}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-[#9CA3AF] text-xs">Max People (optional)</Label>
            <Input
              type="number"
              min="1"
              value={maxPeople}
              onChange={e => setMaxPeople(e.target.value)}
              placeholder="Leave empty for unlimited"
              className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11 placeholder:text-[#444]"
              data-testid="event-max-people-input"
            />
          </div>

          <div>
            <Label className="text-[#9CA3AF] text-xs">Vibe Tags</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {vibeTags.map(tag => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`text-xs px-3.5 py-1.5 rounded-full transition-all ${
                    selectedTags.includes(tag)
                      ? 'bg-amber-500 text-black font-medium'
                      : 'bg-[#1E1E1E] text-[#777] hover:bg-[#2A2A2A] border border-white/[0.04]'
                  }`}
                  data-testid={`vibe-tag-${tag}`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="w-full bg-amber-500 hover:bg-amber-600 text-black font-semibold rounded-xl h-12 text-sm"
            data-testid="create-event-submit-btn"
          >
            {submitting ? 'Creating...' : 'Create Event'}
          </Button>
        </form>
      </div>
    </div>
  );
}
