import React from 'react';
import {
  Activity,
  BarChart3,
  FileText,
  Home,
  Languages,
  List,
  PlusCircle,
  Settings,
  Sparkles,
} from 'lucide-react';
import { AppMode, Language, PageId, TextSize } from '../types/glucosakhi';
import { Translations } from '../i18n/translations';
import { Logo } from './Logo';

interface LayoutProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  language: Language;
  onToggleLanguage: () => void;
  mode: AppMode;
  onToggleMode: () => void;
  textSize: TextSize;
  t: Translations;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  currentPage,
  onNavigate,
  language,
  onToggleLanguage,
  mode,
  onToggleMode,
  textSize,
  t,
  children,
}) => {
  const navItems: { id: PageId; label: string; Icon: React.ElementType }[] = [
    { id: 'dashboard', label: t.nav.dashboard, Icon: Home },
    { id: 'add', label: t.nav.add, Icon: PlusCircle },
    { id: 'readings', label: t.nav.readings, Icon: List },
    { id: 'analysis', label: t.nav.analysis, Icon: BarChart3 },
    { id: 'reports', label: t.nav.reports, Icon: FileText },
    { id: 'settings', label: t.nav.settings, Icon: Settings },
  ];

  // In Simple Mode, keep bottom mobile nav ultra-clean with top 4 items + Settings
  const mobileNavItems =
    mode === 'simple'
      ? navItems.filter((item) => ['dashboard', 'add', 'readings', 'settings'].includes(item.id))
      : navItems;

  return (
    <div className={`min-h-screen w-full overflow-x-hidden bg-[#F8FAFC] text-[#0F172A] ${textSize === 'large' ? 'gs-text-large' : ''}`}>
      <div className="flex min-h-screen w-full flex-col lg:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden w-72 shrink-0 flex-col justify-between border-r border-[#E2E8F0] bg-white px-5 py-6 lg:sticky lg:top-0 lg:flex lg:h-screen lg:overflow-y-auto">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('welcome')}
              className="w-full text-left focus:outline-none"
            >
              <Logo subtitle={t.brandDevanagari} />
            </button>

            <nav className="mt-8 space-y-1.5" aria-label="Main navigation">
              {navItems.map(({ id, label, Icon }) => {
                const active = currentPage === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onNavigate(id)}
                    className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left font-medium transition ${mode === 'simple' ? 'text-base' : 'text-sm'
                      } ${active
                        ? 'bg-[#0F766E] text-white shadow-soft'
                        : 'text-[#0F172A] hover:bg-[#F0FDFA] hover:text-[#0F766E]'
                      }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 rounded-2xl bg-[#F8FAFC] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
              <Activity className="h-4 w-4" />
              <span>GlucoSakhi Care</span>
            </div>
            <p className="text-xs leading-relaxed text-[#64748B]">
              {t.tagline}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('welcome')}
              className="text-xs font-semibold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59]"
            >
              {t.nav.welcome}
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-8">
          {/* Top Bar */}
          <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC]/95 px-4 py-3 backdrop-blur-sm sm:px-6 lg:px-9">
            <div className="flex items-center gap-3 lg:hidden">
              <button type="button" onClick={() => onNavigate('welcome')}>
                <Logo compact />
              </button>
              <span className="font-bold text-[#0F172A]">{t.brand}</span>
            </div>

            <div className="hidden items-center gap-2 text-sm text-[#64748B] lg:flex">
              <Sparkles className="h-4 w-4 text-[#0F766E]" />
              <span>{t.tagline}</span>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Mode Toggle */}
              <button
                type="button"
                onClick={onToggleMode}
                className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F766E] shadow-soft transition hover:bg-[#F0FDFA]"
              >
                <span
                  className={`h-2 w-2 rounded-full ${mode === 'simple' ? 'bg-[#0D9488]' : 'bg-[#0F766E]'
                    }`}
                />
                <span>{mode === 'simple' ? t.simpleMode : t.detailedMode}</span>
              </button>

              {/* Language Toggle */}
              <button
                type="button"
                onClick={onToggleLanguage}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#99F6E4] bg-[#F0FDFA] px-3.5 py-1.5 text-xs font-semibold text-[#0F766E] transition hover:bg-[#CCFBF1]"
              >
                <Languages className="h-3.5 w-3.5" />
                <span>{language === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
              </button>
            </div>
          </header>

          <main className="w-full min-w-0 flex-1 px-4 py-4 sm:px-6 sm:py-5 lg:px-9 lg:py-6">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[#E2E8F0] bg-white/95 px-2 py-2 backdrop-blur-sm lg:hidden"
      >
        {mobileNavItems.map(({ id, label, Icon }) => {
          const active = currentPage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className={`flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${active ? 'bg-[#F0FDFA] text-[#0F766E]' : 'text-[#64748B]'
                }`}
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-[72px] truncate">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
