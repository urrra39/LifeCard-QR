/**
 * Service worker registration via `vite-plugin-pwa`.
 *
 * The plugin generates `virtual:pwa-register` at build time. We use the
 * auto-update mode: when a new version is published, the SW takes over
 * after the next page load. No data ever crosses the SW boundary — encrypted
 * payloads only exist in the URL fragment, which the SW does not see.
 */
import { registerSW } from 'virtual:pwa-register';

export function registerServiceWorker(): void {
  if (typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;

  registerSW({
    immediate: true,
    onRegisteredSW(swUrl: string, registration: ServiceWorkerRegistration | undefined) {
      // Periodically check for updates so cached LifeCards stay fresh.
      if (registration) {
        setInterval(
          () => {
            registration.update().catch(() => undefined);
          },
          60 * 60 * 1000,
        );
      }
      // eslint-disable-next-line no-console
      console.info('[LifeCard-QR] Service worker registered:', swUrl);
    },
    onRegisterError(error: unknown) {
      // eslint-disable-next-line no-console
      console.warn('[LifeCard-QR] Service worker registration failed:', error);
    },
  });
}
