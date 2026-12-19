import React, { useState, useEffect } from 'react';
import { ViewType, UserProfile } from '../types';
import { FilePlus, Eye, FolderKanban, Clock, Sliders, Palette, Image as ImageIcon, Printer, Menu, X, Award, LogOut, User, Download, Sun, Moon, Monitor, Info } from 'lucide-react';

interface NavigationProps {
  currentView: ViewType;
  onViewChange: (view: ViewType) => void;
  savedCount: number;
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
  onQuickPrint,
  onExportPDF,
  hasRecord,
  user,
  onLogout
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [language, setLanguage] = useState<'en' | 'te'>('en');

  // Theme logic
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const themeToApply = savedTheme || (theme === 'system' ? systemTheme : theme);
    
    document.documentElement.setAttribute('data-theme', themeToApply);
  }, [theme]);

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    
    if (newTheme !== 'system') {
        document.documentElement.setAttribute('data-theme', newTheme);
    } else {
        const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', systemTheme);
    }
  };

  const navItems: { id: ViewType; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'new', label: language === 'te' ? 'కొత్తది' : 'New', icon: <FilePlus className="w-4 h-4" /> },
    { id: 'layout', label: language === 'te' ? 'ఎడిటర్' : 'Editor', icon: <Sliders className="w-4 h-4" /> },
    { id: 'preview', label: language === 'te' ? 'ప్రివ్యూ' : 'Preview', icon: <Eye className="w-4 h-4" /> },
    { id: 'records', label: language === 'te' ? 'రికార్డులు' : 'Records', icon: <FolderKanban className="w-4 h-4" />, badge: savedCount },
    { id: 'verify', label: language === 'te' ? 'వెరిఫై' : 'Verify QR', icon: <Info className="w-4 h-4" /> },
    { id: 'profile', label: language === 'te' ? 'ప్రొఫైల్' : 'Profile', icon: <User className="w-4 h-4" /> },
    { id: 'info', label: language === 'te' ? 'సమాచారం' : 'About & Safety', icon: <Info className="w-4 h-4" /> },
  ];

  const handleNavClick = (view: ViewType) => {
    onViewChange(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="p-2 bg-emerald-600 rounded-xl text-white">
              <Award className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              CertPortal <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Demo</span>
            </span>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden xl:flex items-center gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  currentView === item.id
                    ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.icon}
                {item.label}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-600 text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-full p-1">
              <button onClick={() => handleThemeChange('light')} className={`p-1.5 rounded-full ${theme === 'light' ? 'bg-white dark:bg-slate-700 shadow-sm' : ''}`}><Sun className="w-4 h-4" /></button>
              <button onClick={() => handleThemeChange('dark')} className={`p-1.5 rounded-full ${theme === 'dark' ? 'bg-white dark:bg-slate-700 shadow-sm' : ''}`}><Moon className="w-4 h-4" /></button>
              <button onClick={() => handleThemeChange('system')} className={`p-1.5 rounded-full ${theme === 'system' ? 'bg-white dark:bg-slate-700 shadow-sm' : ''}`}><Monitor className="w-4 h-4" /></button>
            </div>

            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'te' : 'en')}
              className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-600 hover:border-emerald-400 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300"
              aria-label="Switch language"
            >{language === 'en' ? 'తెలుగు' : 'English'}</button>

            {/* Print/Export */}
            <button
              onClick={onExportPDF}
              disabled={!hasRecord}
              className="p-2 text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className="hidden items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:border-emerald-400 hover:text-emerald-700 xl:flex dark:border-slate-700 dark:text-slate-300"
              aria-label="Open user profile"
            >
              <User className="h-4 w-4" /> {user?.name || 'Profile'}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="hidden items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 xl:flex"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden p-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>
      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 pt-2 pb-4 space-y-1 animate-in slide-in-from-top-2 duration-150">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                currentView === item.id
                  ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.icon}
              {item.label}
              {item.badge !== undefined && item.badge > 0 && (
                <span className="ml-auto px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-600 text-white">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
          <button type="button" onClick={() => { setMobileMenuOpen(false); onLogout(); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30">
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      )}
    </header>
  );
};
