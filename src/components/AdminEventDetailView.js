'use client';

/**
 * @file AdminEventDetailView.js
 * @description Comprehensive Event Review & Edit page used by both
 * Events Management (`/events/[id]`) and Events Approval (`/moderation/events/[id]`).
 * Displays every event detail for thorough review and provides full inline editing
 * with real-time WordPress synchronization, plus Approve/Reject/Delete actions.
 */

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext.js';
import { showSweetConfirm } from '@/utils/sweetalert.js';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Globe,
  Mail,
  Phone,
  Building2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  Edit3,
  Save,
  X,
  Check,
  Trash2,
  ExternalLink,
  FileText,
  Ticket,
  Tag,
  Image as ImageIcon,
  Video,
  Award,
  HelpCircle,
  Users,
  Radio,
  Search,
  UploadCloud,
  Loader2,
  Plus,
  Share2,
  Layers,
  Eye,
  EyeOff,
  Lock
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const CATEGORIES_LIST = [
  'Technology & AI',
  'Industrial Manufacturing',
  'Healthcare & Pharma',
  'Renewable Energy & ESG',
  'Agriculture & Food Tech',
  'Consumer Goods & Retail',
  'Automotive & Transport',
  'Real Estate, Building & Construction',
  'Services, Finance & Education'
];

const POPULAR_CURRENCIES = [
  { code: 'INR', label: 'INR (₹) - Indian Rupee' },
  { code: 'USD', label: 'USD ($) - US Dollar' },
  { code: 'EUR', label: 'EUR (€) - Euro' },
  { code: 'GBP', label: 'GBP (£) - British Pound' },
  { code: 'AED', label: 'AED - UAE Dirham' },
  { code: 'SAR', label: 'SAR - Saudi Riyal' },
  { code: 'SGD', label: 'SGD (S$) - Singapore Dollar' },
  { code: 'AUD', label: 'AUD (A$) - Australian Dollar' },
  { code: 'CAD', label: 'CAD (CA$) - Canadian Dollar' },
  { code: 'JPY', label: 'JPY (¥) - Japanese Yen' }
];

function formatDate(raw) {
  if (!raw) return 'Not set';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Not set';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function toInputDate(raw) {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function buildEditForm(ev) {
  return {
    title: ev.title || '',
    slug: ev.slug || '',
    status: ev.status || 'draft',
    industry: ev.industry || '',
    categoriesText: Array.isArray(ev.categories) ? ev.categories.join(', ') : '',
    primaryCategory: Array.isArray(ev.categories) && ev.categories[0] ? ev.categories[0] : '',
    tagsText: Array.isArray(ev.tags) ? ev.tags.join(', ') : '',
    eventType: ev.eventType || 'physical',
    excerpt: ev.excerpt || '',
    description: ev.description || '',
    startDate: toInputDate(ev.startDate),
    endDate: toInputDate(ev.endDate),
    timings: ev.timings || '',
    venue: ev.venue || '',
    address: ev.address || '',
    city: ev.city || '',
    state: ev.state || '',
    country: ev.country || 'India',
    lat: ev.lat ?? '',
    lng: ev.lng ?? '',
    orgName: ev.orgName || ev.organizer?.name || '',
    orgEmail: ev.orgEmail || ev.organizer?.contact?.email || ev.organizer?.email || '',
    orgPhone: ev.orgPhone || ev.organizer?.contact?.phone || '',
    orgWebsite: ev.orgWebsite || ev.organizer?.website || '',
    orgLogo: ev.orgLogo || ev.organizer?.logo || '',
    orgDesc: ev.orgDesc || '',
    showOrganizerDetails: Boolean(ev.showOrganizerDetails),
    ticketingMode: ev.ticketingMode || (ev.isFreeEvent === false ? 'paid' : 'free'),
    isFreeEvent: ev.isFreeEvent !== false,
    paidTicketPrice: ev.paidTicketPrice ?? 0,
    currency: ev.currency || 'INR',
    freePassQuota: ev.freePassQuota ?? 0,
    freePassUntil: toInputDate(ev.freePassUntil),
    banner: ev.banner || '',
    bannerAlt: ev.bannerAlt || '',
    brochurePdf: ev.brochurePdf || '',
    promoVideoUrl: ev.promoVideoUrl || '',
    gallery: Array.isArray(ev.gallery) ? ev.gallery.filter(Boolean) : [],
    socials: {
      facebook: ev.socials?.facebook || '',
      linkedin: ev.socials?.linkedin || '',
      instagram: ev.socials?.instagram || '',
      twitter: ev.socials?.twitter || '',
      youtube: ev.socials?.youtube || ''
    },
    schedules: Array.isArray(ev.schedules) ? ev.schedules : [],
    sponsorsList: Array.isArray(ev.sponsorsList) ? ev.sponsorsList : [],
    faqsList: Array.isArray(ev.faqsList) ? ev.faqsList : [],
    seo: {
      metaTitle: ev.seo?.metaTitle || '',
      metaDescription: ev.seo?.metaDescription || '',
      focusKeyword: ev.seo?.focusKeyword || '',
      canonicalUrl: ev.seo?.canonicalUrl || '',
      keywordsText: Array.isArray(ev.seo?.keywords) ? ev.seo.keywords.join(', ') : ''
    },
    livestream: {
      enabled: Boolean(ev.livestream?.enabled),
      provider: ev.livestream?.provider || 'youtube',
      streamUrl: ev.livestream?.streamUrl || '',
      status: ev.livestream?.status || 'upcoming'
    },
    virtualSettings: {
      enableVirtualBooths: Boolean(ev.virtualSettings?.enableVirtualBooths),
      enableLiveChat: Boolean(ev.virtualSettings?.enableLiveChat),
      allowVirtualRegistration: Boolean(ev.virtualSettings?.allowVirtualRegistration),
      recordedSessionsUrl: ev.virtualSettings?.recordedSessionsUrl || ''
    }
  };
}

