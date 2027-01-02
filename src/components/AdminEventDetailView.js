'use client';

/**
 * @file AdminEventDetailView.js
 * @description Frontend-Parity Visual Event Review & WYSIWYG Editor for VisitAdmin.
 * Used by both Events Management (`/events/[id]`) and Events Approval (`/moderation/events/[id]`).
 * Renders the exact VisitExpo public Event Details page layout so Admins can edit
 * any field directly in place and toggle Live Frontend Preview before saving & syncing to WordPress.
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext.js';
import { showSweetConfirm } from '@/utils/sweetalert.js';
import SearchableSelect from '@/components/SearchableSelect.js';
import {
  ArrowLeft,
  ArrowRight,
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
  Lock,
  Bookmark,
  Bell,
  Flag,
  Star,
  Store,
  ChevronRight,
  ChevronDown,
  MonitorPlay,
  SlidersHorizontal,
  Copy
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
  'Construction & Infra',
  'Textile & Fashion',
  'Travel & Tourism',
  'Logistics & Cargo',
  'Aerospace & Aviation',
  'Art & Lifestyle',
  'Trade Shows',
  'Trade & Industry',
  'Services, Finance & Education'
];

const POPULAR_CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'INR (₹) - Indian Rupee' },
  { code: 'USD', symbol: '$', label: 'USD ($) - US Dollar' },
  { code: 'EUR', symbol: '€', label: 'EUR (€) - Euro' },
  { code: 'GBP', symbol: '£', label: 'GBP (£) - British Pound' },
  { code: 'AED', symbol: 'AED ', label: 'AED - UAE Dirham' },
  { code: 'SAR', symbol: 'SAR ', label: 'SAR - Saudi Riyal' },
  { code: 'SGD', symbol: 'S$', label: 'SGD (S$) - Singapore Dollar' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$) - Australian Dollar' },
  { code: 'CAD', symbol: 'CA$', label: 'CAD (CA$) - Canadian Dollar' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥) - Japanese Yen' }
];

const SCHEDULE_TIME_OPTIONS = [
  'All Day',
  '09:00 AM - 06:00 PM',
  '10:00 AM - 06:00 PM',
  '10:00 AM - 07:00 PM',
  '07:00 AM',
  '07:30 AM',
  '08:00 AM',
  '08:30 AM',
  '09:00 AM',
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '12:30 PM',
  '01:00 PM',
  '01:30 PM',
  '02:00 PM',
  '02:30 PM',
  '03:00 PM',
  '03:30 PM',
  '04:00 PM',
  '04:30 PM',
  '05:00 PM',
  '05:30 PM',
  '06:00 PM',
  '06:30 PM',
  '07:00 PM',
  '07:30 PM',
  '08:00 PM',
  '08:30 PM',
  '09:00 PM',
  '09:30 PM',
  '10:00 PM'
];

function formatShortDayDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatAdminDateTime(value) {
  if (!value) return 'N/A';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'N/A' : date.toLocaleString();
}

function buildScheduleDateText(draft) {
  if (!draft) return '';
  let dayPart = '';
  if (draft.dayOption === '__custom__') {
    dayPart = formatShortDayDate(draft.customDate);
  } else {
    dayPart = (draft.dayOption || '').trim();
  }
  const timePart = (draft.time || '').trim();
  return [dayPart, timePart].filter(Boolean).join(', ');
}

function getCurrencySymbol(code = 'INR') {
  const match = POPULAR_CURRENCIES.find((c) => c.code === String(code || 'INR').toUpperCase());
  return match ? match.symbol : `${code} `;
}

function formatDateRangeFrontend(startRaw, endRaw, dateTBA = false) {
  if (dateTBA) return 'To Be Announced';
  if (!startRaw) return 'Dates To Be Announced';
  const s = new Date(startRaw);
  if (Number.isNaN(s.getTime())) return 'Dates To Be Announced';
  const sMonth = s.toLocaleDateString('en-US', { month: 'short' });
  const sDay = s.getDate();
  const sYear = s.getFullYear();
  if (!endRaw) return `${sMonth} ${sDay}, ${sYear}`;
  const e = new Date(endRaw);
  if (Number.isNaN(e.getTime()) || s.toDateString() === e.toDateString()) {
    return `${sMonth} ${sDay}, ${sYear}`;
  }
  const eMonth = e.toLocaleDateString('en-US', { month: 'short' });
  const eDay = e.getDate();
  const eYear = e.getFullYear();
  if (sMonth === eMonth && sYear === eYear) {
    return `${sMonth} ${sDay} – ${eDay}, ${sYear}`;
  }
  if (sYear === eYear) {
    return `${sMonth} ${sDay} – ${eMonth} ${eDay}, ${sYear}`;
  }
  return `${sMonth} ${sDay}, ${sYear} – ${eMonth} ${eDay}, ${eYear}`;
}

function formatLongDateRange(startRaw, endRaw, dateTBA = false) {
  if (dateTBA) return 'To Be Announced';
  if (!startRaw) return 'Not set';
  const s = new Date(startRaw);
  if (Number.isNaN(s.getTime())) return 'Not set';
  const sStr = s.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
  if (!endRaw) return sStr;
  const e = new Date(endRaw);
  if (Number.isNaN(e.getTime()) || s.toDateString() === e.toDateString()) return sStr;
  const eStr = e.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
  return `${sStr} – ${eStr}`;
}

function toInputDate(raw) {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function getFileNameFromUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const clean = url.split('?')[0].split('#')[0];
    const parts = clean.split('/').filter(Boolean);
    return decodeURIComponent(parts[parts.length - 1] || '');
  } catch {
    return '';
  }
}

function buildEditForm(ev) {
  const categoriesArr = Array.isArray(ev.categories) ? ev.categories.filter(Boolean) : [];
  return {
    title: ev.title || '',
    slug: ev.slug || '',
    status: ev.status || 'draft',
    industry: ev.industry || '',
    categoriesText: categoriesArr.join(', '),
    primaryCategory: categoriesArr[0] || '',
    tagsText: Array.isArray(ev.tags) ? ev.tags.join(', ') : '',
    eventType: ev.eventType || 'physical',
    excerpt: ev.excerpt || '',
    description: ev.description || '',
    startDate: toInputDate(ev.startDate),
    endDate: toInputDate(ev.endDate),
    dateTBA: Boolean(ev.dateTBA),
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
    orgAlternateEmails: Array.isArray(ev.orgAlternateEmails) ? ev.orgAlternateEmails.filter(Boolean) : [],
    orgAlternatePhones: Array.isArray(ev.orgAlternatePhones) ? ev.orgAlternatePhones.filter(Boolean) : [],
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
    bannerTitle: ev.bannerTitle || '',
    bannerCaption: ev.bannerCaption || '',
    bannerDescription: ev.bannerDescription || '',
    bannerWidth: ev.bannerWidth || null,
    bannerHeight: ev.bannerHeight || null,
    brochurePdf: ev.brochurePdf || '',
    promoVideoUrl: ev.promoVideoUrl || '',
    gallery: Array.isArray(ev.gallery) ? ev.gallery.filter(Boolean) : [],
    galleryMeta: Array.isArray(ev.galleryMeta) ? ev.galleryMeta : [],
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

function getInitialEditFromUrl() {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('edit') === '1';
}

export default function AdminEventDetailView({ eventId, source = 'events' }) {
  const router = useRouter();
  const { accessToken, loading: authLoading, hasPermission } = useAuth();
  const canWriteEvent =
    hasPermission('events.write') || (source === 'moderation' && hasPermission('moderation.write'));
  const canDeleteEvent =
    hasPermission('events.delete') || (source === 'moderation' && hasPermission('moderation.delete'));
  const canModerateEvents = hasPermission('moderation.write') || hasPermission('events.write');

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(() => getInitialEditFromUrl() && canWriteEvent);

  useEffect(() => {
    if (!authLoading && event && getInitialEditFromUrl() && canWriteEvent) {
      setIsEditing(true);
    }
  }, [authLoading, event?._id, canWriteEvent]);
  // When editing: 'visual' = edit directly inside frontend layout, 'preview' = clean 1:1 visitor preview of unsaved edits
  const [editorMode, setEditorMode] = useState('visual');
  const [activeTab, setActiveTab] = useState('about');
  const [descMode, setDescMode] = useState('split'); // 'write' | 'preview' | 'split'
  const [form, setForm] = useState(null);

  // Add-item drafts inside Visual Editor
  const [newSchedule, setNewSchedule] = useState({ name: '', dayOption: '', customDate: '', time: '' });
  const [newSponsor, setNewSponsor] = useState({ name: '', tier: 'Our Sponsors', link: '', logo: '' });
  const [newFaq, setNewFaq] = useState({ question: '', answer: '' });
  const [showMediaInputs, setShowMediaInputs] = useState(false);
  const [selectedMediaTarget, setSelectedMediaTarget] = useState({ type: 'banner', index: 0 });
  const [copiedFileUrl, setCopiedFileUrl] = useState(false);
  const [bannerNaturalDims, setBannerNaturalDims] = useState({ width: null, height: null });

  // Direct file upload refs & states (Cloudinary via POST /api/upload)
  const bannerInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const brochureInputRef = useRef(null);
  const sponsorLogoInputRef = useRef(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingBrochure, setUploadingBrochure] = useState(false);
  const [uploadingSponsorLogo, setUploadingSponsorLogo] = useState(false);

  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [syncingWp, setSyncingWp] = useState(false);
  const [togglingOrgVisibility, setTogglingOrgVisibility] = useState(false);
  const [toast, setToast] = useState(null);

  // Rejection modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Dynamic full categories list (WordPress taxonomies + MongoDB /api/categories + fallback presets)
  const [allCategories, setAllCategories] = useState(CATEGORIES_LIST);
  const [isCustomCategory, setIsCustomCategory] = useState(false);

  useEffect(() => {
    let mounted = true;
    const loadAllCategories = async () => {
      const mergedMap = new Map();
      const addCat = (raw) => {
        const clean = String(raw || '').trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (!mergedMap.has(key)) mergedMap.set(key, clean);
      };

      CATEGORIES_LIST.forEach(addCat);

      const [wpRes, dbRes] = await Promise.allSettled([
        axios.get(`${API_URL}/wordpress/taxonomies`),
        axios.get(`${API_URL}/categories`)
      ]);

      if (wpRes.status === 'fulfilled' && wpRes.value?.data) {
        const wpCats = wpRes.value.data.categories || wpRes.value.data.data?.categories || [];
        if (Array.isArray(wpCats)) {
          wpCats.forEach((c) => addCat(typeof c === 'string' ? c : c?.name || c?.label));
        }
      }

      if (dbRes.status === 'fulfilled' && dbRes.value?.data) {
        const dbCats = dbRes.value.data.data?.categories || dbRes.value.data.categories || [];
        if (Array.isArray(dbCats)) {
          dbCats.forEach((c) => addCat(typeof c === 'string' ? c : c?.name || c?.label));
        }
      }

      if (mounted && mergedMap.size > 0) {
        setAllCategories(Array.from(mergedMap.values()));
      }
    };
    loadAllCategories();
    return () => {
      mounted = false;
    };
  }, []);

  const categoryOptions = useMemo(() => {
    const mergedMap = new Map();
    allCategories.forEach((c) => {
      const clean = String(c || '').trim();
      if (clean && !mergedMap.has(clean.toLowerCase())) mergedMap.set(clean.toLowerCase(), clean);
    });
    const current = String(form?.primaryCategory || '').trim();
    if (current && !mergedMap.has(current.toLowerCase())) {
      mergedMap.set(current.toLowerCase(), current);
    }
    return Array.from(mergedMap.values());
  }, [allCategories, form?.primaryCategory]);

  const backHref = source === 'moderation' ? '/moderation' : '/events';
  const backLabel = source === 'moderation' ? 'Approval System' : 'Events Management';

  useEffect(() => {
    if (authLoading || !accessToken || !eventId) return;
    let active = true;
    axios
      .get(`${API_URL}/admin/events/${eventId}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      })
      .then((res) => {
        if (!active) return;
        if (res.data?.success && res.data.data) {
          setEvent(res.data.data);
          setForm(buildEditForm(res.data.data));
        } else {
          setEvent(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error('[AdminEventDetailView] Failed to fetch event:', err);
        setToast({ type: 'error', message: err.response?.data?.error || 'Failed to load event details.' });
        setEvent(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, accessToken, eventId]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  // Unified live view model: always reflects unsaved edits in real time while editing
  const live = useMemo(() => {
    if (!event) return null;
    if (!form) {
      return {
        ...event,
        primaryCategory: Array.isArray(event.categories) && event.categories[0] ? event.categories[0] : 'Trade Show',
        categoriesArr: Array.isArray(event.categories) ? event.categories.filter(Boolean) : [],
        tagsArr: Array.isArray(event.tags) ? event.tags.filter(Boolean) : [],
        orgDisplayName: event.orgName || event.organizer?.name || 'VisitExpo Organiser',
        orgDisplayEmail: event.orgEmail || event.organizer?.contact?.email || event.organizer?.email || '',
        orgDisplayPhone: event.orgPhone || event.organizer?.contact?.phone || '',
        orgAlternateEmails: Array.isArray(event.orgAlternateEmails) ? event.orgAlternateEmails.filter(Boolean) : [],
        orgAlternatePhones: Array.isArray(event.orgAlternatePhones) ? event.orgAlternatePhones.filter(Boolean) : [],
        orgDisplayWebsite: event.orgWebsite || event.organizer?.website || '',
        orgDisplayLogo: event.orgLogo || event.organizer?.logo || '',
        showOrganizerDetails: Boolean(event.showOrganizerDetails)
      };
    }

    const categoriesArr = (form.categoriesText || '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const primaryCategory = form.primaryCategory || categoriesArr[0] || 'Trade Show';
    const finalCategories = categoriesArr.length > 0 ? categoriesArr : [primaryCategory];
    const tagsArr = (form.tagsText || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    return {
      ...event,
      title: form.title,
      slug: form.slug,
      status: form.status,
      industry: form.industry,
      categories: finalCategories,
      categoriesArr: finalCategories,
      primaryCategory,
      tags: tagsArr,
      tagsArr,
      eventType: form.eventType,
      excerpt: form.excerpt,
      description: form.description,
      startDate: form.startDate || event.startDate,
      endDate: form.endDate || event.endDate,
      dateTBA: Boolean(form.dateTBA),
      timings: form.timings,
      venue: form.venue,
      address: form.address,
      city: form.city,
      state: form.state,
      country: form.country,
      lat: form.lat,
      lng: form.lng,
      orgName: form.orgName,
      orgEmail: form.orgEmail,
      orgPhone: form.orgPhone,
      orgAlternateEmails: Array.isArray(form.orgAlternateEmails) ? form.orgAlternateEmails.map((s) => String(s || '').trim()).filter(Boolean) : [],
      orgAlternatePhones: Array.isArray(form.orgAlternatePhones) ? form.orgAlternatePhones.map((s) => String(s || '').trim()).filter(Boolean) : [],
      orgWebsite: form.orgWebsite,
      orgLogo: form.orgLogo,
      orgDesc: form.orgDesc,
      orgDisplayName: form.orgName || event.organizer?.name || 'VisitExpo Organiser',
      orgDisplayEmail: form.orgEmail || event.organizer?.contact?.email || event.organizer?.email || '',
      orgDisplayPhone: form.orgPhone || event.organizer?.contact?.phone || '',
      orgDisplayWebsite: form.orgWebsite || event.organizer?.website || '',
      orgDisplayLogo: form.orgLogo || event.organizer?.logo || '',
      showOrganizerDetails: Boolean(form.showOrganizerDetails),
      ticketingMode: form.ticketingMode,
      isFreeEvent: form.ticketingMode === 'free',
      paidTicketPrice: Number(form.paidTicketPrice) || 0,
      currency: form.currency || 'INR',
      freePassQuota: Number(form.freePassQuota) || 0,
      freePassUntil: form.freePassUntil || null,
      banner: form.banner,
      bannerAlt: form.bannerAlt,
      bannerTitle: form.bannerTitle,
      bannerCaption: form.bannerCaption,
      bannerDescription: form.bannerDescription,
      bannerWidth: form.bannerWidth,
      bannerHeight: form.bannerHeight,
      brochurePdf: form.brochurePdf,
      promoVideoUrl: form.promoVideoUrl,
      gallery: form.gallery || [],
      galleryMeta: form.galleryMeta || [],
      socials: form.socials || {},
      schedules: form.schedules || [],
      sponsorsList: form.sponsorsList || [],
      faqsList: form.faqsList || [],
      seo: form.seo || {},
      livestream: form.livestream || {},
      virtualSettings: form.virtualSettings || {}
    };
  }, [event, form]);

  const handleStartEdit = () => {
    if (!event || !canWriteEvent) return;
    setForm(buildEditForm(event));
    setIsEditing(true);
    setEditorMode('visual');
  };

  const handleCancelEdit = () => {
    if (event) setForm(buildEditForm(event));
    setIsEditing(false);
    setEditorMode('visual');
    setShowMediaInputs(false);
  };

  const uploadMediaFile = async (file, seoName = '') => {
    if (!file) return null;
    if (file.size > 10 * 1024 * 1024) {
      throw new Error(`"${file.name}" exceeds the 10 MB file size limit.`);
    }
    const formData = new FormData();
    if (seoName && String(seoName).trim()) {
      formData.append('seoName', String(seoName).trim());
    }
    formData.append('file', file);
    const res = await axios.post(`${API_URL}/upload`, formData, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
    });
    if (!res.data?.success || !res.data?.url) {
      throw new Error(res.data?.error || 'Upload failed.');
    }
    return {
      url: res.data.url,
      width: res.data.width || null,
      height: res.data.height || null
    };
  };

  const getGalleryMetaEntry = (url) => {
    const list = Array.isArray(form?.galleryMeta) ? form.galleryMeta : [];
    const existing = list.find((m) => m && m.url === url);
    return (
      existing || {
        url,
        alt: '',
        title: getFileNameFromUrl(url).replace(/\.[^/.]+$/, ''),
        caption: '',
        description: '',
        width: null,
        height: null
      }
    );
  };

  const updateGalleryMetaEntry = (url, patch) => {
    setForm((p) => {
      if (!p) return p;
      const list = Array.isArray(p.galleryMeta) ? [...p.galleryMeta] : [];
      const idx = list.findIndex((m) => m && m.url === url);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...patch };
      } else {
        list.push({
          url,
          alt: '',
          title: '',
          caption: '',
          description: '',
          width: null,
          height: null,
          ...patch
        });
      }
      return { ...p, galleryMeta: list };
    });
  };

  const handleCopyFileUrl = async (urlToCopy) => {
    if (!urlToCopy) return;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedFileUrl(true);
      setTimeout(() => setCopiedFileUrl(false), 2000);
    } catch {
      setToast({ type: 'error', message: 'Unable to copy URL to clipboard.' });
    }
  };

  const handleBannerFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setToast({ type: 'error', message: 'Please select a valid image file (JPG, PNG, WEBP).' });
      return;
    }
    setUploadingBanner(true);
    try {
      const seoBase = form?.slug || event?.slug || form?.title || event?.title || '';
      const uploaded = await uploadMediaFile(file, seoBase);
      const defaultTitle = file.name.replace(/\.[^/.]+$/, '');
      setForm((p) =>
        p
          ? {
              ...p,
              banner: uploaded.url,
              bannerWidth: uploaded.width || p.bannerWidth,
              bannerHeight: uploaded.height || p.bannerHeight,
              bannerTitle: p.bannerTitle || defaultTitle
            }
          : p
      );
      setBannerNaturalDims({ width: uploaded.width || null, height: uploaded.height || null });
      setSelectedMediaTarget({ type: 'banner', index: 0 });
      setShowMediaInputs(true);
      setToast({
        type: 'success',
        message: 'Banner image uploaded! Edit Image SEO details below or click "Save Changes & Sync WP".'
      });
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.error || err.message || 'Failed to upload banner image.'
      });
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleGalleryFilesChange = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    const validImages = files.filter((f) => f.type.startsWith('image/'));
    if (validImages.length === 0) {
      setToast({ type: 'error', message: 'Please select valid image files (JPG, PNG, WEBP).' });
      return;
    }
    setUploadingGallery(true);
    try {
      const seoBase = form?.slug || event?.slug || form?.title || event?.title || '';
      const gallerySeoName = seoBase ? `${seoBase}-gallery` : '';
      const uploadedItems = [];
      for (const file of validImages) {
        const uploaded = await uploadMediaFile(file, gallerySeoName);
        if (uploaded?.url) {
          uploadedItems.push({
            url: uploaded.url,
            alt: '',
            title: file.name.replace(/\.[^/.]+$/, ''),
            caption: '',
            description: '',
            width: uploaded.width || null,
            height: uploaded.height || null
          });
        }
      }
      if (uploadedItems.length > 0) {
        setForm((p) =>
          p
            ? {
                ...p,
                gallery: [...(p.gallery || []), ...uploadedItems.map((i) => i.url)],
                galleryMeta: [...(p.galleryMeta || []), ...uploadedItems]
              }
            : p
        );
        setToast({
          type: 'success',
          message: `${uploadedItems.length} gallery image${uploadedItems.length > 1 ? 's' : ''} uploaded! Click any photo to edit its SEO details.`
        });
      }
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.error || err.message || 'Failed to upload gallery image(s).'
      });
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleBrochureFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingBrochure(true);
    try {
      const seoBase = form?.slug || event?.slug || form?.title || event?.title || '';
      const brochureSeoName = seoBase ? `${seoBase}-brochure` : '';
      const uploaded = await uploadMediaFile(file, brochureSeoName);
      setForm((p) => (p ? { ...p, brochurePdf: uploaded.url } : p));
      setToast({
        type: 'success',
        message: 'Brochure PDF uploaded! Click "Save Changes & Sync WP" to publish.'
      });
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.error || err.message || 'Failed to upload brochure PDF.'
      });
    } finally {
      setUploadingBrochure(false);
    }
  };

  const handleSponsorLogoFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setToast({ type: 'error', message: 'Please select a valid logo image file.' });
      return;
    }
    setUploadingSponsorLogo(true);
    try {
      const sponsorSeoBase = newSponsor?.name?.trim() || form?.slug || event?.slug || form?.title || event?.title || '';
      const sponsorSeoName = sponsorSeoBase ? `${sponsorSeoBase}-sponsor` : '';
      const uploaded = await uploadMediaFile(file, sponsorSeoName);
      setNewSponsor((p) => ({ ...p, logo: uploaded.url }));
      setToast({ type: 'success', message: 'Sponsor logo uploaded!' });
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.error || err.message || 'Failed to upload sponsor logo.'
      });
    } finally {
      setUploadingSponsorLogo(false);
    }
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!canWriteEvent || !form || !event?._id) return;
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
        finalSponsors.push({
          ...newSponsor,
          name: newSponsor.name.trim(),
          tier: newSponsor.tier.trim() || 'Our Sponsors'
        });
        setNewSponsor({ name: '', tier: 'Our Sponsors', link: '', logo: '' });
      }

      const finalSchedules = [...(form.schedules || [])];
      if (newSchedule.name.trim()) {
        finalSchedules.push({
          name: newSchedule.name.trim(),
          date: buildScheduleDateText(newSchedule)
        });
        setNewSchedule({ name: '', dayOption: '', customDate: '', time: '' });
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
        orgAlternateEmails: Array.from(
          new Set(
            (form.orgAlternateEmails || [])
              .map((s) => String(s || '').trim())
              .filter(Boolean)
          )
        ),
        orgAlternatePhones: Array.from(
          new Set(
            (form.orgAlternatePhones || [])
              .map((s) => String(s || '').trim())
              .filter(Boolean)
          )
        ),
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
        bannerTitle: form.bannerTitle.trim(),
        bannerCaption: form.bannerCaption.trim(),
        bannerDescription: form.bannerDescription.trim(),
        ...(form.bannerWidth ? { bannerWidth: Number(form.bannerWidth) } : {}),
        ...(form.bannerHeight ? { bannerHeight: Number(form.bannerHeight) } : {}),
        brochurePdf: form.brochurePdf.trim(),
        promoVideoUrl: form.promoVideoUrl.trim(),
        gallery: form.gallery,
        galleryMeta: (form.galleryMeta || [])
          .filter((m) => m && m.url && form.gallery.includes(m.url))
          .map((m) => ({
            url: m.url,
            alt: (m.alt || '').trim(),
            title: (m.title || '').trim(),
            caption: (m.caption || '').trim(),
            description: (m.description || '').trim(),
            width: m.width || null,
            height: m.height || null
          })),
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
        setEditorMode('visual');
        setShowMediaInputs(false);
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
    if (!canModerateEvents || !event?._id) return;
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
        const nextStatus = action === 'approve' ? 'published' : 'cancelled';
        const updated = {
          ...event,
          ...(res.data.event || {}),
          status: nextStatus,
          rejectionReason: action === 'reject' ? reasonValue.trim() : ''
        };
        setEvent(updated);
        setForm(buildEditForm(updated));
        setRejectModalOpen(false);
        setToast({
          type: 'success',
          message:
            action === 'approve'
              ? `Event "${event.title}" approved and published live.`
              : `Event "${event.title}" rejected.`
        });
      }
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.error || `Failed to ${action} event.`
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleForceSyncWp = async () => {
    if (!canWriteEvent || !event?._id) return;
    setSyncingWp(true);
    try {
      const res = await axios.post(
        `${API_URL}/admin/events/${event._id}/sync-wp`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data?.success) {
        setEvent((prev) => ({
          ...prev,
          wpPostId: res.data.wpPostId || prev.wpPostId,
          wpUrl: res.data.wpUrl || prev.wpUrl,
          wpSyncedAt: new Date().toISOString()
        }));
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
    if (!canWriteEvent || !event?._id) return;
    const currentVisible = Boolean(isEditing && form ? form.showOrganizerDetails : event.showOrganizerDetails);
    const nextPublic = !currentVisible;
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
    if (!canDeleteEvent || !event?._id) return;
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

  if (authLoading || (loading && accessToken)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-xs text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="font-semibold text-foreground">Loading frontend-parity event studio...</p>
      </div>
    );
  }

  if (!event || !live) {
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

  const canEditInline = isEditing && editorMode === 'visual' && Boolean(form);
  const isCleanPreview = isEditing && editorMode === 'preview';
  const isDraftOrPending = live.status === 'draft' || live.status === 'pending';
  const liveWpUrl = event.wpUrl || `https://visitexpo.in/event/${live.slug}`;
  const mapQuery = [live.venue, live.address, live.city, live.state, live.country].filter(Boolean).join(', ');
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery || 'India')}`;

  const statusMeta =
    live.status === 'published'
      ? {
          label: 'Published & Live',
          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          icon: CheckCircle2
        }
      : live.status === 'cancelled'
        ? {
            label: 'Rejected / Cancelled',
            cls: 'bg-rose-50 text-rose-700 border-rose-200',
            icon: XCircle
          }
        : {
            label: 'Under Review (Draft)',
            cls: 'bg-amber-50 text-amber-700 border-amber-200',
            icon: Clock
          };
  const StatusIcon = statusMeta.icon;

  const socialsEntries = [
    { key: 'facebook', label: 'Facebook', value: live.socials?.facebook },
    { key: 'linkedin', label: 'LinkedIn', value: live.socials?.linkedin },
    { key: 'instagram', label: 'Instagram', value: live.socials?.instagram },
    { key: 'twitter', label: 'X / Twitter', value: live.socials?.twitter },
    { key: 'youtube', label: 'YouTube', value: live.socials?.youtube }
  ];
  const filledSocials = socialsEntries.filter((s) => Boolean(s.value));

  const currSymbol = getCurrencySymbol(live.currency);
  const eventScheduleDayOptions = (() => {
    const startRaw = form?.startDate || toInputDate(event?.startDate);
    const endRaw = form?.endDate || toInputDate(event?.endDate) || startRaw;
    if (startRaw) {
      const start = new Date(`${startRaw}T00:00:00`);
      const end = endRaw ? new Date(`${endRaw}T00:00:00`) : start;
      if (!Number.isNaN(start.getTime())) {
        const opts = [];
        const limitEnd = !Number.isNaN(end.getTime()) && end >= start ? end : start;
        const cursor = new Date(start.getTime());
        let dayNum = 1;
        while (cursor <= limitEnd && dayNum <= 31) {
          const iso = cursor.toISOString().slice(0, 10);
          const formatted = formatShortDayDate(iso);
          opts.push({ value: `Day ${dayNum} (${formatted})`, label: `Day ${dayNum} – ${formatted}` });
          cursor.setDate(cursor.getDate() + 1);
          dayNum += 1;
        }
        return opts;
      }
    }
    return ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5'].map((d) => ({ value: d, label: d }));
  })();
  const passSummaryLabel =
    live.ticketingMode === 'paid'
      ? `${currSymbol}${live.paidTicketPrice || 0} Paid Pass`
      : live.ticketingMode === 'free_then_paid'
        ? `Free Early Access → ${currSymbol}${live.paidTicketPrice || 0}`
        : 'Free Visitor Pass';

  // WordPress-style Attachment Details (Image SEO) Editor Panel for Banner & Gallery Images
  const renderAttachmentDetailsPanel = ({ allowClose = false } = {}) => {
    if (!form) return null;
    const isGalleryTarget =
      selectedMediaTarget.type === 'gallery' &&
      Array.isArray(form.gallery) &&
      Boolean(form.gallery[selectedMediaTarget.index]);
    const activeUrl = isGalleryTarget ? form.gallery[selectedMediaTarget.index] : form.banner;
    const galleryMetaEntry = isGalleryTarget ? getGalleryMetaEntry(activeUrl) : null;

    const currentAlt = isGalleryTarget ? galleryMetaEntry.alt : form.bannerAlt;
    const currentTitle = isGalleryTarget ? galleryMetaEntry.title : form.bannerTitle;
    const currentCaption = isGalleryTarget ? galleryMetaEntry.caption : form.bannerCaption;
    const currentDescription = isGalleryTarget ? galleryMetaEntry.description : form.bannerDescription;
    const widthPx = isGalleryTarget
      ? galleryMetaEntry.width
      : bannerNaturalDims.width || form.bannerWidth;
    const heightPx = isGalleryTarget
      ? galleryMetaEntry.height
      : bannerNaturalDims.height || form.bannerHeight;
    const fileName =
      getFileNameFromUrl(activeUrl) ||
      (isGalleryTarget ? `gallery-image-${selectedMediaTarget.index + 1}` : 'event-banner');

    const handleFieldChange = (field, value) => {
      if (isGalleryTarget) {
        if (field === 'url') {
          const oldUrl = activeUrl;
          setForm((p) => {
            if (!p) return p;
            const nextGallery = [...p.gallery];
            nextGallery[selectedMediaTarget.index] = value;
            const nextMeta = (p.galleryMeta || []).map((m) =>
              m && m.url === oldUrl ? { ...m, url: value } : m
            );
            return { ...p, gallery: nextGallery, galleryMeta: nextMeta };
          });
        } else {
          updateGalleryMetaEntry(activeUrl, { [field]: value });
        }
      } else {
        const keyMap = {
          alt: 'bannerAlt',
          title: 'bannerTitle',
          caption: 'bannerCaption',
          description: 'bannerDescription',
          url: 'banner'
        };
        const formKey = keyMap[field];
        if (formKey) {
          setForm((p) => (p ? { ...p, [formKey]: value } : p));
        }
      }
    };

    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs space-y-4">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-700 flex items-center gap-1.5">
              <ImageIcon className="h-3.5 w-3.5 text-[#FF2E63]" />
              Attachment Details (Image SEO)
            </span>
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              {isGalleryTarget
                ? `Gallery Photo #${selectedMediaTarget.index + 1}`
                : 'Featured Banner Image'}
            </span>
            {isGalleryTarget && (
              <button
                type="button"
                onClick={() => setSelectedMediaTarget({ type: 'banner', index: 0 })}
                className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
              >
                Switch to Featured Banner
              </button>
            )}
          </div>
          {allowClose && live.banner && (
            <button
              type="button"
              onClick={() => setShowMediaInputs(false)}
              className="text-zinc-400 hover:text-zinc-900 cursor-pointer"
              title="Close Attachment Details"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Top Attachment Summary Row (WordPress-style preview + metadata + Upload/Delete) */}
        <div className="flex flex-col sm:flex-row items-start gap-4 pb-3 border-b border-zinc-100">
          <div className="h-24 w-36 rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0 flex items-center justify-center">
            {activeUrl ? (
              <img
                src={activeUrl}
                alt={currentAlt || currentTitle || live.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <ImageIcon className="h-7 w-7 text-zinc-300" />
            )}
          </div>
          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="text-xs font-extrabold text-zinc-900 break-all">
              {activeUrl ? fileName : 'No image selected yet'}
            </p>
            {activeUrl && widthPx && heightPx && (
              <p className="text-[11px] text-zinc-500">
                {widthPx} by {heightPx} pixels
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!isGalleryTarget ? (
                <button
                  type="button"
                  disabled={uploadingBanner}
                  onClick={() => bannerInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-60"
                >
                  {uploadingBanner ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {uploadingBanner
                      ? 'Uploading...'
                      : form.banner
                        ? 'Upload / Replace Image'
                        : 'Upload Banner Image'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={uploadingGallery}
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-60"
                >
                  {uploadingGallery ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  <span>{uploadingGallery ? 'Uploading...' : 'Upload More Photos'}</span>
                </button>
              )}
              {activeUrl && (
                <button
                  type="button"
                  onClick={() => {
                    if (isGalleryTarget) {
                      const removedUrl = activeUrl;
                      setForm((p) => ({
                        ...p,
                        gallery: p.gallery.filter((_, i) => i !== selectedMediaTarget.index),
                        galleryMeta: (p.galleryMeta || []).filter((m) => m?.url !== removedUrl)
                      }));
                      setSelectedMediaTarget({ type: 'banner', index: 0 });
                    } else {
                      setForm((p) => ({
                        ...p,
                        banner: '',
                        bannerAlt: '',
                        bannerTitle: '',
                        bannerCaption: '',
                        bannerDescription: ''
                      }));
                      setBannerNaturalDims({ width: null, height: null });
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Delete permanently</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* WordPress Attachment Details SEO Fields */}
        <div className="space-y-3">
          {/* Alt Text */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-start">
            <label className="sm:col-span-3 sm:text-right sm:pt-1.5 text-[11px] font-bold text-zinc-600">
              Alt Text
            </label>
            <div className="sm:col-span-9 space-y-1">
              <textarea
                rows={2}
                value={currentAlt}
                onChange={(e) => handleFieldChange('alt', e.target.value)}
                placeholder="e.g. Global Tech Expo 2027 | Official Trade Exhibition Banner"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-3 py-1.5 text-xs text-zinc-900 outline-none"
              />
              <p className="text-[10px] text-zinc-500">
                Describe the purpose of the image for search engines &amp; accessibility. Leave empty if purely decorative.
              </p>
            </div>
          </div>

          {/* Title */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-center">
            <label className="sm:col-span-3 sm:text-right text-[11px] font-bold text-zinc-600">
              Title
            </label>
            <div className="sm:col-span-9">
              <input
                type="text"
                value={currentTitle}
                onChange={(e) => handleFieldChange('title', e.target.value)}
                placeholder="e.g. Global Tech Expo 2027 Official Exhibition Poster"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-3 py-1.5 text-xs text-zinc-900 outline-none"
              />
            </div>
          </div>

          {/* Image Caption */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-start">
            <label className="sm:col-span-3 sm:text-right sm:pt-1.5 text-[11px] font-bold text-zinc-600">
              Image Caption
            </label>
            <div className="sm:col-span-9">
              <textarea
                rows={2}
                value={currentCaption}
                onChange={(e) => handleFieldChange('caption', e.target.value)}
                placeholder="e.g. Registration opens for Global Tech Expo 2027"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-3 py-1.5 text-xs text-zinc-900 outline-none"
              />
            </div>
          </div>

          {/* Description */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-start">
            <label className="sm:col-span-3 sm:text-right sm:pt-1.5 text-[11px] font-bold text-zinc-600">
              Description
            </label>
            <div className="sm:col-span-9">
              <textarea
                rows={2}
                value={currentDescription}
                onChange={(e) => handleFieldChange('description', e.target.value)}
                placeholder="e.g. Global Tech Expo 2027: Dates, highlights, and venue details..."
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-3 py-1.5 text-xs text-zinc-900 outline-none"
              />
            </div>
          </div>

          {/* File URL + Copy URL to clipboard */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-start">
            <label className="sm:col-span-3 sm:text-right sm:pt-1.5 text-[11px] font-bold text-zinc-600">
              File URL:
            </label>
            <div className="sm:col-span-9 space-y-2">
              <input
                type="url"
                value={activeUrl || ''}
                onChange={(e) => handleFieldChange('url', e.target.value)}
                placeholder="Upload an image above to auto-fill File URL (or paste custom URL)"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-100/80 focus:bg-white focus:border-[#FF2E63] px-3 py-1.5 text-xs font-mono text-zinc-700 outline-none"
              />
              {activeUrl && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyFileUrl(activeUrl)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 hover:bg-blue-100 px-3 py-1 text-[11px] font-bold text-blue-700 cursor-pointer transition-colors"
                  >
                    {copiedFileUrl ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedFileUrl ? 'Copied to clipboard!' : 'Copy URL to clipboard'}</span>
                  </button>
                  <a
                    href={activeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 hover:text-zinc-900"
                  >
                    Open image <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto space-y-4 pb-20">
      {/* Feedback Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl ${
            toast.type === 'success'
              ? 'bg-emerald-600 border-emerald-500 text-white'
              : 'bg-rose-600 border-rose-500 text-white'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="ml-1 hover:opacity-75 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* STICKY ADMIN COMMAND TOOLBAR                                      */}
      {/* ================================================================= */}
      <div className="sticky top-2 z-30 rounded-2xl border border-zinc-200/90 bg-white/95 backdrop-blur-md px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 px-2.5 py-1.5 text-xs font-bold text-zinc-700 transition-colors shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </Link>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold shrink-0 ${statusMeta.cls}`}
          >
            <StatusIcon className="h-3 w-3" />
            <span>{statusMeta.label}</span>
          </span>
          {isEditing && (
            <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-violet-50 border border-violet-200 px-2.5 py-0.5 text-[11px] font-bold text-violet-700">
              <Edit3 className="h-3 w-3" />
              {editorMode === 'visual' ? 'Visual Live Editor Active' : 'Unsaved Frontend Preview'}
            </span>
          )}
        </div>

        {/* Visual Edit vs Live Frontend Preview Switcher */}
        {isEditing && (
          <div className="inline-flex items-center rounded-xl border border-zinc-200 bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => setEditorMode('visual')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                editorMode === 'visual'
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Visual Editor</span>
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('preview')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                editorMode === 'preview'
                  ? 'bg-[#FF2E63] text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Frontend Preview</span>
            </button>
          </div>
        )}

        {/* Right Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {!isEditing ? (
            <>
              {canWriteEvent && (
                <button
                  type="button"
                  onClick={handleStartEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Event</span>
                </button>
              )}

              {canModerateEvents && isDraftOrPending ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleModerateStatus('approve')}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    <span>Approve &amp; Publish</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModerateStatus('reject')}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3.5 py-2 text-xs font-bold text-rose-700 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                </>
              ) : canWriteEvent ? (
                <>
                  <button
                    type="button"
                    onClick={handleForceSyncWp}
                    disabled={syncingWp}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 px-3.5 py-2 text-xs font-bold text-zinc-800 transition-all cursor-pointer"
                  >
                    {syncingWp ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    ) : (
                      <UploadCloud className="h-3.5 w-3.5 text-blue-600" />
                    )}
                    <span>Sync WP</span>
                  </button>
                  {canModerateEvents && live.status === 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleModerateStatus('approve')}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-xs cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Approve &amp; Publish</span>
                    </button>
                  )}
                </>
              ) : null}

              {canDeleteEvent && (
                <button
                  type="button"
                  onClick={handleDeleteEvent}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-2 text-xs font-bold text-rose-700 transition-all cursor-pointer"
                  title="Delete Event Permanently"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 px-3.5 py-2 text-xs font-bold text-zinc-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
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

      <div className="grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:grid-cols-2">
        <div className="flex items-start gap-3">
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Created from user account</p>
            <p className="mt-1 truncate text-sm font-bold text-zinc-900">
              {event.createdBy?.name || 'Account unavailable'}
            </p>
            <p className="truncate text-xs text-zinc-600">
              {event.createdBy?.email || 'No linked user account'}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-zinc-500">Event request created</p>
            <p className="mt-1 text-sm font-semibold text-zinc-900">{formatAdminDateTime(event.createdAt)}</p>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* FRONTEND-STYLE EVENT PAGE CANVAS                                  */}
      {/* ================================================================= */}
      <form
        onSubmit={handleSave}
        className="rounded-3xl border border-zinc-200/80 bg-[#F8F9FA] p-4 sm:p-6 space-y-5 text-zinc-900"
      >
        {/* Hidden direct file upload inputs */}
        <input
          ref={bannerInputRef}
          type="file"
          accept="image/*"
          onChange={handleBannerFileChange}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleGalleryFilesChange}
          className="hidden"
        />
        <input
          ref={brochureInputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleBrochureFileChange}
          className="hidden"
        />
        <input
          ref={sponsorLogoInputRef}
          type="file"
          accept="image/*"
          onChange={handleSponsorLogoFileChange}
          className="hidden"
        />
        {/* Frontend Breadcrumb Strip (matches client-dashboard/expo/[slug]) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 px-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 font-medium text-zinc-600">
              <ChevronRight className="h-3 w-3 rotate-180" /> Back
            </span>
            <span>/</span>
            <span>Home</span>
            <span>/</span>
            <span>{live.primaryCategory || 'Trade Shows'}</span>
            <span>/</span>
            <span className="font-bold text-zinc-900 truncate max-w-[260px] sm:max-w-md">
              {live.title || 'Untitled Event'}
            </span>
          </div>
          {canEditInline ? (
            <div className="flex items-center gap-1.5 bg-white border border-zinc-200 rounded-lg px-2.5 py-1">
              <span className="text-[10px] font-bold uppercase text-zinc-400">Slug:</span>
              <span className="text-[11px] font-mono text-zinc-400">/expo/</span>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                className="text-[11px] font-mono font-semibold text-zinc-800 bg-transparent outline-none w-44 sm:w-56"
                placeholder="event-url-slug"
              />
            </div>
          ) : (
            <span className="text-[11px] font-mono text-zinc-400">/expo/{live.slug}</span>
          )}
        </div>

        {/* =============================================================== */}
        {/* FRONTEND HERO CARD (Exact mirror of ExpoDetailClient.js)         */}
        {/* =============================================================== */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            {/* Left Side: Thumbnail + Badges + Date + Title + Meta + Venue */}
            <div className="flex flex-col sm:flex-row items-start gap-4 flex-1 min-w-0">
              {/* Square Event Thumbnail */}
              <div className="relative h-20 w-20 sm:h-24 sm:w-24 rounded-2xl border border-zinc-200 bg-zinc-50 overflow-hidden shrink-0 shadow-2xs group">
                {live.banner ? (
                  <img
                    src={live.banner}
                    alt={live.bannerAlt || live.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center text-zinc-400 gap-1">
                    <ImageIcon className="h-6 w-6" />
                    <span className="text-[9px] font-bold">No Image</span>
                  </div>
                )}
                {canEditInline && (
                  <button
                    type="button"
                    disabled={uploadingBanner}
                    onClick={() => bannerInputRef.current?.click()}
                    className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-bold gap-0.5 cursor-pointer disabled:opacity-80"
                    title="Upload new banner image"
                  >
                    {uploadingBanner ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UploadCloud className="h-4 w-4" />
                    )}
                    <span>{uploadingBanner ? 'Uploading...' : 'Upload'}</span>
                  </button>
                )}
              </div>

              {/* Hero Core Details */}
              <div className="flex-1 min-w-0 space-y-2">
                {/* Top Pill Badges */}
                <div className="flex flex-wrap items-center gap-2">
                  {canEditInline ? (
                    <>
                      <select
                        value={form.eventType}
                        onChange={(e) => setForm((p) => ({ ...p, eventType: e.target.value }))}
                        className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 outline-none cursor-pointer"
                        title="Event Format"
                      >
                        <option value="physical">In-Person Expo</option>
                        <option value="hybrid">Hybrid Expo</option>
                        <option value="virtual">Virtual Expo</option>
                      </select>
                      <select
                        value={form.status}
                        onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                        className="rounded-full bg-[#FF2E63] text-white px-2.5 py-0.5 text-[11px] font-bold outline-none cursor-pointer"
                        title="Publishing Status"
                      >
                        <option value="published" className="text-zinc-900 bg-white">
                          Published (Live)
                        </option>
                        <option value="draft" className="text-zinc-900 bg-white">
                          Draft / Under Review
                        </option>
                        <option value="cancelled" className="text-zinc-900 bg-white">
                          Cancelled / Rejected
                        </option>
                      </select>
                      <div className="inline-flex items-center gap-1.5 min-w-[200px] max-w-[280px]">
                        <SearchableSelect
                          id="admin-event-primary-category"
                          options={categoryOptions}
                          value={isCustomCategory ? 'CUSTOM' : (form.primaryCategory || '')}
                          onChange={(val) => {
                            if (val === 'CUSTOM') {
                              setIsCustomCategory(true);
                              return;
                            }
                            setIsCustomCategory(false);
                            setForm((p) => ({
                              ...p,
                              primaryCategory: val,
                              categoriesText: val
                                ? [val, ...p.categoriesText.split(',').map((s) => s.trim()).filter((s) => s && s !== val && s !== p.primaryCategory)].join(', ')
                                : p.categoriesText
                            }));
                          }}
                          placeholder="Select Category"
                          searchPlaceholder="Search categories..."
                          allowCustom={true}
                          customOptionLabel="+ Custom Category..."
                          renderTrigger={({ selectedOption, isOpen }) => (
                            <button
                              type="button"
                              className={`inline-flex items-center justify-between gap-2 rounded-full bg-zinc-100 hover:bg-zinc-200/70 border px-3 py-0.5 text-[11px] font-bold text-zinc-800 transition-all cursor-pointer max-w-[240px] ${
                                isOpen ? 'border-amber-400 ring-2 ring-amber-400/20' : 'border-zinc-200'
                              }`}
                              title="Primary Category"
                            >
                              <span className="truncate">
                                {selectedOption?.label || form.primaryCategory || 'Select Category'}
                              </span>
                              <ChevronDown
                                className={`h-3 w-3 shrink-0 text-zinc-500 transition-transform ${
                                  isOpen ? 'rotate-180 text-amber-500' : ''
                                }`}
                              />
                            </button>
                          )}
                        />
                        {isCustomCategory && (
                          <input
                            type="text"
                            value={form.primaryCategory || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setForm((p) => ({
                                ...p,
                                primaryCategory: val,
                                categoriesText: val
                                  ? [val, ...p.categoriesText.split(',').map((s) => s.trim()).filter((s) => s && s !== val && s !== p.primaryCategory)].join(', ')
                                  : p.categoriesText
                              }));
                            }}
                            placeholder="Type custom category..."
                            className="rounded-full bg-white border border-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-zinc-800 outline-none focus:ring-2 focus:ring-amber-400/30 w-40"
                          />
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize">
                        {live.eventType === 'virtual'
                          ? 'Virtual Expo'
                          : live.eventType === 'hybrid'
                            ? 'Hybrid Expo'
                            : 'In-Person Expo'}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FF2E63] text-white">
                        Featured
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200">
                        <Star className="h-3 w-3 text-[#FFCC00] fill-[#FFCC00]" /> Add a review
                      </span>
                    </>
                  )}
                </div>

                {/* Pink Date Row */}
                {canEditInline ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50/70 border border-rose-200/80 px-3 py-2">
                    <Calendar className="h-4 w-4 text-[#FF2E63] shrink-0" />
                    <input
                      type="date"
                      value={form.startDate}
                      onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                      className="rounded-lg border border-rose-200 bg-white px-2 py-1 text-xs font-semibold text-zinc-900 outline-none focus:border-[#FF2E63]"
                    />
                    <span className="text-xs font-bold text-rose-500">to</span>
                    <input
                      type="date"
                      value={form.endDate}
                      onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                      className="rounded-lg border border-rose-200 bg-white px-2 py-1 text-xs font-semibold text-zinc-900 outline-none focus:border-[#FF2E63]"
                    />
                    <div className="flex items-center gap-1.5 ml-auto">
                      <Clock className="h-3.5 w-3.5 text-zinc-400" />
                      <input
                        type="text"
                        value={form.timings}
                        onChange={(e) => setForm((p) => ({ ...p, timings: e.target.value }))}
                        placeholder="09:00 AM - 06:00 PM"
                        className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 outline-none w-44 focus:border-[#FF2E63]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#FF2E63]">
                    <Calendar className="h-4 w-4 shrink-0" />
                    <span>{formatDateRangeFrontend(live.startDate, live.endDate, live.dateTBA)}</span>
                    {live.timings && (
                      <span className="text-xs font-medium text-zinc-500 ml-1">• {live.timings}</span>
                    )}
                  </div>
                )}

                {/* Event Title (Inline Editable right in the Hero!) */}
                {canEditInline ? (
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Enter Event Title *"
                    className="w-full text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 bg-amber-50/40 border border-dashed border-amber-400/80 focus:border-[#FF2E63] focus:bg-white rounded-xl px-3 py-1.5 outline-none transition-colors"
                  />
                ) : (
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 leading-tight">
                    {live.title}
                  </h1>
                )}

                {/* Rating, Category & Organiser Inline Line */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> 0.0
                    <span className="font-normal text-zinc-400">(0 Ratings)</span>
                  </span>
                  <span className="text-zinc-300">•</span>
                  <span className="font-semibold text-zinc-800">{live.primaryCategory || 'Trade Show'}</span>
                  {live.showOrganizerDetails ? (
                    <>
                      <span className="text-zinc-300">•</span>
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                        <span>Organized by:</span>
                        <strong className="text-zinc-900">{live.orgDisplayName}</strong>
                      </span>
                    </>
                  ) : !isCleanPreview ? (
                    <>
                      <span className="text-zinc-300">•</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                        <Lock className="h-2.5 w-2.5" /> Organiser hidden on frontend
                      </span>
                    </>
                  ) : null}
                </div>

                {/* Venue & City Location Row */}
                {canEditInline ? (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                    <div className="sm:col-span-2 relative">
                      <MapPin className="h-3.5 w-3.5 text-[#FF2E63] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={form.venue}
                        onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                        placeholder="Venue Name (e.g. Jio World Convention Centre)"
                        className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] pl-8 pr-2.5 py-1.5 text-xs font-bold text-zinc-900 outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                      placeholder="City"
                      className="rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-2.5 py-1.5 text-xs font-semibold text-zinc-800 outline-none"
                    />
                    <input
                      type="text"
                      value={form.country}
                      onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                      placeholder="Country"
                      className="rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-2.5 py-1.5 text-xs font-semibold text-zinc-800 outline-none"
                    />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-zinc-900 bg-zinc-100 px-2.5 py-1 rounded-lg border border-zinc-200">
                      <MapPin className="h-3.5 w-3.5 text-[#FF2E63] shrink-0" />
                      <span>{live.venue || live.city || 'Exhibition Center'}</span>
                    </span>
                    <span className="text-zinc-600 font-medium">
                      {[live.city, live.country].filter(Boolean).join(', ')}
                    </span>
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#FF2E63] font-bold hover:underline"
                    >
                      <span>View Map</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}

                {/* Stats Preview Line */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('engagements')}
                    className="hover:text-zinc-900 transition-colors cursor-pointer"
                  >
                    <strong className="text-zinc-900">{(event?.liveStats?.interestedCount ?? 0).toLocaleString()}</strong> Interested
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('engagements')}
                    className="hover:text-zinc-900 transition-colors cursor-pointer"
                  >
                    <strong className="text-zinc-900">{(event?.liveStats?.followersCount ?? 0).toLocaleString()}</strong> Followers
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('engagements')}
                    className="text-[#FF2E63] font-semibold hover:underline cursor-pointer"
                  >
                    View Attendee Directory →
                  </button>
                </div>
              </div>
            </div>

            {/* Right Side: Frontend Action Buttons Visual Preview */}
            <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: 'Save', icon: Bookmark },
                  { label: 'Share', icon: Share2 },
                  { label: 'Add to Calendar', icon: Calendar },
                  { label: 'Report', icon: Flag }
                ].map(({ label, icon: Icon }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-600 select-none"
                  >
                    <Icon className="h-3 w-3 text-zinc-400" />
                    <span>{label}</span>
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('engagements')}
                  className="inline-flex items-center gap-1.5 justify-center rounded-xl bg-[#FFCC00] hover:bg-[#f2c200] px-4 py-2.5 text-xs font-extrabold text-zinc-950 shadow-2xs transition-colors cursor-pointer"
                >
                  <span>Interested</span>
                  <span className="rounded-full bg-zinc-950/15 px-1.5 py-0.5 text-[10px] font-black">
                    {(event?.liveStats?.interestedCount ?? 0).toLocaleString()}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('engagements')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition-colors cursor-pointer"
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>Follow Event</span>
                  <span className="rounded-full bg-zinc-700 px-1.5 py-0.5 text-[10px]">
                    {(event?.liveStats?.followersCount ?? 0).toLocaleString()}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('engagements')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 px-4 py-2.5 text-xs font-bold text-zinc-900 transition-colors cursor-pointer"
                >
                  <span>Request Booth</span>
                  <span className="rounded-full bg-zinc-900 text-white px-1.5 py-0.5 text-[10px]">
                    {(event?.liveStats?.boothRequestsCount ?? 0).toLocaleString()}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Alerts for Rejection or Postponement */}
          {live.status === 'cancelled' && event.rejectionReason && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs">
              <p className="font-bold text-rose-700 mb-0.5">Rejection Reason</p>
              <p className="whitespace-pre-wrap text-zinc-800">{event.rejectionReason}</p>
            </div>
          )}
          {event.isPostponed && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs">
              <p className="font-bold text-amber-800">Event Marked Postponed</p>
              {event.postponedReason && <p className="text-zinc-800 mt-0.5">{event.postponedReason}</p>}
            </div>
          )}
        </div>

        {/* =============================================================== */}
        {/* FRONTEND TAB BAR (Exact mirror of ExpoDetailClient.js)           */}
        {/* =============================================================== */}
        <div className="rounded-xl border border-zinc-200 bg-white px-3 sm:px-5 shadow-2xs overflow-x-auto">
          <div className="flex items-center gap-5 min-w-max">
            {[
              { id: 'about', label: 'About' },
              {
                id: 'engagements',
                label: `Engagements & Booths (${
                  (event?.liveStats?.totalEngagedCount ?? 0) + (event?.liveStats?.boothRequestsCount ?? 0)
                })`
              },
              { id: 'virtual', label: 'Virtual Hub & Live Stream', dot: true },
              { id: 'deals', label: 'Ticketing & Deals' },
              { id: 'media', label: 'Media & Socials' },
              { id: 'seo', label: 'SEO & Taxonomy' }
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-3.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active ? 'text-[#FF2E63]' : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {tab.dot && <span className="h-2 w-2 rounded-full bg-[#FF2E63]" />}
                  <span>{tab.label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full bg-[#FF2E63]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* =============================================================== */}
        {/* 2-COLUMN FRONTEND BODY (8 Cols Content + 4 Cols Sidebar)        */}
        {/* =============================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 8 COLUMNS */}
          <div className="lg:col-span-8 space-y-5">
            {activeTab === 'about' && (
              <>
                {/* Main White Frontend Card: Banner + Description + Quick Facts + Organiser + Venue */}
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-6">
                  {/* Event Banner & Gallery Showcase */}
                  <div className="space-y-3">
                    {live.banner ? (
                      <figure className="space-y-1.5">
                        <div className="relative rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-950 aspect-[16/9] max-h-[420px] w-full">
                          <img
                            src={live.banner}
                            alt={live.bannerAlt || live.title}
                            title={live.bannerTitle || undefined}
                            onLoad={(e) => {
                              const nw = e.currentTarget.naturalWidth;
                              const nh = e.currentTarget.naturalHeight;
                              if (nw && nh) {
                                setBannerNaturalDims({ width: nw, height: nh });
                              }
                            }}
                            className={`h-full w-full object-cover transition-opacity ${uploadingBanner ? 'opacity-40' : ''}`}
                          />
                          {uploadingBanner && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 text-white">
                              <Loader2 className="h-7 w-7 animate-spin" />
                              <span className="text-xs font-bold">Uploading new banner image...</span>
                            </div>
                          )}
                          {canEditInline && (
                            <div className="absolute top-3 right-3 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={uploadingBanner}
                                onClick={() => bannerInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF2E63] hover:bg-[#e11d48] px-3.5 py-1.5 text-xs font-bold text-white shadow-md cursor-pointer disabled:opacity-60"
                              >
                                {uploadingBanner ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <UploadCloud className="h-3.5 w-3.5" />
                                )}
                                <span>{uploadingBanner ? 'Uploading...' : 'Upload New Image'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedMediaTarget({ type: 'banner', index: 0 });
                                  setShowMediaInputs((v) => !v);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-black/75 hover:bg-black px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs cursor-pointer"
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                <span>{showMediaInputs ? 'Close Image SEO' : 'Image SEO & Media'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                        {live.bannerCaption && (
                          <figcaption className="text-xs text-zinc-500 px-1 italic">
                            {live.bannerCaption}
                          </figcaption>
                        )}
                      </figure>
                    ) : canEditInline ? (
                      <div className="rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50 p-8 text-center space-y-2.5">
                        <UploadCloud className="h-8 w-8 text-zinc-400 mx-auto" />
                        <p className="text-xs font-bold text-zinc-700">No Event Banner Uploaded</p>
                        <p className="text-[11px] text-zinc-500">JPG, PNG, or WEBP up to 10 MB</p>
                        <button
                          type="button"
                          disabled={uploadingBanner}
                          onClick={() => bannerInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                        >
                          {uploadingBanner ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <UploadCloud className="h-3.5 w-3.5" />
                          )}
                          <span>{uploadingBanner ? 'Uploading...' : 'Upload Banner Image'}</span>
                        </button>
                      </div>
                    ) : null}

                    {/* Quick Inline WordPress-Style Image SEO + Promo Media Editor Strip */}
                    {canEditInline && (showMediaInputs || !live.banner) && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-3">
                        {renderAttachmentDetailsPanel({ allowClose: true })}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                              Promo Video URL (YouTube / Vimeo)
                            </label>
                            <input
                              type="url"
                              value={form.promoVideoUrl}
                              onChange={(e) => setForm((p) => ({ ...p, promoVideoUrl: e.target.value }))}
                              placeholder="https://www.youtube.com/watch?v=..."
                              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-[#FF2E63]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                              Brochure PDF
                            </label>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={uploadingBrochure}
                                onClick={() => brochureInputRef.current?.click()}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 px-3 py-1.5 text-xs font-bold text-zinc-800 cursor-pointer disabled:opacity-60"
                              >
                                {uploadingBrochure ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <UploadCloud className="h-3.5 w-3.5 text-[#FF2E63]" />
                                )}
                                <span>
                                  {uploadingBrochure
                                    ? 'Uploading PDF...'
                                    : form.brochurePdf
                                      ? 'Replace Brochure PDF'
                                      : 'Upload Brochure PDF'}
                                </span>
                              </button>
                              {form.brochurePdf && (
                                <>
                                  <a
                                    href={form.brochurePdf}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-2.5 py-1.5 text-xs font-bold text-indigo-600"
                                    title="View uploaded PDF"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => setForm((p) => ({ ...p, brochurePdf: '' }))}
                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-2 py-1.5 text-xs font-bold text-rose-600 cursor-pointer"
                                    title="Remove brochure PDF"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Gallery Strip (click any photo while editing to edit its SEO Attachment Details) */}
                    {((Array.isArray(live.gallery) && live.gallery.length > 0) || canEditInline) && (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {(live.gallery || []).map((imgUrl, idx) => {
                          const isSelectedGallery =
                            canEditInline &&
                            showMediaInputs &&
                            selectedMediaTarget.type === 'gallery' &&
                            selectedMediaTarget.index === idx;
                          const meta = Array.isArray(live.galleryMeta)
                            ? live.galleryMeta.find((m) => m?.url === imgUrl)
                            : null;
                          return (
                            <div
                              key={`${imgUrl}-${idx}`}
                              onClick={() => {
                                if (!canEditInline) return;
                                setSelectedMediaTarget({ type: 'gallery', index: idx });
                                setShowMediaInputs(true);
                              }}
                              className={`relative h-16 sm:h-20 rounded-xl overflow-hidden border bg-zinc-100 group ${
                                canEditInline ? 'cursor-pointer' : ''
                              } ${
                                isSelectedGallery
                                  ? 'border-[#FF2E63] ring-2 ring-[#FF2E63]/30'
                                  : 'border-zinc-200'
                              }`}
                              title={
                                canEditInline
                                  ? 'Click to edit Image SEO details (Alt, Title, Caption, Description)'
                                  : undefined
                              }
                            >
                              <img
                                src={imgUrl}
                                alt={meta?.alt || `Gallery ${idx + 1}`}
                                title={meta?.title || undefined}
                                className="h-full w-full object-cover"
                              />
                              {canEditInline && (
                                <>
                                  <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-white opacity-0 group-hover:opacity-100 transition-opacity">
                                    Edit SEO
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setForm((p) => ({
                                        ...p,
                                        gallery: p.gallery.filter((_, i) => i !== idx),
                                        galleryMeta: (p.galleryMeta || []).filter((m) => m?.url !== imgUrl)
                                      }));
                                      if (
                                        selectedMediaTarget.type === 'gallery' &&
                                        selectedMediaTarget.index === idx
                                      ) {
                                        setSelectedMediaTarget({ type: 'banner', index: 0 });
                                      }
                                    }}
                                    className="absolute top-1 right-1 h-5 w-5 rounded-full bg-rose-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                    title="Remove gallery image"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </>
                              )}
                            </div>
                          );
                        })}
                        {canEditInline && (
                          <button
                            type="button"
                            disabled={uploadingGallery}
                            onClick={() => galleryInputRef.current?.click()}
                            className="h-16 sm:h-20 rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 hover:border-[#FF2E63] hover:bg-rose-50/40 flex flex-col items-center justify-center gap-1 text-[10px] font-bold text-zinc-600 hover:text-[#FF2E63] transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {uploadingGallery ? (
                              <Loader2 className="h-4 w-4 animate-spin text-[#FF2E63]" />
                            ) : (
                              <UploadCloud className="h-4 w-4" />
                            )}
                            <span>{uploadingGallery ? 'Uploading...' : 'Add Photos'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Description & Excerpt (Inline WYSIWYG + Live Rendered Frontend View!) */}
                  <div className="space-y-3">
                    {canEditInline ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5 text-[#FF2E63]" /> Event Overview &amp; Description
                          </span>
                          <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 text-[11px] font-bold">
                            {[
                              { id: 'write', label: 'Edit Text' },
                              { id: 'split', label: 'Edit + Live Preview' },
                              { id: 'preview', label: 'Rendered Only' }
                            ].map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setDescMode(m.id)}
                                className={`px-2.5 py-1 rounded-md cursor-pointer transition-all ${
                                  descMode === m.id ? 'bg-white text-zinc-900 shadow-2xs' : 'text-zinc-500'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Short Excerpt Input */}
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
                            Short Summary / Excerpt
                          </label>
                          <textarea
                            rows={2}
                            value={form.excerpt}
                            onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                            placeholder="Brief 1-2 sentence overview of this exhibition..."
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-3 py-2 text-xs text-zinc-800 outline-none"
                          />
                        </div>

                        <div className={`grid gap-4 ${descMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                          {(descMode === 'write' || descMode === 'split') && (
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
                                Full Description (HTML or Plain Text)
                              </label>
                              <textarea
                                rows={10}
                                value={form.description}
                                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                                placeholder="Write full exhibition description..."
                                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-3.5 py-2.5 text-xs text-zinc-900 leading-relaxed outline-none font-mono"
                              />
                            </div>
                          )}
                          {(descMode === 'preview' || descMode === 'split') && (
                            <div className="rounded-xl border border-zinc-200 bg-white p-4 overflow-y-auto max-h-[300px]">
                              <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full mb-2">
                                Live Frontend Preview
                              </span>
                              {live.description ? (
                                /<[a-z][\s\S]*>/i.test(live.description) ? (
                                  <div
                                    className="prose prose-sm max-w-none text-zinc-700 leading-relaxed text-[13px]"
                                    dangerouslySetInnerHTML={{ __html: live.description }}
                                  />
                                ) : (
                                  <p className="text-[13px] text-zinc-700 leading-relaxed whitespace-pre-line">
                                    {live.description}
                                  </p>
                                )
                              ) : (
                                <p className="text-xs italic text-zinc-400">No description entered yet.</p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {live.excerpt && (
                          <p className="text-sm font-medium text-zinc-800 leading-relaxed bg-zinc-50 border border-zinc-100 rounded-xl p-3.5">
                            {live.excerpt}
                          </p>
                        )}
                        {live.description ? (
                          /<[a-z][\s\S]*>/i.test(live.description) ? (
                            <div
                              className="prose prose-sm max-w-none text-zinc-700 leading-relaxed"
                              dangerouslySetInnerHTML={{ __html: live.description }}
                            />
                          ) : (
                            <p className="text-sm text-zinc-700 leading-relaxed whitespace-pre-line">
                              {live.description}
                            </p>
                          )
                        ) : (
                          <p className="text-xs italic text-zinc-400">No description provided.</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* QUICK EVENT FACTS & LOGISTICS (Exact 2x2 Frontend Box from Screenshot 3!) */}
                  <div className="rounded-2xl border border-zinc-200 bg-zinc-50/60 p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#FFCC00]" />
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-700">
                        Quick Event Facts &amp; Logistics
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-zinc-200 bg-white p-3.5 flex items-start gap-3">
                        <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <Calendar className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">Dates</p>
                          <p className="text-xs font-bold text-zinc-900 mt-0.5 leading-snug">
                            {formatLongDateRange(live.startDate, live.endDate, live.dateTBA)}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-zinc-200 bg-white p-3.5 flex items-start gap-3">
                        <div className="h-8 w-8 rounded-lg bg-rose-50 text-[#FF2E63] flex items-center justify-center shrink-0">
                          <Clock className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">Hours</p>
                          <p className="text-xs font-bold text-zinc-900 mt-0.5 leading-snug">
                            {live.timings || '09:00 AM – 06:00 PM'}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-zinc-200 bg-white p-3.5 flex items-start gap-3">
                        <div className="h-8 w-8 rounded-lg bg-pink-50 text-[#FF2E63] flex items-center justify-center shrink-0">
                          <MapPin className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">Venue</p>
                          <p className="text-xs font-bold text-zinc-900 mt-0.5 leading-snug">
                            {[live.venue, live.address, live.city, live.country].filter(Boolean).join(', ') || 'Exhibition Center'}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-zinc-200 bg-white p-3.5 flex items-start gap-3">
                        <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                          <Tag className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                            Category &amp; Entry
                          </p>
                          <p className="text-xs font-bold text-zinc-900 mt-0.5 leading-snug">
                            {live.primaryCategory} • {passSummaryLabel}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ORGANISER PROFILE CARD (Frontend Mirror + Admin Make Public / Hide Toggle!) */}
                  {isCleanPreview && !live.showOrganizerDetails ? (
                    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/50 px-4 py-3 flex items-center justify-between gap-3 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-amber-800">
                        <Lock className="h-3.5 w-3.5" />
                        Organiser Details card is hidden from public visitors (default).
                      </span>
                      {canWriteEvent && (
                        <button
                          type="button"
                          onClick={handleToggleOrganizerVisibility}
                          disabled={togglingOrgVisibility}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                        >
                          <Globe className="h-3 w-3" /> Make Public
                        </button>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`p-4 sm:p-5 rounded-xl border space-y-3 shadow-2xs ${
                        live.showOrganizerDetails
                          ? 'border-zinc-200 bg-gradient-to-r from-zinc-50/80 via-white to-amber-50/20'
                          : 'border-dashed border-amber-300 bg-amber-50/20'
                      }`}
                    >
                      {/* Admin Privacy Banner on Card */}
                      {!isCleanPreview && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-200/70">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                              live.showOrganizerDetails
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {live.showOrganizerDetails ? (
                              <>
                                <Eye className="h-3 w-3" /> Organiser Details Public on User Page
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3" /> Hidden on User Page (Admin Only by Default)
                              </>
                            )}
                          </span>
                          {canWriteEvent && (
                            <button
                              type="button"
                              onClick={handleToggleOrganizerVisibility}
                              disabled={togglingOrgVisibility}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                                live.showOrganizerDetails
                                  ? 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100'
                                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
                              }`}
                            >
                              {togglingOrgVisibility ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : live.showOrganizerDetails ? (
                                <EyeOff className="h-3 w-3" />
                              ) : (
                                <Globe className="h-3 w-3" />
                              )}
                              <span>{live.showOrganizerDetails ? 'Hide from Public' : 'Make Public'}</span>
                            </button>
                          )}
                        </div>
                      )}

                      {canEditInline ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                                Organiser / Company Name
                              </label>
                              <input
                                type="text"
                                value={form.orgName}
                                onChange={(e) => setForm((p) => ({ ...p, orgName: e.target.value }))}
                                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-900 outline-none focus:border-[#FF2E63]"
                              />
                            </div>
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="block text-[10px] font-bold uppercase text-zinc-500">
                                  Organiser Email
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setForm((p) => ({
                                      ...p,
                                      orgAlternateEmails: [...(p.orgAlternateEmails || []), '']
                                    }))
                                  }
                                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#FF2E63] hover:underline cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" /> Add Alternate
                                </button>
                              </div>
                              <input
                                type="email"
                                value={form.orgEmail}
                                onChange={(e) => setForm((p) => ({ ...p, orgEmail: e.target.value }))}
                                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-[#FF2E63]"
                              />
                              {Array.isArray(form.orgAlternateEmails) && form.orgAlternateEmails.length > 0 && (
                                <div className="mt-2 space-y-1.5">
                                  {form.orgAlternateEmails.map((altMail, idx) => (
                                    <div key={idx} className="flex items-center gap-1.5">
                                      <input
                                        type="email"
                                        value={altMail}
                                        placeholder={`Alternate email #${idx + 1}`}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setForm((p) => {
                                            const next = [...(p.orgAlternateEmails || [])];
                                            next[idx] = val;
                                            return { ...p, orgAlternateEmails: next };
                                          });
                                        }}
                                        className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-900 outline-none focus:border-[#FF2E63]"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setForm((p) => ({
                                            ...p,
                                            orgAlternateEmails: (p.orgAlternateEmails || []).filter((_, i) => i !== idx)
                                          }))
                                        }
                                        className="p-1 text-zinc-400 hover:text-rose-600 cursor-pointer"
                                        title="Remove alternate email"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="block text-[10px] font-bold uppercase text-zinc-500">
                                  Organiser Phone
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setForm((p) => ({
                                      ...p,
                                      orgAlternatePhones: [...(p.orgAlternatePhones || []), '+91 ']
                                    }))
                                  }
                                  className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#FF2E63] hover:underline cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" /> Add Alternate
                                </button>
                              </div>
                              <input
                                type="text"
                                value={form.orgPhone}
                                onChange={(e) => setForm((p) => ({ ...p, orgPhone: e.target.value }))}
                                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-[#FF2E63]"
                              />
                              {Array.isArray(form.orgAlternatePhones) && form.orgAlternatePhones.length > 0 && (
                                <div className="mt-2 space-y-1.5">
                                  {form.orgAlternatePhones.map((altPhone, idx) => (
                                    <div key={idx} className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={altPhone}
                                        placeholder={`Alternate phone #${idx + 1} (e.g. +91 9876543210)`}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setForm((p) => {
                                            const next = [...(p.orgAlternatePhones || [])];
                                            next[idx] = val;
                                            return { ...p, orgAlternatePhones: next };
                                          });
                                        }}
                                        className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-900 outline-none focus:border-[#FF2E63]"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setForm((p) => ({
                                            ...p,
                                            orgAlternatePhones: (p.orgAlternatePhones || []).filter((_, i) => i !== idx)
                                          }))
                                        }
                                        className="p-1 text-zinc-400 hover:text-rose-600 cursor-pointer"
                                        title="Remove alternate phone"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                                Official Website
                              </label>
                              <input
                                type="url"
                                value={form.orgWebsite}
                                onChange={(e) => setForm((p) => ({ ...p, orgWebsite: e.target.value }))}
                                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-[#FF2E63]"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                              About Organiser
                            </label>
                            <textarea
                              rows={2}
                              value={form.orgDesc}
                              onChange={(e) => setForm((p) => ({ ...p, orgDesc: e.target.value }))}
                              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-[#FF2E63]"
                            />
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-xl bg-zinc-900 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                                {(live.orgDisplayName || 'O').charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-extrabold text-zinc-900">
                                    {live.orgDisplayName}
                                  </span>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    Verified Host
                                  </span>
                                </div>
                                <p className="text-xs text-zinc-500">Official Exhibition Organiser</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-3.5 py-1.5 rounded-xl bg-zinc-100 text-zinc-900 text-xs font-bold inline-flex items-center gap-1.5 border border-zinc-200">
                                <span>View All Events</span>
                                <ArrowRight className="h-3 w-3 text-zinc-500" />
                              </span>
                              {live.orgDisplayWebsite && (
                                <a
                                  href={live.orgDisplayWebsite}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                  <span>Official Website</span>
                                  <ExternalLink className="h-3 w-3 text-zinc-400" />
                                </a>
                              )}
                            </div>
                          </div>
                          {live.orgDesc && (
                            <p className="text-xs text-zinc-600 leading-relaxed pt-1">{live.orgDesc}</p>
                          )}
                          {(live.orgDisplayEmail ||
                            live.orgDisplayPhone ||
                            (Array.isArray(live.orgAlternateEmails) && live.orgAlternateEmails.length > 0) ||
                            (Array.isArray(live.orgAlternatePhones) && live.orgAlternatePhones.length > 0)) && (
                            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 pt-2 border-t border-zinc-100">
                              {live.orgDisplayEmail && (
                                <span className="flex items-center gap-1.5">
                                  <Mail className="h-3.5 w-3.5 text-zinc-400" />
                                  <span>{live.orgDisplayEmail}</span>
                                </span>
                              )}
                              {Array.isArray(live.orgAlternateEmails) &&
                                live.orgAlternateEmails.map((altMail, idx) => (
                                  <span key={`alt-email-${idx}`} className="flex items-center gap-1.5">
                                    <Mail className="h-3.5 w-3.5 text-zinc-400" />
                                    <span>{altMail}</span>
                                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-500">Alt</span>
                                  </span>
                                ))}
                              {live.orgDisplayPhone && (
                                <span className="flex items-center gap-1.5">
                                  <Phone className="h-3.5 w-3.5 text-zinc-400" />
                                  <span>{live.orgDisplayPhone}</span>
                                </span>
                              )}
                              {Array.isArray(live.orgAlternatePhones) &&
                                live.orgAlternatePhones.map((altPhone, idx) => (
                                  <span key={`alt-phone-${idx}`} className="flex items-center gap-1.5">
                                    <Phone className="h-3.5 w-3.5 text-zinc-400" />
                                    <span>{altPhone}</span>
                                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-500">Alt</span>
                                  </span>
                                ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* CONVENTION VENUE & EVENT LOCATION CARD (Exact Frontend Card!) */}
                  <div className="p-5 rounded-2xl border border-zinc-200/90 bg-white space-y-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-rose-50 text-[#FF2E63] flex items-center justify-center shrink-0 border border-rose-100">
                          <Building2 className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-extrabold text-zinc-900">
                            Convention Venue &amp; Event Location
                          </h3>
                          <p className="text-[11px] text-zinc-500">Official host facility &amp; physical location</p>
                        </div>
                      </div>
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1 text-[11px] font-bold text-[#FF2E63]"
                      >
                        <MapPin className="h-3 w-3" />
                        <span>Open Maps</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    {canEditInline ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                              Venue Name
                            </label>
                            <input
                              type="text"
                              value={form.venue}
                              onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-3 py-1.5 text-xs font-semibold text-zinc-900 outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                              Full Street Address
                            </label>
                            <input
                              type="text"
                              value={form.address}
                              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-3 py-1.5 text-xs text-zinc-900 outline-none"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">City</label>
                            <input
                              type="text"
                              value={form.city}
                              onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">State</label>
                            <input
                              type="text"
                              value={form.state}
                              onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Country</label>
                            <input
                              type="text"
                              value={form.country}
                              onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Lat</label>
                            <input
                              type="number"
                              step="any"
                              value={form.lat}
                              onChange={(e) => setForm((p) => ({ ...p, lat: e.target.value }))}
                              placeholder="19.065"
                              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Lng</label>
                            <input
                              type="number"
                              step="any"
                              value={form.lng}
                              onChange={(e) => setForm((p) => ({ ...p, lng: e.target.value }))}
                              placeholder="72.868"
                              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-base font-black text-zinc-950">
                            {live.venue || live.city || 'Exhibition Center'}
                          </h4>
                          <span className="text-xs font-bold text-indigo-600">View Venue Profile →</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {live.city && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-[11px] font-bold text-zinc-800">
                              <MapPin className="h-3 w-3 text-[#FF2E63]" /> {live.city}
                            </span>
                          )}
                          {live.state && (
                            <span className="inline-flex items-center rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">
                              {live.state}
                            </span>
                          )}
                          {live.country && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">
                              <Globe className="h-3 w-3 text-blue-500" /> {live.country}
                            </span>
                          )}
                        </div>
                        <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5">
                          <p className="text-[11px] font-bold text-zinc-800 flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-[#FF2E63]" /> Official Physical Address
                          </p>
                          <p className="text-xs text-zinc-600 mt-1">
                            {live.address || [live.venue, live.city, live.state, live.country].filter(Boolean).join(', ')}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Schedules / Agenda Card */}
                {(live.schedules.length > 0 || canEditInline) && (
                  <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-3.5">
                    <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-[#FF2E63]" />
                      Event Schedule &amp; Agenda ({live.schedules.length})
                    </h3>
                    {live.schedules.length > 0 ? (
                      <div className="space-y-2">
                        {live.schedules.map((sch, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/60 px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-bold text-zinc-900">{sch.name || 'Session'}</span>
                              {sch.date && <span className="ml-2 text-zinc-500">• {sch.date}</span>}
                            </div>
                            {canEditInline && (
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((p) => ({
                                    ...p,
                                    schedules: p.schedules.filter((_, i) => i !== idx)
                                  }))
                                }
                                className="text-rose-500 hover:text-rose-700 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-400">No schedule items added yet.</p>
                    )}
                    {canEditInline && (
                      <div className="space-y-2 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            value={newSchedule.name}
                            onChange={(e) => setNewSchedule((p) => ({ ...p, name: e.target.value }))}
                            placeholder="Session / Day title"
                            className="sm:col-span-4 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-3 py-1.5 text-xs outline-none"
                          />
                          <select
                            value={newSchedule.dayOption}
                            onChange={(e) =>
                              setNewSchedule((p) => ({
                                ...p,
                                dayOption: e.target.value,
                                ...(e.target.value !== '__custom__' ? { customDate: '' } : {})
                              }))
                            }
                            className="sm:col-span-3 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-2.5 py-1.5 text-xs text-zinc-800 outline-none cursor-pointer"
                          >
                            <option value="">Select Day / Date</option>
                            {eventScheduleDayOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                            <option value="__custom__">Pick Custom Date...</option>
                          </select>
                          <select
                            value={newSchedule.time}
                            onChange={(e) => setNewSchedule((p) => ({ ...p, time: e.target.value }))}
                            className="sm:col-span-3 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-2.5 py-1.5 text-xs text-zinc-800 outline-none cursor-pointer"
                          >
                            <option value="">Select Time (optional)</option>
                            {SCHEDULE_TIME_OPTIONS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              if (!newSchedule.name.trim()) return;
                              setForm((p) => ({
                                ...p,
                                schedules: [
                                  ...p.schedules,
                                  {
                                    name: newSchedule.name.trim(),
                                    date: buildScheduleDateText(newSchedule)
                                  }
                                ]
                              }));
                              setNewSchedule({ name: '', dayOption: '', customDate: '', time: '' });
                            }}
                            className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add
                          </button>
                        </div>
                        {newSchedule.dayOption === '__custom__' && (
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-zinc-500">Custom Date:</span>
                            <input
                              type="date"
                              value={newSchedule.customDate}
                              onChange={(e) => setNewSchedule((p) => ({ ...p, customDate: e.target.value }))}
                              className="rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white focus:border-[#FF2E63] px-2.5 py-1 text-xs outline-none"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Sponsors Card */}
                {(live.sponsorsList.length > 0 || canEditInline) && (
                  <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-3.5">
                    <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                      <Award className="h-4 w-4 text-[#FF2E63]" />
                      Sponsors &amp; Partners ({live.sponsorsList.length})
                    </h3>
                    {live.sponsorsList.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {live.sponsorsList.map((sp, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {sp.logo ? (
                                <img
                                  src={sp.logo}
                                  alt={sp.name}
                                  className="h-9 w-9 rounded-lg object-contain bg-white border border-zinc-200 p-0.5 shrink-0"
                                />
                              ) : (
                                <div className="h-9 w-9 rounded-lg bg-amber-50 text-amber-700 font-bold flex items-center justify-center shrink-0">
                                  {(sp.name || 'S').charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-bold text-zinc-900 truncate">{sp.name}</p>
                                <p className="text-[10px] text-zinc-500">{sp.tier || 'Sponsor'}</p>
                              </div>
                            </div>
                            {canEditInline && (
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((p) => ({
                                    ...p,
                                    sponsorsList: p.sponsorsList.filter((_, i) => i !== idx)
                                  }))
                                }
                                className="text-rose-500 hover:text-rose-700 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-400">No sponsors added yet.</p>
                    )}
                    {canEditInline && (
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                        <input
                          type="text"
                          value={newSponsor.name}
                          onChange={(e) => setNewSponsor((p) => ({ ...p, name: e.target.value }))}
                          placeholder="Sponsor name"
                          className="rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white px-2.5 py-1.5 text-xs outline-none"
                        />
                        <input
                          type="text"
                          value={newSponsor.tier}
                          onChange={(e) => setNewSponsor((p) => ({ ...p, tier: e.target.value }))}
                          placeholder="Tier"
                          className="rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white px-2.5 py-1.5 text-xs outline-none"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={uploadingSponsorLogo}
                            onClick={() => sponsorLogoInputRef.current?.click()}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 cursor-pointer disabled:opacity-60"
                          >
                            {uploadingSponsorLogo ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : newSponsor.logo ? (
                              <img
                                src={newSponsor.logo}
                                alt="Logo"
                                className="h-4 w-4 rounded object-contain"
                              />
                            ) : (
                              <UploadCloud className="h-3.5 w-3.5 text-[#FF2E63]" />
                            )}
                            <span>
                              {uploadingSponsorLogo
                                ? 'Uploading...'
                                : newSponsor.logo
                                  ? 'Change Logo'
                                  : 'Upload Logo'}
                            </span>
                          </button>
                          {newSponsor.logo && (
                            <button
                              type="button"
                              onClick={() => setNewSponsor((p) => ({ ...p, logo: '' }))}
                              className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-500 hover:text-rose-700 cursor-pointer"
                              title="Clear logo"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (!newSponsor.name.trim()) return;
                            setForm((p) => ({
                              ...p,
                              sponsorsList: [
                                ...p.sponsorsList,
                                { ...newSponsor, name: newSponsor.name.trim(), tier: newSponsor.tier.trim() || 'Our Sponsors' }
                              ]
                            }));
                            setNewSponsor({ name: '', tier: 'Our Sponsors', link: '', logo: '' });
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Sponsor
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* FAQs Card */}
                {(live.faqsList.length > 0 || canEditInline) && (
                  <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-3.5">
                    <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-[#FF2E63]" />
                      Frequently Asked Questions ({live.faqsList.length})
                    </h3>
                    {live.faqsList.length > 0 ? (
                      <div className="space-y-2.5">
                        {live.faqsList.map((faq, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5 text-xs flex items-start justify-between gap-3"
                          >
                            <div className="space-y-1">
                              <p className="font-bold text-zinc-900">Q: {faq.question}</p>
                              <p className="text-zinc-600 leading-relaxed">{faq.answer}</p>
                            </div>
                            {canEditInline && (
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((p) => ({
                                    ...p,
                                    faqsList: p.faqsList.filter((_, i) => i !== idx)
                                  }))
                                }
                                className="text-rose-500 hover:text-rose-700 shrink-0 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-400">No FAQs added yet.</p>
                    )}
                    {canEditInline && (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          value={newFaq.question}
                          onChange={(e) => setNewFaq((p) => ({ ...p, question: e.target.value }))}
                          placeholder="FAQ Question"
                          className="w-full rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-1.5 text-xs outline-none"
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newFaq.answer}
                            onChange={(e) => setNewFaq((p) => ({ ...p, answer: e.target.value }))}
                            placeholder="FAQ Answer"
                            className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 focus:bg-white px-3 py-1.5 text-xs outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newFaq.question.trim() || !newFaq.answer.trim()) return;
                              setForm((p) => ({
                                ...p,
                                faqsList: [
                                  ...p.faqsList,
                                  { question: newFaq.question.trim(), answer: newFaq.answer.trim() }
                                ]
                              }));
                              setNewFaq({ question: '', answer: '' });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add FAQ
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* =========================================================== */}
            {/* TAB: VIRTUAL HUB & LIVE STREAM                              */}
            {/* =========================================================== */}
            {activeTab === 'virtual' && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
                <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Radio className="h-4 w-4 text-[#FF2E63]" />
                    <h3 className="text-sm font-extrabold text-zinc-900">Virtual Hub &amp; Live Stream Settings</h3>
                  </div>
                  <span className="rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-[11px] font-bold text-zinc-700 capitalize">
                    Format: {live.eventType || 'physical'}
                  </span>
                </div>

                {canEditInline ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-4">
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-zinc-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.livestream.enabled}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, livestream: { ...p.livestream, enabled: e.target.checked } }))
                          }
                        />
                        Enable Livestream
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-zinc-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.virtualSettings.enableVirtualBooths}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              virtualSettings: { ...p.virtualSettings, enableVirtualBooths: e.target.checked }
                            }))
                          }
                        />
                        Enable Virtual Booths
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-zinc-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.virtualSettings.enableLiveChat}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              virtualSettings: { ...p.virtualSettings, enableLiveChat: e.target.checked }
                            }))
                          }
                        />
                        Enable Live Chat
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-zinc-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.virtualSettings.allowVirtualRegistration}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              virtualSettings: { ...p.virtualSettings, allowVirtualRegistration: e.target.checked }
                            }))
                          }
                        />
                        Allow Virtual Registration
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Provider</label>
                        <select
                          value={form.livestream.provider}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, livestream: { ...p.livestream, provider: e.target.value } }))
                          }
                          className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold outline-none"
                        >
                          <option value="youtube">YouTube Live</option>
                          <option value="vimeo">Vimeo</option>
                          <option value="zoom">Zoom</option>
                          <option value="custom">Custom Embed</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Stream Status</label>
                        <select
                          value={form.livestream.status}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, livestream: { ...p.livestream, status: e.target.value } }))
                          }
                          className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold outline-none"
                        >
                          <option value="upcoming">Upcoming</option>
                          <option value="live">Live Now</option>
                          <option value="ended">Ended</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Stream URL</label>
                        <input
                          type="url"
                          value={form.livestream.streamUrl}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, livestream: { ...p.livestream, streamUrl: e.target.value } }))
                          }
                          placeholder="https://youtube.com/..."
                          className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                      <span className="text-[10px] font-bold uppercase text-zinc-400">Livestream</span>
                      <p className="font-bold text-zinc-900 mt-0.5">
                        {live.livestream?.enabled
                          ? `Enabled (${live.livestream.provider || 'youtube'} • ${live.livestream.status || 'upcoming'})`
                          : 'Disabled'}
                      </p>
                      {live.livestream?.streamUrl && (
                        <a
                          href={live.livestream.streamUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#FF2E63] font-semibold hover:underline break-all mt-1 inline-block"
                        >
                          {live.livestream.streamUrl}
                        </a>
                      )}
                    </div>
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                      <span className="text-[10px] font-bold uppercase text-zinc-400">Virtual Features</span>
                      <p className="font-semibold text-zinc-800 mt-0.5">
                        Booths: {live.virtualSettings?.enableVirtualBooths ? 'On' : 'Off'} • Live Chat:{' '}
                        {live.virtualSettings?.enableLiveChat ? 'On' : 'Off'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* =========================================================== */}
            {/* TAB: TICKETING & DEALS                                      */}
            {/* =========================================================== */}
            {activeTab === 'deals' && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                    <Ticket className="h-4 w-4 text-[#FF2E63]" /> Visitor Pass &amp; Ticketing Setup
                  </h3>
                  <span className="rounded-full bg-[#FFCC00]/30 border border-amber-300 px-3 py-0.5 text-xs font-extrabold text-zinc-900">
                    {passSummaryLabel}
                  </span>
                </div>

                {canEditInline ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Ticketing Mode</label>
                      <select
                        value={form.ticketingMode}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            ticketingMode: e.target.value,
                            isFreeEvent: e.target.value === 'free'
                          }))
                        }
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-bold outline-none"
                      >
                        <option value="free">Free Visitor Pass</option>
                        <option value="paid">Paid Ticket</option>
                        <option value="free_then_paid">Free Early Access → Paid</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Currency</label>
                      <select
                        value={form.currency}
                        onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-bold outline-none"
                      >
                        {POPULAR_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Ticket Price</label>
                      <input
                        type="number"
                        min="0"
                        value={form.paidTicketPrice}
                        onChange={(e) => setForm((p) => ({ ...p, paidTicketPrice: e.target.value }))}
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-bold outline-none"
                      />
                    </div>
                    {form.ticketingMode === 'free_then_paid' && (
                      <>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                            Free Early Pass Quota
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={form.freePassQuota}
                            onChange={(e) => setForm((p) => ({ ...p, freePassQuota: e.target.value }))}
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                            Free Cutoff Date
                          </label>
                          <input
                            type="date"
                            value={form.freePassUntil}
                            onChange={(e) => setForm((p) => ({ ...p, freePassUntil: e.target.value }))}
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                          />
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                      <span className="text-[10px] font-bold uppercase text-zinc-400">Mode</span>
                      <p className="font-extrabold text-zinc-900 uppercase mt-0.5">
                        {String(live.ticketingMode || 'free').replace(/_/g, ' ')}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                      <span className="text-[10px] font-bold uppercase text-zinc-400">Price</span>
                      <p className="font-extrabold text-zinc-900 mt-0.5">
                        {live.ticketingMode === 'free' ? 'Free' : `${currSymbol}${live.paidTicketPrice || 0}`}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                      <span className="text-[10px] font-bold uppercase text-zinc-400">Free Pass Quota</span>
                      <p className="font-extrabold text-zinc-900 mt-0.5">
                        {live.freePassQuota > 0 ? `${event.freePassClaimedCount || 0} / ${live.freePassQuota}` : 'Unlimited'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* =========================================================== */}
            {/* TAB: MEDIA & SOCIALS                                        */}
            {/* =========================================================== */}
            {activeTab === 'media' && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
                <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2 border-b border-zinc-100 pb-3">
                  <ImageIcon className="h-4 w-4 text-[#FF2E63]" /> Media Gallery, Brochure &amp; Social Profiles
                </h3>

                {canEditInline ? (
                  <div className="space-y-5">
                    {/* WordPress-Style Attachment Details (Image SEO) Editor */}
                    {renderAttachmentDetailsPanel({ allowClose: false })}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Promo Video URL</label>
                        <input
                          type="url"
                          value={form.promoVideoUrl}
                          onChange={(e) => setForm((p) => ({ ...p, promoVideoUrl: e.target.value }))}
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Brochure PDF</label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={uploadingBrochure}
                            onClick={() => brochureInputRef.current?.click()}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 px-3 py-2 text-xs font-bold text-zinc-800 cursor-pointer disabled:opacity-60"
                          >
                            {uploadingBrochure ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <UploadCloud className="h-3.5 w-3.5 text-[#FF2E63]" />
                            )}
                            <span>
                              {uploadingBrochure
                                ? 'Uploading PDF...'
                                : form.brochurePdf
                                  ? 'Replace Brochure PDF'
                                  : 'Upload Brochure PDF'}
                            </span>
                          </button>
                          {form.brochurePdf && (
                            <>
                              <a
                                href={form.brochurePdf}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 p-2 text-indigo-600"
                                title="Open Brochure PDF"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => setForm((p) => ({ ...p, brochurePdf: '' }))}
                                className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 p-2 text-rose-600 cursor-pointer"
                                title="Remove Brochure PDF"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Gallery Manager (click any image to edit its SEO details above) */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-[10px] font-bold uppercase text-zinc-500">
                          Gallery Images ({form.gallery.length}) — click any photo to edit SEO details above
                        </label>
                        <button
                          type="button"
                          disabled={uploadingGallery}
                          onClick={() => galleryInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
                        >
                          {uploadingGallery ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <UploadCloud className="h-3.5 w-3.5" />
                          )}
                          <span>{uploadingGallery ? 'Uploading...' : 'Upload Gallery Images'}</span>
                        </button>
                      </div>
                      {form.gallery.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                          {form.gallery.map((u, idx) => {
                            const isSelected =
                              selectedMediaTarget.type === 'gallery' && selectedMediaTarget.index === idx;
                            return (
                              <div
                                key={idx}
                                onClick={() => setSelectedMediaTarget({ type: 'gallery', index: idx })}
                                className={`relative h-20 rounded-xl overflow-hidden border cursor-pointer group ${
                                  isSelected
                                    ? 'border-[#FF2E63] ring-2 ring-[#FF2E63]/30'
                                    : 'border-zinc-200'
                                }`}
                              >
                                <img src={u} alt={`Gallery ${idx + 1}`} className="h-full w-full object-cover" />
                                <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                  {isSelected ? 'Editing SEO' : 'Edit SEO'}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setForm((p) => ({
                                      ...p,
                                      gallery: p.gallery.filter((_, i) => i !== idx),
                                      galleryMeta: (p.galleryMeta || []).filter((m) => m?.url !== u)
                                    }));
                                    if (selectedMediaTarget.type === 'gallery' && selectedMediaTarget.index === idx) {
                                      setSelectedMediaTarget({ type: 'banner', index: 0 });
                                    }
                                  }}
                                  className="absolute top-1 right-1 h-5 w-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div
                          onClick={() => !uploadingGallery && galleryInputRef.current?.click()}
                          className="rounded-xl border-2 border-dashed border-zinc-200 bg-zinc-50 hover:border-[#FF2E63] p-5 text-center cursor-pointer transition-colors"
                        >
                          <UploadCloud className="h-6 w-6 text-zinc-400 mx-auto mb-1" />
                          <p className="text-xs font-semibold text-zinc-600">
                            Click to upload one or more event gallery images
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Social Links */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
                      {socialsEntries.map((s) => (
                        <div key={s.key}>
                          <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">{s.label}</label>
                          <input
                            type="url"
                            value={form.socials[s.key] || ''}
                            onChange={(e) =>
                              setForm((p) => ({ ...p, socials: { ...p.socials, [s.key]: e.target.value } }))
                            }
                            placeholder={`https://${s.key}.com/...`}
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 text-xs">
                    {live.promoVideoUrl && (
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 flex items-center justify-between gap-2">
                        <span className="font-bold text-zinc-800 flex items-center gap-1.5">
                          <Video className="h-4 w-4 text-[#FF2E63]" /> Promo Video
                        </span>
                        <a
                          href={live.promoVideoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 font-bold hover:underline inline-flex items-center gap-1"
                        >
                          Open Video <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                    {live.brochurePdf && (
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 flex items-center justify-between gap-2">
                        <span className="font-bold text-zinc-800 flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-[#FF2E63]" /> Event Brochure PDF
                        </span>
                        <a
                          href={live.brochurePdf}
                          target="_blank"
                          rel="noreferrer"
                          className="text-indigo-600 font-bold hover:underline inline-flex items-center gap-1"
                        >
                          Open PDF <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                    {filledSocials.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {filledSocials.map((s) => (
                          <a
                            key={s.key}
                            href={s.value}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 px-3 py-1.5 font-bold text-zinc-800"
                          >
                            <Share2 className="h-3 w-3 text-[#FF2E63]" /> {s.label}
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="text-zinc-400">No social media links configured.</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* =========================================================== */}
            {/* TAB: SEO & TAXONOMY                                         */}
            {/* =========================================================== */}
            {activeTab === 'seo' && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
                <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2 border-b border-zinc-100 pb-3">
                  <Search className="h-4 w-4 text-[#FF2E63]" /> Search Engine Preview, Categories &amp; Tags
                </h3>

                {/* Live Google SERP Preview */}
                <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Google Search Preview
                  </p>
                  <p className="text-xs text-emerald-700 font-medium truncate">
                    https://visitexpo.in/event/{live.slug}/
                  </p>
                  <p className="text-base font-bold text-blue-700 leading-snug">
                    {live.seo?.metaTitle || `${live.title} | VisitExpo`}
                  </p>
                  <p className="text-xs text-zinc-600 line-clamp-2">
                    {live.seo?.metaDescription ||
                      live.excerpt ||
                      `Discover ${live.title} at ${live.venue || live.city}. Register for visitor passes and exhibitor booths on VisitExpo.`}
                  </p>
                </div>

                {canEditInline ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                          All Categories (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={form.categoriesText}
                          onChange={(e) => setForm((p) => ({ ...p, categoriesText: e.target.value }))}
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                          Industry Sector
                        </label>
                        <input
                          type="text"
                          value={form.industry}
                          onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))}
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                          Tags (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={form.tagsText}
                          onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))}
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Meta Title</label>
                        <input
                          type="text"
                          value={form.seo.metaTitle}
                          onChange={(e) => setForm((p) => ({ ...p, seo: { ...p.seo, metaTitle: e.target.value } }))}
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Focus Keyword</label>
                        <input
                          type="text"
                          value={form.seo.focusKeyword}
                          onChange={(e) => setForm((p) => ({ ...p, seo: { ...p.seo, focusKeyword: e.target.value } }))}
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">Meta Description</label>
                      <textarea
                        rows={2}
                        value={form.seo.metaDescription}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, seo: { ...p.seo, metaDescription: e.target.value } }))
                        }
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div className="flex flex-wrap gap-1.5">
                      {live.categoriesArr.map((cat, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700"
                        >
                          {cat}
                        </span>
                      ))}
                      {live.tagsArr.map((t, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                    {live.seo?.focusKeyword && (
                      <p className="text-zinc-600">
                        <strong className="text-zinc-900">Focus Keyword:</strong> {live.seo.focusKeyword}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'engagements' && (
              <div className="space-y-5">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs">
                    <div className="text-[11px] font-bold uppercase text-zinc-500">Interested</div>
                    <div className="text-2xl font-black text-zinc-950 mt-1">
                      {(event?.liveStats?.interestedCount ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs">
                    <div className="text-[11px] font-bold uppercase text-zinc-500">Followers</div>
                    <div className="text-2xl font-black text-zinc-950 mt-1">
                      {(event?.liveStats?.followersCount ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs">
                    <div className="text-[11px] font-bold uppercase text-zinc-500">Booth Requests</div>
                    <div className="text-2xl font-black text-[#FF2E63] mt-1">
                      {(event?.liveStats?.boothRequestsCount ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs">
                    <div className="text-[11px] font-bold uppercase text-zinc-500">Visitor Passes</div>
                    <div className="text-2xl font-black text-emerald-600 mt-1">
                      {(event?.liveStats?.visitorPassRequestsCount ?? 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Interested & Followers List */}
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                    <h3 className="text-sm font-extrabold text-zinc-950 flex items-center gap-2">
                      <Users className="h-4 w-4 text-[#FF2E63]" />
                      Interested Users &amp; Followers ({(event?.liveEngagements || []).length})
                    </h3>
                    <Link
                      href={`/attendees?slug=${encodeURIComponent(event?.slug || '')}`}
                      className="text-xs font-bold text-[#FF2E63] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Open Full Attendees Directory</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>

                  {(event?.liveEngagements || []).length === 0 ? (
                    <p className="text-xs text-zinc-500 py-6 text-center">
                      No interested users or followers recorded for this event yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100 max-h-[380px] overflow-y-auto">
                      {(event.liveEngagements || []).map((eng) => {
                        const isInt = Boolean(eng.isInterested || ['interested', 'both'].includes(eng.type));
                        const isFol = Boolean(eng.isFollowed || ['follower', 'both'].includes(eng.type));
                        return (
                          <div key={eng._id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-bold text-zinc-900 flex items-center gap-1.5 flex-wrap">
                                <span>{eng.userName}</span>
                                {eng.isDummy && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-100 text-amber-800 border border-amber-300">
                                    <Tag className="h-2.5 w-2.5" /> Dummy
                                  </span>
                                )}
                              </div>
                              {!eng.isDummy && (eng.userEmail || eng.userPhone || eng.userCompany) && (
                                <div className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-2">
                                  {eng.userCompany && <span>{eng.userCompany}</span>}
                                  {eng.userEmail && (
                                    <span className="inline-flex items-center gap-1">
                                      <Mail className="h-3 w-3 text-zinc-400" /> {eng.userEmail}
                                    </span>
                                  )}
                                  {eng.userPhone && (
                                    <span className="inline-flex items-center gap-1">
                                      <Phone className="h-3 w-3 text-zinc-400" /> {eng.userPhone}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isInt && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="h-3 w-3" /> {eng.isDummy ? 'Dummy Interest' : 'Interested'}
                                </span>
                              )}
                              {isFol && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                  <Bell className="h-3 w-3" /> {eng.isDummy ? 'Dummy Follow' : 'Follower'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Booth Requests List */}
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                    <h3 className="text-sm font-extrabold text-zinc-950 flex items-center gap-2">
                      <Store className="h-4 w-4 text-[#FF2E63]" />
                      Booth Requests ({event?.liveStats?.boothRequestsCount ?? 0})
                    </h3>
                    <Link
                      href="/booth-requests"
                      className="text-xs font-bold text-[#FF2E63] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Manage All Booth Requests</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>

                  {(event?.liveBoothRequests || []).length === 0 ? (
                    <p className="text-xs text-zinc-500 py-6 text-center">
                      No booth or stall booking requests submitted for this event yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-zinc-100 max-h-[380px] overflow-y-auto">
                      {(event.liveBoothRequests || []).map((req) => (
                        <div key={req._id} className="py-3 flex flex-wrap items-start justify-between gap-3 text-xs">
                          <div className="min-w-0 space-y-1">
                            <div className="font-bold text-zinc-900 flex items-center gap-2 flex-wrap">
                              <span>{req.name}</span>
                              {req.company && (
                                <span className="text-[11px] font-semibold text-zinc-500">• {req.company}</span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-500 flex flex-wrap items-center gap-2.5">
                              {req.email && (
                                <span className="inline-flex items-center gap-1">
                                  <Mail className="h-3 w-3 text-zinc-400" /> {req.email}
                                </span>
                              )}
                              {req.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <Phone className="h-3 w-3 text-zinc-400" /> {req.phone}
                                </span>
                              )}
                              {(req.stallType || req.stallSize) && (
                                <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-semibold">
                                  {[req.stallType, req.stallSize].filter(Boolean).join(' • ')}
                                </span>
                              )}
                            </div>
                            {req.message && (
                              <p className="text-[11px] text-zinc-600 line-clamp-2">{req.message}</p>
                            )}
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {req.status || 'pending'}
                            </span>
                            {req.createdAt && (
                              <span className="text-[10px] text-zinc-400">
                                {new Date(req.createdAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* =============================================================== */}
          {/* RIGHT 4 COLUMNS (Frontend Pass Card + Admin Organiser & Sync)   */}
          {/* =============================================================== */}
          <div className="lg:col-span-4 space-y-5">
            {/* Frontend Event Registration & Visitor Pass Card (Exact mirror of Screenshot 3!) */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs space-y-4">
              <div className="space-y-1">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#FF2E63]">
                  Visitor Pass &amp; Registration
                </p>
                <h3 className="text-base font-black text-zinc-950">{passSummaryLabel}</h3>
                <p className="text-xs text-zinc-500">
                  {formatDateRangeFrontend(live.startDate, live.endDate, live.dateTBA)} • {live.city || 'India'}
                </p>
              </div>

              {canEditInline && (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase text-zinc-500">
                    <span>Quick Ticketing Edit</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('deals')}
                      className="text-[#FF2E63] hover:underline cursor-pointer"
                    >
                      All Options →
                    </button>
                  </div>
                  <select
                    value={form.ticketingMode}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        ticketingMode: e.target.value,
                        isFreeEvent: e.target.value === 'free'
                      }))
                    }
                    className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none"
                  >
                    <option value="free">Free Visitor Pass</option>
                    <option value="paid">Paid Ticket</option>
                    <option value="free_then_paid">Free Early Access → Paid</option>
                  </select>
                  {form.ticketingMode !== 'free' && (
                    <div className="flex gap-2">
                      <select
                        value={form.currency}
                        onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
                        className="w-24 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs font-bold outline-none"
                      >
                        {POPULAR_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={form.paidTicketPrice}
                        onChange={(e) => setForm((p) => ({ ...p, paidTicketPrice: e.target.value }))}
                        placeholder="Price"
                        className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('engagements')}
                className="w-full rounded-xl bg-[#FFCC00] hover:bg-[#f2c200] py-3 text-center text-xs font-extrabold text-zinc-950 shadow-2xs transition-colors cursor-pointer"
              >
                Request Visitor Pass ({(event?.liveStats?.visitorPassRequestsCount ?? 0).toLocaleString()})
              </button>
            </div>

            {/* Admin-Only Organiser Details & Visibility Control Card */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#FF2E63]" /> Organiser (Admin View)
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                    live.showOrganizerDetails
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {live.showOrganizerDetails ? (
                    <>
                      <Eye className="h-3 w-3" /> Public
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3" /> Hidden
                    </>
                  )}
                </span>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 flex items-center justify-between gap-2">
                <p className="text-[11px] text-zinc-600 leading-snug">
                  {live.showOrganizerDetails
                    ? 'Visible publicly on the event page.'
                    : 'Hidden from public visitors by default.'}
                </p>
                {canWriteEvent && (
                  <button
                    type="button"
                    onClick={handleToggleOrganizerVisibility}
                    disabled={togglingOrgVisibility}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors shrink-0 cursor-pointer disabled:opacity-60 ${
                      live.showOrganizerDetails
                        ? 'border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    {togglingOrgVisibility ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : live.showOrganizerDetails ? (
                      <EyeOff className="h-3 w-3" />
                    ) : (
                      <Globe className="h-3 w-3" />
                    )}
                    <span>{live.showOrganizerDetails ? 'Hide' : 'Make Public'}</span>
                  </button>
                )}
              </div>

              <div className="space-y-2 text-xs">
                <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-2.5">
                  <span className="text-[10px] font-bold uppercase text-zinc-400 block">Organiser Name</span>
                  <p className="font-bold text-zinc-900 mt-0.5">{live.orgDisplayName}</p>
                </div>
                <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-2.5 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-zinc-400 flex items-center gap-1">
                    <Mail className="h-3 w-3" /> Email
                  </span>
                  <p className="font-semibold text-zinc-900 break-all">
                    {live.orgDisplayEmail || 'Not provided'}
                  </p>
                  {Array.isArray(live.orgAlternateEmails) && live.orgAlternateEmails.length > 0 && (
                    <div className="pt-1 mt-1 border-t border-zinc-200/70 space-y-1">
                      <span className="text-[9px] font-bold uppercase text-zinc-400 block">
                        Alternate Email{live.orgAlternateEmails.length > 1 ? 's' : ''}
                      </span>
                      {live.orgAlternateEmails.map((altMail, idx) => (
                        <p key={`sidebar-alt-mail-${idx}`} className="font-semibold text-zinc-800 break-all flex items-center gap-1.5">
                          <span>{altMail}</span>
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-600 border border-indigo-200 shrink-0">
                            Alt
                          </span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-2.5 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-zinc-400 flex items-center gap-1">
                    <Phone className="h-3 w-3" /> Phone
                  </span>
                  <p className="font-semibold text-zinc-900">{live.orgDisplayPhone || 'Not provided'}</p>
                  {Array.isArray(live.orgAlternatePhones) && live.orgAlternatePhones.length > 0 && (
                    <div className="pt-1 mt-1 border-t border-zinc-200/70 space-y-1">
                      <span className="text-[9px] font-bold uppercase text-zinc-400 block">
                        Alternate Phone{live.orgAlternatePhones.length > 1 ? 's' : ''}
                      </span>
                      {live.orgAlternatePhones.map((altPhone, idx) => (
                        <p key={`sidebar-alt-phone-${idx}`} className="font-semibold text-zinc-800 flex items-center gap-1.5">
                          <span>{altPhone}</span>
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            Alt
                          </span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
                {live.orgDisplayWebsite && (
                  <div className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-2.5">
                    <span className="text-[10px] font-bold uppercase text-zinc-400 flex items-center gap-1">
                      <Globe className="h-3 w-3" /> Website
                    </span>
                    <a
                      href={live.orgDisplayWebsite}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-indigo-600 hover:underline inline-flex items-center gap-1 break-all mt-0.5"
                    >
                      {live.orgDisplayWebsite} <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* WordPress Sync & Platform Metadata Card */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs space-y-2.5 text-xs">
              <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                <Globe className="h-4 w-4 text-blue-600" /> Publishing &amp; WordPress Sync
              </h3>
              <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-500">Status</span>
                <span className="font-bold text-zinc-900 capitalize">{live.status}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-500">WordPress Post</span>
                {event.wpPostId ? (
                  <a
                    href={liveWpUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    #{event.wpPostId} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="font-semibold text-amber-600">Not synced yet</span>
                )}
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
                <span className="text-zinc-500">Claimed</span>
                <span className="font-bold text-zinc-900">{event.isClaimed ? 'Yes' : 'Unclaimed'}</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-zinc-500">Record ID</span>
                <span className="font-mono text-[10px] text-zinc-500">{event._id}</span>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Rejection Reason Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-500" /> Reject Event Submission
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Provide a clear reason for rejecting <strong className="text-foreground">{event.title}</strong>.
            </p>
            <textarea
              rows={4}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g., Missing official venue verification or duplicate event listing..."
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-rose-500/30"
            />
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-foreground cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectionReason.trim() || actionLoading}
                onClick={() => handleModerateStatus('reject', rejectionReason)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
              >
                {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                <span>Confirm Reject</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
