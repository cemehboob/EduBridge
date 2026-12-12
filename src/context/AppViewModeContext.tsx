import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type AppViewMode = 'mobile' | 'web';
export type AppViewOverride = 'auto' | 'mobile' | 'web';

interface AppViewModeContextValue {
  /** Resolved active presentation mode ('mobile' or 'web') */
  viewMode: AppViewMode;
  /** Convenience boolean: true when Mobile App View is active */
  isMobileAppView: boolean;
  /** True when the physical device viewport is mobile/tablet (< 1024px) */
  isDeviceMobileOrTablet: boolean;
  /** Current user override ('auto' | 'mobile' | 'web') */
  override: AppViewOverride;
  /** Toggle cleanly between Mobile App View and Web View */
  toggleViewMode: () => void;
  /** Explicitly set 'auto', 'mobile', or 'web' */
  setViewOverride: (next: AppViewOverride) => void;
}

const STORAGE_KEY = 'edubridge_app_view_mode';

function detectMobileOrTabletViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(max-width: 1023px)').matches;
}

function readInitialOverride(): AppViewOverride {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'mobile' || saved === 'web' || saved === 'auto') return saved;
    }
  } catch {}
  return 'auto';
}

const AppViewModeContext = createContext<AppViewModeContextValue>({
  viewMode: 'web',
  isMobileAppView: false,
  isDeviceMobileOrTablet: false,
  override: 'auto',
  toggleViewMode: () => {},
  setViewOverride: () => {}
});

export const AppViewModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDeviceMobileOrTablet, setIsDeviceMobileOrTablet] = useState<boolean>(detectMobileOrTabletViewport);
  const [override, setOverrideState] = useState<AppViewOverride>(readInitialOverride);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const onChange = (e: MediaQueryListEvent) => setIsDeviceMobileOrTablet(e.matches);
    setIsDeviceMobileOrTablet(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const viewMode: AppViewMode =
    override === 'auto' ? (isDeviceMobileOrTablet ? 'mobile' : 'web') : override;

  const setViewOverride = useCallback((next: AppViewOverride) => {
    setOverrideState(next);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {}
  }, []);

  const toggleViewMode = useCallback(() => {
    const next: AppViewMode = viewMode === 'mobile' ? 'web' : 'mobile';
    setViewOverride(next);
  }, [viewMode, setViewOverride]);

  return (
    <AppViewModeContext.Provider
      value={{
        viewMode,
        isMobileAppView: viewMode === 'mobile',
        isDeviceMobileOrTablet,
        override,
        toggleViewMode,
        setViewOverride
      }}
    >
      {children}
    </AppViewModeContext.Provider>
  );
};

export function useAppViewMode(): AppViewModeContextValue {
  return useContext(AppViewModeContext);
}
