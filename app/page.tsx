'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Shield, Globe, Database, Terminal, Cpu, History as HistoryIcon, X, Clock, Lock, LogOut, Zap, Crown } from 'lucide-react';
import { fetchCompanyIntel, type CompanyIntel } from '@/lib/gemini';
import { Dashboard } from '@/components/Dashboard';
import { XCSLogo } from '@/components/XCSLogo';
import { AuthFlow } from '@/components/AuthFlow';
import { auth, db, UserProfile, handleFirestoreError, OperationType, logout } from '@/lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot, updateDoc, increment, addDoc, collection, serverTimestamp } from 'firebase/firestore';

interface HistoryItem {
  id: string;
  query: string;
  timestamp: number;
}

export default function OSINTPage() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [intel, setIntel] = useState<CompanyIntel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // Auth State
  const [userUid, setUserUid] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (!u) {
        setUserUid(null);
        setProfile(null);
        setAuthLoading(false);
      } else {
        setUserUid(u.uid);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!userUid) return;
    const path = `users/${userUid}`;
    const unsubscribe = onSnapshot(doc(db, 'users', userUid), (snap) => {
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
      }
      setAuthLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    });
    return () => unsubscribe();
  }, [userUid]);

  const handleAuthSuccess = (uid: string, userProfile: UserProfile) => {
    setUserUid(uid);
    setProfile(userProfile);
  };

  const deductScan = useCallback(async (searchQuery: string) => {
    if (!userUid || !profile) return;
    if (profile.role === 'admin') return;

    try {
      await updateDoc(doc(db, 'users', userUid), {
        scansRemaining: increment(-1),
        totalScans: increment(1)
      });

      await addDoc(collection(db, 'scans'), {
        userId: userUid,
        query: searchQuery,
        timestamp: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'users/scans');
    }
  }, [userUid, profile]);
  // Load history from localStorage
  useEffect(() => {
    const savedHistory = localStorage.getItem('xcs_osint_history');
    if (savedHistory) {
      try {
        const parsed = JSON.parse(savedHistory);
        requestAnimationFrame(() => {
          setHistory(parsed);
        });
      } catch (e) {
        console.error('Failed to parse history');
      }
    }
  }, []);

  const saveToHistory = useCallback((searchQuery: string) => {
    const newItem: HistoryItem = {
      id: `${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      query: searchQuery,
      timestamp: Date.now(),
    };
    
    setHistory(prev => {
      const filtered = prev.filter(h => h.query.toLowerCase() !== searchQuery.toLowerCase());
      const updated = [newItem, ...filtered].slice(0, 10);
      localStorage.setItem('xcs_osint_history', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const data = await fetchCompanyIntel(query);
      setIntel(data);
      saveToHistory(query);
      await deductScan(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown interception occurred.');
    } finally {
      setLoading(false);
    }
  };

  const triggerSearch = useCallback(async (name: string) => {
    setQuery(name);
    setLoading(true);
    setError(null);
    setIntel(null);
    try {
      const data = await fetchCompanyIntel(name);
      setIntel(data);
      saveToHistory(name);
      await deductScan(name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown interception occurred.');
      setIntel(null);
    } finally {
      setLoading(false);
    }
  }, [saveToHistory, deductScan]);

  const removeHistoryItem = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setHistory(prev => {
      const updated = prev.filter(item => item.id !== id);
      localStorage.setItem('xcs_osint_history', JSON.stringify(updated));
      return updated;
    });
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050505] selection:bg-[#C5A059]/30">
      <div className="sophisticated-bg" />
      <div className="subtle-grid fixed inset-0 pointer-events-none opacity-40" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#C5A059]/[0.02] to-transparent pointer-events-none" />
      
      {!intel && (
        <div className="absolute top-8 left-8 z-50">
          <XCSLogo />
        </div>
      )}
      
      {/* User Status and History Controls */}
      <div className="absolute top-8 right-8 z-50 flex items-center gap-4">
        {userUid && profile && !intel && (
          <div className="flex items-center gap-6 mr-2">
              <div className="flex flex-col items-end gap-0.5">
              <div className="flex items-center gap-2">
                {profile.role === 'admin' ? (
                  <div className="px-2.5 py-1 bg-cyan-500/10 border border-cyan-500/40 rounded shadow-[0_0_20px_rgba(6,182,212,0.15)] text-[8px] text-cyan-400 font-bold uppercase tracking-[0.2em] flex items-center gap-2 animate-pulse">
                    <Crown className="w-3.5 h-3.5 drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
                    <span>Override: active</span>
                  </div>
                ) : (
                  <div className="px-2 py-0.5 bg-[#C5A059]/10 border border-[#C5A059]/20 rounded text-[8px] text-[#C5A059] font-bold uppercase tracking-widest flex items-center gap-1.5 font-mono">
                    <Zap className="w-2.5 h-2.5 text-[#C5A059]" />
                    {profile.scansRemaining} OPS
                  </div>
                )}
              </div>
              <div className={`text-[9px] font-bold uppercase tracking-[0.2em] ${profile.role === 'admin' ? 'text-cyan-400/50' : 'text-white/30'}`}>
                {profile.username.split('@')[0]}
              </div>
            </div>
            
            <button 
              onClick={logout}
              className={`group flex items-center gap-3 p-2.5 glass-panel rounded-full transition-all hover:bg-red-500/10 border border-white/5 px-4 ${profile.role === 'admin' ? 'hover:border-cyan-500/30' : ''}`}
            >
              <span className="text-[9px] font-bold uppercase tracking-widest hidden md:inline group-hover:text-red-500 transition-colors">Terminate Session</span>
              <LogOut className="w-4 h-4 text-white/20 group-hover:text-red-500 transition-colors" />
            </button>
          </div>
        )}

        <button 
          onClick={() => setShowHistory(true)}
          className="p-3 glass-panel rounded-full text-white/40 hover:text-[#C5A059] transition-all hover:scale-105 border border-white/5"
          title="Operation History"
        >
          <HistoryIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Auth & History Overlays */}
      <AnimatePresence>
        {!userUid && !authLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#050505]/95 backdrop-blur-xl"
          >
            <AuthFlow onAuthSuccess={handleAuthSuccess} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* History Side Panel */}
      <AnimatePresence>
        {showHistory && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowHistory(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-full w-full max-w-sm glass-panel z-[70] border-l border-white/10 p-8 flex flex-col shadow-2xl"
            >
              <div className="flex items-center justify-between mb-12">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.4em] text-[#C5A059] font-bold">
                    <Clock className="w-3.5 h-3.5" />
                    Archive
                  </div>
                  <h2 className="text-xl font-serif text-white/90">Past Operations</h2>
                </div>
                <button onClick={() => setShowHistory(false)} className="text-white/20 hover:text-white transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto pr-2 custom-scrollbar">
                {history.map((item) => (
                  <div 
                    key={item.id}
                    onClick={() => {
                      triggerSearch(item.query);
                      setShowHistory(false);
                    }}
                    className="glass-panel p-5 rounded-lg group cursor-pointer hover:border-[#C5A059]/30 transition-all relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={(e) => removeHistoryItem(item.id, e)}
                        className="text-white/20 hover:text-red-500/60"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-[10px] text-white/20 font-mono mb-2">
                      {new Date(item.timestamp).toLocaleString('en-GB', { hour12: false, month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).toUpperCase()}
                    </div>
                    <div className="text-sm font-sans text-white/70 group-hover:text-white transition-colors tracking-widest uppercase">
                      {item.query}
                    </div>
                  </div>
                ))}

                {history.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full py-12 text-center">
                    <Terminal className="w-8 h-8 text-white/5 mb-4" />
                    <p className="text-xs text-white/20 uppercase tracking-[0.2em] italic font-light">History Cache Empty</p>
                  </div>
                )}
              </div>

              <div className="mt-8 pt-8 border-t border-white/5">
                 <p className="text-[8px] text-white/10 uppercase tracking-widest text-center">Protocol: PERSIST_V1_LOCAL</p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {!intel ? (
          <motion.div
            key="search-mode"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30, scale: 0.98 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center justify-center min-h-screen px-4 pb-32 relative z-10"
          >
            <div className="flex flex-col items-center gap-6 mb-16 text-center">
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="flex items-center gap-4 text-[10px] uppercase tracking-[0.4em] text-[#C5A059]/60 font-bold"
              >
                <div className="h-px w-8 bg-[#C5A059]/20" />
                Strategic Intel Protocol
                <div className="h-px w-8 bg-[#C5A059]/20" />
              </motion.div>

              <h1 className="text-6xl md:text-8xl font-serif font-medium tracking-tighter leading-none text-white/95">
                Corp<span className="italic text-[#C5A059]">Intel</span>
              </h1>
              <p className="max-w-md text-white/30 text-sm font-sans tracking-wide leading-relaxed font-light mt-2 px-4">
                Advanced OSINT orchestration for high-stakes corporate reconnaissance and entity relationship mapping.
              </p>
            </div>

            <form onSubmit={handleSearch} className="w-full max-w-xl relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-transparent via-[#C5A059]/10 to-transparent rounded-lg blur opacity-0 group-focus-within:opacity-100 transition-opacity duration-1000" />
              
              <div className="relative glass-panel rounded-lg overflow-hidden flex items-center px-6 py-4 shadow-2xl">
                <Search className="w-5 h-5 text-[#C5A059]/40 mr-4" />
                <input 
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="IDENTIFY ENTITY NAME..."
                  className="bg-transparent border-none outline-none flex-1 text-sm font-sans tracking-[0.15em] font-medium text-white placeholder:text-white/10 uppercase"
                />
                
                <div className="flex items-center gap-4">
                  {loading ? (
                    <div className="flex items-center gap-2 pr-2">
                      <div className="w-1.5 h-1.5 bg-[#C5A059] rounded-full animate-ping" />
                      <span className="text-[10px] text-[#C5A059] font-bold tracking-widest animate-pulse">ANALYZING</span>
                    </div>
                  ) : (
                    <button 
                      type="submit"
                      disabled={!query.trim()}
                      className="group/btn relative px-4 py-1.5 flex items-center gap-2 text-[#C5A059] disabled:opacity-20"
                    >
                      <span className="text-[10px] font-bold tracking-[0.2em] relative z-10 transition-colors group-hover/btn:text-white">[ ANALYZE ]</span>
                      <div className="absolute inset-0 bg-[#C5A059]/0 group-hover/btn:bg-[#C5A059]/10 rounded transition-all" />
                    </button>
                  )}
                </div>
              </div>
              
              {/* Scan line effect on input */}
              <div className="scan-line-v2 opacity-30 group-focus-within:opacity-60" />
            </form>
            
            {profile?.role === 'admin' && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 w-full max-w-xl glass-panel p-4 border-cyan-500/10 bg-cyan-500/5 overflow-hidden"
              >
                <div className="flex items-center justify-between mb-3 text-[8px] font-black uppercase tracking-[0.3em] text-cyan-400">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3 h-3" />
                    System Audit
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-1 h-1 bg-cyan-400 rounded-full animate-ping" />
                    Real-time logs
                  </div>
                </div>
                <div className="space-y-1.5 font-mono text-[7px] text-cyan-400/40">
                  <div className="flex gap-4">
                    <span className="text-cyan-400/20">[11:19:20]</span>
                    <span>INITIALIZING_HYPER_ENGINE... SUCCESS</span>
                  </div>
                  <div className="flex gap-4">
                    <span className="text-cyan-400/20">[11:19:22]</span>
                    <span>GATEWAY_PROTOCOL_OVERSIGHT_ACTIVE</span>
                  </div>
                  <div className="flex gap-4">
                    <span className="text-cyan-400/20">[11:19:25]</span>
                    <span className="text-cyan-400/60 font-bold uppercase tracking-widest shrink-0">Auth Success:</span>
                    <span className="truncate">{userUid} [ADMIN_ACCESS]</span>
                  </div>
                </div>
              </motion.div>
            )}

            {error ? (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 px-4 py-2 border border-red-500/20 bg-red-500/[0.03] rounded flex items-center gap-3"
              >
                <Terminal className="w-3.5 h-3.5 text-red-500" />
                <span className="text-[10px] text-red-500 font-medium tracking-wide uppercase italic">{error}</span>
              </motion.div>
            ) : (
              <div className="mt-24 grid grid-cols-2 md:grid-cols-4 gap-x-12 gap-y-6 opacity-30 hover:opacity-60 transition-opacity duration-700 select-none">
                <DataNode icon={<Shield />} label="SECURE" />
                <DataNode icon={<Globe />} label="GLOBAL" />
                <DataNode icon={<Database />} label="OSINT" />
                <DataNode icon={<Cpu />} label="AGENTIC" />
              </div>
            )}
          </motion.div>
        ) : (
          <Dashboard 
            data={intel} 
            onReset={() => setIntel(null)} 
            onSearch={triggerSearch} 
            onLogout={logout}
            userRole={profile?.role}
          />
        )}
      </AnimatePresence>
    </main>
  );
}

function DataNode({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center text-white/40">
        {icon}
      </div>
      <span className="text-[9px] font-sans font-bold tracking-[0.3em] text-white/60 uppercase">{label}</span>
    </div>
  );
}

