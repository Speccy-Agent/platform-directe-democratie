import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAuth } from '@/contexts/AuthContext';
import { Eye, EyeOff } from 'lucide-react';
import { Link } from 'react-router-dom';

export const LoginDropdown = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const { signIn } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    console.log('Login form submitted for email:', email);

    try {
      await signIn(email.trim(), password);
      console.log('Login successful, resetting form');
      // Reset form and close dropdown on success
      setEmail('');
      setPassword('');
      setIsOpen(false);
    } catch (err: any) {
      console.error('Login error details:', err);
      let errorMessage = 'Er is een onverwachte fout opgetreden';
      
      if (err.message) {
        if (err.message.includes('Invalid login credentials')) {
          errorMessage = 'Onjuiste email of wachtwoord';
        } else if (err.message.includes('Email not confirmed')) {
          errorMessage = 'Email nog niet bevestigd. Controleer je inbox.';
        } else if (err.message.includes('Too many requests')) {
          errorMessage = 'Te veel inlogpogingen. Probeer het later opnieuw.';
        } else {
          errorMessage = err.message;
        }
      }
      
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="hover:scale-105 transform transition-all duration-200">
          Inloggen
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold text-center">Inloggen</h3>
            {error && (
              <div className="text-red-600 text-sm text-center bg-red-50 p-2 rounded">
                {error}
              </div>
            )}
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Voer je email in"
              required
              disabled={isLoading}
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="password">Wachtwoord</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Voer je wachtwoord in"
                required
                disabled={isLoading}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                disabled={isLoading}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          
          <Button 
            type="submit" 
            className="w-full" 
            disabled={isLoading || !email || !password}
          >
            {isLoading ? 'Bezig met inloggen...' : 'Inloggen'}
          </Button>

          <div className="text-center">
            <Link
              to="/wachtwoord-reset"
              onClick={() => setIsOpen(false)}
              className="text-xs text-petrol hover:text-petrol2 underline underline-offset-2"
            >
              Wachtwoord vergeten?
            </Link>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
};
