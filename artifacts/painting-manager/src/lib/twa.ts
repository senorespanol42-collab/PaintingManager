import WebApp from '@twa-dev/sdk';

export function initTwa() {
  if (typeof window !== 'undefined' && WebApp) {
    WebApp.ready();
    WebApp.expand(); // Expand to full height
  }
}

export function getTwaTheme() {
  if (typeof window !== 'undefined' && WebApp && WebApp.themeParams) {
    return WebApp.themeParams;
  }
  return null;
}

export const twa = typeof window !== 'undefined' ? WebApp : null;
