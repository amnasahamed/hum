import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { useNavigate } from 'react-router-dom';

function createIcon(isLive) {
  const size = isLive ? 22 : 14;
  return L.divIcon({
    className: '',
    html: `<div style="
      width:${size}px;height:${size}px;
      background:#F59E0B;
      border-radius:50%;
      border:2px solid ${isLive ? '#22C55E' : '#0F0F0F'};
      ${isLive ? 'box-shadow:0 0 0 3px rgba(34,197,94,0.25), 0 0 12px rgba(34,197,94,0.4);' : 'box-shadow:0 0 6px rgba(245,158,11,0.3);'}
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

const userIcon = L.divIcon({
  className: '',
  html: `<div style="
    width:14px;height:14px;
    background:#3B82F6;
    border-radius:50%;
    border:3px solid white;
    box-shadow:0 0 10px rgba(59,130,246,0.5);
  "></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

export default function EventMap({ events, userLocation }) {
  const navigate = useNavigate();
  const center = userLocation
    ? [userLocation.lat, userLocation.lng]
    : [12.9716, 77.5946];

  return (
    <MapContainer
      center={center}
      zoom={13}
      className="h-full w-full"
      zoomControl={false}
      attributionControl={false}
    >
      <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
      {userLocation && (
        <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon} />
      )}
      {events?.map(event => (
        <Marker
          key={event.id}
          position={[event.location.coordinates[1], event.location.coordinates[0]]}
          icon={createIcon(event.is_live)}
          eventHandlers={{ click: () => navigate(`/event/${event.id}`) }}
        >
          <Popup className="dark-popup">
            <div className="text-[13px] font-medium text-[#1a1a1a]">{event.title}</div>
            <div className="text-[11px] text-gray-500 mt-0.5">
              {event.is_live ? 'Live now' : 'Upcoming'}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