export default function AdminEventDetailView({ eventId, source = 'events' }) {
  const router = useRouter();
  const { accessToken, loading: authLoading } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [editTab, setEditTab] = useState('basic');
  const [form, setForm] = useState(null);

  // Add-item drafts inside Edit Mode
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [newSchedule, setNewSchedule] = useState({ name: '', date: '' });
  const [newSponsor, setNewSponsor] = useState({ name: '', tier: 'Our Sponsors', link: '', logo: '' });
  const [newFaq, setNewFaq] = useState({ question: '', answer: '' });

  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [syncingWp, setSyncingWp] = useState(false);
  const [togglingOrgVisibility, setTogglingOrgVisibility] = useState(false);
  const [toast, setToast] = useState(null);

  // Rejection modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const backHref = source === 'moderation' ? '/moderation' : '/events';
  const backLabel = source === 'moderation' ? 'Approval System' : 'Events Management';

  const fetchEvent = useCallback(async () => {
    if (!accessToken || !eventId) return;
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/admin/events/${eventId}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (res.data?.success && res.data.data) {
        setEvent(res.data.data);
        setForm(buildEditForm(res.data.data));
      } else {
        setEvent(null);
      }
    } catch (err) {
      console.error('[AdminEventDetailView] Failed to fetch event:', err);
      setToast({ type: 'error', message: err.response?.data?.error || 'Failed to load event details.' });
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [accessToken, eventId]);

  useEffect(() => {
    if (authLoading) return;
    if (!accessToken) {
      setLoading(false);
      return;
    }
    fetchEvent();
  }, [authLoading, accessToken, fetchEvent]);

  useEffect(() => {
    if (typeof window === 'undefined' || !event || isEditing) return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('edit') === '1') {
      setForm(buildEditForm(event));
      setIsEditing(true);
    }
  }, [event, isEditing]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const handleStartEdit = () => {
    if (!event) return;
    setForm(buildEditForm(event));
    setEditTab('basic');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (event) setForm(buildEditForm(event));
    setIsEditing(false);
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!form || !event?._id) return;
    if (!form.title.trim()) {
      setToast({ type: 'error', message: 'Event title is required.' });
      return;
    }

    setSaving(true);
    try {
      const parsedCategories = form.categoriesText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      const categories =
        parsedCategories.length > 0
          ? parsedCategories
          : form.primaryCategory
            ? [form.primaryCategory]
            : [];

      const tags = form.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const seoKeywords = (form.seo.keywordsText || '')
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

      const finalSponsors = [...(form.sponsorsList || [])];
      if (newSponsor.name.trim()) {
        finalSponsors.push({ ...newSponsor, name: newSponsor.name.trim(), tier: newSponsor.tier.trim() || 'Our Sponsors' });
        setNewSponsor({ name: '', tier: 'Our Sponsors', link: '', logo: '' });
      }

      const finalSchedules = [...(form.schedules || [])];
      if (newSchedule.name.trim()) {
        finalSchedules.push({ name: newSchedule.name.trim(), date: newSchedule.date.trim() });
        setNewSchedule({ name: '', date: '' });
      }

      const finalFaqs = [...(form.faqsList || [])];
      if (newFaq.question.trim() && newFaq.answer.trim()) {
        finalFaqs.push({ question: newFaq.question.trim(), answer: newFaq.answer.trim() });
        setNewFaq({ question: '', answer: '' });
      }

      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim(),
        status: form.status,
        industry: form.industry.trim(),
        categories,
        tags,
        eventType: form.eventType,
        excerpt: form.excerpt.trim(),
        description: form.description,
        startDate: form.startDate ? new Date(form.startDate).toISOString() : undefined,
        endDate: form.endDate ? new Date(form.endDate).toISOString() : undefined,
        timings: form.timings.trim(),
        venue: form.venue.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        country: form.country.trim(),
        lat: form.lat === '' || form.lat === null ? null : Number(form.lat),
        lng: form.lng === '' || form.lng === null ? null : Number(form.lng),
        orgName: form.orgName.trim(),
        orgEmail: form.orgEmail.trim(),
        orgPhone: form.orgPhone.trim(),
        orgWebsite: form.orgWebsite.trim(),
        orgLogo: form.orgLogo.trim(),
        orgDesc: form.orgDesc.trim(),
        showOrganizerDetails: Boolean(form.showOrganizerDetails),
        ticketingMode: form.ticketingMode,
        isFreeEvent: form.ticketingMode === 'free',
        paidTicketPrice: Number(form.paidTicketPrice) || 0,
        currency: form.currency || 'INR',
        freePassQuota: Number(form.freePassQuota) || 0,
        freePassUntil: form.freePassUntil ? new Date(form.freePassUntil).toISOString() : null,
        banner: form.banner.trim(),
        bannerAlt: form.bannerAlt.trim(),
        brochurePdf: form.brochurePdf.trim(),
        promoVideoUrl: form.promoVideoUrl.trim(),
        gallery: form.gallery,
        socials: form.socials,
        schedules: finalSchedules,
        sponsorsList: finalSponsors,
        faqsList: finalFaqs,
        seo: {
          metaTitle: form.seo.metaTitle.trim(),
          metaDescription: form.seo.metaDescription.trim(),
          focusKeyword: form.seo.focusKeyword.trim(),
          canonicalUrl: form.seo.canonicalUrl.trim(),
          keywords: seoKeywords
        },
        livestream: form.livestream,
        virtualSettings: form.virtualSettings
      };

      const res = await axios.put(`${API_URL}/admin/events/${event._id}`, payload, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });

      if (res.data?.success) {
        const updated = res.data.event || { ...event, ...payload };
        setEvent(updated);
        setForm(buildEditForm(updated));
        setIsEditing(false);
        setToast({
          type: 'success',
          message: res.data.wpSynced
            ? `Event "${updated.title}" saved and synced to WordPress (#${res.data.wpPostId || updated.wpPostId}).`
            : `Event "${updated.title}" saved successfully.`
        });
      }
    } catch (err) {
      console.error('[AdminEventDetailView] Save failed:', err);
      setToast({
        type: 'error',
        message: err.response?.data?.error || err.response?.data?.message || 'Failed to save event changes.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleModerateStatus = async (action, reasonValue = '') => {
    if (!event?._id) return;
    if (action === 'reject' && !reasonValue.trim()) {
      setRejectionReason('');
      setRejectModalOpen(true);
      return;
    }

    if (action === 'approve') {
      const confirmed = await showSweetConfirm({
        title: 'Approve & Publish Event?',
        text: `Approve "${event.title}" and publish it live to VisitExpo?`,
        confirmButtonText: 'Approve & Publish',
        cancelButtonText: 'Cancel'
      });
      if (!confirmed) return;
    }

    setActionLoading(true);
    try {
      const res = await axios.put(
        `${API_URL}/admin/events/${event._id}/status`,
        { action, ...(action === 'reject' ? { rejectionReason: reasonValue.trim() } : {}) },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data?.success) {
        setRejectModalOpen(false);
        setToast({
          type: 'success',
          message: action === 'approve'
            ? `Event "${event.title}" approved and published live!`
            : `Event "${event.title}" rejected.`
        });
        await fetchEvent();
      }
    } catch (err) {
      console.error('[AdminEventDetailView] Moderation failed:', err);
      setToast({
        type: 'error',
        message: err.response?.data?.error || 'Failed to update event approval status.'
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleForceSyncWp = async () => {
    if (!event?._id) return;
    setSyncingWp(true);
    try {
      const res = await axios.post(
        `${API_URL}/admin/events/${event._id}/sync-wp`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data?.success) {
        setEvent((prev) =>
          prev ? { ...prev, wpPostId: res.data.wpPostId, wpUrl: res.data.wpUrl } : prev
        );
        setToast({
          type: 'success',
          message: `Synchronized "${event.title}" to WordPress (Post #${res.data.wpPostId}).`
        });
      }
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.error || 'WordPress sync failed.'
      });
    } finally {
      setSyncingWp(false);
    }
  };

  const handleToggleOrganizerVisibility = async () => {
    if (!event?._id) return;
    const nextPublic = !Boolean(event.showOrganizerDetails);
    setTogglingOrgVisibility(true);
    try {
      const res = await axios.put(
        `${API_URL}/admin/events/${event._id}/organizer-visibility`,
        { showOrganizerDetails: nextPublic },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data?.success) {
        const updatedVisible = Boolean(res.data.showOrganizerDetails);
        setEvent((prev) => (prev ? { ...prev, showOrganizerDetails: updatedVisible } : prev));
        setForm((prev) => (prev ? { ...prev, showOrganizerDetails: updatedVisible } : prev));
        setToast({
          type: 'success',
          message:
            res.data.message ||
            (updatedVisible
              ? 'Organiser details are now public on the event page.'
              : 'Organiser details are now hidden from the public event page.')
        });
      }
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.error || 'Failed to update organiser visibility.'
      });
    } finally {
      setTogglingOrgVisibility(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!event?._id) return;
    const confirmed = await showSweetConfirm({
      title: 'Delete Event Permanently?',
      text: `Are you sure you want to permanently delete "${event.title}"? This cannot be undone.`,
      confirmButtonText: 'Delete Event',
      cancelButtonText: 'Cancel',
      isDanger: true
    });
    if (!confirmed) return;

    setActionLoading(true);
    try {
      const res = await axios.delete(`${API_URL}/admin/events/${event._id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        data: { title: event.title, slug: event.slug, wpPostId: event.wpPostId }
      });
      if (res.data?.success) {
        router.push(backHref);
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.error || 'Failed to delete event.' });
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-xs text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="font-semibold text-foreground">Loading full event inspection details...</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-border bg-card p-10 text-center space-y-4">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
        <h2 className="text-lg font-bold text-foreground">Event Not Found</h2>
        <p className="text-xs text-muted-foreground">
          This event record could not be found or may have been permanently deleted.
        </p>
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to {backLabel}
        </Link>
      </div>
    );
  }

  const orgDisplayName = event.orgName || event.organizer?.name || 'VisitExpo Organiser';
  const orgDisplayEmail =
    event.orgEmail || event.organizer?.contact?.email || event.organizer?.email || 'Not provided';
  const orgDisplayPhone = event.orgPhone || event.organizer?.contact?.phone || 'Not provided';
  const orgDisplayWebsite = event.orgWebsite || event.organizer?.website || '';
  const orgDisplayLogo = event.orgLogo || event.organizer?.logo || '';
  const liveEventUrl = event.wpUrl || `https://visitexpo.in/event/${event.slug}`;
  const isDraftOrPending = event.status === 'draft' || event.status === 'pending';

  const statusMeta =
    event.status === 'published'
      ? {
          label: 'Published & Live',
          cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
          icon: CheckCircle2
        }
      : event.status === 'cancelled'
        ? {
            label: 'Rejected / Cancelled',
            cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
            icon: XCircle
          }
        : {
            label: 'Under Review (Draft)',
            cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
            icon: Clock
          };
  const StatusIcon = statusMeta.icon;

  const socialsEntries = [
    { key: 'facebook', label: 'Facebook', value: event.socials?.facebook },
    { key: 'linkedin', label: 'LinkedIn', value: event.socials?.linkedin },
    { key: 'instagram', label: 'Instagram', value: event.socials?.instagram },
    { key: 'twitter', label: 'X / Twitter', value: event.socials?.twitter },
    { key: 'youtube', label: 'YouTube', value: event.socials?.youtube }
  ].filter((s) => Boolean(s.value));

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Feedback Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl ${
            toast.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 backdrop-blur-md'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-700 dark:text-rose-300 backdrop-blur-md'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="ml-1 hover:opacity-70">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Breadcrumb & Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 font-semibold hover:text-primary transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </Link>
          <span>/</span>
          <span className="font-bold text-foreground truncate max-w-[260px] sm:max-w-md">
            {event.title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isEditing ? (
            <>
              <button
                type="button"
                onClick={handleStartEdit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 px-4 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-all cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Event Details</span>
              </button>

              {isDraftOrPending ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleModerateStatus('approve')}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>Approve &amp; Publish</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModerateStatus('reject')}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleForceSyncWp}
                    disabled={syncingWp}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card hover:bg-secondary px-3.5 py-2 text-xs font-bold text-foreground transition-all cursor-pointer"
                  >
                    {syncingWp ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    ) : (
                      <UploadCloud className="h-3.5 w-3.5 text-blue-500" />
                    )}
                    <span>Sync WordPress</span>
                  </button>
                  {event.status === 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleModerateStatus('approve')}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Approve &amp; Publish</span>
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={handleDeleteEvent}
                disabled={actionLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 transition-all cursor-pointer"
                title="Delete Event Permanently"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card hover:bg-secondary px-4 py-2 text-xs font-bold text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel Editing</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>{saving ? 'Saving...' : 'Save Changes & Sync WP'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Hero Summary Card */}
      <div className="rounded-3xl border border-border bg-card overflow-hidden shadow-sm">
        {event.banner && !isEditing && (
          <div className="relative h-52 sm:h-64 w-full bg-muted overflow-hidden border-b border-border">
            <img
              src={event.banner}
              alt={event.bannerAlt || event.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-card/90 backdrop-blur-sm ${statusMeta.cls}`}
              >
                <StatusIcon className="h-3.5 w-3.5" />
                {statusMeta.label}
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-black/75 text-white capitalize">
                {event.eventType || 'physical'} Event
              </span>
            </div>
            {event.wpPostId && (
              <a
                href={liveEventUrl}
                target="_blank"
                rel="noreferrer"
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/75 hover:bg-black px-3 py-1 text-xs font-bold text-white transition-colors"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>WP #{event.wpPostId}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}

        <div className="p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(!event.banner || isEditing) && (
              <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold border ${statusMeta.cls}`}>
                <StatusIcon className="h-3.5 w-3.5" />
                {statusMeta.label}
              </span>
            )}
            {Array.isArray(event.categories) &&
              event.categories.map((cat, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary/10 text-primary border border-primary/20"
                >
                  {cat}
                </span>
              ))}
            {event.industry && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-secondary text-foreground border border-border">
                Industry: {event.industry}
              </span>
            )}
            <span className="text-[11px] font-mono text-muted-foreground">/{event.slug}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
            {event.title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <Calendar className="h-4 w-4 text-primary" />
              {event.dateTBA
                ? 'Dates To Be Announced'
                : `${formatDate(event.startDate)} – ${formatDate(event.endDate)}`}
            </span>
            {event.timings && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-primary" />
                {event.timings}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <MapPin className="h-4 w-4 text-primary" />
              {[event.venue, event.city, event.state, event.country].filter(Boolean).join(', ')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-primary" />
              {orgDisplayName}
            </span>
          </div>

          {event.status === 'cancelled' && event.rejectionReason && (
            <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs">
              <p className="font-bold text-rose-600 dark:text-rose-400 mb-1">Rejection Reason</p>
              <p className="whitespace-pre-wrap text-foreground">{event.rejectionReason}</p>
            </div>
          )}

          {event.isPostponed && (
            <div className="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
              <p className="font-bold text-amber-700 dark:text-amber-300">Event Marked Postponed</p>
              {event.postponedReason && (
                <p className="text-foreground mt-0.5">{event.postponedReason}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* EDIT MODE FORM */}
      {/* ===================================================================== */}
      {isEditing && form ? (
        <form onSubmit={handleSave} className="rounded-3xl border border-border bg-card shadow-sm overflow-hidden">
          {/* Edit Section Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-border bg-muted/20 px-5 py-3">
            {[
              { id: 'basic', label: 'Basic & Description', icon: FileText },
              { id: 'dates', label: 'Dates & Venue', icon: MapPin },
              { id: 'organizer', label: 'Organiser', icon: Building2 },
              { id: 'ticketing', label: 'Ticketing', icon: Ticket },
              { id: 'media', label: 'Media & Socials', icon: ImageIcon },
              { id: 'extras', label: 'Schedules, Sponsors & FAQs', icon: Award },
              { id: 'seo', label: 'SEO & Virtual', icon: Search }
            ].map((tab) => {
              const Icon = tab.icon;
              const active = editTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEditTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'bg-background border border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-6 space-y-5">
            {editTab === 'basic' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Event Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      URL Slug
                    </label>
                    <input
                      type="text"
                      value={form.slug}
                      onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-mono text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                    >
                      <option value="published">Published (Live)</option>
                      <option value="draft">Draft / Under Review</option>
                      <option value="cancelled">Cancelled / Rejected</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Primary Category
                    </label>
                    <select
                      value={form.primaryCategory}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((p) => ({
                          ...p,
                          primaryCategory: val,
                          categoriesText: val
                        }));
                      }}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                    >
                      <option value="">Select Category</option>
                      {CATEGORIES_LIST.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Event Format
                    </label>
                    <select
                      value={form.eventType}
                      onChange={(e) => setForm((p) => ({ ...p, eventType: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                    >
                      <option value="physical">Physical (In-Person)</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="virtual">Virtual Only</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      All Categories (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={form.categoriesText}
                      onChange={(e) => setForm((p) => ({ ...p, categoriesText: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Industry Sector
                    </label>
                    <input
                      type="text"
                      value={form.industry}
                      onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Tags (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={form.tagsText}
                      onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                    Short Excerpt / Summary
                  </label>
                  <textarea
                    rows={2}
                    value={form.excerpt}
                    onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                    Full Event Description (HTML or Plain Text)
                  </label>
                  <textarea
                    rows={8}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground leading-relaxed"
                  />
                </div>
              </div>
            )}

            {editTab === 'dates' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={form.startDate}
                      onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={form.endDate}
                      onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Show Timings
                    </label>
                    <input
                      type="text"
                      value={form.timings}
                      onChange={(e) => setForm((p) => ({ ...p, timings: e.target.value }))}
                      placeholder="10:00 AM - 06:00 PM"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Venue Name
                    </label>
                    <input
                      type="text"
                      value={form.venue}
                      onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Full Street Address
                    </label>
                    <input
                      type="text"
                      value={form.address}
                      onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      State / Province
                    </label>
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Country
                    </label>
                    <input
                      type="text"
                      value={form.country}
                      onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Latitude (optional)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={form.lat}
                      onChange={(e) => setForm((p) => ({ ...p, lat: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Longitude (optional)
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={form.lng}
                      onChange={(e) => setForm((p) => ({ ...p, lng: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                </div>
              </div>
            )}

            {editTab === 'organizer' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-muted/20 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      {form.showOrganizerDetails ? (
                        <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-amber-600" />
                      )}
                      Public Visibility on User Event Page
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Organiser details are hidden by default and only visible to Admins unless made public.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, showOrganizerDetails: !p.showOrganizerDetails }))}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors shrink-0 ${
                      form.showOrganizerDetails
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-zinc-900 text-white hover:bg-zinc-800'
                    }`}
                  >
                    {form.showOrganizerDetails ? (
                      <>
                        <Eye className="h-3.5 w-3.5" /> Public (Click to Hide)
                      </>
                    ) : (
                      <>
                        <Globe className="h-3.5 w-3.5" /> Make Public
                      </>
                    )}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Organiser Name
                    </label>
                    <input
                      type="text"
                      value={form.orgName}
                      onChange={(e) => setForm((p) => ({ ...p, orgName: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Organiser Email
                    </label>
                    <input
                      type="email"
                      value={form.orgEmail}
                      onChange={(e) => setForm((p) => ({ ...p, orgEmail: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Organiser Phone
                    </label>
                    <input
                      type="text"
                      value={form.orgPhone}
                      onChange={(e) => setForm((p) => ({ ...p, orgPhone: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Organiser Website
                    </label>
                    <input
                      type="url"
                      value={form.orgWebsite}
                      onChange={(e) => setForm((p) => ({ ...p, orgWebsite: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                    Organiser Logo URL
                  </label>
                  <input
                    type="url"
                    value={form.orgLogo}
                    onChange={(e) => setForm((p) => ({ ...p, orgLogo: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                    Organiser Bio / About
                  </label>
                  <textarea
                    rows={3}
                    value={form.orgDesc}
                    onChange={(e) => setForm((p) => ({ ...p, orgDesc: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                  />
                </div>
              </div>
            )}

            {editTab === 'ticketing' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Ticketing Mode
                    </label>
                    <select
                      value={form.ticketingMode}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          ticketingMode: e.target.value,
                          isFreeEvent: e.target.value === 'free'
                        }))
                      }
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                    >
                      <option value="free">Free Visitor Pass</option>
                      <option value="paid">Paid Ticket Only</option>
                      <option value="free_then_paid">Free Early-Bird Then Paid</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Currency
                    </label>
                    <select
                      value={form.currency}
                      onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                    >
                      {POPULAR_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Paid Ticket Price
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.paidTicketPrice}
                      onChange={(e) => setForm((p) => ({ ...p, paidTicketPrice: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                </div>

                {form.ticketingMode === 'free_then_paid' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                        Free Pass Quota
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={form.freePassQuota}
                        onChange={(e) => setForm((p) => ({ ...p, freePassQuota: e.target.value }))}
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                        Free Pass Valid Until
                      </label>
                      <input
                        type="date"
                        value={form.freePassUntil}
                        onChange={(e) => setForm((p) => ({ ...p, freePassUntil: e.target.value }))}
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {editTab === 'media' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Banner Image URL
                    </label>
                    <input
                      type="url"
                      value={form.banner}
                      onChange={(e) => setForm((p) => ({ ...p, banner: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Banner Alt Text
                    </label>
                    <input
                      type="text"
                      value={form.bannerAlt}
                      onChange={(e) => setForm((p) => ({ ...p, bannerAlt: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Brochure PDF URL
                    </label>
                    <input
                      type="url"
                      value={form.brochurePdf}
                      onChange={(e) => setForm((p) => ({ ...p, brochurePdf: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Promo Video URL
                    </label>
                    <input
                      type="url"
                      value={form.promoVideoUrl}
                      onChange={(e) => setForm((p) => ({ ...p, promoVideoUrl: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                    />
                  </div>
                </div>

                {/* Gallery Editor */}
                <div className="rounded-2xl border border-border p-4 space-y-3">
                  <p className="text-xs font-bold text-foreground">Gallery Images ({form.gallery.length})</p>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={newGalleryUrl}
                      onChange={(e) => setNewGalleryUrl(e.target.value)}
                      placeholder="https://... image URL"
                      className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newGalleryUrl.trim()) return;
                        setForm((p) => ({ ...p, gallery: [...p.gallery, newGalleryUrl.trim()] }));
                        setNewGalleryUrl('');
                      }}
                      className="rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground cursor-pointer"
                    >
                      Add Image
                    </button>
                  </div>
                  {form.gallery.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {form.gallery.map((url, idx) => (
                        <div key={idx} className="relative rounded-xl overflow-hidden border border-border h-24">
                          <img src={url} alt={`Gallery ${idx + 1}`} className="h-full w-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                gallery: p.gallery.filter((_, i) => i !== idx)
                              }))
                            }
                            className="absolute top-1 right-1 rounded-full bg-black/75 p-1 text-white hover:bg-rose-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Social Links */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {['facebook', 'linkedin', 'instagram', 'twitter', 'youtube'].map((platform) => (
                    <div key={platform}>
                      <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                        {platform} URL
                      </label>
                      <input
                        type="url"
                        value={form.socials[platform]}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            socials: { ...p.socials, [platform]: e.target.value }
                          }))
                        }
                        className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {editTab === 'extras' && (
              <div className="space-y-6">
                {/* Schedules */}
                <div className="rounded-2xl border border-border p-4 space-y-3">
                  <p className="text-xs font-bold text-foreground">Event Schedules ({form.schedules.length})</p>
                  {form.schedules.map((sch, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 rounded-xl bg-muted/30 px-3 py-2 text-xs">
                      <span>
                        <strong>{sch.name}</strong> {sch.date ? `• ${sch.date}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            schedules: p.schedules.filter((_, i) => i !== idx)
                          }))
                        }
                        className="text-rose-500 hover:opacity-75"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
                    <input
                      type="text"
                      placeholder="Session / Day title"
                      value={newSchedule.name}
                      onChange={(e) => setNewSchedule((p) => ({ ...p, name: e.target.value }))}
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Date / Time"
                      value={newSchedule.date}
                      onChange={(e) => setNewSchedule((p) => ({ ...p, date: e.target.value }))}
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newSchedule.name.trim()) return;
                        setForm((p) => ({ ...p, schedules: [...p.schedules, { ...newSchedule }] }));
                        setNewSchedule({ name: '', date: '' });
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                </div>

                {/* Sponsors */}
                <div className="rounded-2xl border border-border p-4 space-y-3">
                  <p className="text-xs font-bold text-foreground">Sponsors ({form.sponsorsList.length})</p>
                  {form.sponsorsList.map((sp, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 rounded-xl bg-muted/30 px-3 py-2 text-xs">
                      <span>
                        <strong>{sp.name}</strong> {sp.tier ? `(${sp.tier})` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            sponsorsList: p.sponsorsList.filter((_, i) => i !== idx)
                          }))
                        }
                        className="text-rose-500 hover:opacity-75"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Sponsor name"
                      value={newSponsor.name}
                      onChange={(e) => setNewSponsor((p) => ({ ...p, name: e.target.value }))}
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Tier (e.g. Title Sponsor)"
                      value={newSponsor.tier}
                      onChange={(e) => setNewSponsor((p) => ({ ...p, tier: e.target.value }))}
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    />
                    <input
                      type="url"
                      placeholder="Website URL (optional)"
                      value={newSponsor.link}
                      onChange={(e) => setNewSponsor((p) => ({ ...p, link: e.target.value }))}
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="Logo URL (optional)"
                        value={newSponsor.logo}
                        onChange={(e) => setNewSponsor((p) => ({ ...p, logo: e.target.value }))}
                        className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newSponsor.name.trim()) return;
                          setForm((p) => ({ ...p, sponsorsList: [...p.sponsorsList, { ...newSponsor }] }));
                          setNewSponsor({ name: '', tier: 'Our Sponsors', link: '', logo: '' });
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  </div>
                </div>

                {/* FAQs */}
                <div className="rounded-2xl border border-border p-4 space-y-3">
                  <p className="text-xs font-bold text-foreground">FAQs ({form.faqsList.length})</p>
                  {form.faqsList.map((fq, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 rounded-xl bg-muted/30 px-3 py-2 text-xs">
                      <div>
                        <p className="font-bold text-foreground">{fq.question}</p>
                        <p className="text-muted-foreground">{fq.answer}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            faqsList: p.faqsList.filter((_, i) => i !== idx)
                          }))
                        }
                        className="text-rose-500 hover:opacity-75 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="FAQ Question"
                      value={newFaq.question}
                      onChange={(e) => setNewFaq((p) => ({ ...p, question: e.target.value }))}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="FAQ Answer"
                        value={newFaq.answer}
                        onChange={(e) => setNewFaq((p) => ({ ...p, answer: e.target.value }))}
                        className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newFaq.question.trim() || !newFaq.answer.trim()) return;
                          setForm((p) => ({ ...p, faqsList: [...p.faqsList, { ...newFaq }] }));
                          setNewFaq({ question: '', answer: '' });
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {editTab === 'seo' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      SEO Meta Title
                    </label>
                    <input
                      type="text"
                      value={form.seo.metaTitle}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, seo: { ...p.seo, metaTitle: e.target.value } }))
                      }
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Focus Keyword
                    </label>
                    <input
                      type="text"
                      value={form.seo.focusKeyword}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, seo: { ...p.seo, focusKeyword: e.target.value } }))
                      }
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                    SEO Meta Description
                  </label>
                  <textarea
                    rows={3}
                    value={form.seo.metaDescription}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, seo: { ...p.seo, metaDescription: e.target.value } }))
                    }
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      SEO Keywords (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={form.seo.keywordsText}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, seo: { ...p.seo, keywordsText: e.target.value } }))
                      }
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                      Canonical URL
                    </label>
                    <input
                      type="url"
                      value={form.seo.canonicalUrl}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, seo: { ...p.seo, canonicalUrl: e.target.value } }))
                      }
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Livestream / Virtual Settings */}
                <div className="rounded-2xl border border-border p-4 space-y-3">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-foreground">
                    <input
                      type="checkbox"
                      checked={form.livestream.enabled}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          livestream: { ...p.livestream, enabled: e.target.checked }
                        }))
                      }
                    />
                    Enable Livestream / Virtual Broadcast
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="url"
                      placeholder="Livestream URL"
                      value={form.livestream.streamUrl}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          livestream: { ...p.livestream, streamUrl: e.target.value }
                        }))
                      }
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    />
                    <input
                      type="url"
                      placeholder="Recorded Sessions URL"
                      value={form.virtualSettings.recordedSessionsUrl}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          virtualSettings: {
                            ...p.virtualSettings,
                            recordedSessionsUrl: e.target.value
                          }
                        }))
                      }
                      className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={saving}
                className="rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-xs font-bold text-white shadow-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>{saving ? 'Saving...' : 'Save Changes & Sync WP'}</span>
              </button>
            </div>
          </div>
        </form>
      ) : (
        /* =================================================================== */
        /* FULL REVIEW / INSPECTION VIEW (EVERY EVENT DETAIL) */
        /* =================================================================== */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT 2 COLUMNS: Full Event Content, Schedule, Media, Sponsors, FAQs, SEO */}
          <div className="lg:col-span-2 space-y-6">
            {/* Description & Excerpt */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" /> Event Description &amp; Overview
              </h2>
              {event.excerpt && (
                <div className="rounded-xl bg-primary/5 border border-primary/15 p-3.5 text-xs text-foreground">
                  <span className="text-[10px] font-bold uppercase text-primary block mb-1">
                    Short Summary / Excerpt
                  </span>
                  {event.excerpt}
                </div>
              )}
              <div
                className="rounded-xl border border-border bg-muted/15 p-4 text-xs text-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert whitespace-pre-wrap break-words"
                dangerouslySetInnerHTML={{
                  __html: event.description || '<p>No event description provided.</p>'
                }}
              />
            </div>

            {/* Dates, Timings & Location */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" /> Schedule, Venue &amp; Location Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                    Start Date
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {event.dateTBA ? 'To Be Announced' : formatDate(event.startDate)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                    End Date
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {event.dateTBA ? 'To Be Announced' : formatDate(event.endDate)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                    Daily Timings
                  </span>
                  <p className="font-bold text-foreground mt-0.5">{event.timings || 'Not specified'}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                    Venue Name
                  </span>
                  <p className="font-bold text-foreground mt-0.5">{event.venue || 'Not specified'}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3.5 sm:col-span-2">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                    Full Address &amp; Region
                  </span>
                  <p className="font-bold text-foreground mt-0.5">
                    {[event.address, event.city, event.state, event.country].filter(Boolean).join(', ') ||
                      'Not specified'}
                  </p>
                  {(event.lat != null || event.lng != null) && (
                    <p className="text-[11px] text-muted-foreground mt-1 font-mono">
                      Coordinates: {event.lat ?? '—'}, {event.lng ?? '—'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Media, Gallery, Brochure & Social Links */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" /> Media, Brochure &amp; Social Channels
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                    Brochure PDF
                  </span>
                  {event.brochurePdf ? (
                    <a
                      href={event.brochurePdf}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-primary hover:underline mt-0.5 break-all"
                    >
                      Open Brochure <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : (
                    <p className="text-muted-foreground mt-0.5">Not uploaded</p>
                  )}
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                    Promo Video
                  </span>
                  {event.promoVideoUrl ? (
                    <a
                      href={event.promoVideoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-primary hover:underline mt-0.5 break-all"
                    >
                      <Video className="h-3 w-3 shrink-0" /> Watch Video <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : (
                    <p className="text-muted-foreground mt-0.5">Not provided</p>
                  )}
                </div>
              </div>

              {Array.isArray(event.gallery) && event.gallery.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase text-muted-foreground">
                    Event Gallery ({event.gallery.length} images)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {event.gallery.map((imgUrl, idx) => (
                      <a
                        key={idx}
                        href={imgUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block h-24 rounded-xl overflow-hidden border border-border hover:opacity-90"
                      >
                        <img src={imgUrl} alt={`Gallery ${idx + 1}`} className="h-full w-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {socialsEntries.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                    <Share2 className="h-3 w-3" /> Social Links
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {socialsEntries.map((s) => (
                      <a
                        key={s.key}
                        href={s.value}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/20 hover:bg-muted px-3 py-1.5 text-xs font-bold text-primary"
                      >
                        <span>{s.label}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Schedules, Sponsors, Speakers, Exhibitors & FAQs */}
            {((event.schedules && event.schedules.length > 0) ||
              (event.sponsorsList && event.sponsorsList.length > 0) ||
              (event.faqsList && event.faqsList.length > 0) ||
              (event.speakers && event.speakers.length > 0) ||
              (event.exhibitors && event.exhibitors.length > 0)) && (
              <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
                <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Layers className="h-4 w-4 text-primary" /> Program, Sponsors, Speakers &amp; FAQs
                </h2>

                {event.schedules?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground">
                      Schedules ({event.schedules.length})
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {event.schedules.map((sch, idx) => (
                        <div key={idx} className="rounded-xl border border-border bg-muted/15 p-3 text-xs">
                          <p className="font-bold text-foreground">{sch.name}</p>
                          {sch.date && <p className="text-muted-foreground mt-0.5">{sch.date}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {event.sponsorsList?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <Award className="h-3.5 w-3.5 text-amber-500" /> Sponsors ({event.sponsorsList.length})
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {event.sponsorsList.map((sp, idx) => (
                        <div key={idx} className="flex items-center gap-3 rounded-xl border border-border bg-muted/15 p-3 text-xs">
                          {sp.logo && (
                            <img src={sp.logo} alt={sp.name} className="h-9 w-9 rounded-lg object-contain bg-background border border-border p-1" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-foreground truncate">{sp.name}</p>
                            {sp.tier && <p className="text-[11px] text-primary font-semibold">{sp.tier}</p>}
                          </div>
                          {sp.link && (
                            <a href={sp.link} target="_blank" rel="noreferrer" className="text-primary">
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {event.speakers?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> Speakers ({event.speakers.length})
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {event.speakers.map((spk, idx) => (
                        <div key={idx} className="rounded-xl border border-border bg-muted/15 p-3 text-xs">
                          <p className="font-bold text-foreground">{spk.name}</p>
                          <p className="text-muted-foreground">
                            {[spk.designation, spk.company].filter(Boolean).join(' • ')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {event.exhibitors?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground">
                      Featured Exhibitors ({event.exhibitors.length})
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {event.exhibitors.map((ex, idx) => (
                        <div key={idx} className="rounded-xl border border-border bg-muted/15 p-3 text-xs">
                          <p className="font-bold text-foreground">{ex.name}</p>
                          {ex.boothNumber && (
                            <p className="text-[11px] text-primary font-semibold">Booth: {ex.boothNumber}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {event.faqsList?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <HelpCircle className="h-3.5 w-3.5" /> FAQs ({event.faqsList.length})
                    </p>
                    <div className="space-y-2">
                      {event.faqsList.map((fq, idx) => (
                        <div key={idx} className="rounded-xl border border-border bg-muted/15 p-3 text-xs">
                          <p className="font-bold text-foreground">{fq.question}</p>
                          <p className="text-muted-foreground mt-1">{fq.answer}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SEO & Virtual Settings */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Search className="h-4 w-4 text-primary" /> SEO Metadata &amp; Virtual Config
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-border bg-muted/15 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">Meta Title</span>
                  <p className="font-semibold text-foreground mt-0.5">{event.seo?.metaTitle || 'Default title'}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">Focus Keyword</span>
                  <p className="font-semibold text-foreground mt-0.5">{event.seo?.focusKeyword || 'Not set'}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3 sm:col-span-2">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">Meta Description</span>
                  <p className="text-foreground mt-0.5">{event.seo?.metaDescription || 'Not set'}</p>
                </div>
                {event.livestream?.enabled && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 sm:col-span-2">
                    <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Radio className="h-3 w-3" /> Livestream Enabled ({event.livestream.provider})
                    </span>
                    <p className="text-foreground mt-0.5 break-all">{event.livestream.streamUrl || 'Stream URL not set'}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Organiser Info, Ticketing, Taxonomy, Sync & Moderation */}
          <div className="space-y-6">
            {/* Organiser Card */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" /> Organiser Details
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                    event.showOrganizerDetails
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                  }`}
                >
                  {event.showOrganizerDetails ? (
                    <>
                      <Eye className="h-3 w-3" /> Public
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3" /> Hidden (Admin Only)
                    </>
                  )}
                </span>
              </div>

              <div className="rounded-xl border border-border/80 bg-muted/20 p-3 flex items-center justify-between gap-2.5">
                <p className="text-[11px] text-muted-foreground leading-snug">
                  {event.showOrganizerDetails
                    ? 'Visible publicly on the user event page.'
                    : 'Hidden from public users by default. Only visible to Admin.'}
                </p>
                <button
                  type="button"
                  onClick={handleToggleOrganizerVisibility}
                  disabled={togglingOrgVisibility}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition-colors shrink-0 disabled:opacity-60 ${
                    event.showOrganizerDetails
                      ? 'border border-border bg-background text-foreground hover:bg-muted'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                  }`}
                >
                  {togglingOrgVisibility ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : event.showOrganizerDetails ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Globe className="h-3.5 w-3.5" />
                  )}
                  <span>{event.showOrganizerDetails ? 'Hide Details' : 'Make Public'}</span>
                </button>
              </div>
              <div className="flex items-center gap-3">
                {orgDisplayLogo ? (
                  <img
                    src={orgDisplayLogo}
                    alt={orgDisplayName}
                    className="h-12 w-12 rounded-xl object-contain border border-border bg-background p-1"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-lg">
                    {orgDisplayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{orgDisplayName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {event.isClaimed ? 'Verified Claimed Organiser' : 'Event Submitter'}
                  </p>
                </div>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl border border-border bg-muted/15 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                    <Mail className="h-3 w-3" /> Email
                  </span>
                  <p className="font-semibold text-foreground break-all mt-0.5">{orgDisplayEmail}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                    <Phone className="h-3 w-3" /> Phone
                  </span>
                  <p className="font-semibold text-foreground mt-0.5">{orgDisplayPhone}</p>
                </div>
                {orgDisplayWebsite && (
                  <div className="rounded-xl border border-border bg-muted/15 p-3">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <Globe className="h-3 w-3" /> Website
                    </span>
                    <a
                      href={orgDisplayWebsite}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-primary hover:underline inline-flex items-center gap-1 mt-0.5 break-all"
                    >
                      {orgDisplayWebsite} <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                )}
                {event.orgDesc && (
                  <div className="rounded-xl border border-border bg-muted/15 p-3">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                      About Organiser
                    </span>
                    <p className="text-muted-foreground mt-0.5 leading-relaxed">{event.orgDesc}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Ticketing & Pricing Card */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3 text-xs">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Ticket className="h-4 w-4 text-primary" /> Ticketing &amp; Entry
              </h3>
              <div className="flex items-center justify-between py-1.5 border-b border-border/60">
                <span className="text-muted-foreground">Mode</span>
                <span className="font-bold text-foreground uppercase">
                  {(event.ticketingMode || (event.isFreeEvent === false ? 'paid' : 'free')).replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-border/60">
                <span className="text-muted-foreground">Ticket Price</span>
                <span className="font-bold text-foreground">
                  {event.isFreeEvent !== false && event.ticketingMode === 'free'
                    ? 'Free'
                    : `${event.currency || 'INR'} ${event.paidTicketPrice || 0}`}
                </span>
              </div>
              {event.freePassQuota > 0 && (
                <div className="flex items-center justify-between py-1.5 border-b border-border/60">
                  <span className="text-muted-foreground">Free Pass Quota</span>
                  <span className="font-bold text-foreground">
                    {event.freePassClaimedCount || 0} / {event.freePassQuota}
                  </span>
                </div>
              )}
              {event.freePassUntil && (
                <div className="flex items-center justify-between py-1.5 border-b border-border/60">
                  <span className="text-muted-foreground">Free Until</span>
                  <span className="font-bold text-foreground">{formatDate(event.freePassUntil)}</span>
                </div>
              )}
              <div className="flex items-center justify-between py-1.5">
                <span className="text-muted-foreground">Max Registrations</span>
                <span className="font-bold text-foreground">
                  {event.registrationSettings?.maxLimit?.toLocaleString() || '1,000'}
                </span>
              </div>
            </div>

            {/* Tags & WordPress Sync Metadata */}
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3 text-xs">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Tag className="h-4 w-4 text-primary" /> Tags &amp; Platform Sync
              </h3>
              {Array.isArray(event.tags) && event.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {event.tags.map((t, idx) => (
                    <span
                      key={idx}
                      className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No tags assigned</p>
              )}

              <div className="pt-2 border-t border-border/60 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">WordPress Post ID</span>
                  <span className="font-bold font-mono text-foreground">
                    {event.wpPostId ? `#${event.wpPostId}` : 'Not synced'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Created On</span>
                  <span className="font-semibold text-foreground">{formatDate(event.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Last Updated</span>
                  <span className="font-semibold text-foreground">{formatDate(event.updatedAt)}</span>
                </div>
                {event.wpPostId && (
                  <a
                    href={liveEventUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 py-2 text-xs font-bold text-foreground"
                  >
                    <Globe className="h-3.5 w-3.5 text-blue-500" />
                    <span>Open Live Public Listing</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Event Rejection Reason Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rejectionReason.trim()) return;
              handleModerateStatus('reject', rejectionReason);
            }}
            className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground">Reject Event Submission</h3>
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Provide a clear reason for rejecting <strong>{event.title}</strong>. This reason will be visible to the organiser.
            </p>
            <textarea
              required
              rows={4}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Incomplete venue address, invalid dates, or duplicate listing..."
              className="w-full rounded-xl border border-border bg-background p-3 text-xs text-foreground"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-foreground"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionLoading || !rejectionReason.trim()}
                className="rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
