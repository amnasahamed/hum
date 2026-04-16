import { useState, useEffect } from 'react';

const BANGALORE = { lat: 12.9716, lng: 77.5946 };

export function useGeoLocation() {
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDefault, setIsDefault] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocation(BANGALORE);
      setIsDefault(true);
      setLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLoading(false);
      },
      () => {
        setLocation(BANGALORE);
        setIsDefault(true);
        setLoading(false);
      },
      { timeout: 8000, enableHighAccuracy: false }
    );
  }, []);

  return { location, loading, isDefault };
}
