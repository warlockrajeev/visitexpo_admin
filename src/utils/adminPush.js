'use client';

/**
 * @file adminPush.js
 * @description Browser Push Notifications, Service Worker registration, Web Audio alert chime,
 * and background OneSignal Web SDK v16 sync for the VisitExpo Admin Panel.
 */

const DEFAULT_ONESIGNAL_APP_ID =
  process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID || '8d4b76bc-4946-409f-ab83-ff904d60c12e';
const DEFAULT_ONESIGNAL_SAFARI_WEB_ID =
  process.env.NEXT_PUBLIC_ONESIGNAL_SAFARI_WEB_ID ||
  'web.onesignal.auto.37a647a2-1bdc-46a8-a505-4f4cc6400a46';

let adminSwRegistration = null;

/**
 * Registers the lightweight native Admin push Service Worker (/admin-push-sw.js).
 */
export async function registerAdminPushSW() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  if (adminSwRegistration) return adminSwRegistration;
  try {
    const reg = await navigator.serviceWorker.register('/admin-push-sw.js', { scope: '/' });
    adminSwRegistration = reg;
    return reg;
  } catch (err) {
    console.warn('[AdminPush] Service worker registration skipped:', err?.message);
    return null;
  }
}

/**
 * Loads OneSignal Web SDK v16 in background with strict timeout guard (never blocks UI).
 */
function loadOneSignalSdk(timeoutMs = 2500) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(null);
    if (window.OneSignal && typeof window.OneSignal.init === 'function') {
      return resolve(window.OneSignal);
    }

    if (
      !document.getElementById('admin-onesignal-sdk') &&
      !document.querySelector('script[src*="OneSignalSDK.page.js"]')
    ) {
      const script = document.createElement('script');
      script.id = 'admin-onesignal-sdk';
      script.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
      script.defer = true;
      document.head.appendChild(script);
    }

    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(window.OneSignal || null);
      }
    }, timeoutMs);

    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push((OneSignal) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(OneSignal);
      }
    });
  });
}

/**
 * Quietly links the logged-in Admin account with OneSignal external_id when permission is granted.
 */
export async function syncAdminOneSignal(user, config = {}) {
  if (typeof window === 'undefined' || !user) return null;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return null;

  try {
    const OneSignal = await loadOneSignalSdk(2500);
    if (!OneSignal) return null;

    if (!window.__visitadmin_onesignal_init) {
      await OneSignal.init({
        appId: config.appId || DEFAULT_ONESIGNAL_APP_ID,
        safari_web_id: config.safariWebId || DEFAULT_ONESIGNAL_SAFARI_WEB_ID,
        allowLocalhostAsSecureOrigin: true,
        serviceWorkerPath: '/OneSignalSDKWorker.js',
        serviceWorkerParam: { scope: '/' },
        notifyButton: { enable: false }
      });
      window.__visitadmin_onesignal_init = true;
    }

    const externalId = String(user.id || user._id || '');
    if (externalId) {
      await OneSignal.login(externalId).catch(() => {});
      if (OneSignal.User?.addTags) {
        await OneSignal.User.addTags({
          role: user.role || 'super_admin',
          audience: 'admin',
          email: user.email || ''
        }).catch(() => {});
      }
    }
    if (OneSignal.User?.PushSubscription?.optIn) {
      await OneSignal.User.PushSubscription.optIn().catch(() => {});
    }
    return OneSignal;
  } catch (err) {
    // OneSignal may restrict custom origins — native Service Worker push remains 100% active.
    console.warn('[AdminPush] OneSignal background sync note:', err?.message);
    return null;
  }
}

/**
 * Displays a native OS Desktop Push Notification via Service Worker (preferred) or Notification API.
 */
export async function showAdminDesktopNotification({
  title,
  body,
  url = '/',
  tag = 'visitadmin-alert',
  requireInteraction = false,
  onNavigate = null
}) {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;

  const safeTitle = String(title || 'VisitAdmin Alert');
  const safeBody = String(body || 'A new request or report requires your attention.');
  const safeUrl = url && String(url).startsWith('/') ? String(url) : '/';

  // 1. Prefer Service Worker notification so clicking focuses the admin tab even from OS tray
  try {
    const reg = await registerAdminPushSW();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(safeTitle, {
        body: safeBody,
        icon: '/logo.png',
        badge: '/logo.png',
        tag,
        renotify: true,
        requireInteraction,
        data: { url: safeUrl }
      });
      return true;
    }
  } catch (_) {
    // Fallback to direct Notification constructor below
  }

  // 2. Fallback: Direct Web Notification API
  try {
    const notif = new Notification(safeTitle, {
      body: safeBody,
      icon: '/logo.png',
      tag,
      requireInteraction
    });
    notif.onclick = () => {
      try {
        window.focus();
      } catch (_) {}
      if (typeof onNavigate === 'function') {
        onNavigate(safeUrl);
      } else {
        window.location.href = safeUrl;
      }
      notif.close();
    };
    return true;
  } catch (err) {
    console.warn('[AdminPush] Native notification warning:', err?.message);
    return false;
  }
}

/**
 * Prompts browser push permission inside the active user gesture and activates Admin push alerts.
 */
export async function enableAdminPushNotifications(user = null, config = {}) {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return {
      success: false,
      status: 'unsupported',
      reason: 'UNSUPPORTED',
      message: 'This browser does not support desktop push notifications.'
    };
  }

  if (Notification.permission === 'denied') {
    return {
      success: false,
      status: 'denied',
      reason: 'PERMISSION_BLOCKED',
      message: 'Notifications are blocked in your browser site settings. Allow notifications for this site and reload.'
    };
  }

  let permission = Notification.permission;
  if (permission !== 'granted') {
    try {
      permission = await Notification.requestPermission();
    } catch (err) {
      console.warn('[AdminPush] requestPermission error:', err?.message);
    }
  }

  if (permission !== 'granted') {
    return {
      success: false,
      status: permission,
      reason: permission === 'denied' ? 'PERMISSION_BLOCKED' : 'PERMISSION_DISMISSED',
      message:
        permission === 'denied'
          ? 'Notifications were blocked. Allow notifications from your browser address bar settings.'
          : 'Notification permission prompt was dismissed.'
    };
  }

  await registerAdminPushSW();
  await showAdminDesktopNotification({
    title: 'VisitAdmin Push Notifications Enabled',
    body: 'You will now receive instant desktop push alerts whenever new reports, claims, pass requests, or inquiries arrive.',
    url: '/moderation',
    tag: 'visitadmin-welcome'
  });

  // Sync OneSignal in background without blocking
  syncAdminOneSignal(user, config).catch(() => {});

  return { success: true, status: 'granted' };
}

/**
 * Plays a crisp, unobtrusive two-tone alert chime using Web Audio API (no external audio assets).
 */
export function playAdminAlertChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const tones = [
      { freq: 880, start: 0, dur: 0.11 },
      { freq: 1174.66, start: 0.11, dur: 0.16 }
    ];

    tones.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.08, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch (_) {
    // Browser autoplay policy may block audio until first user interaction; ignore quietly
  }
}
