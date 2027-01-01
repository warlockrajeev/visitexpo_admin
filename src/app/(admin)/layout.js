'use client';

/**
 * @file layout.js
 * @description Super Admin sidebar navigation layout.
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from '../../context/ThemeContext.js';
import { useAuth } from '../../context/AuthContext.js';
import { Loader2 } from 'lucide-react';
import axios from 'axios';
import {
  ShieldAlert,
  Users,
  Building,
  Building2,
  MapPin,
  CreditCard,
  FileText,
  LifeBuoy,
  Mail,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  TrendingUp,
  CheckCircle2,
  ShieldCheck,
  Layers,
  Award,
  Calendar,
  CalendarDays,
  CalendarClock,
  MessageSquare,
  HelpCircle,
  UserPlus,
  Send,
  Flag,
  FileSpreadsheet,
  Mic,
  Activity,
  Search,
  HardDrive
} from 'lucide-react';

import { initSweetAlertInterceptors } from '../../utils/sweetalert.js';
import AdminNotificationBell from '../../components/AdminNotificationBell.js';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function AdminLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [unreadInquiries, setUnreadInquiries] = useState(0);
  const [pendingCounts, setPendingCounts] = useState({
    pendingOrganizers: 0,
    pendingExhibitors: 0,
    pendingClaims: 0,
    pendingEvents: 0,
    pendingPassRequests: 0,
    totalPending: 0
  });
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { user, loading, logout, accessToken, isSuperAdmin, hasPermission } = useAuth();

  useEffect(() => {
    initSweetAlertInterceptors();
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const cached = sessionStorage.getItem('visitexpo_admin_counters_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          // eslint-disable-next-line react-hooks/set-state-in-effect
          if (parsed?.unreadInquiries !== undefined) setUnreadInquiries(parsed.unreadInquiries);
          if (parsed?.pendingCounts) setPendingCounts(parsed.pendingCounts);
        }
      }
    } catch (e) {
      console.warn('Could not read admin counters cache:', e);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    const canReadContacts = isSuperAdmin || hasPermission('contacts.read');
    const fetchCounters = async () => {
      try {
        const [contactRes, summaryRes] = await Promise.all([
          canReadContacts
            ? axios.get(`${API_URL}/contact?status=new&limit=1`, {
                headers: { Authorization: `Bearer ${accessToken}` }
              }).catch(() => null)
            : Promise.resolve(null),
          axios.get(`${API_URL}/admin/pending-summary`, {
            headers: { Authorization: `Bearer ${accessToken}` }
          }).catch(() => null)
        ]);

        let newUnread = unreadInquiries;
        let newSummary = pendingCounts;

        if (contactRes?.data?.stats?.new !== undefined) {
          newUnread = contactRes.data.stats.new;
          setUnreadInquiries(newUnread);
        }
        if (summaryRes?.data?.success && summaryRes.data?.data) {
          newSummary = summaryRes.data.data;
          setPendingCounts(newSummary);
        }

        try {
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('visitexpo_admin_counters_cache', JSON.stringify({
              unreadInquiries: newUnread,
              pendingCounts: newSummary
            }));
          }
        } catch (e) {
          console.warn('Could not cache admin counters:', e);
        }
      } catch (e) {
        // silent
      }
    };
    fetchCounters();
    const handleModerationUpdated = () => {
      fetchCounters();
    };
    window.addEventListener('visitexpo-moderation-updated', handleModerationUpdated);
    return () => {
      window.removeEventListener('visitexpo-moderation-updated', handleModerationUpdated);
    };
  }, [accessToken, pathname]);

  const approvalPendingCount =
    (pendingCounts.pendingExhibitors || 0) +
    (pendingCounts.pendingClaims || 0) +
    (pendingCounts.pendingEvents || 0);

  const navigation = [
    { name: 'Overview', href: '/', icon: ShieldAlert, permission: 'dashboard.view' },
    {
      name: 'Approval System',
      href: '/moderation',
      icon: CheckCircle2,
      badge: approvalPendingCount > 0 ? `${approvalPendingCount} Pending` : null,
      badgeColor: 'bg-amber-500 text-white animate-pulse',
      permission: 'moderation.view'
    },
    {
      name: 'Events Management',
      href: '/events',
      icon: Calendar,
      badge: pendingCounts.pendingEvents > 0 ? `${pendingCounts.pendingEvents} Draft` : null,
      permission: 'events.view'
    },
    {
      name: 'Postponed & Dates',
      href: '/postponed-events',
      icon: CalendarClock,
      badge: pendingCounts.postponedEvents > 0 ? `${pendingCounts.postponedEvents} Active` : null,
      badgeColor: 'bg-amber-500 text-white',
      permission: 'events.view'
    },
    {
      name: 'Expo Reports',
      href: '/reports',
      icon: FileSpreadsheet,
      badge: 'CSV / PDF',
      badgeColor: 'bg-primary text-black font-bold',
      permission: 'events.view'
    },
    {
      name: 'Venues Directory',
      href: '/venues',
      icon: MapPin,
      badge: 'Profiles',
      badgeColor: 'bg-emerald-500 text-white',
      permission: 'venues.read'
    },
    {
      name: 'Venue Reports',
      href: '/venue-reports',
      icon: Flag,
      badge: pendingCounts.pendingVenueReports > 0 ? `${pendingCounts.pendingVenueReports} Open` : null,
      badgeColor: pendingCounts.pendingVenueReports > 0 ? 'bg-red-500 text-white animate-pulse' : undefined,
      permission: 'venues.read'
    },
    {
      name: 'Event Reports',
      href: '/event-reports',
      icon: Flag,
      badge: pendingCounts.pendingEventReports > 0 ? `${pendingCounts.pendingEventReports} Open` : null,
      badgeColor: pendingCounts.pendingEventReports > 0 ? 'bg-red-500 text-white animate-pulse' : undefined,
      permission: 'event_reports.read'
    },
    {
      name: 'Organisers',
      href: '/organizers',
      icon: CalendarDays,
      permission: 'organizers.view'
    },
    {
      name: 'Featured Organisers',
      href: '/featured-organizers',
      icon: Award,
      badge: pendingCounts.pendingFeatured > 0 ? `${pendingCounts.pendingFeatured} Pending` : 'Enterprise',
      badgeColor: pendingCounts.pendingFeatured > 0 ? 'bg-amber-500 text-white animate-pulse' : 'bg-primary text-black font-bold',
      permission: 'organizers.view'
    },
    {
      name: 'Live Chat Organisers',
      href: '/chat-organizers',
      icon: MessageSquare,
      badge: 'Live',
      badgeColor: 'bg-emerald-500 text-white',
      permission: 'chat_organizers.view'
    },
    {
      name: 'Organiser Support Chat',
      href: '/organizer-support',
      icon: MessageSquare,
      permission: 'chat_organizers.view'
    },
    {
      name: 'Exhibitors',
      href: '/exhibitors',
      icon: Building,
      badge: pendingCounts.pendingExhibitors > 0 ? `${pendingCounts.pendingExhibitors} New` : null,
      permission: 'exhibitors.view'
    },
    {
      name: 'Visitors & Pass Requests',
      href: '/visitors',
      icon: Users,
      badge: pendingCounts.pendingPassRequests > 0 ? `${pendingCounts.pendingPassRequests} Requests` : 'Live',
      badgeColor: pendingCounts.pendingPassRequests > 0 ? 'bg-amber-500 text-white animate-pulse' : undefined,
      permission: 'visitors.view'
    },
    { name: 'Event Categories', href: '/categories', icon: Layers, permission: 'categories.view' },
    { name: 'Attendees & Followers', href: '/attendees', icon: Users, permission: 'attendees.view' },
    { name: 'Our Sponsors', href: '/sponsors', icon: Award, permission: 'sponsors.read' },
    { name: 'User Management', href: '/users', icon: Users, permission: 'users.view' },
    { name: 'Activity Monitor', href: '/activity-monitor', icon: Activity, badge: 'Live', badgeColor: 'bg-emerald-500 text-white', permission: 'activity.view' },
    {
      name: 'Rapid Creation',
      href: '/rapid-creation',
      icon: UserPlus,
      badge: 'Dummy Tools',
      badgeColor: 'bg-emerald-500 text-white',
      permission: 'rapid_creation.read'
    },
    {
      name: 'Subadmins & Roles',
      href: '/subadmins',
      icon: ShieldCheck,
      badge: 'RBAC',
      badgeColor: 'bg-indigo-500 text-white',
      permission: 'subadmins.read'
    },
    { name: 'Organizations', href: '/organizations', icon: Building2, permission: 'organizations.view' },
    {
      name: 'Plans Management',
      href: '/plans',
      icon: Layers,
      badge: 'Pricing',
      badgeColor: 'bg-primary text-black font-bold',
      permission: 'plans.read'
    },
    { name: 'Subscriptions', href: '/subscriptions', icon: CreditCard, permission: 'subscriptions.view' },
    {
      name: 'Email Promotions',
      href: '/email-promotions',
      icon: Send,
      badge: 'Growth',
      badgeColor: 'bg-indigo-600 text-white',
      permission: 'subscriptions.view'
    },
    {
      name: 'Banner Spotlight',
      href: '/banner-spotlight',
      icon: Award,
      badge: 'Growth',
      badgeColor: 'bg-amber-500 text-black font-extrabold',
      permission: 'events.view'
    },
    { name: 'Invoices & Sales', href: '/invoices', icon: FileText, permission: 'invoices.view' },
    { name: 'Support Tickets', href: '/tickets', icon: LifeBuoy, permission: 'tickets.read' },
    {
      name: 'Contact Inquiries',
      href: '/contacts',
      icon: Mail,
      badge: unreadInquiries > 0 ? `${unreadInquiries} New` : null,
      permission: 'contacts.read'
    },
    {
      name: 'Booth Requests',
      href: '/booth-requests',
      icon: Building2,
      badge: pendingCounts.pendingBoothRequests > 0 ? `${pendingCounts.pendingBoothRequests} New` : null,
      permission: 'contacts.read'
    },
    {
      name: 'Speaker & VIP Requests',
      href: '/event-requests',
      icon: Mic,
      badge: pendingCounts.pendingEventRequests > 0 ? `${pendingCounts.pendingEventRequests} New` : null,
      permission: 'contacts.read'
    },
    { name: 'Reviews Moderation', href: '/reviews', icon: MessageSquare, badge: 'Live', permission: 'reviews.read' },
    { name: 'FAQ Management', href: '/faqs', icon: HelpCircle, badge: 'CMS', permission: 'faqs.read' },
    { name: 'Database Backups', href: '/backups', icon: HardDrive, badge: 'Drive', badgeColor: 'bg-emerald-500 text-white', permission: 'backups.read' },
    { name: 'CMS & Settings', href: '/settings', icon: Settings, permission: 'settings.read' },
  ];

  const checkNavPermission = (item) => {
    if (isSuperAdmin) return true;
    if (!item || !item.permission) return true;
    return hasPermission(item.permission);
  };

  const visibleNavigation = navigation.filter(checkNavPermission);

  const resolveRoutePermission = (path) => {
    if (isSuperAdmin) return { authorized: true, item: null, requiredLabel: '' };
    if (path.startsWith('/moderation/') || path === '/moderation') {
      const modItem = navigation.find((n) => n.href === '/moderation');
      return {
        authorized: hasPermission('moderation.read'),
        item: modItem,
        requiredLabel: 'moderation.read'
      };
    }
    if (path.startsWith('/events/')) {
      const evItem = navigation.find((n) => n.href === '/events');
      return {
        authorized: hasPermission('events.read') || hasPermission('moderation.read'),
        item: evItem,
        requiredLabel: 'events.read'
      };
    }
    if (path === '/explore-venues' || path.startsWith('/venues/')) {
      const vItem = navigation.find((n) => n.href === '/venues');
      return {
        authorized: hasPermission('venues.read'),
        item: vItem,
        requiredLabel: 'venues.read'
      };
    }
    const matchedItem = navigation
      .filter((item) => path === item.href || (item.href !== '/' && path.startsWith(`${item.href}/`)))
      .sort((a, b) => b.href.length - a.href.length)[0];
    return {
      authorized: Boolean(matchedItem && checkNavPermission(matchedItem)),
      item: matchedItem,
      requiredLabel: matchedItem?.permission || ''
    };
  };

  const routeAccess = resolveRoutePermission(pathname);
  const firstVisibleHref = visibleNavigation[0]?.href || '';

  // If subadmin lands on Overview (/) after login without dashboard.read, redirect to their first permitted module
  useEffect(() => {
    if (!loading && user && !isSuperAdmin && pathname === '/' && !routeAccess.authorized && firstVisibleHref) {
      router.replace(firstVisibleHref);
    }
  }, [loading, user, isSuperAdmin, pathname, routeAccess.authorized, firstVisibleHref, router]);

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }
  const normalizedSidebarSearch = sidebarSearch.trim().toLowerCase();
  const filteredNavigation = normalizedSidebarSearch
    ? visibleNavigation.filter((item) => {
        const nameMatch = item.name.toLowerCase().includes(normalizedSidebarSearch);
        const hrefMatch = item.href.toLowerCase().includes(normalizedSidebarSearch);
        const badgeMatch = item.badge ? String(item.badge).toLowerCase().includes(normalizedSidebarSearch) : false;
        return nameMatch || hrefMatch || badgeMatch;
      })
    : visibleNavigation;

  const getPageTitle = (path) => {
    if (path === '/') return 'System Administration Console';
    if (path === '/moderation') return 'Approval & Moderation Command Center';
    if (path === '/events') return 'Events Management & WordPress Sync';
    if (path === '/postponed-events') return 'Postponed & Rescheduled Events';
    if (path === '/reports') return 'Expo Reports & Multi-Format Data Export';
    if (path === '/venues') return 'Venue Profiles & Gallery Media Manager';
    if (path === '/explore-venues') return 'Landing Page Explore Venues';
    if (path === '/venue-reports') return 'Venue Information Reports';
    if (path === '/event-reports') return 'Event Issue Reports';
    if (path === '/organizers') return 'Organisers & Events Directory';
    if (path === '/chat-organizers') return 'Live Chat Organisers & Inquiries Control';
    if (path === '/organizer-support') return 'Organiser Support Chat';
    if (path === '/exhibitors') return 'Exhibitor Management & Approvals';
    if (path === '/visitors') return 'Visitor Directory & Pass Management';
    if (path === '/categories') return 'Event Categories & Events Directory';
    if (path === '/attendees') return 'Event Attendees & Followers Directory';
    if (path === '/sponsors') return 'Our Sponsors & Exhibitor Partners';
    if (path === '/activity-monitor') return 'Platform User Activity Monitor';
    if (path === '/contacts') return 'Landing Page Contact Inquiries';
    if (path === '/booth-requests') return 'Booth Request Queries';
    if (path === '/event-requests') return 'Speaker, Delegation & Travel Requests';
    if (path === '/reviews') return 'Reviews Moderation & Landing Showcase';
    if (path === '/faqs') return 'FAQ Management & Landing Showcase';
    if (path === '/rapid-creation') return 'Rapid Dummy User Creation & Impersonation';
    if (path === '/subadmins') return 'Subadmins & Role-Based Access Control (RBAC)';
    if (path === '/backups') return 'Database Backups & Google Drive Sync';
    if (path === '/plans') return 'Organiser Plans & Pricing Management';
    if (path === '/subscriptions') return 'Platform Subscriptions & MRR Base';
    const clean = path.replace('/', '').replace(/-/g, ' ');
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  };

  return (
    <div className="fixed inset-0 flex h-dvh w-full overflow-hidden bg-background">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex min-h-0 w-64 shrink-0 flex-col border-r border-border bg-card transition-transform duration-300 md:static md:h-full md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-6 border-b border-border">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="VisitExpo Logo"
              className="h-9 w-9 object-contain"
            />
            <span className="text-xl font-bold tracking-tight text-foreground">
              Visit<span className="text-primary">Admin</span>
            </span>
          </Link>
          <button
            type="button"
            className="md:hidden text-muted-foreground hover:text-foreground"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sidebar Search */}
        <div className="px-3 pt-3 pb-2 border-b border-border/60 shrink-0">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && sidebarSearch) {
                  setSidebarSearch('');
                }
              }}
              placeholder="Search menu..."
              aria-label="Search sidebar menu"
              className="w-full rounded-xl border border-border bg-background/80 py-2 pl-8 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {sidebarSearch && (
              <button
                type="button"
                onClick={() => setSidebarSearch('')}
                aria-label="Clear sidebar search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Links */}
        <nav className="min-h-0 flex-1 space-y-1 px-3 py-3 overflow-y-auto">
          {filteredNavigation.length === 0 ? (
            <div className="px-3 py-6 text-center space-y-2">
              <p className="text-xs font-medium text-muted-foreground">No matching sections</p>
              <button
                type="button"
                onClick={() => setSidebarSearch('')}
                className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
              >
                Clear search
              </button>
            </div>
          ) : (
            filteredNavigation.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <item.icon className="h-4.5 w-4.5 flex-shrink-0" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      item.badgeColor
                        ? item.badgeColor
                        : isActive
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-primary/10 text-primary'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })
          )}
        </nav>

        {/* Footer actions */}
        <div className="p-4 border-t border-border bg-muted/20">
          <button
            onClick={toggleTheme}
            className="flex w-full items-center justify-between rounded-lg px-4 py-2.5 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground mb-3 transition-colors"
          >
            <span className="flex items-center gap-3">
              {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </span>
          </button>

          <div className="flex items-center gap-3 rounded-xl bg-card p-3 border border-border shadow-sm">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-primary font-bold uppercase text-xs">
              {isSuperAdmin ? 'SU' : (user?.name?.slice(0, 2).toUpperCase() || 'SA')}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-xs font-bold truncate text-foreground">{user?.name || 'Administrator'}</p>
              <span className="text-[10px] text-primary font-bold truncate block">
                {isSuperAdmin ? 'Super Administrator' : (user?.adminRole || 'Sub Administrator')}
              </span>
            </div>
            <button
              onClick={logout}
              className="text-muted-foreground hover:text-destructive transition-colors p-1"
              title="Logout"
            >
              <LogOut className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Panel Content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-40 flex h-16 shrink-0 items-center justify-between border-b border-border bg-card/95 backdrop-blur-md px-6">
          <div className="flex items-center gap-4">
            <button
              type="button"
              className="md:hidden text-muted-foreground hover:text-foreground"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-6 w-6" />
            </button>
            <h1 className="text-lg font-bold text-foreground">
              {getPageTitle(pathname)}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <AdminNotificationBell />
            {checkNavPermission(navigation.find((item) => item.href === '/moderation')) && (
              <Link
                href="/moderation"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90 transition-all"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Moderation Queue
              </Link>
            )}
            {/* <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary ring-1 ring-inset ring-primary/20">
              <TrendingUp className="h-3 w-3" /> Live Moderation Active
            </span> */}
          </div>
        </header>

        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-6 bg-muted/10">
          {(() => {
            const currentItem = routeAccess.item;
            const isAuthorized = routeAccess.authorized;

            if (!isAuthorized) {
              return (
                <div className="flex flex-col items-center justify-center min-h-[500px] text-center p-8 bg-card border border-border rounded-3xl max-w-lg mx-auto shadow-sm space-y-4 my-10">
                  <div className="h-16 w-16 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
                    <ShieldAlert className="h-8 w-8" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="text-lg font-bold text-foreground">Access Restricted</h2>
                    <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
                      Your subadmin account does not have permission to access <strong>{currentItem?.name || pathname}</strong>.
                    </p>
                    <p className="text-[11px] text-muted-foreground font-mono bg-muted/40 px-2.5 py-1 rounded-md inline-block">
                      Required Permission: {routeAccess.requiredLabel || currentItem?.permission}
                    </p>
                  </div>
                  {visibleNavigation.length > 0 && (
                    <div className="pt-2">
                      <Link
                        href={visibleNavigation[0]?.href || '/'}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow hover:bg-primary/90 transition-all"
                      >
                        Go to Accessible Module
                      </Link>
                    </div>
                  )}
                </div>
              );
            }

            return children;
          })()}
        </main>
      </div>
    </div>
  );
}
