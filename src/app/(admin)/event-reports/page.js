'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  User,
  X
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.js';
import { getClientUrl } from '../../../utils/clientUrl.js';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const categoryLabels = {
  incorrect_dates: 'Incorrect dates or timings',
  wrong_venue_or_location: 'Wrong venue or location',
  cancelled_or_postponed: 'Event cancelled or postponed',
  misleading_or_spam: 'Misleading info / spam',
  broken_links_or_media: 'Broken links or media',
  other: 'Other'
};

const statusStyles = {
  pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30',
  reviewing: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30',
  resolved: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
  dismissed: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border border-zinc-500/30'
};

function formatExactDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

export default function EventReportsPage() {
  const { accessToken, loading: authLoading, hasPermission } = useAuth();
  const canWriteReports = hasPermission('event_reports.write');
  const [reports, setReports] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    pending: 0,
    reviewing: 0,
    resolved: 0,
    dismissed: 0,
    unreadByAdmin: 0
  });
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [replyingId, setReplyingId] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [expandedThreads, setExpandedThreads] = useState({});
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchReports = useCallback(async (silent = false) => {
    if (authLoading) return;
    if (!accessToken) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    setError('');
    try {
      const response = await axios.get(`${API_URL}/event-reports/admin/all`, {
        params: { status: statusFilter, search: searchQuery.trim() || undefined },
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!response.data?.success || !Array.isArray(response.data.data)) {
        throw new Error(response.data?.error || 'Could not load event reports.');
      }
      setReports(response.data.data);
      if (response.data.counts) {
        setCounts(response.data.counts);
      }
    } catch (fetchError) {
      console.error('Failed to load event reports:', fetchError);
      setError(fetchError.response?.data?.error || fetchError.message || 'Could not load event reports.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, authLoading, statusFilter, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchReports();
    }, searchQuery.trim() ? 250 : 0);
    return () => clearTimeout(timer);
  }, [fetchReports, searchQuery]);

  const markReportReadByAdmin = async (reportId) => {
    if (!accessToken || !reportId) return;
    try {
      await axios.patch(
        `${API_URL}/event-reports/admin/${reportId}/read`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      setReports((prev) => prev.map((r) => (r._id === reportId ? { ...r, unreadByAdmin: 0 } : r)));
    } catch (_) {}
  };

  const toggleThread = (report) => {
    const nextOpen = !expandedThreads[report._id];
    setExpandedThreads((prev) => ({ ...prev, [report._id]: nextOpen }));
    if (nextOpen && Number(report.unreadByAdmin || 0) > 0) {
      markReportReadByAdmin(report._id);
    }
  };

  const updateStatus = async (reportId, status, customMessage = '') => {
    setUpdatingId(reportId);
    setError('');
    try {
      const response = await axios.patch(
        `${API_URL}/event-reports/admin/${reportId}`,
        {
          status,
          ...(customMessage ? { resolutionMessage: customMessage } : {})
        },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!response.data?.success) {
        throw new Error(response.data?.error || 'Could not update the report.');
      }
      const updated = response.data.data;
      setReports((current) =>
        statusFilter === 'all' || statusFilter === status
          ? current.map((r) => (r._id === reportId ? { ...r, ...updated } : r))
          : current.filter((r) => r._id !== reportId)
      );
      showToast(
        'success',
        status === 'resolved'
          ? 'Issue marked Resolved! User has been notified in their dashboard.'
          : `Report status updated to ${status}.`
      );
      fetchReports(true);
    } catch (updateError) {
      console.error('Failed to update event report:', updateError);
      setError(updateError.response?.data?.error || updateError.message || 'Could not update the report.');
    } finally {
      setUpdatingId('');
    }
  };

  const handleSendAdminReply = async (report, resolveAfterReply = false) => {
    const reportId = report._id;
    const draft = String(replyDrafts[reportId] || '').trim();
    const messageToSend =
      draft ||
      (resolveAfterReply
        ? `Good news! Your reported issue for "${report.eventTitle}" has been fixed and marked as Resolved. Thank you for reporting this!`
        : '');

    if (!messageToSend || messageToSend.length < 2) {
      showToast('error', 'Please type a reply message first.');
      return;
    }

    setReplyingId(reportId);
    setError('');
    try {
      const response = await axios.post(
        `${API_URL}/event-reports/admin/${reportId}/reply`,
        {
          message: messageToSend,
          ...(resolveAfterReply ? { status: 'resolved' } : {})
        },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!response.data?.success) {
        throw new Error(response.data?.error || 'Could not send reply.');
      }
      const updated = response.data.data;
      setReplyDrafts((prev) => ({ ...prev, [reportId]: '' }));
      setExpandedThreads((prev) => ({ ...prev, [reportId]: true }));
      setReports((current) =>
        statusFilter === 'all' || statusFilter === updated.status
          ? current.map((r) => (r._id === reportId ? { ...r, ...updated } : r))
          : current.filter((r) => r._id !== reportId)
      );
      showToast(
        'success',
        resolveAfterReply
          ? 'Reply sent, issue marked as Resolved, and user notified in their dashboard!'
          : 'Reply sent to the user — they can view and reply from their dashboard.'
      );
      fetchReports(true);
    } catch (replyErr) {
      console.error('Failed to send admin reply:', replyErr);
      setError(replyErr.response?.data?.error || replyErr.message || 'Could not send reply.');
    } finally {
      setReplyingId('');
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Top Banner */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Flag className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-foreground">Event Issue Reports &amp; Resolution Desk</h2>
                <p className="text-xs text-muted-foreground">
                  Inspect full reporter details, reply directly to users, and notify them automatically when their reported issue is fixed.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchReports()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground hover:bg-secondary disabled:opacity-50 cursor-pointer w-fit"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Reports
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { id: 'all', label: 'Total Reports', val: counts.all, accent: 'text-foreground' },
            { id: 'pending', label: 'Pending', val: counts.pending, accent: 'text-amber-600 dark:text-amber-400' },
            { id: 'reviewing', label: 'Reviewing', val: counts.reviewing, accent: 'text-blue-600 dark:text-blue-400' },
            { id: 'resolved', label: 'Resolved / Fixed', val: counts.resolved, accent: 'text-emerald-600 dark:text-emerald-400' },
            { id: 'dismissed', label: 'Dismissed', val: counts.dismissed, accent: 'text-zinc-500' }
          ].map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setStatusFilter(k.id)}
              className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                statusFilter === k.id
                  ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                  : 'border-border bg-background hover:bg-secondary/40'
              }`}
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {k.label}
              </span>
              <span className={`block text-xl font-black mt-0.5 ${k.accent}`}>{k.val}</span>
            </button>
          ))}
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by event name, reporter name, email, phone, company, or issue description..."
              className="w-full rounded-xl border border-border bg-background pl-10 pr-9 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground cursor-pointer"
            aria-label="Filter reports by status"
          >
            <option value="all">All Statuses ({counts.all})</option>
            <option value="pending">Pending ({counts.pending})</option>
            <option value="reviewing">Reviewing ({counts.reviewing})</option>
            <option value="resolved">Resolved ({counts.resolved})</option>
            <option value="dismissed">Dismissed ({counts.dismissed})</option>
          </select>
        </div>
      </section>

      {toast && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-xs font-bold shadow-xs ${
            toast.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs font-semibold text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card p-12 text-xs font-semibold text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-primary" /> Loading event issue reports...
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
          <Flag className="mx-auto h-8 w-8 text-muted-foreground/50" />
          <p className="mt-3 font-bold text-sm text-foreground">No event reports found</p>
          <p className="mt-1 text-xs text-muted-foreground">New event reports submitted by users will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const messages = Array.isArray(report.messages) ? report.messages : [];
            const isThreadOpen = expandedThreads[report._id] !== false; // Open by default for fast triage & reply
            const hasUnreadFromUser = Number(report.unreadByAdmin || 0) > 0 && messages.some((m) => m.senderRole === 'user');
            const isBusy = updatingId === report._id || replyingId === report._id;

            return (
              <article key={report._id} className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
                {/* Report Top Header */}
                <div className="p-5 border-b border-border/70 flex flex-col lg:flex-row lg:items-start justify-between gap-4 bg-secondary/15">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-foreground">{report.eventTitle}</h3>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${statusStyles[report.status] || statusStyles.pending}`}>
                        {report.status === 'resolved' ? 'Resolved / Fixed' : report.status}
                      </span>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground border border-border">
                        {categoryLabels[report.category] || report.category}
                      </span>
                      {hasUnreadFromUser && (
                        <span className="rounded-full bg-rose-500 text-white px-2 py-0.5 text-[10px] font-black animate-pulse">
                          New User Reply
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {report.eventLocation && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span>{report.eventLocation}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        <span>Reported: <strong className="text-foreground">{formatExactDateTime(report.createdAt)}</strong></span>
                      </span>
                      {report.resolvedAt && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>Fixed on: <strong>{formatExactDateTime(report.resolvedAt)}</strong></span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px]">
                      {report.eventId && /^[0-9a-fA-F]{24}$/.test(report.eventId) && (hasPermission('events.read') || hasPermission('moderation.read')) && (
                        <Link
                          href={hasPermission('events.read') ? `/events/${report.eventId}` : `/moderation/events/${report.eventId}`}
                          className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
                        >
                          <span>Inspect Event in Admin</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                      {report.eventSlug && (
                        <a
                          href={`${getClientUrl()}/expo/${report.eventSlug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-muted-foreground hover:text-foreground hover:underline"
                        >
                          <span>View Public Page</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Status Update Controls */}
                  {canWriteReports && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {report.status !== 'resolved' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => updateStatus(report._id, 'resolved')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Mark Issue Fixed</span>
                        </button>
                      )}

                      <select
                        value={report.status}
                        disabled={isBusy}
                        onChange={(event) => updateStatus(report._id, event.target.value)}
                        className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-bold text-foreground disabled:opacity-50 cursor-pointer"
                        aria-label={`Update status for report about ${report.eventTitle}`}
                      >
                        <option value="pending">Pending</option>
                        <option value="reviewing">Reviewing</option>
                        <option value="resolved">Resolved</option>
                        <option value="dismissed">Dismissed</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Body: Issue Description + Complete Reporter Profile Details */}
                <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Left: Reported Issue & Conversation */}
                  <div className="lg:col-span-7 space-y-4">
                    <div className="rounded-xl border border-border bg-background p-4 space-y-1.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                        Reported Issue Description
                      </div>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground font-medium">
                        {report.description}
                      </p>
                    </div>

                    {/* Two-Way Conversation Thread */}
                    <div className="rounded-xl border border-border bg-secondary/10 p-4 space-y-3">
                      <button
                        type="button"
                        onClick={() => toggleThread(report)}
                        className="w-full flex items-center justify-between text-xs font-extrabold text-foreground cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-primary" />
                          <span>Conversation &amp; Admin Replies ({messages.length})</span>
                        </span>
                        <span className="text-[11px] font-semibold text-primary">
                          {isThreadOpen ? 'Hide Thread' : 'Show Thread'}
                        </span>
                      </button>

                      {isThreadOpen && (
                        <>
                          {messages.length === 0 ? (
                            <p className="text-xs text-muted-foreground py-2">
                              No replies yet. Send a message below — the user will see it in their dashboard under <strong>My Reports</strong> and can reply back.
                            </p>
                          ) : (
                            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                              {messages.map((msg, idx) => {
                                const isAdminMsg = msg.senderRole === 'admin';
                                return (
                                  <div
                                    key={msg._id || idx}
                                    className={`rounded-xl p-3 text-xs space-y-1 border ${
                                      msg.isResolutionNotice
                                        ? 'bg-emerald-500/10 border-emerald-500/30 text-foreground'
                                        : isAdminMsg
                                        ? 'bg-primary/5 border-primary/25 text-foreground ml-4'
                                        : 'bg-background border-border text-foreground mr-4'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 text-[10px]">
                                      <span className="font-extrabold flex items-center gap-1.5">
                                        <span>{msg.senderName || (isAdminMsg ? 'VisitExpo Admin' : report.userName || 'User')}</span>
                                        <span
                                          className={`px-1.5 py-0.2 rounded-full font-bold uppercase ${
                                            msg.isResolutionNotice
                                              ? 'bg-emerald-600 text-white'
                                              : isAdminMsg
                                              ? 'bg-primary/15 text-primary'
                                              : 'bg-secondary text-muted-foreground'
                                          }`}
                                        >
                                          {msg.isResolutionNotice ? 'Issue Fixed Notice' : isAdminMsg ? 'Admin' : 'Reporter'}
                                        </span>
                                      </span>
                                      <span className="text-muted-foreground">
                                        {formatExactDateTime(msg.createdAt)}
                                      </span>
                                    </div>
                                    <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Admin Reply Composer */}
                          {canWriteReports && (
                            <div className="pt-2 border-t border-border/70 space-y-2">
                              <textarea
                                rows={2}
                                value={replyDrafts[report._id] || ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [report._id]: e.target.value }))
                                }
                                onFocus={() => {
                                  if (Number(report.unreadByAdmin || 0) > 0) {
                                    markReportReadByAdmin(report._id);
                                  }
                                }}
                                placeholder="Write a reply or resolution update to the reporter (visible in their dashboard)..."
                                className="w-full rounded-xl border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                              />
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy || !(replyDrafts[report._id] || '').trim()}
                                  onClick={() => handleSendAdminReply(report, false)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 hover:bg-primary hover:text-primary-foreground text-primary px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
                                >
                                  {replyingId === report._id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Send className="h-3.5 w-3.5" />
                                  )}
                                  <span>Send Reply</span>
                                </button>

                                {report.status !== 'resolved' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSendAdminReply(report, true)}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Reply &amp; Mark Fixed</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right: Complete Reporter User Details Card */}
                  <div className="lg:col-span-5">
                    <div className="rounded-xl border border-border bg-secondary/15 p-4 space-y-3 h-full">
                      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 text-primary" />
                          <span>Reporter User Details</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          {report.userRole && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">
                              {report.userRole}
                            </span>
                          )}
                          {report.userVerified && (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              <ShieldCheck className="h-3 w-3" /> Verified
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {report.userAvatar ? (
                          <img
                            src={report.userAvatar}
                            alt={report.userName}
                            className="h-11 w-11 rounded-full object-cover border border-border shrink-0"
                          />
                        ) : (
                          <div className="h-11 w-11 rounded-full bg-primary/15 text-primary font-black text-sm flex items-center justify-center shrink-0">
                            {(report.userName || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-extrabold text-foreground truncate">
                            {report.userName || 'Registered User'}
                          </div>
                          {report.userDesignation && (
                            <div className="text-xs text-muted-foreground truncate">{report.userDesignation}</div>
                          )}
                          {report.userId && (
                            <div className="text-[10px] font-mono text-muted-foreground truncate">
                              User ID: {report.userId}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
                        <div className="rounded-lg bg-background border border-border p-2.5 space-y-0.5">
                          <div className="text-[10px] font-bold uppercase text-muted-foreground">Email</div>
                          {report.userEmail ? (
                            <a
                              href={`mailto:${report.userEmail}`}
                              className="font-semibold text-primary hover:underline flex items-center gap-1 truncate"
                            >
                              <Mail className="h-3 w-3 shrink-0" />
                              <span className="truncate">{report.userEmail}</span>
                            </a>
                          ) : (
                            <span className="text-muted-foreground">Not provided</span>
                          )}
                        </div>

                        <div className="rounded-lg bg-background border border-border p-2.5 space-y-0.5">
                          <div className="text-[10px] font-bold uppercase text-muted-foreground">Mobile / Phone</div>
                          {report.userPhone ? (
                            <a
                              href={`tel:${report.userPhone}`}
                              className="font-semibold text-foreground hover:text-primary flex items-center gap-1 truncate"
                            >
                              <Phone className="h-3 w-3 text-muted-foreground shrink-0" />
                              <span className="truncate">{report.userPhone}</span>
                            </a>
                          ) : (
                            <span className="text-muted-foreground">Not provided</span>
                          )}
                        </div>

                        <div className="rounded-lg bg-background border border-border p-2.5 space-y-0.5">
                          <div className="text-[10px] font-bold uppercase text-muted-foreground">Company / Org</div>
                          <div className="font-semibold text-foreground flex items-center gap-1 truncate">
                            <Building2 className="h-3 w-3 text-muted-foreground shrink-0" />
                            <span className="truncate">{report.userCompany || 'Not specified'}</span>
                          </div>
                        </div>

                        <div className="rounded-lg bg-background border border-border p-2.5 space-y-0.5">
                          <div className="text-[10px] font-bold uppercase text-muted-foreground">City</div>
                          <div className="font-semibold text-foreground flex items-center gap-1 truncate">
                            <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                            <span className="truncate">{report.userCity || 'Not specified'}</span>
                          </div>
                        </div>

                        <div className="rounded-lg bg-background border border-border p-2.5 space-y-0.5 sm:col-span-2">
                          <div className="text-[10px] font-bold uppercase text-muted-foreground">Report Timestamp &amp; Account Info</div>
                          <div className="text-[11px] text-foreground font-semibold flex items-center gap-1.5">
                            <Calendar className="h-3 w-3 text-primary shrink-0" />
                            <span>Submitted: {formatExactDateTime(report.createdAt)}</span>
                          </div>
                          {report.userJoinedAt && (
                            <div className="text-[10px] text-muted-foreground">
                              Account joined: {new Date(report.userJoinedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
