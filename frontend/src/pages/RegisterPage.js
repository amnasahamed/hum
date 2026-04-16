import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

export default function RegisterPage() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 4) {
      toast.error('Password must be at least 4 characters');
      return;
    }
    setLoading(true);
    try {
      await register(displayName, email, password);
      toast.success('Account created! Welcome to Hum.');
      navigate('/');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F0F0F] flex items-center justify-center px-4" data-testid="register-page">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <Link to="/" className="font-display text-5xl text-amber-500 no-underline">hum</Link>
          <p className="text-[#666] text-sm mt-3">Join the scene</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4" data-testid="register-form">
          <div>
            <Label className="text-[#9CA3AF] text-xs">Display Name</Label>
            <Input
              type="text"
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              required
              placeholder="How should we call you?"
              className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11 placeholder:text-[#444]"
              data-testid="register-name-input"
            />
          </div>
          <div>
            <Label className="text-[#9CA3AF] text-xs">Email</Label>
            <Input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
              className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11 placeholder:text-[#444]"
              data-testid="register-email-input"
            />
          </div>
          <div>
            <Label className="text-[#9CA3AF] text-xs">Password</Label>
            <Input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              placeholder="At least 4 characters"
              className="bg-[#1A1A1A] border-white/[0.08] text-[#F5F5F5] mt-1.5 h-11 placeholder:text-[#444]"
              data-testid="register-password-input"
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-amber-500 hover:bg-amber-600 text-black font-semibold rounded-xl h-11"
            data-testid="register-submit-btn"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </Button>
        </form>
        <p className="text-center text-sm text-[#666]">
          Already have an account?{' '}
          <Link to="/login" className="text-amber-500 hover:underline" data-testid="login-link">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
