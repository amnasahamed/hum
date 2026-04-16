import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Plus, LogOut, User } from 'lucide-react';

export default function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 bg-[#0F0F0F]/90 backdrop-blur-lg border-b border-white/[0.06] px-4 py-3 flex items-center justify-between" data-testid="app-header">
      <Link to="/" className="font-display text-2xl text-amber-500 no-underline hover:opacity-80 transition-opacity">
        hum
      </Link>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          className="bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 border border-amber-500/20 rounded-full px-4 h-8 text-xs font-medium"
          onClick={() => navigate(isAuthenticated ? '/create-event' : '/login')}
          data-testid="host-event-btn"
        >
          <Plus className="w-3.5 h-3.5 mr-1" /> Host
        </Button>
        {isAuthenticated ? (
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="text-[#9CA3AF] hover:text-amber-400 h-8 text-xs hidden sm:inline-flex"
              onClick={() => navigate('/profile')}
              data-testid="profile-nav-btn"
            >
              <User className="w-3.5 h-3.5 mr-1" /> {user?.display_name}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-[#9CA3AF] hover:text-white h-8 w-8 sm:hidden"
              onClick={() => navigate('/profile')}
              data-testid="profile-nav-btn-mobile"
            >
              <User className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-[#9CA3AF] hover:text-white h-8 w-8"
              onClick={logout}
              data-testid="logout-btn"
            >
              <LogOut className="w-3.5 h-3.5" />
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="text-[#9CA3AF] hover:text-white h-8 text-xs"
            onClick={() => navigate('/login')}
            data-testid="login-nav-btn"
          >
            <User className="w-3.5 h-3.5 mr-1" /> Login
          </Button>
        )}
      </div>
    </header>
  );
}
