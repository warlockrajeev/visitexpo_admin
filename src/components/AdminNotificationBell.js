'use client';

/**
 * @file AdminNotificationBell.js
 * @description Real-time Push Notification Center for VisitExpo Admin Panel.
 * Connects to the backend SSE stream + fallback polling, fires OS Desktop Push Notifications,
 * shows actionable live toasts, and lets Admins jump directly to any incoming report or request.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import {
  Bell,
  BellRing,
  BellOff,
  Flag,
  CheckCircle2,
  ClipboardList,
  MessageSquare,
  Volume2,
  VolumeX,
  CheckCheck,
  Trash2,
  X,
  ArrowRight,
  Loader2,
  Send,
  Radio,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import {
  enableAdminPushNotifications,
  registerAdminPushSW,
  showAdminDesktopNotification,
  syncAdminOneSignal,
  playAdminAlertChime
} from '../utils/adminPush.js';
import { showSweetAlert, showSweetError } from '../utils/sweetalert.js';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const CATEGORY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'report', label: 'Reports' },
  { id: 'approval', label: 'Approvals' },
  { id: 'request', label: 'Requests' },
  { id: 'support', label: 'Support' }
];

function formatRelativeTime(dateStr) {
  if (!dateStr) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function getCategoryMeta(category, priority) {
  switch (category) {
    case 'report':
      return {
        label: 'Report',
        icon: Flag,
        iconBg: priority === 'urgent' ? 'bg-red-500/15 text-red-600 dark:text-red-400' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
        pill: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
      };
    case 'approval':
      return {
        label: 'Approval',
        icon: CheckCircle2,
        iconBg: 'bg-purple-500/15 text-purple-600 dark:text-purple-400',
        pill: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
      };
    case 'support':
      return {
        label: 'Support',
        icon: MessageSquare,
        iconBg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
        pill: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
      };
    case 'request':
    default:
      return {
        label: 'Request',
        icon: ClipboardList,
        iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
        pill: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
      };
  }
}

export default function AdminNotificationBell() {
  const { user, accessToken } = useAuth();
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [categoryCounts, setCategoryCounts] = useState({
    all: 0,
    report: 0,
    approval: 0,
    request: 0,
    support: 0
  });
  const [loading, setLoading] = useState(false);
  const [permission, setPermission] = useState('default');
  const [enablingPush, setEnablingPush] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [streamConnected, setStreamConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [liveToast, setLiveToast] = useState(null);
  const [pushConfig, setPushConfig] = useState({ appId: '', safariWebId: '' });

  const dropdownRef = useRef(null);
  const seenIdsRef = useRef(new Set());
  const initialLoadedRef = useRef(false);
  const toastTimerRef = useRef(null);
  const soundEnabledRef = useRef(true);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (typeof Notification !== 'undefined') {
      setPermission(Notification.permission);
      if (Notification.permission === 'granted') {
        registerAdminPushSW().catch(() => {});
      }
    } else {
      setPermission('unsupported');
    }
    const savedSound = localStorage.getItem('visitadmin_notif_sound');
    if (savedSound === 'off') {
      setSoundEnabled(false);
    }
  }, []);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('visitadmin_notif_sound', next ? 'on' : 'off');
      } catch (_) {}
      return next;
    });
  };

  const triggerLiveAlertForNotification = useCallback(
    (notif) => {
      if (!notif) return;
      const id = String(notif._id || notif.id || '');
      if (id && seenIdsRef.current.has(id)) return;
      if (id) seenIdsRef.current.add(id);

      const targetPath = notif.metadata?.url || notif.metadata?.href || '/';
      const priority = notif.metadata?.priority || 'normal';

      // 1. OS Desktop Push Notification
      showAdminDesktopNotification({
        title: notif.title || 'New VisitAdmin Alert',
        body: notif.message || 'A new report or request requires your attention.',
        url: targetPath,
        tag: `visitadmin-${id || Date.now()}`,
        requireInteraction: priority === 'urgent',
        onNavigate: (path) => router.push(path)
      }).catch(() => {});

      // 2. Subtle alert chime
      if (soundEnabledRef.current) {
        playAdminAlertChime();
      }

      // 3. In-panel instant floating action toast
      setLiveToast(notif);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setLiveToast(null);
      }, 9000);

      // 4. Refresh sidebar counters immediately
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('visitexpo-moderation-updated'));
      }
    },
    [router]
  );

  const fetchNotifications = useCallback(
    async ({ silent = true, category = activeCategory } = {}) => {
      if (!accessToken) return;
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams({ limit: '30' });
        if (category && category !== 'all') params.set('category', category);

        const res = await axios.get(`${API_URL}/notifications/admin?${params.toString()}`, {
          headers: { Authorization: `Bearer ${accessToken}` }
        });

        if (res.data?.success && res.data.data) {
          const fetched = res.data.data.notifications || [];
          setNotifications(fetched);
          setUnreadCount(res.data.data.unreadCount || 0);
          if (res.data.data.categoryCounts) {
            setCategoryCounts(res.data.data.categoryCounts);
          }
          if (res.data.data.appId) {
            setPushConfig({
              appId: res.data.data.appId,
              safariWebId: res.data.data.safariWebId || ''
            });
          }

          if (!initialLoadedRef.current) {
            fetched.forEach((n) => seenIdsRef.current.add(String(n._id || n.id)));
            initialLoadedRef.current = true;
          } else {
            // Catch any new unread notifications delivered while SSE was reconnecting
            const brandNew = fetched.filter(
              (n) => !n.isRead && !seenIdsRef.current.has(String(n._id || n.id))
            );
            if (brandNew.length > 0) {
              triggerLiveAlertForNotification(brandNew[0]);
              brandNew.slice(1).forEach((n) => seenIdsRef.current.add(String(n._id || n.id)));
            }
          }
        }
      } catch (_) {
        // Quiet fallback
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [accessToken, activeCategory, triggerLiveAlertForNotification]
  );

  // Sync OneSignal in background once permission is granted
  useEffect(() => {
    if (user && permission === 'granted' && pushConfig.appId) {
      syncAdminOneSignal(user, pushConfig).catch(() => {});
    }
  }, [user, permission, pushConfig]);

  // Initial load + category reload + periodic fallback polling
  useEffect(() => {
    if (!accessToken) return undefined;
    fetchNotifications({ silent: false, category: activeCategory });

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchNotifications({ silent: true, category: activeCategory });
    }, 30000);

    const onFocus = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        fetchNotifications({ silent: true, category: activeCategory });
      }
    };
    document.addEventListener('visibilitychange', onFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [accessToken, activeCategory, fetchNotifications]);

  // Real-Time Server-Sent Events (SSE) push stream (<100ms instant arrival)
  useEffect(() => {
    if (!accessToken || typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return undefined;
    }

    let es = null;
    let reconnectTimer = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      try {
        const streamUrl = `${API_URL}/notifications/admin/stream?token=${encodeURIComponent(accessToken)}`;
        es = new EventSource(streamUrl);

        es.addEventListener('connected', () => {
          setStreamConnected(true);
        });

        es.addEventListener('admin_notification', (event) => {
          try {
            const incoming = JSON.parse(event.data);
            if (!incoming) return;

            const cat = incoming.metadata?.category || 'request';
            setUnreadCount((prev) => prev + 1);
            setCategoryCounts((prev) => ({
              ...prev,
              all: (prev.all || 0) + 1,
              ...(Object.prototype.hasOwnProperty.call(prev, cat) ? { [cat]: (prev[cat] || 0) + 1 } : {})
            }));
            setNotifications((prev) => {
              const incomingId = String(incoming._id || incoming.id || '');
              const deduped = prev.filter((n) => String(n._id || n.id || '') !== incomingId);
              return [incoming, ...deduped].slice(0, 30);
            });

            triggerLiveAlertForNotification(incoming);
          } catch (_) {}
        });

        es.onerror = () => {
          setStreamConnected(false);
          if (es) {
            es.close();
            es = null;
          }
          if (!closed) {
            reconnectTimer = setTimeout(connect, 5000);
          }
        };
      } catch (_) {
        setStreamConnected(false);
      }
    };

    connect();

    return () => {
      closed = true;
      setStreamConnected(false);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (es) es.close();
    };
  }, [accessToken, triggerLiveAlertForNotification]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleEnablePush = async () => {
    setEnablingPush(true);
    try {
      const result = await enableAdminPushNotifications(user, pushConfig);
      if (result.status) setPermission(result.status);
      if (result.success) {
        showSweetAlert(
          'Push Notifications Active! You will now receive instant desktop alerts whenever new reports, claims, or requests arrive.',
          'success',
          'Admin Push Enabled'
        );
      } else {
        showSweetError(result.message || 'Could not enable push notifications.', 'Push Permission');
      }
    } catch (err) {
      showSweetError(err.message || 'Failed to enable push notifications.');
    } finally {
      setEnablingPush(false);
    }
  };

  const handleSendTestPush = async () => {
    if (!accessToken) return;
    setSendingTest(true);
    try {
      await axios.post(
        `${API_URL}/notifications/admin/test-push`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      fetchNotifications({ silent: true, category: activeCategory });
    } catch (err) {
      showSweetError(err.response?.data?.message || 'Could not dispatch test push notification.');
    } finally {
      setSendingTest(false);
    }
  };

  const handleOpenNotification = async (item) => {
    const id = item?._id || item?.id;
    const cat = item?.metadata?.category || 'request';
    if (id && !item.isRead && accessToken) {
      try {
        await axios.patch(
          `${API_URL}/notifications/${id}/read`,
          {},
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        setNotifications((prev) =>
          prev.map((n) => (String(n._id || n.id) === String(id) ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
        setCategoryCounts((prev) => ({
          ...prev,
          all: Math.max(0, (prev.all || 0) - 1),
          ...(Object.prototype.hasOwnProperty.call(prev, cat)
            ? { [cat]: Math.max(0, (prev[cat] || 0) - 1) }
            : {})
        }));
      } catch (_) {}
    }

    const targetUrl = item?.metadata?.url || item?.metadata?.href || '/';
    setIsOpen(false);
    setLiveToast(null);
    router.push(targetUrl);
  };

  const handleMarkAllRead = async () => {
    if (!accessToken || unreadCount === 0) return;
    try {
      await axios.patch(
        `${API_URL}/notifications/read-all`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      setCategoryCounts({ all: 0, report: 0, approval: 0, request: 0, support: 0 });
    } catch (_) {}
  };

  const handleDeleteOne = async (e, item) => {
    e.stopPropagation();
    const id = item?._id || item?.id;
    if (!id || !accessToken) return;
    const cat = item?.metadata?.category || 'request';
    try {
      await axios.delete(`${API_URL}/notifications/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      setNotifications((prev) => prev.filter((n) => String(n._id || n.id) !== String(id)));
      if (!item.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
        setCategoryCounts((prev) => ({
          ...prev,
          all: Math.max(0, (prev.all || 0) - 1),
          ...(Object.prototype.hasOwnProperty.call(prev, cat)
            ? { [cat]: Math.max(0, (prev[cat] || 0) - 1) }
            : {})
        }));
      }
    } catch (_) {}
  };

  const handleClearAll = async () => {
    if (!accessToken || notifications.length === 0) return;
    try {
      await axios.delete(`${API_URL}/notifications/clear-all`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      setNotifications([]);
      setUnreadCount(0);
      setCategoryCounts({ all: 0, report: 0, approval: 0, request: 0, support: 0 });
      seenIdsRef.current.clear();
    } catch (_) {}
  };

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        {/* Header Trigger Button */}
        <button
          type="button"
          onClick={() => {
            const next = !isOpen;
            setIsOpen(next);
            if (next) fetchNotifications({ silent: false, category: activeCategory });
          }}
          className="relative inline-flex items-center justify-center h-9 w-9 rounded-xl border border-border bg-card hover:bg-secondary text-foreground transition-all cursor-pointer shadow-2xs"
          title="Admin Push Notifications & Live Alerts"
          aria-label="Admin Push Notifications"
        >
          {unreadCount > 0 ? (
            <BellRing className="h-4.5 w-4.5 text-primary" />
          ) : (
            <Bell className="h-4.5 w-4.5 text-muted-foreground" />
          )}

          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm ring-2 ring-card">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}

          {/* Subtle green live-stream indicator dot at bottom-right */}
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-card ${
              streamConnected ? 'bg-emerald-500' : 'bg-amber-400'
            }`}
            title={streamConnected ? 'Real-time alert stream connected' : 'Connecting real-time stream...'}
          />
        </button>

        {/* Dropdown Panel */}
        {isOpen && (
          <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-11 z-[100] w-[calc(100vw-24px)] sm:w-[430px] rounded-2xl border border-border bg-white dark:bg-zinc-950 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            {/* Top Header */}
            <div className="px-4 py-3.5 border-b border-border bg-muted/30 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-8 w-8 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <BellRing className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-xs font-extrabold text-foreground truncate">
                      Admin Alert Center
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full border ${
                        streamConnected
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                          : 'bg-amber-500/10 text-amber-600 border-amber-500/25'
                      }`}
                    >
                      <Radio className="h-2.5 w-2.5" />
                      {streamConnected ? 'Live' : 'Sync'}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Instant alerts for reports, claims &amp; requests
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleSound}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
                  title={soundEnabled ? 'Mute alert chime' : 'Unmute alert chime'}
                >
                  {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-secondary transition-colors cursor-pointer"
                    title="Mark all as read"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-secondary transition-colors cursor-pointer"
                    title="Clear all notifications"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer"
                  title="Close"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Push Permission Status Banner */}
            <div className="px-4 py-2.5 border-b border-border bg-secondary/40 flex items-center justify-between gap-2">
              {permission === 'granted' ? (
                <>
                  <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Desktop Push Notifications Active</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSendTestPush}
                    disabled={sendingTest}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-card hover:bg-secondary px-2.5 py-1 text-[10px] font-bold text-foreground transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {sendingTest ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                    <span>Test Push</span>
                  </button>
                </>
              ) : permission === 'denied' ? (
                <div className="flex items-center gap-2 text-[11px] text-red-600 dark:text-red-400 font-semibold">
                  <BellOff className="h-3.5 w-3.5 shrink-0" />
                  <span>Browser blocked push alerts — allow in site settings to get OS popups.</span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-[11px] text-foreground font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    <span>Enable desktop push popups for instant alerts</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleEnablePush}
                    disabled={enablingPush}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-1.5 text-[11px] font-extrabold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {enablingPush ? <Loader2 className="h-3 w-3 animate-spin" /> : <BellRing className="h-3 w-3" />}
                    <span>Enable Push</span>
                  </button>
                </>
              )}
            </div>

            {/* Category Tabs */}
            <div className="px-3 py-2 border-b border-border flex items-center gap-1 overflow-x-auto bg-card">
              {CATEGORY_TABS.map((tab) => {
                const count = categoryCounts[tab.id] || 0;
                const active = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {count > 0 && (
                      <span
                        className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded-full ${
                          active
                            ? 'bg-primary-foreground/20 text-primary-foreground'
                            : 'bg-red-500/15 text-red-600 dark:text-red-400'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Notifications List */}
            <div className="flex-1 overflow-y-auto divide-y divide-border/70">
              {loading && notifications.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-muted-foreground gap-2">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <p className="text-xs font-medium">Loading alerts...</p>
                </div>
              ) : notifications.length === 0 ? (
                <div className="py-12 px-6 text-center space-y-2">
                  <div className="h-11 w-11 rounded-2xl bg-secondary text-muted-foreground mx-auto flex items-center justify-center">
                    <Bell className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-bold text-foreground">All caught up!</p>
                  <p className="text-[11px] text-muted-foreground">
                    New event reports, venue reports, claims, pass requests, and support messages will appear here in real time.
                  </p>
                </div>
              ) : (
                notifications.map((item) => {
                  const cat = item.metadata?.category || 'request';
                  const priority = item.metadata?.priority || 'normal';
                  const meta = getCategoryMeta(cat, priority);
                  const IconComp = meta.icon;

                  return (
                    <div
                      key={item._id || item.id}
                      onClick={() => handleOpenNotification(item)}
                      className={`group px-4 py-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                        item.isRead
                          ? 'bg-card hover:bg-secondary/40 opacity-80'
                          : 'bg-primary/[0.04] hover:bg-primary/[0.08]'
                      }`}
                    >
                      <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.iconBg}`}>
                        <IconComp className="h-4 w-4" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-xs leading-snug ${item.isRead ? 'font-semibold text-foreground' : 'font-extrabold text-foreground'}`}>
                            {item.title}
                          </p>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteOne(e, item)}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded text-muted-foreground hover:text-destructive transition-all shrink-0 cursor-pointer"
                            title="Delete notification"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>

                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                          {item.message}
                        </p>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${meta.pill}`}>
                              {meta.label}
                            </span>
                            {priority === 'urgent' && !item.isRead && (
                              <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-red-600 text-white">
                                Urgent
                              </span>
                            )}
                            <span className="text-[10px] text-muted-foreground">
                              {formatRelativeTime(item.createdAt)}
                            </span>
                          </div>

                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-primary opacity-80 group-hover:opacity-100">
                            Take Action <ArrowRight className="h-3 w-3" />
                          </span>
                        </div>
                      </div>

                      {!item.isRead && (
                        <span className="h-2 w-2 rounded-full bg-primary shrink-0 mt-2" />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live Incoming Request/Report Floating Action Toast (portaled to body so header backdrop-blur never clips it) */}
      {liveToast &&
        !isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed top-20 right-5 z-[9999] max-w-sm w-[calc(100vw-32px)] rounded-2xl border border-primary/40 bg-white dark:bg-zinc-950 shadow-2xl p-4 animate-in fade-in slide-in-from-top-3 duration-200">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <BellRing className="h-4.5 w-4.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-extrabold text-foreground leading-snug">
                    {liveToast.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => setLiveToast(null)}
                    className="text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2">
                  {liveToast.message}
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(liveToast)}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <span>Take Immediate Action</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiveToast(null)}
                    className="text-[11px] font-semibold text-muted-foreground hover:text-foreground px-2 py-1 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
