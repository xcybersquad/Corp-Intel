'use client';

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, 
  Building2, 
  Users, 
  MapPin, 
  Mail, 
  Phone, 
  Globe, 
  ShieldCheck,
  Calendar,
  Layers,
  UserCheck,
  Briefcase,
  Copy,
  Check,
  Download,
  Share2,
  ExternalLink,
  Search as SearchIcon,
  BadgeCheck as Verified,
  Terminal,
  Linkedin,
  Loader2,
  LogOut,
  Crown
} from 'lucide-react';
import { type CompanyIntel, findLinkedInProfile } from '@/lib/gemini';
import { XCSLogo } from '@/components/XCSLogo';

interface DashboardProps {
  data: CompanyIntel;
  onReset: () => void;
  onSearch?: (name: string) => void;
  onLogout?: () => void;
  userRole?: 'admin' | 'user';
}

export function Dashboard({ data, onReset, onSearch, onLogout, userRole }: DashboardProps) {
  const isAdmin = userRole === 'admin';
  const [copied, setCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [searchingMembers, setSearchingMembers] = useState<Record<string, boolean>>({});
  const [foundLinks, setFoundLinks] = useState<Record<string, string | null>>({});

  const handleLinkedInRecon = async (memberIndex: number, personName: string) => {
    const key = `${memberIndex}-${personName}`;
    setSearchingMembers(prev => ({ ...prev, [key]: true }));
    
    try {
      const url = await findLinkedInProfile(personName, data.name);
      setFoundLinks(prev => ({ ...prev, [key]: url }));
    } catch (err) {
      console.error(err);
    } finally {
      setSearchingMembers(prev => ({ ...prev, [key]: false }));
    }
  };

  const reportId = useMemo(() => {
    const hash = data.name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return `OSINT-${hash}-${data.registration.registrationNumber.slice(-4)}`;
  }, [data.name, data.registration.registrationNumber]);

  const copyIntel = () => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const exportToCSV = () => {
    const leadership = data.leadership.map(l => `${l.name},${l.role},${l.email || ''}`).join('\n');
    const csvContent = `data:text/csv;charset=utf-8,Name,Role,Email\n${leadership}`;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${data.name.replace(/\s+/g, '_')}_intel.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const shareReport = async () => {
    const shareData = {
      title: `CorpIntel Report: ${data.name}`,
      text: `Professional Intelligence Report for ${data.name}. Summary: ${data.summary.slice(0, 100)}...`,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        navigator.clipboard.writeText(window.location.href);
        setShareStatus('Link Copied');
        setTimeout(() => setShareStatus(null), 2000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const isValidEmail = (email?: string) => {
    if (!email) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const copyEmail = (email: string) => {
    navigator.clipboard.writeText(email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-8 py-12 pb-32 min-h-screen">
      <div className="subtle-grid fixed inset-0 pointer-events-none opacity-40 select-none" />
      <div className="scan-line-v2 opacity-10 pointer-events-none select-none" />

      {/* Header Section */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-white/5 pb-8 mb-12 relative z-10 gap-6">
        <div className="flex items-center gap-6">
          <XCSLogo />
          {isAdmin && (
            <div className="hidden md:flex items-center gap-3 px-3 py-1 bg-cyan-500/10 border border-cyan-500/40 rounded shadow-[0_0_20px_rgba(6,182,212,0.15)] animate-pulse">
              <Crown className="w-4 h-4 text-cyan-400 drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
              <div className="flex flex-col">
                <span className="text-[8px] text-cyan-400 font-black uppercase tracking-[0.3em]">Security Clearance</span>
                <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-tighter">OVERSIGHT [ADMIN]</span>
              </div>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-4 bg-white/[0.02] border border-white/5 p-1.5 rounded-lg overflow-x-auto max-w-full">
          <button 
            onClick={exportToCSV}
            className={`flex items-center gap-2 px-3 py-1.5 transition-all font-sans text-[9px] uppercase tracking-[0.2em] font-bold whitespace-nowrap ${isAdmin ? 'text-white/40 hover:text-cyan-400 hover:bg-cyan-500/5' : 'text-white/40 hover:text-[#C5A059] hover:bg-white/5'} rounded`}
            title="Export CSV"
          >
            <Download className="w-3.5 h-3.5" />
            EXPORT
          </button>
          <div className="h-4 w-px bg-white/10 shrink-0" />
          <button 
            onClick={shareReport}
            className={`flex items-center gap-2 px-3 py-1.5 transition-all font-sans text-[9px] uppercase tracking-[0.2em] font-bold whitespace-nowrap ${isAdmin ? 'text-white/40 hover:text-cyan-400 hover:bg-cyan-500/5' : 'text-white/40 hover:text-[#C5A059] hover:bg-white/5'} rounded`}
            title="Share Report"
          >
            <Share2 className="w-3.5 h-3.5" />
            {shareStatus || 'SHARE'}
          </button>
          <div className="h-4 w-px bg-white/10 shrink-0" />
          <button 
            onClick={onReset}
            className={`flex items-center gap-2 px-3 py-1.5 transition-all font-sans text-[9px] uppercase tracking-[0.2em] font-bold whitespace-nowrap ${isAdmin ? 'text-cyan-400 hover:text-white hover:bg-cyan-500/10' : 'text-white/40 hover:text-[#C5A059] hover:bg-white/5'} rounded`}
          >
            <SearchIcon className="w-3.5 h-3.5" />
            NEW TARGET
          </button>
          {onLogout && (
            <>
              <div className="h-4 w-px bg-white/10 shrink-0" />
              <button 
                onClick={onLogout}
                className="flex items-center gap-2 px-3 py-1.5 text-white/40 hover:text-red-500 hover:bg-red-500/5 rounded transition-all font-sans text-[9px] uppercase tracking-[0.2em] font-bold whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                LOGOUT
              </button>
            </>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 relative z-10">
        {/* Left Sidebar: Entity Dossier */}
        <aside className="lg:col-span-4 space-y-8">
          <section className={`glass-panel rounded-xl p-8 space-y-8 relative overflow-hidden group ${isAdmin ? 'border-cyan-500/20' : ''}`}>
            <div className={`absolute top-0 right-0 w-32 h-32 blur-3xl rounded-full -mr-16 -mt-16 transition-colors ${isAdmin ? 'bg-cyan-500/5 group-hover:bg-cyan-500/10' : 'bg-[#C5A059]/5 group-hover:bg-[#C5A059]/10'}`} />
            
            <div className="space-y-1 relative z-10">
              <div className={`text-[10px] uppercase tracking-[0.4em] font-bold opacity-60 mb-2 ${isAdmin ? 'text-cyan-400' : 'text-[#C5A059]'}`}>Subject Dossier</div>
              <h1 className="text-3xl font-serif font-semibold tracking-tight text-white/95 leading-none">{data.name}</h1>
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/40 mt-1 font-sans">{data.industry}</p>
            </div>

            <div className="space-y-6 pt-4 border-t border-white/5">
              <DossierItem label="REGISTRATION ID" value={data.registration.registrationNumber} isAdmin={isAdmin} />
              <DossierItem label="ENTITY CLASSIFICATION" value={data.registration.entityType} isAdmin={isAdmin} />
              <DossierItem label="INCORPORATION DATE" value={data.registration.incorporationDate} isAdmin={isAdmin} />
              <DossierItem label="OPERATIONAL STATUS" value={data.registration.status} isStatus isAdmin={isAdmin} />
            </div>

            <div className="pt-8 border-t border-white/5">
              <h3 className={`text-[10px] uppercase tracking-[0.2em] font-bold mb-4 ${isAdmin ? 'text-cyan-400/40' : 'text-[#C5A059]/40'}`}>Command Center</h3>
              <div className="space-y-4">
                <ContactLink icon={<Globe />} value={data.contact.website} href={data.contact.website} isAdmin={isAdmin} />
                <ContactLink icon={<Mail />} value={data.contact.email} href={`mailto:${data.contact.email}`} isAdmin={isAdmin} />
                <ContactLink icon={<Phone />} value={data.contact.phone} isAdmin={isAdmin} />
                <ContactLink icon={<MapPin />} value={data.contact.address} isAdmin={isAdmin} />
              </div>
            </div>
          </section>

          <section className={`glass-panel rounded-xl p-8 ${isAdmin ? 'border-cyan-500/10 shadow-[inner_0_0_20px_rgba(6,182,212,0.02)]' : ''}`}>
            <h3 className={`text-[10px] uppercase tracking-[0.3em] font-bold mb-6 flex items-center gap-2 ${isAdmin ? 'text-cyan-400' : 'text-[#C5A059]'}`}>
              <UserCheck className="w-3.5 h-3.5" />
              Strategic Stakeholders
            </h3>
            <div className="space-y-6">
              {data.shareholders.map((sh, i) => (
                <div key={i} className="flex justify-between items-start group">
                  <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-sans text-white/80 group-hover:text-white transition-colors">{sh.name}</span>
                    <span className="text-[9px] text-white/30 uppercase tracking-widest">{sh.type}</span>
                  </div>
                  <span className={`text-sm font-serif italic ${isAdmin ? 'text-cyan-400/80' : 'text-[#C5A059]/80'}`}>{sh.percentage}</span>
                </div>
              ))}
              {data.shareholders.length === 0 && (
                <p className="text-[10px] text-white/20 italic tracking-widest text-center py-4 border border-dashed border-white/10 rounded uppercase">Undisclosed / Private</p>
              )}
            </div>
          </section>

          {isAdmin && (
            <motion.section 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="glass-panel rounded-xl p-8 border-cyan-500/10 bg-cyan-500/5 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-2 opacity-10">
                <ShieldCheck className="w-12 h-12 text-cyan-400" />
              </div>
              <h3 className="text-[10px] uppercase tracking-[0.3em] font-black mb-6 text-cyan-400 flex items-center gap-2">
                <Terminal className="w-3.5 h-3.5" />
                System Intelligence
              </h3>
              <div className="space-y-3 font-mono text-[9px]">
                <div className="flex justify-between text-cyan-400/60">
                  <span>METADATA_LATENCY</span>
                  <span className="text-cyan-400">0.82MS</span>
                </div>
                <div className="flex justify-between text-cyan-400/60">
                  <span>ENCRYPTION_LAYER</span>
                  <span className="text-cyan-400">AES-4096</span>
                </div>
                <div className="flex justify-between text-cyan-400/60">
                  <span>TRACER_STATUS</span>
                  <span className="text-emerald-400">OPERATIONAL</span>
                </div>
                <div className="pt-4 border-t border-cyan-500/10 text-[8px] text-cyan-400/40 uppercase tracking-[0.2em] italic">
                   {'// Admin session authenticated via Identity Node v4.2'}
                </div>
              </div>
            </motion.section>
          )}
        </aside>

        {/* Main Content Area */}
        <main className="lg:col-span-8 space-y-12">
          {/* Intelligence Abstract */}
          <section className="space-y-6">
            <div className="flex items-center gap-4 text-[10px] uppercase tracking-[0.4em] text-white/20 font-bold">
              <Terminal className="w-3 h-3" />
              Intelligence Abstract
              <div className="h-px flex-1 bg-white/5" />
            </div>
            <p className="text-xl font-serif italic text-white/70 leading-relaxed indent-12">
              &quot;{data.summary}&quot;
            </p>
          </section>

          {/* Leadership Matrix */}
          <section className="space-y-8">
            <div className={`flex items-center gap-4 text-[10px] uppercase tracking-[0.4em] font-bold ${isAdmin ? 'text-cyan-400' : 'text-[#C5A059]'}`}>
              Leadership Matrix
              <div className={`h-px flex-1 ${isAdmin ? 'bg-cyan-500/20' : 'bg-[#C5A059]/10'}`} />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {data.leadership.map((person, i) => (
                <div key={i} className={`glass-panel rounded-xl p-6 group transition-all duration-500 hover:-translate-y-1 ${isAdmin ? 'hover:border-cyan-500/30' : 'hover:border-[#C5A059]/30'}`}>
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 glass-panel rounded-full flex items-center justify-center text-xs font-sans shrink-0 ${isAdmin ? 'text-cyan-400 border-cyan-500/20' : 'text-[#C5A059] border-[#C5A059]/20'}`}>
                        {person.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className={`text-sm font-medium text-white transition-colors ${isAdmin ? 'group-hover:text-cyan-400' : 'group-hover:text-[#C5A059]'}`}>{person.name}</h4>
                        <p className={`text-[9px] uppercase tracking-[0.2em] font-bold ${isAdmin ? 'text-cyan-400/60' : 'text-[#C5A059]/60'}`}>{person.role}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-1">
                      {person.linkedin || foundLinks[`${i}-${person.name}`] ? (
                        <a 
                          href={person.linkedin || foundLinks[`${i}-${person.name}`]!} 
                          target="_blank" 
                          rel="noreferrer" 
                          className="p-2 hover:bg-[#0077B5]/10 rounded-full transition-all text-[#0077B5]" 
                          title="View LinkedIn Profile"
                        >
                          <Linkedin className="w-4 h-4" strokeWidth={1.5} />
                        </a>
                      ) : (
                        <div className="flex items-center">
                          {searchingMembers[`${i}-${person.name}`] ? (
                            <div className="p-2 text-[#C5A059] animate-spin">
                              <Loader2 className="w-4 h-4" />
                            </div>
                          ) : (
                            <>
                              <button 
                                onClick={() => handleLinkedInRecon(i, person.name)}
                                className="p-2 hover:bg-[#C5A059]/10 rounded-full transition-all text-[#C5A059] group/find"
                                title="Attempt AI Link Identification"
                              >
                                <SearchIcon className="w-4 h-4" strokeWidth={1.5} />
                                <span className="absolute hidden group-hover/find:block bg-[#C5A059] text-[8px] text-black px-2 py-1 rounded -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap font-bold">RECON LINK</span>
                              </button>
                              
                              <a 
                                href={`https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(`${person.name} ${data.name}`)}`} 
                                target="_blank" 
                                rel="noreferrer" 
                                className="p-2 hover:bg-white/5 rounded-full transition-all text-white/10 hover:text-white/30" 
                                title="Manual Search"
                              >
                                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                              </a>
                            </>
                          )}
                        </div>
                      )}
                      
                      {person.email && (
                        <button 
                          onClick={() => copyEmail(person.email!)}
                          className="p-2 hover:bg-[#C5A059]/10 rounded-full transition-all text-white/20 hover:text-[#C5A059]"
                          title="Copy Intelligence"
                        >
                          <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <p className="text-[11px] text-white/40 leading-relaxed line-clamp-3 group-hover:text-white/60 transition-colors">
                      {person.bio}
                    </p>
                    
                    {person.email && (
                      <div className="flex items-center justify-between pt-4 border-t border-white/5">
                        <div className="flex items-center gap-2 font-mono text-[9px] text-[#C5A059]/50 overflow-hidden">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate">{person.email}</span>
                          {isValidEmail(person.email) && (
                            <span title="Format Validated" className="opacity-50 shrink-0">
                              <Verified className="w-3 h-3 text-blue-400" />
                            </span>
                          )}
                        </div>
                        {copied && <span className="text-[8px] uppercase tracking-tighter text-[#C5A059] animate-pulse shrink-0">COPIED</span>}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Ecosystem Intelligence */}
          <section className="space-y-8">
            <div className={`flex items-center gap-4 text-[10px] uppercase tracking-[0.4em] font-bold ${isAdmin ? 'text-cyan-400' : 'text-[#C5A059]'}`}>
              Ecosystem Intelligence
              <div className={`h-px flex-1 ${isAdmin ? 'bg-cyan-500/20' : 'bg-[#C5A059]/10'}`} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {data.relatedCompanies.map((company, i) => (
                <div 
                  key={i} 
                  className={`glass-panel p-6 rounded-xl group cursor-pointer transition-all ${isAdmin ? 'hover:bg-cyan-500/[0.02] hover:border-cyan-500/20' : 'hover:bg-[#C5A059]/[0.02] hover:border-[#C5A059]/20'}`}
                  onClick={() => onSearch?.(company.name)}
                >
                  <div className="flex justify-between items-start mb-4">
                    <span className={`text-sm font-serif text-white/90 transition-colors ${isAdmin ? 'group-hover:text-cyan-400' : 'group-hover:text-[#C5A059]'}`}>{company.name}</span>
                    <span className={`text-[8px] px-2 py-1 rounded uppercase tracking-[0.2em] font-bold ${isAdmin ? 'bg-cyan-500/10 text-cyan-400' : 'bg-[#C5A059]/10 text-[#C5A059]'}`}>{company.relationship}</span>
                  </div>
                  <p className="text-[11px] text-white/30 leading-relaxed font-light italic">&quot;{company.reason}&quot;</p>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>

      <footer className="mt-32 pt-12 border-t border-white/5 text-center relative z-10">
        <p className="text-[9px] uppercase tracking-[0.4em] text-white/20 font-bold mb-4">
          © 2026 XCS CYBER SOLUTIONS // STRATEGIC RECONNAISSANCE PROTOCOL
        </p>
        <div className="flex flex-wrap justify-center gap-x-8 gap-y-4 text-[8px] text-white/10 uppercase tracking-widest font-mono">
          <span>Confidence: 94%</span>
          <span className={isAdmin ? 'text-cyan-500/60 font-bold' : ''}>Security Level: {isAdmin ? 'ULTRA-ALPHA' : 'Alpha'}</span>
          <span>Access Port: AI-OSINT-V3</span>
        </div>
      </footer>
    </div>
  );
}

function DossierItem({ label, value, isStatus, isAdmin }: { label: string; value: string; isStatus?: boolean; isAdmin?: boolean }) {
  return (
    <div className="space-y-1">
      <p className="text-[9px] uppercase tracking-[0.3em] text-white/20 font-bold">{label}</p>
      <p className={`text-sm font-sans tracking-wide ${isStatus ? (isAdmin ? 'text-cyan-400 underline decoration-cyan-500/30 underline-offset-4' : 'text-[#C5A059]') + ' font-medium' : 'text-white/80'}`}>
        {value}
      </p>
    </div>
  );
}

function ContactLink({ icon, value, href, isAdmin }: { icon: React.ReactNode; value: string; href?: string; isAdmin?: boolean }) {
  const content = (
    <div className="flex items-center gap-3 group/item overflow-hidden">
      <div className={`transition-colors shrink-0 flex items-center justify-center ${isAdmin ? 'text-cyan-400/40 group-hover/item:text-cyan-400' : 'text-[#C5A059]/40 group-hover/item:text-[#C5A059]'}`}>
        {icon}
      </div>
      <span className="text-[11px] text-white/30 group-hover/item:text-white transition-colors truncate">
        {value}
      </span>
    </div>
  );

  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className="block outline-none">{content}</a>
  ) : (
    content
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-[10px] uppercase tracking-widest text-white/20 font-bold">{label}</div>
      {children}
    </div>
  );
}
export default Dashboard;