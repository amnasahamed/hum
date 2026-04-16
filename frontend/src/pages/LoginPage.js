import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success('Welcome back!');
      navigate('/');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F0F0F] flex items-center justify-center px-4" data-testid="login-page">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <Link to="/" className="font-display text-5xl text-amber-500 no-underline">hum</Link>
          <p className="text-[#666] text-sm mt-3">Welcome back</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4" data-testid="login-form">
          <div>
            <Label className="text-[#9CA3AF] text-xs">Email</Label>
            <Input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
              className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11 placeholder:text-[#444]"
              data-testid="login-email-input"
            />
          </div>
          <div>
            <Label className="text-[#9CA3AF] text-xs">Password</Label>
            <Input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              placeholder="Your password"
              className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11 placeholder:text-[#444]"
              data-testid="login-password-input"
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-amber-500 hover:bg-amber-600 text-black font-semibold rounded-xl h-11"
            data-testid="login-submit-btn"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>
        <p className="text-center text-sm text-[#666]">
          Don't have an account?{' '}
          <Link to="/register" className="text-amber-500 hover:underline" data-testid="register-link">Register</Link>
        </p>
      </div>
    </div>
  );
}
