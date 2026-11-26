import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Compass,
  HeartHandshake,
  Mic,
  MicOff,
  Monitor,
  Moon,
  Settings,
  Smartphone,
  Sun,
} from 'lucide-react';
import { AdhkarScreen } from './components/AdhkarScreen';
import { HifzAnalyticsScreen } from './components/HifzAnalyticsScreen';
import { MushafScreen } from './components/MushafScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { SurahsDirectoryScreen } from './components/SurahsDirectoryScreen';
import { useQuranStore } from './store/useQuranStore';
import { AppTab, ThemeMode } from './types/quran';

const DESKTOP_NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof BookOpen }> = [
  { id: 'mushaf', label: 'المصحف', icon: BookOpen },
  { id: 'surahs', label: 'السور والأجزاء', icon: Compass },
  { id: 'adhkar', label: 'الأذكار', icon: HeartHandshake },
  { id: 'hifz-analytics', label: 'إنجازي', icon: BarChart3 },
  { id: 'settings', label: 'الإعدادات', icon: Settings },
];

export default function App() {
  const activeTab = useQuranStore((s) => s.activeTab);
  const theme = useQuranStore((s) => s.theme);
  const chromeVisible = useQuranStore((s) => s.chromeVisible);
  const isRecitationListening = useQuranStore((s) => s.isRecitationListening);
  const setActiveTab = useQuranStore((s) => s.setActiveTab);
  const setTheme = useQuranStore((s) => s.setTheme);
  const triggerMicToggle = useQuranStore((s) => s.triggerMicToggle);

  const isInsideMobileIframe = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mobilePreview') === '1';
  }, []);

  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth >= 768;
  });

  // Default to mobile 390x844 frame when viewed on desktop so user immediately sees mobile appearance
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [iframeInitialHash] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.location.hash || `#/${useQuranStore.getState().activeTab}`;
  });

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktopViewport(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'sepia');
    if (theme === 'dark') {
      root.classList.add('dark');
    } else if (theme === 'sepia') {
      root.classList.add('sepia');
    }
  }, [theme]);

  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.replace(/^#\/?/, '');
      if (
        hash === 'mushaf' ||
        hash === 'surahs' ||
        hash === 'adhkar' ||
        hash === 'hifz-analytics' ||
        hash === 'settings'
      ) {
        setActiveTab(hash);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [setActiveTab]);

  const navigateTo = (tab: AppTab) => {
    setActiveTab(tab);
    if (window.location.hash !== `#/${tab}`) {
      window.location.hash = `#/${tab}`;
    }
  };

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'sepia', 'dark'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  const themeLabel = theme === 'light' ? 'المصحف' : theme === 'sepia' ? 'دافئ' : 'ليلي';
  const hideChromeOnMushaf = activeTab === 'mushaf' && !chromeVisible;

  // Authentic Smartphone Preview Frame (390×844) when opened on Desktop
  if (!isInsideMobileIframe && isDesktopViewport && previewDevice === 'mobile') {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 py-3 transition-colors duration-200"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          color: 'var(--text-primary)',
        }}
        dir="rtl"
      >
        {/* Compact Preview Mode Switcher */}
        <div
          className="flex items-center gap-1 rounded-2xl border p-1 shadow-sm"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={() => setPreviewDevice('mobile')}
            className="flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white shadow-sm whitespace-nowrap"
            style={{ backgroundColor: '#064E3B' }}
          >
            <Smartphone className="h-3.5 w-3.5 text-[#FDE68A]" />
            <span>عرض الجوال (٣٩٠×٨٤٤)</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewDevice('desktop')}
            className="flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors hover:opacity-80 whitespace-nowrap"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>عرض الكمبيوتر الكامل</span>
          </button>
        </div>

        {/* Realistic 390×844 Smartphone Bezel */}
        <div
          className="relative flex w-[390px] max-w-full flex-col overflow-hidden rounded-[44px] border-[9px] border-[#1A2420] bg-[#064E3B] shadow-[0_24px_70px_rgba(6,78,59,0.28)]"
          style={{ height: 'min(844px, calc(100dvh - 4.75rem))' }}
        >
          {/* Phone Top Status Bar + Dynamic Island */}
          <div
            className="islamic-lattice-bg relative flex h-8 shrink-0 items-center justify-between px-6 text-[11px] font-semibold text-white/95 select-none"
            dir="ltr"
          >
            <span>9:41</span>
            <div className="h-4.5 w-24 rounded-full bg-black/90 shadow-inner" aria-hidden="true" />
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
              <span className="inline-flex h-2.5 w-5 items-center rounded-[3px] border border-white/75 p-[1.5px]">
                <span className="h-full w-3.5 rounded-[1px] bg-white" />
              </span>
            </div>
          </div>

          {/* Genuine 390px Mobile Viewport */}
          <iframe
            src={`/?mobilePreview=1${iframeInitialHash}`}
            title="معاينة بيان على شاشة الجوال"
            allow="microphone; autoplay"
            className="w-full flex-1 border-0 bg-[var(--bg-canvas)]"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen transition-colors duration-200"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Desktop Top Bar (Single clean 3-zone row) */}
      <header
        className={`hidden sm:flex items-center justify-between gap-8 border-b px-6 py-2.5 transition-all duration-200 islamic-lattice-bg text-white ${
          hideChromeOnMushaf ? 'hidden!' : ''
        }`}
        style={{
          borderColor: 'rgba(217, 119, 6, 0.35)',
        }}
        dir="rtl"
      >
        <button
          type="button"
          onClick={() => navigateTo('mushaf')}
          className="font-quran text-2xl font-bold tracking-tight whitespace-nowrap shrink-0 text-[#FDE68A]"
        >
          بيان
        </button>

        <nav className="flex items-center gap-6 text-sm font-semibold" aria-label="التنقل الرئيسي">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className="relative py-1 transition-colors whitespace-nowrap shrink-0"
                style={{
                  color: active ? '#FDE68A' : 'rgba(255,255,255,0.82)',
                }}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full"
                    style={{ backgroundColor: '#D97706' }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={cycleTheme}
            className="flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors hover:bg-white/10"
            style={{
              backgroundColor: 'rgba(255,255,255,0.08)',
              borderColor: 'rgba(217, 119, 6, 0.4)',
              color: '#FAF6EE',
            }}
            aria-label={`تبديل المظهر (الحالي: ${themeLabel})`}
          >
            {theme === 'dark' ? (
              <Moon className="h-3.5 w-3.5 text-[#FDE68A]" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-[#FDE68A]" />
            )}
            <span>{themeLabel}</span>
          </button>
        </div>
      </header>

      {/* Active Screen */}
      {activeTab === 'mushaf' && <MushafScreen />}
      {activeTab === 'surahs' && <SurahsDirectoryScreen />}
      {activeTab === 'adhkar' && <AdhkarScreen />}
      {activeTab === 'hifz-analytics' && <HifzAnalyticsScreen />}
      {activeTab === 'settings' && <SettingsScreen />}

      {/* Mobile Tarteel Curved Deep Emerald Bottom Dock with Centered Glowing Mic Orb */}
      <nav
        className={`fixed bottom-0 left-0 right-0 z-40 sm:hidden transition-transform duration-200 ${
          hideChromeOnMushaf ? 'translate-y-full' : 'translate-y-0'
        }`}
        aria-label="التنقل السفلي"
        dir="rtl"
      >
        <div
          className="islamic-lattice-bg relative grid h-16 grid-cols-5 items-center rounded-t-[24px] border-t px-2 pb-safe shadow-[0_-6px_24px_rgba(6,78,59,0.22)]"
          style={{
            borderColor: 'rgba(217, 119, 6, 0.55)',
          }}
        >
          {/* Tab 1: المصحف */}
          <button
            type="button"
            onClick={() => navigateTo('mushaf')}
            className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors"
            style={{
              color: activeTab === 'mushaf' ? '#FBBF24' : 'rgba(250, 246, 238, 0.78)',
            }}
          >
            <BookOpen className="h-5 w-5" strokeWidth={activeTab === 'mushaf' ? 2.2 : 1.75} />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">المصحف</span>
          </button>

          {/* Tab 2: السور والأجزاء */}
          <button
            type="button"
            onClick={() => navigateTo('surahs')}
            className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors"
            style={{
              color: activeTab === 'surahs' ? '#FBBF24' : 'rgba(250, 246, 238, 0.78)',
            }}
          >
            <Compass className="h-5 w-5" strokeWidth={activeTab === 'surahs' ? 2.2 : 1.75} />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">السور</span>
          </button>

          {/* Center Slot: Prominent Glowing Emerald & Gold Mic Orb */}
          <div className="relative flex items-center justify-center">
            {isRecitationListening && (
              <span
                className="animate-mic-ring pointer-events-none absolute -top-7 h-16 w-16 rounded-full"
                style={{ backgroundColor: '#10B981' }}
                aria-hidden="true"
              />
            )}
            <button
              type="button"
              onClick={() => {
                if (window.location.hash !== '#/mushaf') {
                  window.location.hash = '#/mushaf';
                }
                triggerMicToggle();
              }}
              className="relative -mt-7 flex h-15 w-15 items-center justify-center rounded-full border-[2.5px] text-white transition-transform active:scale-95"
              style={{
                background: isRecitationListening
                  ? 'radial-gradient(circle at 35% 30%, #EF4444, #991B1B)'
                  : 'radial-gradient(circle at 35% 30%, #10B981, #064E3B)',
                borderColor: '#D97706',
                boxShadow: isRecitationListening
                  ? '0 0 22px rgba(239, 68, 68, 0.65), inset 0 0 8px rgba(255,255,255,0.25)'
                  : '0 0 22px rgba(16, 185, 129, 0.55), inset 0 0 8px rgba(253,230,138,0.28)',
              }}
              aria-label={isRecitationListening ? 'إيقاف التسميع الذكي' : 'بدء التلاوة والتسميع الذكي'}
            >
              {isRecitationListening ? (
                <MicOff className="h-6 w-6" />
              ) : (
                <Mic className="h-6 w-6" />
              )}
            </button>
          </div>

          {/* Tab 3: الأذكار */}
          <button
            type="button"
            onClick={() => navigateTo('adhkar')}
            className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors"
            style={{
              color: activeTab === 'adhkar' ? '#FBBF24' : 'rgba(250, 246, 238, 0.78)',
            }}
          >
            <HeartHandshake className="h-5 w-5" strokeWidth={activeTab === 'adhkar' ? 2.2 : 1.75} />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">الأذكار</span>
          </button>

          {/* Tab 4: إنجازي وختمتي */}
          <button
            type="button"
            onClick={() => navigateTo('hifz-analytics')}
            className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors"
            style={{
              color: activeTab === 'hifz-analytics' ? '#FBBF24' : 'rgba(250, 246, 238, 0.78)',
            }}
          >
            <BarChart3
              className="h-5 w-5"
              strokeWidth={activeTab === 'hifz-analytics' ? 2.2 : 1.75}
            />
            <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">إنجازي</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
