'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Building2, Shield, Key, ArrowRight, Loader2, Phone, CheckCircle2, Lock, User as UserIcon } from 'lucide-react';
import { requestOTP, verifyOTP, completeSignup, loginWithPin, getProfileByUsername, signInWithGoogle } from '@/lib/firebase';
import { findCompanyContact } from '@/lib/gemini';

export function AuthFlow({ onAuthSuccess }: { onAuthSuccess: (uid: string, profile: any) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<'admin' | 'user'>('user');
  const [pin, setPin] = useState('');
  const [userUid, setUserUid] = useState<string | null>(null);

  const reset = () => {
    setStep(1);
    setLoading(false);
    setError(null);
    setUsername('');
    setRole('user');
    setPin('');
    setUserUid(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 6) {
      setError('Access requires exactly 6-digit signature');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await loginWithPin(username, pin);
      onAuthSuccess(result.uid, result.profile);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithGoogle();
      if (result.isNewUser) {
        if (mode === 'login') {
          // If login mode and new user, redirect to roles setup
          setMode('signup');
        }
        setUsername(result.user.email || '');
        setUserUid(result.user.uid);
        setStep(2);
      } else if (result.profile) {
        onAuthSuccess(result.user.uid, result.profile);
      }
    } catch (err: any) {
      setError(err.message || 'Google authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const finalizeSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 6) {
      setError('Security PIN must be exactly 6 digits');
      return;
    }
    if (!userUid) {
      setError('Session identity lost. Please restart registration.');
      return;
    }
    setLoading(true);
    try {
      const profile = await completeSignup(userUid, username, pin, role);
      if (profile) {
        onAuthSuccess(userUid, profile);
      }
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full p-8 glass-panel relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#C5A059]/50 to-transparent" />
      
      <div className="mb-8 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-serif text-white mb-1">
            {mode === 'login' ? 'Terminal Unlocked' : 'Register Email'}
          </h2>
          <p className="text-[10px] text-white/30 uppercase tracking-[0.2em]">
            {mode === 'login' ? 'Authenticate via PIN' : 'Secure Email Identity'}
          </p>
        </div>
        <button 
          onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); reset(); }}
          className="text-[10px] text-[#C5A059] uppercase tracking-widest hover:text-white transition-colors"
        >
          {mode === 'login' ? 'New Registration' : 'Return to Login'}
        </button>
      </div>

      <AnimatePresence mode="wait">
        {mode === 'login' ? (
          <motion.div 
            key="login"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-4">
                <div className="relative">
                  <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <input 
                    type="email" 
                    placeholder="EMAIL ID"
                    className="w-full bg-white/5 border border-white/10 rounded py-3.5 pl-12 pr-4 text-xs text-white placeholder:text-white/10 uppercase tracking-[0.2em] outline-none focus:border-[#C5A059]/30"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="relative">
                  <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <input 
                    type="password" 
                    placeholder="SECURITY PIN"
                    className="w-full bg-white/5 border border-white/10 rounded py-3.5 pl-12 pr-4 text-xs text-white placeholder:text-white/10 tracking-[1em] outline-none focus:border-[#C5A059]/30"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                  />
                </div>
              </div>

              {error && <div className="text-[10px] text-red-500 uppercase tracking-widest bg-red-500/5 p-3 rounded border border-red-500/10">{error}</div>}

              <button 
                disabled={loading}
                className="w-full py-4 bg-[#C5A059] text-black font-bold text-[10px] uppercase tracking-[0.3em] rounded hover:bg-white transition-all flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                  Initialize Session
              </button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/5"></div></div>
              <div className="relative flex justify-center text-[8px] uppercase tracking-[0.4em] font-bold">
                <span className="bg-[#0A0A0A] px-4 text-white/20">Identity Sync</span>
              </div>
            </div>

            <button 
              onClick={handleGoogleAuth}
              disabled={loading}
              className="w-full py-4 border border-white/10 text-white/60 font-bold text-[10px] uppercase tracking-[0.3em] rounded hover:bg-white/5 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="currentColor" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" />
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Verify with Google
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="signup"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            {step === 1 && (
              <div className="space-y-6">
                <div className="text-center space-y-4">
                  <p className="text-[10px] text-white/40 leading-relaxed font-light mb-6">
                    Connect your professional Google account to establish identity node and begin registration.
                  </p>
                  
                  <button 
                    onClick={handleGoogleAuth}
                    disabled={loading}
                    className="w-full py-5 bg-white text-black font-bold text-[10px] uppercase tracking-[0.3em] rounded hover:bg-[#C5A059] transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                      <svg className="w-4 h-4" viewBox="0 0 24 24">
                        <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="currentColor" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" />
                        <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                      </svg>
                    )}
                    Register with Google
                  </button>

                  <p className="text-[8px] text-white/20 uppercase tracking-widest leading-relaxed">
                    Identity verification will use your official Google workspace credentials.
                  </p>
                </div>
                {error && <div className="text-[10px] text-red-500 uppercase tracking-widest bg-red-500/5 p-3 rounded border border-red-500/10">{error}</div>}
              </div>
            )}

            {step === 2 && (
              <form onSubmit={finalizeSignup} className="space-y-6">
                <div className="space-y-6">
                  <div className="space-y-3">
                    <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Node Identity Type</p>
                    <div className="grid grid-cols-2 gap-3">
                      <button 
                        type="button"
                        onClick={() => setRole('user')}
                        className={`py-3 rounded border text-[10px] font-bold uppercase tracking-widest transition-all ${role === 'user' ? 'border-[#C5A059] bg-[#C5A059]/10 text-[#C5A059]' : 'border-white/5 bg-white/5 text-white/30 hover:border-white/20'}`}
                      >
                        Member
                      </button>
                      <button 
                        type="button"
                        onClick={() => setRole('admin')}
                        className={`py-3 rounded border text-[10px] font-bold uppercase tracking-widest transition-all ${role === 'admin' ? 'border-[#C5A059] bg-[#C5A059]/10 text-[#C5A059]' : 'border-white/5 bg-white/5 text-white/30 hover:border-white/20'}`}
                      >
                        Admin
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="text-[10px] text-white/40 leading-relaxed font-light">
                      Identity confirmed for <span className="text-white/80 uppercase font-bold tracking-widest">{username}</span>. Set a <span className="text-[#C5A059] font-bold">6-digit PIN</span> for future terminal access.
                    </p>
                    <div className="relative">
                      <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                      <input 
                        type="password" 
                        placeholder="ENTER 6-DIGIT PIN"
                        className="w-full bg-white/5 border border-white/10 rounded py-3.5 pl-12 pr-4 text-xs text-white placeholder:text-white/10 tracking-[1em] outline-none focus:border-[#C5A059]/30"
                        value={pin}
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        required
                      />
                    </div>
                  </div>
                </div>

                {error && <div className="text-[10px] text-red-500 uppercase tracking-widest bg-red-500/5 p-3 rounded border border-red-500/10">{error}</div>}
                
                <button 
                  disabled={loading}
                  className="w-full py-4 bg-[#C5A059] text-black font-bold text-[10px] uppercase tracking-[0.3em] rounded hover:bg-white transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Complete Registration
                </button>
                <button 
                  type="button"
                  onClick={() => setStep(1)}
                  className="w-full text-[9px] text-white/20 uppercase tracking-widest hover:text-white transition-colors"
                >
                  Back to Email Entry
                </button>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>

  );
}
