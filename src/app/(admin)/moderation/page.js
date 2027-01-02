'use client';

/**
 * @file moderation/page.js
 * @description Super Admin Moderation & Approval Console for Exhibitors, Event Claims, and Events.
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { useAuth } from '../../../context/AuthContext.js';
import Pagination from '../../../components/Pagination.js';
import { showSweetConfirm } from '../../../utils/sweetalert.js';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Building2,
  Calendar,
  MapPin,
  Eye,
  FileText,
  Globe,
  Mail,
  Phone,
  AlertTriangle,
  ExternalLink,
  Search,
  Loader2,
  Layers,
  Check,
  X,
  UserCheck,
  Building,
  Send,
  Trash2,
  CheckCheck,
  Archive,
  ArchiveRestore
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const formatLocalDateTime = (value) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'N/A' : date.toLocaleString();
};

export default function ModerationPage() {
  const router = useRouter();
  const { accessToken, loading: authLoading, hasPermission } = useAuth();
  const canWriteModeration = hasPermission('moderation.write');
  const canDeleteEvents = hasPermission('moderation.delete') || hasPermission('events.delete');
  const [activeTab, setActiveTab] = useState('exhibitors'); // exhibitors, claims, events, archived

  // Data States
  const [pendingExhibitors, setPendingExhibitors] = useState([]);
  const [pendingClaims, setPendingClaims] = useState([]);
  const [pendingEvents, setPendingEvents] = useState([]);
  const [claimHistory, setClaimHistory] = useState([]);
  const [exhibitorHistory, setExhibitorHistory] = useState([]);
  const [eventHistory, setEventHistory] = useState([]);
  const [archivedExhibitors, setArchivedExhibitors] = useState([]);
  const [archivedClaims, setArchivedClaims] = useState([]);
  const [archivedEvents, setArchivedEvents] = useState([]);
  const [archiveTypeFilter, setArchiveTypeFilter] = useState('all'); // all, exhibitors, claims, events
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [selectedEvent, setSelectedEvent] = useState(null);

  // Bulk Event Selection & Moderation States
  const [selectedEventIds, setSelectedEventIds] = useState([]);
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [bulkSelectAction, setBulkSelectAction] = useState('approve');
  const [eventRejectionRequest, setEventRejectionRequest] = useState(null);
  const [eventRejectionReason, setEventRejectionReason] = useState('');

  // Pagination States for History & Archive
  const [exhibitorHistoryPage, setExhibitorHistoryPage] = useState(1);
  const [claimHistoryPage, setClaimHistoryPage] = useState(1);
  const [eventHistoryPage, setEventHistoryPage] = useState(1);
  const [archivedPage, setArchivedPage] = useState(1);
  const itemsPerPage = 8;

  const notifySidebarCountersRefresh = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('visitexpo-moderation-updated'));
    }
  };

  // Email Notification Modal State
  const [notificationModal, setNotificationModal] = useState({
    isOpen: false,
    to: '',
    recipientName: '',
    subject: '',
    message: ''
  });
  const [sendingNotification, setSendingNotification] = useState(false);

  const confirmModerationAction = (action, subject, count = 1) => {
    const actionLabel = action === 'approve' ? 'Approve' : 'Reject';
    const itemLabel = count === 1 ? `this ${subject}` : `${count} ${subject}s`;
    return showSweetConfirm({
      title: `${actionLabel} ${count === 1 ? subject : `${count} ${subject}s`}?`,
      text: `Are you sure you want to ${action} ${itemLabel}?`,
      confirmButtonText: `${actionLabel}${count > 1 ? ` ${count}` : ''}`,
      cancelButtonText: 'Cancel',
      isDanger: action === 'reject'
    });
  };

  const handleOpenNotification = (email, name, defaultSubject = '', defaultMsg = '') => {
    setNotificationModal({
      isOpen: true,
      to: email,
      recipientName: name,
      subject: defaultSubject || `🎉 Account Onboarding Successful — Welcome to VisitExpo!`,
      message: defaultMsg || `Hello ${name},\n\nWe are delighted to confirm that your account onboarding for VisitExpo is complete and your organization account has been successfully created and approved!\n\nYou can now access your dashboard to onboard multi-day expos, manage exhibitor applications, and monitor live visitor check-ins.\n\nLogin URL: https://visitexpo-client.vercel.app/login\nAccount Email: ${email}\nStatus: Active & Enabled\n\nBest regards,\nVisitExpo Management Team\nsupport@visitexpo.in`
    });
  };

  const handleSendNotificationSubmit = async (e) => {
    e.preventDefault();
    setSendingNotification(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await axios.post(
        `${API_URL}/admin/send-notification`,
        notificationModal,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data && res.data.success) {
        setMessage({ type: 'success', text: `Notification email sent successfully to ${notificationModal.to}!` });
        setNotificationModal({ isOpen: false, to: '', recipientName: '', subject: '', message: '' });
      }
    } catch (err) {
      console.error('Send notification error', err);
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to send notification email' });
    } finally {
      setSendingNotification(false);
    }
  };

  // Filter Search
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch pending exhibitors, claims, and events on load with instant sessionStorage caching
  const fetchModerationData = async (silent = false) => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const config = {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 30000
      };
      const [exRes, claimRes, historyRes, exHistRes, eventRes, eventHistRes, archivedRes] = await Promise.allSettled([
        axios.get(`${API_URL}/admin/pending-exhibitors`, config),
        axios.get(`${API_URL}/admin/pending-claims`, config),
        axios.get(`${API_URL}/admin/claim-history`, config),
        axios.get(`${API_URL}/admin/exhibitor-history`, config),
        axios.get(`${API_URL}/admin/pending-events`, config),
        axios.get(`${API_URL}/admin/event-history`, config),
        axios.get(`${API_URL}/admin/moderation/archived`, config)
      ]);

      const extractList = (settled) =>
        settled.status === 'fulfilled' && settled.value?.data?.success
          ? settled.value.data.data || []
          : null;

      const freshData = {};
      const applyResult = (settled, key, setter) => {
        const list = extractList(settled);
        if (list !== null) {
          freshData[key] = list;
          setter(list);
        }
      };

      applyResult(exRes, 'pendingExhibitors', setPendingExhibitors);
      applyResult(claimRes, 'pendingClaims', setPendingClaims);
      applyResult(historyRes, 'claimHistory', setClaimHistory);
      applyResult(exHistRes, 'exhibitorHistory', setExhibitorHistory);
      applyResult(eventRes, 'pendingEvents', setPendingEvents);
      applyResult(eventHistRes, 'eventHistory', setEventHistory);

      if (archivedRes.status === 'fulfilled' && archivedRes.value?.data?.success) {
        const archivedPayload = archivedRes.value.data.data || {};
        const archEx = Array.isArray(archivedPayload.exhibitors) ? archivedPayload.exhibitors : [];
        const archCl = Array.isArray(archivedPayload.claims) ? archivedPayload.claims : [];
        const archEv = Array.isArray(archivedPayload.events) ? archivedPayload.events : [];
        freshData.archivedExhibitors = archEx;
        freshData.archivedClaims = archCl;
        freshData.archivedEvents = archEv;
        setArchivedExhibitors(archEx);
        setArchivedClaims(archCl);
        setArchivedEvents(archEv);
      }

      const results = [exRes, claimRes, historyRes, exHistRes, eventRes, eventHistRes, archivedRes];
      const failedCount = results.filter((r) => r.status === 'rejected').length;
      if (failedCount === results.length) {
        setMessage({
          type: 'error',
          text: 'Could not reach the moderation server. Please refresh in a moment.'
        });
      }

      if (Object.keys(freshData).length > 0) {
        try {
          if (typeof window !== 'undefined') {
            const existingRaw = sessionStorage.getItem('visitexpo_admin_moderation_cache');
            const existingParsed = existingRaw ? JSON.parse(existingRaw) : {};
            sessionStorage.setItem(
              'visitexpo_admin_moderation_cache',
              JSON.stringify({ ...existingParsed, ...freshData })
            );
          }
        } catch (e) {
          console.warn('Could not cache moderation queue:', e);
        }
      }
    } catch (err) {
      console.error('Failed to load moderation queue', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let hasCachedQueue = false;
    try {
      if (typeof window !== 'undefined') {
        const cached = sessionStorage.getItem('visitexpo_admin_moderation_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed) {
            if (Array.isArray(parsed.pendingExhibitors)) setPendingExhibitors(parsed.pendingExhibitors);
            if (Array.isArray(parsed.pendingClaims)) setPendingClaims(parsed.pendingClaims);
            if (Array.isArray(parsed.claimHistory)) setClaimHistory(parsed.claimHistory);
            if (Array.isArray(parsed.exhibitorHistory)) setExhibitorHistory(parsed.exhibitorHistory);
            if (Array.isArray(parsed.pendingEvents)) setPendingEvents(parsed.pendingEvents);
            if (Array.isArray(parsed.eventHistory)) setEventHistory(parsed.eventHistory);
            if (Array.isArray(parsed.archivedExhibitors)) setArchivedExhibitors(parsed.archivedExhibitors);
            if (Array.isArray(parsed.archivedClaims)) setArchivedClaims(parsed.archivedClaims);
            if (Array.isArray(parsed.archivedEvents)) setArchivedEvents(parsed.archivedEvents);
            setLoading(false);
            hasCachedQueue = true;
          }
        }
      }
    } catch (e) {
      console.warn('Could not read moderation cache:', e);
    }

    if (authLoading) return;
    if (!accessToken) {
      setLoading(false);
      return;
    }

    fetchModerationData(hasCachedQueue);
  }, [accessToken, authLoading]);

  useEffect(() => {
    setExhibitorHistoryPage(1);
    setClaimHistoryPage(1);
    setEventHistoryPage(1);
    setArchivedPage(1);
  }, [searchTerm, archiveTypeFilter]);

  // Archive or Restore any moderation request (Exhibitor, Event Claim, or Event Submission)
  const handleArchiveToggle = async (type, id, archived = true, label = 'request') => {
    if (!canWriteModeration) return false;
    if (archived) {
      const confirmed = await showSweetConfirm({
        title: `Archive this ${label}?`,
        text: `It will be moved to the Archived tab and hidden from the active queue. You can restore it anytime.`,
        confirmButtonText: 'Archive',
        cancelButtonText: 'Cancel',
        isDanger: false
      });
      if (!confirmed) return false;
    }

    setActionLoadingId(id);
    setMessage({ type: '', text: '' });
    try {
      const res = await axios.put(
        `${API_URL}/admin/moderation/${type}/${id}/archive`,
        { archived },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data?.success) {
        setMessage({
          type: 'success',
          text: res.data.message || (archived ? 'Request archived successfully.' : 'Request restored from archive.')
        });
        setSelectedEventIds((prev) => prev.filter((item) => item !== id));
        await fetchModerationData(true);
        notifySidebarCountersRefresh();
        return true;
      }
    } catch (err) {
      console.error('Archive toggle error:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.error || `Failed to ${archived ? 'archive' : 'restore'} request.`
      });
    } finally {
      setActionLoadingId('');
    }
    return false;
  };

  // Bulk Archive Event Submissions
  const handleBulkArchiveEvents = async (idsOverride = null) => {
    if (!canWriteModeration) return false;
    const ids = idsOverride || selectedEventIds;
    if (!ids || ids.length === 0) {
      setMessage({ type: 'error', text: 'Please select at least one event first.' });
      return false;
    }
    const confirmed = await showSweetConfirm({
      title: `Archive ${ids.length} event${ids.length > 1 ? 's' : ''}?`,
      text: `Selected event submission${ids.length > 1 ? 's' : ''} will be moved to the Archived tab. You can restore them anytime.`,
      confirmButtonText: `Archive ${ids.length}`,
      cancelButtonText: 'Cancel',
      isDanger: false
    });
    if (!confirmed) return false;

    setBulkActionLoading(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await axios.post(
        `${API_URL}/admin/events/bulk-archive`,
        { eventIds: ids, archived: true },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data?.success) {
        setMessage({
          type: 'success',
          text: res.data.message || `Archived ${ids.length} event request(s).`
        });
        setSelectedEventIds([]);
        await fetchModerationData(true);
        notifySidebarCountersRefresh();
        return true;
      }
    } catch (err) {
      console.error('Bulk archive error:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.error || 'Failed to bulk archive selected events.'
      });
    } finally {
      setBulkActionLoading(false);
    }
    return false;
  };

  // Handle Exhibitor Action (Approve / Reject)
  const handleExhibitorAction = async (exhibitorId, status) => {
    if (!canWriteModeration) return false;
    const action = status === 'approved' ? 'approve' : 'reject';
    const confirmed = await confirmModerationAction(action, 'exhibitor application');
    if (!confirmed) return false;

    setActionLoadingId(exhibitorId);
    setMessage({ type: '', text: '' });
    try {
      const res = await axios.put(
        `${API_URL}/admin/exhibitors/${exhibitorId}/status`,
        { status },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data && res.data.success) {
        setMessage({ type: 'success', text: `Exhibitor request set to ${status}!` });
        await fetchModerationData();
        notifySidebarCountersRefresh();
        return true;
      }
    } catch (err) {
      console.error('Exhibitor action error', err);
      setMessage({ type: 'error', text: err.response?.data?.error || 'Action failed' });
    } finally {
      setActionLoadingId('');
    }
    return false;
  };

  const handleClaimStatusChange = async (claimId, action) => {
    if (!canWriteModeration) return false;
    const confirmed = await confirmModerationAction(action, 'claim');
    if (!confirmed) return false;

    setActionLoadingId(claimId);
    try {
      const res = await axios.put(
        `${API_URL}/admin/claims/${claimId}/status`,
        { action },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data && res.data.success) {
        setMessage({ type: 'success', text: res.data.message });
        await fetchModerationData();
        notifySidebarCountersRefresh();
        return true;
      }
    } catch (err) {
      console.error('Failed to update claim status', err);
      setMessage({ type: 'error', text: err.response?.data?.error || 'Failed to update claim status.' });
    } finally {
      setActionLoadingId('');
    }
    return false;
  };

  const handleEventAction = async (eventId, action, rejectionReason = '', skipConfirmation = false) => {
    if (!canWriteModeration) return false;
    if (!skipConfirmation) {
      const confirmed = await confirmModerationAction(action, 'event');
      if (!confirmed) return false;
    }

    if (action === 'reject' && !rejectionReason.trim()) {
      setEventRejectionRequest({ eventIds: [eventId], isBulk: false });
      setEventRejectionReason('');
      return true;
    }

    setActionLoadingId(eventId);
    setMessage({ type: '', text: '' });
    try {
      const res = await axios.put(
        `${API_URL}/admin/events/${eventId}/status`,
        { action, ...(action === 'reject' ? { rejectionReason: rejectionReason.trim() } : {}) },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data && res.data.success) {
        setMessage({ type: 'success', text: `Event onboarding request set to ${action}d successfully!` });
        await fetchModerationData();
        notifySidebarCountersRefresh();
        return true;
      }
    } catch (err) {
      console.error('Event action error', err);
      setMessage({ type: 'error', text: err.response?.data?.error || 'Action failed' });
    } finally {
      setActionLoadingId('');
    }
    return false;
  };

  const handleToggleSelectAllEvents = () => {
    if (selectedEventIds.length === filteredEvents.length && filteredEvents.length > 0) {
      setSelectedEventIds([]);
    } else {
      setSelectedEventIds(filteredEvents.map(e => e._id));
    }
  };

  const handleToggleSelectEvent = (id) => {
    setSelectedEventIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleBulkEventAction = async (actionToRun, idsOverride = null, rejectionReason = '', skipConfirmation = false) => {
    if (!canWriteModeration) return false;
    const action = actionToRun || bulkSelectAction || 'approve';
    const ids = idsOverride || selectedEventIds;
    if (!ids || ids.length === 0) {
      setMessage({ type: 'error', text: 'Please select at least one event first.' });
      return;
    }
    if (!skipConfirmation) {
      const confirmed = await confirmModerationAction(action, 'event', ids.length);
      if (!confirmed) return false;
    }

    if (action === 'reject' && !rejectionReason.trim()) {
      setEventRejectionRequest({ eventIds: ids, isBulk: true });
      setEventRejectionReason('');
      return true;
    }

    setBulkActionLoading(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await axios.post(
        `${API_URL}/admin/events/bulk-status`,
        { eventIds: ids, action, ...(action === 'reject' ? { rejectionReason: rejectionReason.trim() } : {}) },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data && res.data.success) {
        setMessage({
          type: 'success',
          text: res.data.message || `Successfully ${action}d ${ids.length} event(s)!`
        });
        setSelectedEventIds([]);
        await fetchModerationData();
        notifySidebarCountersRefresh();
        return true;
      }
    } catch (err) {
      console.warn('Bulk endpoint failed, running fallback individual updates:', err);
      try {
        let successCount = 0;
        for (const evtId of ids) {
          await axios.put(
            `${API_URL}/admin/events/${evtId}/status`,
            { action, ...(action === 'reject' ? { rejectionReason: rejectionReason.trim() } : {}) },
            { headers: { Authorization: `Bearer ${accessToken}` } }
          );
          successCount++;
        }
        setMessage({
          type: 'success',
          text: `Bulk ${action} successfully processed ${successCount} event(s)!`
        });
        setSelectedEventIds([]);
        await fetchModerationData();
        notifySidebarCountersRefresh();
        return true;
      } catch (fallbackErr) {
        setMessage({
          type: 'error',
          text: err.response?.data?.error || fallbackErr.response?.data?.error || 'Bulk moderation failed.'
        });
      }
    } finally {
      setBulkActionLoading(false);
    }
    return false;
  };

  const handleConfirmEventRejection = async (e) => {
    e.preventDefault();
    if (!canWriteModeration) return;
    const reason = eventRejectionReason.trim();
    if (!reason || !eventRejectionRequest) return;

    const request = eventRejectionRequest;
    setEventRejectionRequest(null);
    if (request.isBulk) {
      await handleBulkEventAction('reject', request.eventIds, reason, true);
    } else {
      await handleEventAction(request.eventIds[0], 'reject', reason, true);
    }
  };

  const handleBulkSelectDropdown = (val) => {
    if (!canWriteModeration) return;
    if (val === 'select_all') {
      setSelectedEventIds(filteredEvents.map(e => e._id));
    } else if (val === 'deselect_all') {
      setSelectedEventIds([]);
    } else if (val === 'approve_all') {
      const allIds = filteredEvents.map(e => e._id);
      setSelectedEventIds(allIds);
      if (allIds.length > 0) {
        handleBulkEventAction('approve', allIds);
      }
    } else if (val === 'approve_selected') {
      handleBulkEventAction('approve');
    } else if (val === 'reject_selected') {
      handleBulkEventAction('reject');
    } else if (val === 'archive_selected') {
      handleBulkArchiveEvents();
    }
  };

  // Event Permanent Deletion Handler
  const [eventToDelete, setEventToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const handleConfirmDeleteEvent = async () => {
    if (!canDeleteEvents || !eventToDelete) return;
    setDeleteLoading(true);
    setMessage({ type: '', text: '' });
    const targetId = eventToDelete._id || eventToDelete.id || eventToDelete.slug || eventToDelete.wpPostId;

    try {
      let deleted = false;
      if (accessToken) {
        try {
          const res = await axios.delete(`${API_URL}/admin/events/${encodeURIComponent(targetId)}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
            data: {
              slug: eventToDelete.slug,
              title: eventToDelete.title,
              wpPostId: eventToDelete.wpPostId
            }
          });
          if (res.data?.success) deleted = true;
        } catch (e) {
          console.warn('Direct delete failed, falling back to Next proxy:', e.message);
        }
      }

      if (!deleted) {
        const proxyRes = await axios.delete(`/api/events/${encodeURIComponent(targetId)}`, {
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
          data: {
            slug: eventToDelete.slug,
            title: eventToDelete.title,
            wpPostId: eventToDelete.wpPostId
          }
        });
        if (proxyRes.data?.success) deleted = true;
      }

      // Update local states immediately
      setPendingEvents((prev) => prev.filter((e) => (e._id || e.id) !== (eventToDelete._id || eventToDelete.id)));
      setEventHistory((prev) => prev.filter((e) => (e._id || e.id) !== (eventToDelete._id || eventToDelete.id)));
      setArchivedEvents((prev) => prev.filter((e) => (e._id || e.id) !== (eventToDelete._id || eventToDelete.id)));
      setArchivedClaims((prev) => prev.filter((e) => (e._id || e.id) !== (eventToDelete._id || eventToDelete.id)));
      notifySidebarCountersRefresh();

      setMessage({
        type: 'success',
        text: `Event "${eventToDelete.title}" was permanently deleted.`
      });
      setEventToDelete(null);
    } catch (err) {
      console.error('Delete event error:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.error || err.message || 'Failed to delete event.'
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSyncToWordPress = async (eventId) => {
    if (!canWriteModeration) return;
    setActionLoadingId(eventId);
    setMessage({ type: '', text: '' });
    try {
      const res = await axios.put(
        `${API_URL}/admin/events/${eventId}/status`,
        { action: 'approve' },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data && res.data.success) {
        setMessage({ type: 'success', text: 'Event successfully synced to WordPress!' });
        setSelectedEvent(res.data.event);
        await fetchModerationData();
      }
    } catch (err) {
      console.error('WP Sync error', err);
      setMessage({ type: 'error', text: err.response?.data?.error || 'Sync failed. Make sure WordPress API Key is set.' });
    } finally {
      setActionLoadingId('');
    }
  };

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const matchesSearchFields = (...fields) => {
    if (!normalizedSearch) return true;
    return fields.some((val) => {
      if (Array.isArray(val)) {
        return val.some((entry) => String(entry || '').toLowerCase().includes(normalizedSearch));
      }
      return String(val || '').toLowerCase().includes(normalizedSearch);
    });
  };

  const matchesExhibitorSearch = (ex) =>
    matchesSearchFields(
      ex?.name,
      ex?.description,
      ex?.contactEmail,
      ex?.contactPhone,
      ex?.boothNumber,
      ex?.attendanceType,
      ex?.status,
      ex?.event?.title,
      ex?.event?.city,
      ex?.event?.venue
    );

  const matchesClaimSearch = (cl) =>
    matchesSearchFields(
      cl?.title,
      cl?.slug,
      cl?.city,
      cl?.venue,
      cl?.status,
      cl?.claimedBy?.name,
      cl?.claimedBy?.email,
      cl?.organizer?.name,
      cl?.organizer?.contact?.email,
      cl?.orgName,
      cl?.orgEmail
    );

  const matchesEventSearch = (evt) =>
    matchesSearchFields(
      evt?.title,
      evt?.slug,
      evt?.city,
      evt?.venue,
      evt?.status,
      evt?.category,
      evt?.categories,
      evt?.createdBy?.name,
      evt?.createdBy?.email,
      evt?.organizer?.name,
      evt?.organizer?.contact?.email,
      evt?.orgName,
      evt?.orgEmail
    );

  const filteredExhibitors = pendingExhibitors.filter(matchesExhibitorSearch);
  const filteredClaims = pendingClaims.filter(matchesClaimSearch);
  const filteredClaimHistory = claimHistory.filter(matchesClaimSearch);
  const filteredExhibitorHistory = exhibitorHistory.filter(matchesExhibitorSearch);
  const filteredEvents = pendingEvents.filter(matchesEventSearch);
  const filteredEventHistory = eventHistory.filter(matchesEventSearch);

  const allArchivedItems = [
    ...archivedExhibitors.map((item) => ({
      ...item,
      _archiveType: 'exhibitors',
      _archiveTypeLabel: 'Exhibitor',
      _sortAt: new Date(item.moderationArchivedAt || item.updatedAt || item.createdAt || 0).getTime()
    })),
    ...archivedClaims.map((item) => ({
      ...item,
      _archiveType: 'claims',
      _archiveTypeLabel: 'Event Claim',
      _sortAt: new Date(item.moderationArchivedAt || item.updatedAt || item.createdAt || 0).getTime()
    })),
    ...archivedEvents.map((item) => ({
      ...item,
      _archiveType: 'events',
      _archiveTypeLabel: 'Event',
      _sortAt: new Date(item.moderationArchivedAt || item.updatedAt || item.createdAt || 0).getTime()
    }))
  ].sort((a, b) => b._sortAt - a._sortAt);

  const totalArchivedCount = allArchivedItems.length;

  const filteredArchivedItems = allArchivedItems.filter((item) => {
    if (archiveTypeFilter !== 'all' && item._archiveType !== archiveTypeFilter) return false;
    if (item._archiveType === 'exhibitors') return matchesExhibitorSearch(item);
    if (item._archiveType === 'claims') return matchesClaimSearch(item);
    return matchesEventSearch(item);
  });

  // Paginated History & Archive Slices
  const paginatedExhibitorHistory = filteredExhibitorHistory.slice(
    (exhibitorHistoryPage - 1) * itemsPerPage,
    exhibitorHistoryPage * itemsPerPage
  );

  const paginatedClaimHistory = filteredClaimHistory.slice(
    (claimHistoryPage - 1) * itemsPerPage,
    claimHistoryPage * itemsPerPage
  );

  const paginatedEventHistory = filteredEventHistory.slice(
    (eventHistoryPage - 1) * itemsPerPage,
    eventHistoryPage * itemsPerPage
  );

  const paginatedArchivedItems = filteredArchivedItems.slice(
    (archivedPage - 1) * itemsPerPage,
    archivedPage * itemsPerPage
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary uppercase tracking-wider bg-primary/10 px-2.5 py-1 rounded-full mb-1">
            <ShieldCheck className="h-3.5 w-3.5" /> Super Admin Moderation Console
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Onboarding Approvals & Moderation Queue
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Review and approve Exhibitor booth applications, Event Claim requests, and Event submissions. User accounts activate automatically without admin approval.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex flex-wrap items-center gap-2 bg-muted/40 p-1.5 rounded-xl border border-border">
          <button
            onClick={() => setActiveTab('exhibitors')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'exhibitors'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Building className="h-4 w-4" /> Exhibitors ({pendingExhibitors.length})
          </button>
          <button
            onClick={() => setActiveTab('claims')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'claims'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Calendar className="h-4 w-4" /> Event Claims ({pendingClaims.length})
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'events'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Calendar className="h-4 w-4" /> Events ({pendingEvents.length})
          </button>
          <button
            onClick={() => setActiveTab('archived')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'archived'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Archive className="h-4 w-4" /> Archived ({totalArchivedCount})
          </button>
        </div>
      </div>

      {/* Alert Feedback Banner */}
      {message.text && (
        <div
          className={`p-4 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            message.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
              : 'bg-destructive/10 border-destructive/20 text-destructive'
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage({ type: '', text: '' })} className="font-bold">×</button>
        </div>
      )}

      {/* Global Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 bg-card p-4 rounded-xl border border-border">
        <div className="flex flex-1 items-center gap-3">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search requests by title, company, organiser, email, city, or venue..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-9 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2 p-0.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
                title="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {normalizedSearch && (
            <span className="hidden md:inline-flex items-center rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary whitespace-nowrap">
              {activeTab === 'exhibitors'
                ? `${filteredExhibitors.length} pending · ${filteredExhibitorHistory.length} history`
                : activeTab === 'claims'
                  ? `${filteredClaims.length} pending · ${filteredClaimHistory.length} history`
                  : activeTab === 'events'
                    ? `${filteredEvents.length} pending · ${filteredEventHistory.length} history`
                    : `${filteredArchivedItems.length} archived match${filteredArchivedItems.length === 1 ? '' : 'es'}`}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => fetchModerationData(false)}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-secondary border border-border text-foreground hover:bg-secondary/80 cursor-pointer shrink-0"
        >
          Refresh Queue
        </button>
      </div>

      {/* TAB 1: PENDING & HISTORICAL EXHIBITOR REGISTRATIONS */}
      {activeTab === 'exhibitors' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="p-5 border-b border-border flex justify-between items-center">
              <h3 className="font-bold text-foreground">Pending Exhibitor Onboarding Applications</h3>
              <span className="text-xs text-muted-foreground">Approve booths to publish exhibitors live</span>
            </div>

            {loading ? (
              <div className="py-16 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" /> Loading exhibitor queue...
              </div>
            ) : filteredExhibitors.length === 0 ? (
              <div className="py-16 text-center text-xs text-muted-foreground space-y-2">
                <CheckCircle2 className="h-10 w-10 text-emerald-500/40 mx-auto" />
                <p className="font-bold text-foreground">No Pending Exhibitors</p>
                <p className="text-muted-foreground">All exhibitor onboarding requests have been reviewed.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/20 font-bold text-muted-foreground uppercase tracking-wider">
                      <th className="px-6 py-4">Company Name</th>
                      <th className="px-6 py-4">Target Expo Event</th>
                      <th className="px-6 py-4">Booth & Type</th>
                      <th className="px-6 py-4">Contact Info</th>
                      <th className="px-6 py-4 text-right">Approval Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredExhibitors.map((ex) => (
                      <tr key={ex._id} className="hover:bg-secondary/40 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-bold text-foreground">{ex.name}</p>
                          <p className="text-[11px] text-muted-foreground max-w-xs truncate">{ex.description}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold text-primary">{ex.event?.title || 'Expo Event'}</p>
                          <span className="text-[10px] text-muted-foreground">{ex.event?.city}</span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-semibold text-foreground">{ex.boothNumber || 'TBD'}</p>
                          <span className="inline-flex items-center rounded-md bg-blue-500/10 text-blue-500 px-2 py-0.5 text-[10px] font-bold uppercase mt-0.5">
                            {ex.attendanceType?.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-6 py-4 space-y-0.5">
                          <div className="text-foreground font-semibold">{ex.contactEmail}</div>
                          <div className="text-muted-foreground">{ex.contactPhone}</div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/moderation/exhibitors/${ex._id}`}
                              className="inline-flex items-center gap-1 bg-secondary text-foreground hover:bg-secondary/80 border border-border px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                            >
                              <Eye className="h-3.5 w-3.5" /> Inspect Details
                            </Link>
                            {canWriteModeration && (
                              <>
                            <button
                              type="button"
                              onClick={() => handleArchiveToggle('exhibitors', ex._id, true, 'exhibitor request')}
                              disabled={actionLoadingId === ex._id}
                              className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                              title="Archive Exhibitor Request"
                            >
                              <Archive className="h-3.5 w-3.5" /> Archive
                            </button>
                            <button
                              onClick={() => handleExhibitorAction(ex._id, 'rejected')}
                              disabled={actionLoadingId === ex._id}
                              className="inline-flex items-center gap-1 bg-destructive/10 text-destructive hover:bg-destructive/20 border border-destructive/20 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                            >
                              <X className="h-3.5 w-3.5" /> Reject
                            </button>
                            <button
                              onClick={() => handleExhibitorAction(ex._id, 'approved')}
                              disabled={actionLoadingId === ex._id}
                              className="inline-flex items-center gap-1 bg-emerald-500 text-white hover:bg-emerald-600 px-4 py-1.5 rounded-lg text-xs font-bold shadow transition-all"
                            >
                              {actionLoadingId === ex._id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )} Approve Booth
                            </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Exhibitors Onboarding History Card */}
          <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="p-5 border-b border-border flex justify-between items-center bg-muted/10">
              <div>
                <h3 className="font-bold text-foreground flex items-center gap-2">
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" /> Processed Exhibitors History ({filteredExhibitorHistory.length})
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">Approved or rejected exhibitor onboarding logs</p>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" /> Loading exhibitor history...
              </div>
            ) : filteredExhibitorHistory.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground">No Processed Exhibitors History</p>
                <p className="text-muted-foreground">Processed exhibitors will appear here.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/20 font-bold text-muted-foreground uppercase tracking-wider">
                      <th className="px-6 py-4">Company Name</th>
                      <th className="px-6 py-4">Target Expo Event</th>
                      <th className="px-6 py-4">Booth & Type</th>
                      <th className="px-6 py-4">Contact Info</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Processed Date</th>
                      <th className="px-6 py-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedExhibitorHistory.map((ex) => (
                      <tr key={ex._id} className="hover:bg-secondary/40 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-bold text-foreground">{ex.name}</p>
                          <p className="text-[11px] text-muted-foreground max-w-xs truncate">{ex.description}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold text-primary">{ex.event?.title || 'Expo Event'}</p>
                          <span className="text-[10px] text-muted-foreground">{ex.event?.city}</span>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-semibold text-foreground">{ex.boothNumber || 'TBD'}</p>
                          <span className="inline-flex items-center rounded-md bg-blue-500/10 text-blue-500 px-2 py-0.5 text-[10px] font-bold uppercase mt-0.5">
                            {ex.attendanceType?.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-6 py-4 space-y-0.5">
                          <div className="text-foreground font-semibold">{ex.contactEmail}</div>
                          <div className="text-muted-foreground">{ex.contactPhone}</div>
                        </td>
                        <td className="px-6 py-4">
                          {ex.status === 'approved' ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 text-emerald-500 px-2.5 py-1 text-[10px] font-bold uppercase border border-emerald-500/20">
                              <CheckCircle2 className="h-3 w-3" /> Approved
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-destructive/10 text-destructive px-2.5 py-1 text-[10px] font-bold uppercase border border-destructive/20">
                              <XCircle className="h-3 w-3" /> Rejected
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-muted-foreground font-medium">
                          {ex.updatedAt ? new Date(ex.updatedAt).toLocaleDateString() : 'Recently'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          {canWriteModeration && (
                          <button
                            type="button"
                            onClick={() => handleArchiveToggle('exhibitors', ex._id, true, 'exhibitor record')}
                            disabled={actionLoadingId === ex._id}
                            className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            title="Move to Archived"
                          >
                            <Archive className="h-3.5 w-3.5" /> Archive
                          </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              currentPage={exhibitorHistoryPage}
              totalPages={Math.ceil(filteredExhibitorHistory.length / itemsPerPage) || 1}
              totalItems={filteredExhibitorHistory.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setExhibitorHistoryPage}
            />
          </div>
        </div>
      )}

      {/* TAB 3: PENDING & HISTORICAL EVENT CLAIMS */}
      {activeTab === 'claims' && (
        <div className="space-y-6">
          {/* Pending Section */}
          <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="p-5 border-b border-border flex justify-between items-center">
              <h3 className="font-bold text-foreground">Pending Event Ownership Claims</h3>
              <span className="text-xs text-muted-foreground">Verify domain credentials and approve event claims</span>
            </div>

            {loading ? (
              <div className="py-16 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" /> Loading event claim queue...
              </div>
            ) : filteredClaims.length === 0 ? (
              <div className="py-16 text-center text-xs text-muted-foreground space-y-2">
                <CheckCircle2 className="h-10 w-10 text-emerald-500/40 mx-auto" />
                <p className="font-bold text-foreground">No Pending Event Claims</p>
                <p className="text-muted-foreground">All event claim requests have been reviewed.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/20 font-bold text-muted-foreground uppercase tracking-wider">
                      <th className="px-6 py-4">Event Title</th>
                      <th className="px-6 py-4">Claimant Details</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Approval Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredClaims.map((claim) => (
                      <tr key={claim._id} className="hover:bg-secondary/40 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-bold text-foreground">{claim.title}</p>
                          <p className="text-[11px] text-muted-foreground">{claim.venue || 'Exhibition Venue'}, {claim.city}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold text-primary">{claim.claimedBy?.name || 'Organiser User'}</p>
                          <p className="text-[11px] text-muted-foreground">{claim.claimedBy?.email}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center rounded-md bg-amber-500/10 text-amber-500 px-2.5 py-1 text-[10px] font-bold uppercase">
                            Claim Pending Approval
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/moderation/claims/${claim._id}`}
                              className="inline-flex items-center gap-1 bg-secondary text-foreground hover:bg-secondary/80 border border-border px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                            >
                              <Eye className="h-3.5 w-3.5" /> Inspect Details
                            </Link>
                            {canWriteModeration && (
                              <>
                            <button
                              type="button"
                              onClick={() => handleArchiveToggle('claims', claim._id, true, 'event claim request')}
                              disabled={actionLoadingId === claim._id}
                              className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                              title="Archive Claim Request"
                            >
                              <Archive className="h-3.5 w-3.5" /> Archive
                            </button>
                            <button
                              onClick={() => handleClaimStatusChange(claim._id, 'reject')}
                              disabled={actionLoadingId === claim._id}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-500 hover:bg-red-500/20 transition-all"
                            >
                              <X className="h-3.5 w-3.5" /> Reject
                            </button>
                            <button
                              onClick={() => handleClaimStatusChange(claim._id, 'approve')}
                              disabled={actionLoadingId === claim._id}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-md hover:bg-emerald-500 transition-all"
                            >
                              {actionLoadingId === claim._id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <>
                                  <Check className="h-3.5 w-3.5" /> Approve Claim
                                </>
                              )}
                            </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Approved Claims History Card */}
          <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="p-5 border-b border-border flex justify-between items-center bg-muted/10">
              <div>
                <h3 className="font-bold text-foreground flex items-center gap-2">
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" /> Approved Event Claims History ({filteredClaimHistory.length})
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">Approved and published event ownership claims history log</p>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" /> Loading claim history...
              </div>
            ) : filteredClaimHistory.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground">No Approved Claims History</p>
                <p className="text-muted-foreground">Approved event ownership claims will appear here.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/20 font-bold text-muted-foreground uppercase tracking-wider">
                      <th className="px-6 py-4">Event Title</th>
                      <th className="px-6 py-4">Approved Organiser (Claimant)</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Approval Date</th>
                      <th className="px-6 py-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedClaimHistory.map((claim) => (
                      <tr key={claim._id} className="hover:bg-secondary/40 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-bold text-foreground">{claim.title}</p>
                          <p className="text-[11px] text-muted-foreground">{claim.venue || 'Exhibition Venue'}, {claim.city}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold text-primary">{claim.claimedBy?.name || 'Verified Organizer'}</p>
                          <p className="text-[11px] text-muted-foreground">{claim.claimedBy?.email}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 text-emerald-500 px-2.5 py-1 text-[10px] font-bold uppercase border border-emerald-500/20">
                            <CheckCircle2 className="h-3 w-3" /> Approved & Published
                          </span>
                        </td>
                        <td className="px-6 py-4 text-muted-foreground font-medium">
                          {claim.updatedAt ? new Date(claim.updatedAt).toLocaleDateString() : 'Recently'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          {canWriteModeration && (
                          <button
                            type="button"
                            onClick={() => handleArchiveToggle('claims', claim._id, true, 'claim record')}
                            disabled={actionLoadingId === claim._id}
                            className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            title="Move to Archived"
                          >
                            <Archive className="h-3.5 w-3.5" /> Archive
                          </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              currentPage={claimHistoryPage}
              totalPages={Math.ceil(filteredClaimHistory.length / itemsPerPage) || 1}
              totalItems={filteredClaimHistory.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setClaimHistoryPage}
            />
          </div>
        </div>
      )}

      {/* TAB 4: PENDING & HISTORICAL NEW EVENTS */}
      {activeTab === 'events' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="p-5 border-b border-border flex flex-wrap justify-between items-center gap-4 bg-muted/10">
              <div>
                <h3 className="font-bold text-foreground flex items-center gap-2">
                  <Calendar className="h-4.5 w-4.5 text-primary" />
                  <span>Pending Event Onboarding Submissions</span>
                  <span className="ml-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                    {filteredEvents.length}
                  </span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Approve events to publish them to the live public platform and sync with directory
                </p>
              </div>

              {filteredEvents.length > 0 && canWriteModeration && (
                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Select Dropdown Option to Bulk Approve / Actions */}
                  <select
                    value=""
                    onChange={(e) => {
                      handleBulkSelectDropdown(e.target.value);
                      e.target.value = '';
                    }}
                    className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-border bg-card text-foreground cursor-pointer hover:bg-secondary/60 focus:outline-none focus:ring-1 focus:ring-primary shadow-2xs"
                  >
                    <option value="" disabled>Bulk Selection Actions ▾</option>
                    <option value="select_all">Select All ({filteredEvents.length})</option>
                    {selectedEventIds.length > 0 && canWriteModeration && (
                      <>
                        <option value="approve_selected">✓ Bulk Approve Selected ({selectedEventIds.length})</option>
                        <option value="archive_selected">📦 Bulk Archive Selected ({selectedEventIds.length})</option>
                        <option value="reject_selected">✕ Bulk Reject Selected ({selectedEventIds.length})</option>
                        <option value="deselect_all">Clear Selection</option>
                      </>
                    )}
                    <option value="approve_all">⚡ Approve All Pending ({filteredEvents.length})</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleToggleSelectAllEvents}
                    className="text-xs font-bold px-3 py-1.5 rounded-xl border border-border bg-secondary hover:bg-secondary/80 text-foreground transition-all cursor-pointer shadow-2xs"
                  >
                    {filteredEvents.length > 0 && selectedEventIds.length === filteredEvents.length
                      ? 'Deselect All'
                      : `Select All (${filteredEvents.length})`}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleBulkEventAction('approve')}
                    disabled={selectedEventIds.length === 0 || bulkActionLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-500/20 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    title={selectedEventIds.length === 0 ? 'Select events below or choose an option from the dropdown' : `Approve ${selectedEventIds.length} selected events`}
                  >
                    {bulkActionLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <>
                        <CheckCheck className="h-3.5 w-3.5" />
                        <span>Bulk Approve {selectedEventIds.length > 0 ? `(${selectedEventIds.length})` : ''}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Active Selection Floating / Action Bar */}
            {selectedEventIds.length > 0 && (
              <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center justify-center h-6 px-2.5 rounded-full bg-emerald-600 text-white font-extrabold text-xs shadow-2xs">
                    {selectedEventIds.length}
                  </span>
                  <span className="text-xs font-bold text-foreground">
                    {selectedEventIds.length} of {filteredEvents.length} events selected
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedEventIds.length === filteredEvents.length) {
                        setSelectedEventIds([]);
                      } else {
                        setSelectedEventIds(filteredEvents.map(e => e._id));
                      }
                    }}
                    className="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer ml-1"
                  >
                    {selectedEventIds.length === filteredEvents.length ? 'Clear all' : `Select all ${filteredEvents.length} events`}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleBulkEventAction('approve')}
                    disabled={bulkActionLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-500/20 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {bulkActionLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCheck className="h-3.5 w-3.5" />
                    )}
                    <span>Approve & Publish ({selectedEventIds.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleBulkArchiveEvents()}
                    disabled={bulkActionLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>Archive ({selectedEventIds.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleBulkEventAction('reject')}
                    disabled={bulkActionLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-foreground bg-secondary hover:bg-secondary/80 border border-border transition-all cursor-pointer disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Reject ({selectedEventIds.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedEventIds([])}
                    disabled={bulkActionLoading}
                    className="text-xs text-muted-foreground hover:text-foreground font-semibold px-2.5 py-1.5 rounded-lg hover:bg-secondary/60 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <div className="py-16 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" /> Loading event approval queue...
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="py-16 text-center text-xs text-muted-foreground space-y-2">
                <CheckCircle2 className="h-10 w-10 text-emerald-500/40 mx-auto" />
                <p className="font-bold text-foreground">No Pending Events</p>
                <p className="text-muted-foreground">All event onboarding requests have been reviewed.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/20 font-bold text-muted-foreground uppercase tracking-wider text-[11px]">
                      <th className="px-4 py-4 w-12 text-center">
                        <input
                          type="checkbox"
                          checked={filteredEvents.length > 0 && selectedEventIds.length === filteredEvents.length}
                          ref={(el) => {
                            if (el) {
                              el.indeterminate = selectedEventIds.length > 0 && selectedEventIds.length < filteredEvents.length;
                            }
                          }}
                          onChange={handleToggleSelectAllEvents}
                          className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer accent-primary align-middle"
                          title="Select / Deselect all pending events"
                        />
                      </th>
                      <th className="px-6 py-4">Event Details</th>
                      <th className="px-6 py-4">Submitted By / Organiser</th>
                      <th className="px-6 py-4">Submitted At</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Approval Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredEvents.map((evt) => {
                      const isSelected = selectedEventIds.includes(evt._id);
                      return (
                        <tr
                          key={evt._id}
                          onClick={() => router.push(`/moderation/events/${evt._id}`)}
                          className={`transition-colors group cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-500/5 hover:bg-emerald-500/10'
                              : 'hover:bg-secondary/40'
                          }`}
                        >
                          <td className="px-4 py-4 w-12 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectEvent(evt._id)}
                              className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer accent-primary align-middle"
                            />
                          </td>
                          <td className="px-6 py-4 font-medium">
                            <Link
                              href={`/moderation/events/${evt._id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="block"
                            >
                              <p className="font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-1">
                                {evt.title} <ExternalLink className="h-3.5 w-3.5 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                              </p>
                              <p className="text-[11px] text-muted-foreground">{evt.venue || 'Exhibition Venue'}, {evt.city}</p>
                              <p className="text-[10px] text-primary mt-0.5">
                                {evt.startDate ? new Date(evt.startDate).toLocaleDateString() : ''} - {evt.endDate ? new Date(evt.endDate).toLocaleDateString() : ''}
                              </p>
                            </Link>
                          </td>
                          <td className="px-6 py-4">
                            <p className="font-bold text-foreground">{evt.createdBy?.name || 'Account unavailable'}</p>
                            <p className="text-[11px] text-muted-foreground">{evt.createdBy?.email || 'No linked user account'}</p>
                            <p className="mt-1 text-[10px] text-muted-foreground">
                              Organisation: {evt.organizer?.name || evt.orgName || 'N/A'}
                            </p>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-muted-foreground">
                            {formatLocalDateTime(evt.createdAt)}
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 text-amber-500 px-2.5 py-1 text-[10px] font-bold uppercase border border-amber-500/20">
                              <Clock className="h-3 w-3" /> Under Review
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-2">
                              <Link
                                href={`/moderation/events/${evt._id}`}
                                className="inline-flex items-center gap-1 bg-secondary text-foreground hover:bg-secondary/80 border border-border px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                              >
                                <Eye className="h-3.5 w-3.5" /> Inspect Details
                              </Link>
                              {canWriteModeration && (
                                <>
                              <button
                                type="button"
                                onClick={() => handleArchiveToggle('events', evt._id, true, 'event request')}
                                disabled={actionLoadingId === evt._id || bulkActionLoading}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-all cursor-pointer"
                                title="Archive Event Request"
                              >
                                <Archive className="h-3.5 w-3.5" /> Archive
                              </button>
                                </>
                              )}
                              {canDeleteEvents && (
                              <button
                                type="button"
                                onClick={() => setEventToDelete(evt)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/10 px-2.5 py-1.5 text-xs font-bold text-red-500 hover:bg-red-500/20 transition-all cursor-pointer"
                                title="Delete Event Permanently"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </button>
                              )}
                              {canWriteModeration && (
                                <>
                              <button
                                onClick={() => handleEventAction(evt._id, 'reject')}
                                disabled={actionLoadingId === evt._id || bulkActionLoading}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 py-1.5 text-xs font-bold text-foreground hover:bg-secondary/80 transition-all cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" /> Reject
                              </button>
                                </>
                              )}
                              {canWriteModeration && (
                                <button
                                  onClick={() => handleEventAction(evt._id, 'approve')}
                                  disabled={actionLoadingId === evt._id || bulkActionLoading}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-md hover:bg-emerald-500 transition-all cursor-pointer"
                                >
                                  {actionLoadingId === evt._id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <>
                                      <Check className="h-3.5 w-3.5" /> Approve Event
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Processed Events History Card */}
          <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="p-5 border-b border-border flex justify-between items-center bg-muted/10">
              <div>
                <h3 className="font-bold text-foreground flex items-center gap-2">
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" /> Processed Events History ({filteredEventHistory.length})
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">Approved and published or rejected event onboarding logs</p>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" /> Loading event history...
              </div>
            ) : filteredEventHistory.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground">No Processed Events History</p>
                <p className="text-muted-foreground">Moderated events will appear here.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/20 font-bold text-muted-foreground uppercase tracking-wider">
                      <th className="px-6 py-4">Event Details</th>
                      <th className="px-6 py-4">Submitted By / Organiser</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Submitted At</th>
                      <th className="px-6 py-4">Moderation Date</th>
                      <th className="px-6 py-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedEventHistory.map((evt) => (
                      <tr
                        key={evt._id}
                        onClick={() => router.push(`/moderation/events/${evt._id}`)}
                        className="hover:bg-secondary/40 transition-colors group cursor-pointer"
                      >
                        <td className="px-6 py-4 font-medium">
                          <Link
                            href={`/moderation/events/${evt._id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="block"
                          >
                            <p className="font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-1">
                              {evt.title} <ExternalLink className="h-3.5 w-3.5 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                            </p>
                            <p className="text-[11px] text-muted-foreground">{evt.venue || 'Exhibition Venue'}, {evt.city}</p>
                            {evt.status === 'cancelled' && evt.rejectionReason && (
                              <p className="mt-1 max-w-xl whitespace-pre-wrap text-[11px] text-destructive">
                                <span className="font-bold">Rejection reason: </span>{evt.rejectionReason}
                              </p>
                            )}
                          </Link>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-bold text-foreground">{evt.createdBy?.name || 'Account unavailable'}</p>
                          <p className="text-[11px] text-muted-foreground">{evt.createdBy?.email || 'No linked user account'}</p>
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            Organisation: {evt.organizer?.name || evt.orgName || 'N/A'}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          {evt.status === 'published' ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 text-emerald-500 px-2.5 py-1 text-[10px] font-bold uppercase border border-emerald-500/20">
                              <CheckCircle2 className="h-3 w-3" /> Approved & Published
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-destructive/10 text-destructive px-2.5 py-1 text-[10px] font-bold uppercase border border-destructive/20">
                              <XCircle className="h-3 w-3" /> Rejected / Cancelled
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground font-medium">
                          {formatLocalDateTime(evt.createdAt)}
                        </td>
                        <td className="px-6 py-4 text-muted-foreground font-medium">
                          {formatLocalDateTime(evt.updatedAt)}
                        </td>
                        <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/moderation/events/${evt._id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary hover:bg-secondary/80 px-2.5 py-1.5 text-xs font-bold text-foreground transition-all"
                              title="Review Event Details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Review</span>
                            </Link>
                            {canWriteModeration && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleArchiveToggle('events', evt._id, true, 'event record');
                              }}
                              disabled={actionLoadingId === evt._id}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                              title="Archive Event Record"
                            >
                              <Archive className="h-3.5 w-3.5" />
                              <span>Archive</span>
                            </button>
                            )}
                            {canDeleteEvents && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEventToDelete(evt);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/20 bg-red-500/10 text-red-600 hover:bg-red-500/20 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                              title="Delete Event Permanently"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              currentPage={eventHistoryPage}
              totalPages={Math.ceil(filteredEventHistory.length / itemsPerPage) || 1}
              totalItems={filteredEventHistory.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setEventHistoryPage}
            />
          </div>
        </div>
      )}

      {/* TAB 5: ARCHIVED MODERATION REQUESTS */}
      {activeTab === 'archived' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="p-5 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-muted/10">
              <div>
                <h3 className="font-bold text-foreground flex items-center gap-2">
                  <Archive className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
                  <span>Archived Moderation Requests</span>
                  <span className="ml-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    {filteredArchivedItems.length}
                  </span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Search, inspect, or restore archived Exhibitor, Event Claim, and Event submission requests
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: 'all', label: `All (${totalArchivedCount})` },
                  { key: 'exhibitors', label: `Exhibitors (${archivedExhibitors.length})` },
                  { key: 'claims', label: `Event Claims (${archivedClaims.length})` },
                  { key: 'events', label: `Events (${archivedEvents.length})` }
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setArchiveTypeFilter(opt.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      archiveTypeFilter === opt.key
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'bg-background text-muted-foreground border-border hover:text-foreground hover:bg-secondary/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="py-16 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" /> Loading archived requests...
              </div>
            ) : filteredArchivedItems.length === 0 ? (
              <div className="py-16 text-center text-xs text-muted-foreground space-y-2">
                <Archive className="h-10 w-10 text-muted-foreground/40 mx-auto" />
                <p className="font-bold text-foreground">
                  {normalizedSearch ? 'No matching archived requests' : 'No Archived Requests'}
                </p>
                <p className="text-muted-foreground">
                  {normalizedSearch
                    ? `No archived items matched "${searchTerm}". Try clearing or adjusting your search.`
                    : 'Requests you archive from Exhibitors, Event Claims, or Events will appear here.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/20 font-bold text-muted-foreground uppercase tracking-wider text-[11px]">
                      <th className="px-6 py-4">Type</th>
                      <th className="px-6 py-4">Request Details</th>
                      <th className="px-6 py-4">Organiser / Contact</th>
                      <th className="px-6 py-4">Original Status</th>
                      <th className="px-6 py-4">Archived On</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedArchivedItems.map((item) => {
                      const isExhibitor = item._archiveType === 'exhibitors';
                      const isClaim = item._archiveType === 'claims';
                      const detailHref = isExhibitor
                        ? `/moderation/exhibitors/${item._id}`
                        : isClaim
                          ? `/moderation/claims/${item._id}`
                          : `/moderation/events/${item._id}`;

                      const primaryTitle = isExhibitor ? item.name : item.title;
                      const subtitle = isExhibitor
                        ? `${item.event?.title || 'Expo Event'}${item.event?.city ? ` • ${item.event.city}` : ''}`
                        : `${item.venue || 'Exhibition Venue'}${item.city ? `, ${item.city}` : ''}`;

                      const contactName = isExhibitor
                        ? item.boothNumber
                          ? `Booth: ${item.boothNumber}`
                          : 'Exhibitor Applicant'
                        : isClaim
                          ? item.claimedBy?.name || item.organizer?.name || 'Claimant'
                          : item.organizer?.name || item.orgName || 'Organiser';

                      const contactEmail = isExhibitor
                        ? item.contactEmail || item.contactPhone || 'N/A'
                        : isClaim
                          ? item.claimedBy?.email || item.organizer?.contact?.email || 'N/A'
                          : item.organizer?.contact?.email || item.orgEmail || 'N/A';

                      const statusBadge =
                        item.status === 'approved' || item.status === 'published'
                          ? { label: item.status === 'published' ? 'Approved & Published' : 'Approved', cls: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' }
                          : item.status === 'rejected' || item.status === 'cancelled'
                            ? { label: 'Rejected', cls: 'bg-destructive/10 text-destructive border-destructive/20' }
                            : { label: 'Pending Review', cls: 'bg-amber-500/10 text-amber-500 border-amber-500/20' };

                      return (
                        <tr key={`${item._archiveType}-${item._id}`} className="hover:bg-secondary/40 transition-colors">
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center rounded-md px-2.5 py-1 text-[10px] font-bold uppercase border ${
                                isExhibitor
                                  ? 'bg-blue-500/10 text-blue-500 border-blue-500/20'
                                  : isClaim
                                    ? 'bg-purple-500/10 text-purple-500 border-purple-500/20'
                                    : 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20'
                              }`}
                            >
                              {item._archiveTypeLabel}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <p className="font-bold text-foreground">{primaryTitle || 'Untitled Request'}</p>
                            <p className="text-[11px] text-muted-foreground">{subtitle}</p>
                          </td>
                          <td className="px-6 py-4">
                            <p className="font-semibold text-foreground">{contactName}</p>
                            <p className="text-[11px] text-muted-foreground">{contactEmail}</p>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center rounded-md px-2.5 py-1 text-[10px] font-bold uppercase border ${statusBadge.cls}`}>
                              {statusBadge.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-muted-foreground font-medium">
                            {item.moderationArchivedAt
                              ? new Date(item.moderationArchivedAt).toLocaleDateString()
                              : item.updatedAt
                                ? new Date(item.updatedAt).toLocaleDateString()
                                : 'Recently'}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Link
                                href={detailHref}
                                className="inline-flex items-center gap-1 bg-secondary text-foreground hover:bg-secondary/80 border border-border px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all"
                              >
                                <Eye className="h-3.5 w-3.5" /> Inspect
                              </Link>
                              {canWriteModeration && (
                                <button
                                  type="button"
                                  onClick={() => handleArchiveToggle(item._archiveType, item._id, false, item._archiveTypeLabel.toLowerCase())}
                                  disabled={actionLoadingId === item._id}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-500 transition-all cursor-pointer disabled:opacity-50"
                                  title="Restore back to active moderation queue"
                                >
                                  {actionLoadingId === item._id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <ArchiveRestore className="h-3.5 w-3.5" />
                                  )}
                                  <span>Restore</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              currentPage={archivedPage}
              totalPages={Math.ceil(filteredArchivedItems.length / itemsPerPage) || 1}
              totalItems={filteredArchivedItems.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setArchivedPage}
            />
          </div>
        </div>
      )}

      {/* Event Rejection Reason Modal */}
      {eventRejectionRequest && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleConfirmEventRejection}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-rejection-title"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
              <div>
                <h3 id="event-rejection-title" className="font-bold text-foreground">
                  Reason for {eventRejectionRequest.isBulk ? `rejecting ${eventRejectionRequest.eventIds.length} events` : 'rejection'}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  The organiser will see this reason in their event management page.
                </p>
              </div>
            </div>
            <textarea
              value={eventRejectionReason}
              onChange={(e) => setEventRejectionReason(e.target.value)}
              required
              rows={4}
              autoFocus
              placeholder="Explain why this event cannot be approved..."
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEventRejectionRequest(null)}
                className="rounded-lg border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!eventRejectionReason.trim() || bulkActionLoading}
                className="rounded-lg bg-destructive px-4 py-2 text-xs font-bold text-destructive-foreground hover:bg-destructive/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Event Detail Modal */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            {/* Header Banner Image / Gradient */}
            <div className="h-40 relative bg-gradient-to-r from-primary/20 to-violet-500/20 flex-shrink-0">
              {selectedEvent.banner ? (
                <img
                  src={selectedEvent.banner}
                  alt={selectedEvent.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground bg-muted/30">
                  <Calendar className="h-12 w-12 opacity-40" />
                </div>
              )}
              {/* Close Button overlay */}
              <button
                onClick={() => setSelectedEvent(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-black/50 hover:bg-black/70 text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content Scroll Area */}
            <div className="p-6 overflow-y-auto space-y-6 text-xs flex-1">
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center">
                  <span className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    selectedEvent.status === 'published'
                      ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                      : selectedEvent.status === 'cancelled'
                      ? 'bg-red-500/10 text-red-500 border border-red-500/20'
                      : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                  }`}>
                    {selectedEvent.status === 'published' ? 'Approved & Published' : selectedEvent.status === 'cancelled' ? 'Rejected' : 'Under Review'}
                  </span>
                  {selectedEvent.isClaimed && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-500/10 text-blue-500 px-2.5 py-0.5 text-[10px] font-bold uppercase border border-blue-500/20">
                      Claimed Event
                    </span>
                  )}
                  {selectedEvent.wpPostId && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 text-purple-500 px-2.5 py-0.5 text-[10px] font-bold uppercase border border-purple-500/20">
                      WP Synced
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-extrabold text-foreground leading-snug">
                  {selectedEvent.title}
                </h3>
              </div>

              {/* Grid Info */}
              <div className="grid gap-4 sm:grid-cols-2 bg-muted/20 border border-border p-4 rounded-xl">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Date & Timings</span>
                  <p className="font-bold text-foreground flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-primary" />
                    {selectedEvent.startDate ? new Date(selectedEvent.startDate).toLocaleDateString() : ''} - {selectedEvent.endDate ? new Date(selectedEvent.endDate).toLocaleDateString() : ''}
                  </p>
                  <p className="text-muted-foreground pl-5">{selectedEvent.timings || 'N/A'}</p>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Venue & Location</span>
                  <p className="font-bold text-foreground flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-primary" />
                    {selectedEvent.venue || 'Exhibition Venue'}
                  </p>
                  <p className="text-muted-foreground pl-5">{selectedEvent.city}, {selectedEvent.country}</p>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Event Overview</h4>
                <p className="text-foreground leading-relaxed whitespace-pre-line bg-card p-4 rounded-xl border border-border">
                  {selectedEvent.description || 'No description provided.'}
                </p>
              </div>

              {/* Organizer details */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Organiser Information</h4>
                <div className="bg-card p-4 rounded-xl border border-border space-y-3">
                  <div className="flex items-center gap-3">
                    {selectedEvent.orgLogo ? (
                      <img src={selectedEvent.orgLogo} alt="Org Logo" className="h-10 w-10 object-contain rounded bg-muted p-1 border border-border" />
                    ) : (
                      <Building2 className="h-8 w-8 text-primary" />
                    )}
                    <div>
                      <p className="font-bold text-foreground">{selectedEvent.orgName || selectedEvent.organizer?.name || 'Onboarding Organiser'}</p>
                      <p className="text-[10px] text-muted-foreground">{selectedEvent.orgEmail || selectedEvent.organizer?.contact?.email || 'N/A'}</p>
                      {Array.isArray(selectedEvent.orgAlternateEmails) && selectedEvent.orgAlternateEmails.length > 0 && (
                        <p className="text-[10px] text-muted-foreground">
                          Alt Email(s): <span className="text-foreground font-medium">{selectedEvent.orgAlternateEmails.join(', ')}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  {(selectedEvent.orgPhone ||
                    selectedEvent.orgWebsite ||
                    (Array.isArray(selectedEvent.orgAlternatePhones) && selectedEvent.orgAlternatePhones.length > 0)) && (
                    <div className="grid grid-cols-2 gap-2 text-[10px] border-t border-border/60 pt-2 text-muted-foreground">
                      <div className="space-y-0.5">
                        <div>Phone: <strong className="text-foreground">{selectedEvent.orgPhone || 'N/A'}</strong></div>
                        {Array.isArray(selectedEvent.orgAlternatePhones) && selectedEvent.orgAlternatePhones.length > 0 && (
                          <div>Alt Phone(s): <strong className="text-foreground">{selectedEvent.orgAlternatePhones.join(', ')}</strong></div>
                        )}
                      </div>
                      <div>Website: <a href={selectedEvent.orgWebsite} target="_blank" rel="noreferrer" className="text-primary hover:underline">{selectedEvent.orgWebsite || 'N/A'}</a></div>
                    </div>
                  )}
                  {selectedEvent.orgDesc && (
                    <p className="text-[10px] leading-relaxed text-muted-foreground italic border-t border-border/60 pt-2">
                      {selectedEvent.orgDesc}
                    </p>
                  )}
                </div>
              </div>

              {/* Schedules */}
              {selectedEvent.schedules && selectedEvent.schedules.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Event Agenda / Schedules</h4>
                  <div className="bg-card p-4 rounded-xl border border-border space-y-2">
                    {selectedEvent.schedules.map((sch, idx) => (
                      <div key={idx} className="flex justify-between border-b border-border/50 last:border-0 pb-1.5 last:pb-0">
                        <span className="font-bold text-foreground">{sch.name}</span>
                        <span className="text-muted-foreground font-semibold">{sch.date}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sponsors */}
              {selectedEvent.sponsorsList && selectedEvent.sponsorsList.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Sponsors &amp; Co-Sponsors</h4>
                  <div className="bg-card p-4 rounded-xl border border-border grid gap-2 sm:grid-cols-2">
                    {selectedEvent.sponsorsList.map((sp, idx) => (
                      <div key={idx} className="flex items-center gap-2.5 p-2 rounded-lg border border-border/80 bg-background/50">
                        {sp.logo ? (
                          <img src={sp.logo} alt={sp.name} className="h-7 w-7 object-contain bg-muted rounded p-0.5" />
                        ) : (
                          <div className="h-7 w-7 bg-muted rounded flex items-center justify-center text-[9px] font-bold">LOGO</div>
                        )}
                        <div>
                          <p className="font-bold text-foreground leading-none">{sp.name}</p>
                          <span className="text-[9px] font-bold text-primary">{sp.tier}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* FAQs */}
              {selectedEvent.faqsList && selectedEvent.faqsList.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Frequently Asked Questions</h4>
                  <div className="bg-card p-4 rounded-xl border border-border space-y-3">
                    {selectedEvent.faqsList.map((faq, idx) => (
                      <div key={idx} className="space-y-0.5">
                        <p className="font-bold text-foreground">Q: {faq.question}</p>
                        <p className="text-muted-foreground leading-relaxed">A: {faq.answer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Contact shortcode */}
              {selectedEvent.contactShortcode && (
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Contact Form Shortcode</h4>
                  <div className="bg-card px-4 py-2.5 rounded-xl border border-border font-mono text-[10px] text-foreground">
                    {selectedEvent.contactShortcode}
                  </div>
                </div>
              )}

              {/* SEO details */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">SEO Details</h4>
                <div className="bg-card p-4 rounded-xl border border-border space-y-3">
                  <div>
                    <span className="text-muted-foreground block mb-0.5">Meta Title:</span>
                    <p className="font-semibold text-foreground">{selectedEvent.seo?.metaTitle || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground block mb-0.5">Meta Description:</span>
                    <p className="font-semibold text-foreground">{selectedEvent.seo?.metaDescription || 'N/A'}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-border bg-muted/10 flex items-center justify-between gap-2 flex-shrink-0">
              <div>
                {canDeleteEvents && (
                  <button
                    type="button"
                    onClick={() => {
                      const evtToDel = selectedEvent;
                      setSelectedEvent(null);
                      setEventToDelete(evtToDel);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/10 text-red-600 border border-red-500/20 hover:bg-red-500/20 font-bold transition-all text-xs cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Event Permanently
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {canWriteModeration && (
                  <button
                    onClick={() => handleSyncToWordPress(selectedEvent._id)}
                    disabled={actionLoadingId === selectedEvent._id}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition-all shadow-md text-xs cursor-pointer"
                  >
                    {actionLoadingId === selectedEvent._id ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Syncing...
                      </>
                    ) : (
                      <>
                        <Globe className="h-4 w-4" /> Sync to WordPress
                      </>
                    )}
                  </button>
                )}
                <button
                  onClick={() => setSelectedEvent(null)}
                  className="px-4 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 font-bold text-rose-700 dark:text-rose-400 transition-all text-xs cursor-pointer"
                >
                  Close Details
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SEND NOTIFICATION EMAIL MODAL */}
      {notificationModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
            <div className="p-5 border-b border-border flex items-center justify-between bg-muted/20">
              <h3 className="font-bold text-foreground text-sm flex items-center gap-2">
                <Mail className="h-4 w-4 text-primary" /> Send Email Notification
              </h3>
              <button
                onClick={() => setNotificationModal({ ...notificationModal, isOpen: false })}
                className="h-8 w-8 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSendNotificationSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Recipient Email</label>
                <input
                  type="email"
                  value={notificationModal.to}
                  readOnly
                  className="w-full rounded-xl border border-border bg-muted/40 p-2.5 text-foreground font-medium"
                />
              </div>
              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Email Subject</label>
                <input
                  type="text"
                  value={notificationModal.subject}
                  onChange={(e) => setNotificationModal({ ...notificationModal, subject: e.target.value })}
                  required
                  className="w-full rounded-xl border border-border bg-background p-2.5 text-foreground font-semibold"
                />
              </div>
              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Message Content</label>
                <textarea
                  rows={5}
                  value={notificationModal.message}
                  onChange={(e) => setNotificationModal({ ...notificationModal, message: e.target.value })}
                  required
                  className="w-full rounded-xl border border-border bg-background p-2.5 text-foreground font-medium"
                ></textarea>
              </div>
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNotificationModal({ ...notificationModal, isOpen: false })}
                  className="px-4 py-2 rounded-xl border border-border bg-secondary hover:bg-secondary/80 font-bold text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingNotification}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-primary/90 shadow transition-all"
                >
                  {sendingNotification ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Sending Email...
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" /> Send Email Notification
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* DELETE EVENT CONFIRMATION MODAL */}
      {eventToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-red-500/10 text-red-600 border border-red-500/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Delete Event Permanently</h3>
                <p className="text-xs text-muted-foreground">This action cannot be undone.</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-muted/40 border border-border/80 space-y-1 text-xs">
              <p className="font-bold text-foreground line-clamp-2">{eventToDelete.title}</p>
              <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground pt-1">
                <span>Organiser: <strong className="text-foreground">{eventToDelete.organizer?.name || 'Organizer'}</strong></span>
                <span>•</span>
                <span>Location: <strong className="text-foreground">{eventToDelete.city || 'India'}</strong></span>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Are you sure you want to permanently delete this event? It will be immediately deleted from the database and excluded from all platform and directory listings.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEventToDelete(null)}
                disabled={deleteLoading}
                className="px-4 py-2 rounded-xl text-xs font-bold text-foreground bg-secondary hover:bg-secondary/80 border border-border transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteEvent}
                disabled={deleteLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 shadow-md shadow-red-500/20 transition-all cursor-pointer disabled:opacity-50"
              >
                {deleteLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Event</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
