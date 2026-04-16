import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { useGeoLocation } from '@/hooks/useGeoLocation';
import { Toaster } from 'sonner';
import SplashScreen from '@/components/SplashScreen';
import HomePage from '@/pages/HomePage';
import EventDetailPage from '@/pages/EventDetailPage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import CreateEventPage from '@/pages/CreateEventPage';
import AdminIngestPage from '@/pages/AdminIngestPage';
import ProfilePage from '@/pages/ProfilePage';
import HostProfilePage from '@/pages/HostProfilePage';
import '@/App.css';

function AppContent() {
  const { location, loading, isDefault } = useGeoLocation();

  if (loading) return <SplashScreen />;

  return (
    <Routes>
      <Route path="/" element={<HomePage location={location} isDefault={isDefault} />} />
      <Route path="/event/:id" element={<EventDetailPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/create-event" element={<CreateEventPage />} />
      <Route path="/admin/ingest" element={<AdminIngestPage />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/profile/:userId" element={<ProfilePage />} />
      <Route path="/host/:handle" element={<HostProfilePage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
        <Toaster
          position="top-center"
          theme="dark"
          toastOptions={{
            style: {
              background: '#1E1E1E',
              border: '1px solid rgba(255,255,255,0.06)',
              color: '#F5F5F5',
              fontSize: '13px',
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}
