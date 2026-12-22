import React, { useState } from 'react';
import { ViewType, UserProfile } from '../types';
import { FilePlus, Eye, FolderKanban, Sliders, Menu, X, Landmark, LogOut, User, Download, ShieldCheck, Info, IdCard, ScanText, Image as ImageIcon } from 'lucide-react';

interface NavigationProps {
  currentView: ViewType;
  onViewChange: (view: ViewType) => void;
  savedCount: number;
  cardCount: number;
  onQuickPrint: () => void;
  onExportPDF: () => void;
  hasRecord: boolean;
  user: UserProfile | null;
  onLogout: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  currentView,
  onViewChange,
  savedCount,
  cardCount,
  onExportPDF,
  hasRecord,
  user,
  onLogout
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'te'>('en');

  const navItems: { id: ViewType; label: string; labelTe: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'new', label: 'New Application', labelTe: 'కొత్త దరఖాస్తు', icon: <FilePlus className="w-4 h-4" /> },
    { id: 'layout', label: 'Layout Editor', labelTe: 'లేఅవుట్', icon: <Sliders className="w-4 h-4" /> },
    { id: 'images', label: 'Logos', labelTe: 'లోగోలు', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'preview', label: 'Certificate Preview', labelTe: 'ప్రివ్యూ', icon: <Eye className="w-4 h-4" /> },
    { id: 'records', label: 'Saved Records', labelTe: 'రికార్డులు', icon: <FolderKanban className="w-4 h-4" />, badge: savedCount },
    { id: 'verify', label: 'Verify QR', labelTe: 'వెరిఫై', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'profile', label: 'User Profile', labelTe: 'ప్రొఫైల్', icon: <User className="w-4 h-4" /> },
    { id: 'info', label: 'About & Safety', labelTe: 'సమాచారం', icon: <Info className="w-4 h-4" /> },
    { id: 'aadhaar-ocr', label: 'Aadhaar OCR', labelTe: 'ఆధార్ OCR', icon: <ScanText className="w-4 h-4" /> },
    { id: 'ocr-cards', label: 'Cards', labelTe: 'కార్డులు', icon: <IdCard className="w-4 h-4" />, badge: cardCount }
  ];

  const handleNavClick = (view: ViewType) => {
    onViewChange(view);
    setMobileMenuOpen(false);
  };

  const navLabel = (item: (typeof navItems)[0]) => (language === 'te' ? item.labelTe : item.label);

  return (
    <header className="gov-portal-header sticky top-0 z-50 w-full">
      <div className="gov-tricolor-bar" aria-hidden="true">
        <span /><span /><span />
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 py-3">
          <button type="button" onClick={() => handleNavClick('preview')} className="flex items-center gap-3 text-left min-w-0">
            <div className="w-11 h-11 rounded-[var(--gov-radius)] bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <Landmark className="w-6 h-6 text-white" />
            </div>
            <div className="min-w-0">
              <span className="text-base sm:text-lg font-bold text-white leading-tight">Certificate Issuance Workspace</span>
            </div>
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => setLanguage(language === 'en' ? 'te' : 'en')} className="gov-btn gov-btn--ghost-light text-xs !py-1.5">
              {language === 'en' ? 'తెలుగు' : 'English'}
            </button>
            <button type="button" onClick={onExportPDF} disabled={!hasRecord} className="gov-btn gov-btn--ghost-light hidden sm:inline-flex" title="PDF">
              <Download className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => handleNavClick('profile')} className="gov-btn gov-btn--ghost-light hidden xl:inline-flex">
              <User className="w-4 h-4" />
              <span className="max-w-[100px] truncate">{user?.name || 'Profile'}</span>
            </button>
            <button type="button" onClick={onLogout} className="gov-btn gov-btn--secondary !text-[var(--gov-navy-dark)] hidden xl:inline-flex">
              <LogOut className="w-4 h-4" /> Logout
            </button>
            <button type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="gov-nav-mobile-toggle gov-btn gov-btn--ghost-light xl:hidden" aria-label="Menu">
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
        <nav className="gov-nav-desktop hidden xl:flex flex-wrap gap-1 pb-2.5 border-t border-white/10 pt-2">
          {navItems.map((item) => (
            <button key={item.id} type="button" onClick={() => handleNavClick(item.id)} className={`gov-nav-link ${currentView === item.id ? 'is-active' : ''}`}>
              {item.icon}
              {navLabel(item)}
              {item.badge !== undefined && item.badge > 0 && (
                <span className="ml-0.5 px-1 text-[10px] font-bold bg-[var(--gov-saffron)] text-[#3d2200] rounded-[var(--gov-radius)]">{item.badge}</span>
              )}
            </button>
          ))}
        </nav>
      </div>
      {mobileMenuOpen && (
        <div className="gov-nav-mobile-drawer xl:hidden border-t border-white/15 bg-[var(--gov-navy-dark)] px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button key={item.id} type="button" onClick={() => handleNavClick(item.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-semibold rounded-[var(--gov-radius)] ${currentView === item.id ? 'bg-white/15 text-white' : 'text-white/85 hover:bg-white/10'}`}>
              {item.icon}
              {navLabel(item)}
            </button>
          ))}
          <button type="button" onClick={onLogout} className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-bold text-white/90 hover:bg-white/10 rounded-[var(--gov-radius)]">
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      )}
    </header>
  );
};