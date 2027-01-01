'use client';

/**
 * @file AdminClaimDetailView.js
 * @description Comprehensive Event Ownership Claim Inspection Dossier for VisitAdmin (`/moderation/claims/[id]`).
 * Displays full claim request timestamp & metadata, claimant user account profile,
 * corporate email vs website domain verification check, submitted credentials & proof/notes,
 * linked organisation profile, target event details, claim history timeline, and approve/reject actions.
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext.js';
import { showSweetConfirm } from '@/utils/sweetalert.js';
import {
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  MapPin,
  Mail,
  Phone,
  Globe,
  Building2,
  UserCheck,
  User as UserIcon,
  FileText,
  ExternalLink,
  Check,
  X,
  Send,
  Loader2,
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  History,
  Tag,
  Edit3,
  ChevronDown,
  ChevronUp,
  Briefcase,
  CreditCard,
  Hash
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

function formatDateTime(raw) {
  if (!raw) return 'Not recorded';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

function formatDateOnly(raw) {
  if (!raw) return 'TBD';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'TBD';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function normalizeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

function extractDomain(raw, isEmail = false) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  if (isEmail) {
    const parts = s.split('@');
    return parts.length === 2 ? parts[1].replace(/^www\./, '').trim() : '';
  }
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return s.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0].trim();
  }
}

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'yahoo.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'icloud.com',
  'protonmail.com',
  'rediffmail.com'
]);

export default function AdminClaimDetailView({ claimEventId }) {
  const { accessToken, loading: authLoading, hasPermission } = useAuth();
  const canWriteModeration = hasPermission('moderation.write');
  const canReadEvents = hasPermission('events.read');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [showFullEventDesc, setShowFullEventDesc] = useState(false);
  const [showFullOrgDesc, setShowFullOrgDesc] = useState(false);

  const [emailModal, setEmailModal] = useState({
    isOpen: false,
    to: '',
    subject: '',
    message: ''
  });
  const [sendingEmail, setSendingEmail] = useState(false);

  useEffect(() => {
    if (authLoading || !accessToken || !claimEventId) return;
    let active = true;
    axios
      .get(`${API_URL}/admin/moderation/claims/${claimEventId}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      })
      .then((res) => {
        if (!active) return;
        if (res.data?.success && res.data.data) {
          setData(res.data.data);
        } else {
          setData(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error('[AdminClaimDetailView] Load failed:', err);
        setToast({
          type: 'error',
          message: err.response?.data?.error || 'Failed to load event claim details.'
        });
        setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, accessToken, claimEventId]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const reloadClaim = async () => {
    if (!accessToken || !claimEventId) return;
    try {
      const res = await axios.get(`${API_URL}/admin/moderation/claims/${claimEventId}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (res.data?.success && res.data.data) {
        setData(res.data.data);
      }
    } catch {}
  };

  const handleClaimAction = async (action) => {
    if (!data?._id) return;
    const isApprove = action === 'approve';
    const confirmed = await showSweetConfirm({
      title: isApprove ? 'Approve Event Ownership Claim?' : 'Reject Event Ownership Claim?',
      text: isApprove
        ? `Approve ownership claim by ${claimantName} for "${data.title}" and publish it live?`
        : `Reject this claim request for "${data.title}" and release ownership back to unclaimed?`,
      confirmButtonText: isApprove ? 'Approve Claim' : 'Reject Claim',
      cancelButtonText: 'Cancel',
      isDanger: !isApprove
    });
    if (!confirmed) return;

    setActionLoading(true);
    try {
      const res = await axios.put(
        `${API_URL}/admin/claims/${data._id}/status`,
        { action },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data?.success) {
        setToast({
          type: 'success',
          message: isApprove
            ? `Ownership claim approved! "${data.title}" is now published under ${claimantName}.`
            : `Ownership claim rejected and released for "${data.title}".`
        });
        await reloadClaim();
      }
    } catch (err) {
      setToast({
        type: 'error',
        message: err.response?.data?.error || `Failed to ${action} claim request.`
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEmailModal = () => {
    setEmailModal({
      isOpen: true,
      to: submittedEmail || claimantEmail || '',
      subject: `Event Ownership Claim Update: ${data?.title || 'VisitExpo Event'}`,
      message: `Dear ${claimantName},\n\nWe are contacting you regarding your ownership claim request for "${data?.title || 'your event'}" on VisitExpo.\n\nBest regards,\nVisitExpo Administrator Team\nsupport@visitexpo.in`
    });
  };

  const handleSendEmailSubmit = async (e) => {
    e.preventDefault();
    setSendingEmail(true);
    try {
      const res = await axios.post(`${API_URL}/admin/send-notification`, emailModal, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (res.data?.success) {
        setToast({ type: 'success', message: `Email sent successfully to ${emailModal.to}!` });
        setEmailModal({ isOpen: false, to: '', subject: '', message: '' });
      }
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.error || 'Failed to send email.' });
    } finally {
      setSendingEmail(false);
    }
  };

  if (authLoading || (loading && accessToken)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-xs text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="font-semibold text-foreground">Loading full event claim dossier...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-border bg-card p-12 text-center space-y-4">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
        <h3 className="text-xl font-bold text-foreground">Event Claim Record Not Found</h3>
        <p className="text-xs text-muted-foreground">
          The requested event claim record could not be found or may have been deleted.
        </p>
        <Link
          href="/moderation"
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Return to Approval System
        </Link>
      </div>
    );
  }

  // Derive normalized claim, claimant, organisation & timeline details
  const claimRequests = Array.isArray(data.claimRequests) ? data.claimRequests : [];
  const latestClaimRequest = claimRequests.length > 0 ? claimRequests[claimRequests.length - 1] : null;
  const claimantUser =
    (data.claimedBy && typeof data.claimedBy === 'object' ? data.claimedBy : null) ||
    (latestClaimRequest?.user && typeof latestClaimRequest.user === 'object' ? latestClaimRequest.user : null);
  const linkedOrg = data.organizer && typeof data.organizer === 'object' ? data.organizer : null;

  const claimSubmittedAt = data.claimedAt || latestClaimRequest?.submittedAt || data.updatedAt || data.createdAt;
  const claimantName = claimantUser?.name || data.orgName || linkedOrg?.name || 'Claimant User';
  const claimantEmail = claimantUser?.email || '';
  const claimantWorkEmail = claimantUser?.workEmail || '';
  const claimantPhone = claimantUser?.phone || '';
  const claimantCompany = claimantUser?.company || linkedOrg?.name || '';
  const claimantCity = claimantUser?.city || linkedOrg?.address?.city || '';
  const claimantPlan = claimantUser?.plan || 'free';

  const submittedOrgName = data.orgName || linkedOrg?.name || claimantCompany || 'Not provided';
  const submittedEmail = data.orgEmail || claimantWorkEmail || claimantEmail || linkedOrg?.contact?.email || '';
  const submittedPhone = data.orgPhone || claimantPhone || linkedOrg?.contact?.phone || '';
  const submittedWebsite = data.orgWebsite || linkedOrg?.website || '';
  const claimNotes = data.claimNotes || (data.orgDesc && data.orgDesc !== linkedOrg?.description ? data.orgDesc : '') || '';
  const claimProof = data.claimProof || '';

  // Claim status derivation
  const claimState =
    data.isClaimed && data.status === 'published'
      ? 'approved'
      : data.isClaimed && (data.status === 'draft' || data.status === 'pending')
        ? 'pending'
        : latestClaimRequest?.status === 'rejected' || !data.isClaimed
          ? 'rejected'
          : 'pending';

  const claimBadgeMeta =
    claimState === 'approved'
      ? {
          label: 'Claim Approved & Published',
          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
          icon: CheckCircle2
        }
      : claimState === 'rejected'
        ? {
            label: 'Claim Rejected / Released',
            cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
            icon: XCircle
          }
        : {
            label: 'Claim Pending Approval',
            cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
            icon: Clock
          };
  const ClaimBadgeIcon = claimBadgeMeta.icon;

  // Domain verification check (corporate email domain vs official website domain)
  const emailDomain = extractDomain(submittedEmail, true);
  const websiteDomain = extractDomain(submittedWebsite, false);
  const isFreeWebmail = Boolean(emailDomain && FREE_EMAIL_DOMAINS.has(emailDomain));
  const domainMatches =
    Boolean(emailDomain && websiteDomain) &&
    !isFreeWebmail &&
    (emailDomain === websiteDomain ||
      emailDomain.endsWith(`.${websiteDomain}`) ||
      websiteDomain.endsWith(`.${emailDomain}`));

  const isProofUrl = /^https?:\/\//i.test(claimProof);
  const cleanEventDesc = String(data.description || '').trim();
  const hasHtmlEventDesc = /<[a-z][\s\S]*>/i.test(cleanEventDesc);
  const orgDescription = String(linkedOrg?.description || '').trim();
  const claimantStats = data.claimantStats || { totalClaimedEvents: 0, approvedClaims: 0, pendingClaims: 0 };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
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
      {/* TOP BAR: Breadcrumbs & Action Buttons                             */}
      {/* ================================================================= */}
      <div className="sticky top-2 z-30 rounded-2xl border border-border bg-card/95 backdrop-blur-md px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
          <Link
            href="/moderation"
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 hover:bg-muted px-2.5 py-1.5 font-semibold text-foreground transition-colors shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Approval System
          </Link>
          <span>/</span>
          <span className="font-semibold shrink-0">Event Claims</span>
          <span>/</span>
          <span className="font-bold text-foreground truncate max-w-[200px] sm:max-w-sm">
            {data.title}
          </span>
        </div>

        {canWriteModeration && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenEmailModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 hover:bg-primary/20 px-3.5 py-2 text-xs font-bold text-primary transition-all cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Send Email</span>
            </button>

            {claimState === 'pending' && (
              <>
                <button
                  type="button"
                  onClick={() => handleClaimAction('reject')}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-4 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 transition-all cursor-pointer disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Reject Claim</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleClaimAction('approve')}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {actionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  <span>Approve Claim</span>
                </button>
              </>
            )}

            {claimState === 'approved' && (
              <button
                type="button"
                onClick={() => handleClaimAction('reject')}
                disabled={actionLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-4 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 transition-all cursor-pointer disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
                <span>Revoke / Reject Claim</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* HERO CLAIM SUMMARY HEADER                                         */}
      {/* ================================================================= */}
      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            {data.banner ? (
              <img
                src={data.banner}
                alt={data.title}
                className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl object-cover border border-border bg-muted shrink-0 shadow-xs"
              />
            ) : (
              <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-black text-2xl shrink-0">
                {(data.title || 'E').charAt(0).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 border border-violet-500/25 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                  <ShieldCheck className="h-3 w-3" /> Event Ownership Claim
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${claimBadgeMeta.cls}`}
                >
                  <ClaimBadgeIcon className="h-3.5 w-3.5" />
                  <span>{claimBadgeMeta.label}</span>
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground leading-snug">
                {data.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  Claim Requested: <strong className="text-primary">{formatDateTime(claimSubmittedAt)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-primary" />
                  By <strong className="text-foreground">{claimantName}</strong>
                  {submittedEmail ? ` (${submittedEmail})` : ''}
                </span>
              </div>
            </div>
          </div>

          <Link
            href={canReadEvents ? `/events/${data._id}` : `/moderation/events/${data._id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-secondary/70 hover:bg-secondary px-3.5 py-2 text-xs font-bold text-foreground transition-colors shrink-0 self-start"
          >
            <Edit3 className="h-3.5 w-3.5 text-primary" />
            <span>{canWriteModeration ? 'Inspect / Edit Full Event' : 'Inspect Full Event'}</span>
          </Link>
        </div>

        {/* 4-Card Quick Verification Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-border/70">
          <div className="rounded-xl border border-border bg-muted/20 p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3 text-primary" /> Request Timestamp
            </span>
            <p className="text-xs font-bold text-foreground mt-1">{formatDateTime(claimSubmittedAt)}</p>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-primary" /> Domain Verification
            </span>
            <p
              className={`text-xs font-bold mt-1 flex items-center gap-1 ${
                domainMatches
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : isFreeWebmail
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-muted-foreground'
              }`}
            >
              {domainMatches ? (
                <>
                  <BadgeCheck className="h-3.5 w-3.5 shrink-0" /> Verified Match ({emailDomain})
                </>
              ) : isFreeWebmail ? (
                <>Free Email ({emailDomain})</>
              ) : emailDomain && websiteDomain ? (
                <>Mismatch ({emailDomain} vs {websiteDomain})</>
              ) : (
                <>Manual Verification Needed</>
              )}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              <UserCheck className="h-3 w-3 text-primary" /> Account Verification
            </span>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  claimantUser?.isVerified
                    ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/25'
                    : 'bg-amber-500/10 text-amber-600 border-amber-500/25'
                }`}
              >
                {claimantUser?.isVerified ? 'Email Verified' : 'Email Unverified'}
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  claimantUser?.isPhoneVerified
                    ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/25'
                    : 'bg-muted text-muted-foreground border-border'
                }`}
              >
                {claimantUser?.isPhoneVerified ? 'Phone Verified' : 'Phone Unverified'}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/20 p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              <CreditCard className="h-3 w-3 text-primary" /> Claimant Plan &amp; Claims
            </span>
            <p className="text-xs font-bold text-foreground mt-1 capitalize">
              {claimantPlan} Plan • {claimantStats.totalClaimedEvents} Claim
              {claimantStats.totalClaimedEvents === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MAIN 2-COLUMN STRUCTURED DOSSIER (8 Cols Left + 4 Cols Right)     */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 8 COLUMNS: Claim Credentials, Target Event, Linked Org, Timeline */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Submitted Claim Verification Dossier */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
              <h2 className="text-sm font-extrabold text-foreground flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" /> Submitted Claim Verification Details
              </h2>
              <span className="text-[11px] font-medium text-muted-foreground">
                Submitted {formatDateTime(claimSubmittedAt)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Building2 className="h-3 w-3" /> Submitted Organisation / Brand
                </span>
                <p className="font-bold text-foreground mt-1">{submittedOrgName}</p>
              </div>

              <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Mail className="h-3 w-3" /> Official Corporate Email
                </span>
                {submittedEmail ? (
                  <a
                    href={`mailto:${submittedEmail}`}
                    className="font-bold text-primary hover:underline break-all mt-1 inline-block"
                  >
                    {submittedEmail}
                  </a>
                ) : (
                  <p className="font-semibold text-muted-foreground mt-1">Not provided</p>
                )}
              </div>

              <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Phone className="h-3 w-3" /> Contact Hotline / Phone
                </span>
                {submittedPhone ? (
                  <a href={`tel:${submittedPhone}`} className="font-bold text-foreground hover:text-primary mt-1 inline-block">
                    {submittedPhone}
                  </a>
                ) : (
                  <p className="font-semibold text-muted-foreground mt-1">Not provided</p>
                )}
              </div>

              <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <Globe className="h-3 w-3" /> Official Event / Company Website
                </span>
                {submittedWebsite ? (
                  <a
                    href={normalizeUrl(submittedWebsite)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-primary hover:underline inline-flex items-center gap-1 break-all mt-1"
                  >
                    <span>{submittedWebsite}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <p className="font-semibold text-muted-foreground mt-1">Not provided</p>
                )}
              </div>
            </div>

            {/* Domain Verification Callout */}
            <div
              className={`rounded-xl border p-3.5 text-xs flex items-start gap-2.5 ${
                domainMatches
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300'
              }`}
            >
              {domainMatches ? (
                <BadgeCheck className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-bold">
                  {domainMatches
                    ? `Corporate Domain Ownership Matches (${emailDomain})`
                    : 'Manual Ownership Verification Recommended'}
                </p>
                <p className="opacity-90 mt-0.5">
                  {domainMatches
                    ? `The claimant's submitted corporate email (${submittedEmail}) belongs to the same domain as the official website (${submittedWebsite}).`
                    : `Email domain (${emailDomain || 'none'}) and website domain (${websiteDomain || 'none'}) do not share a verified corporate domain match.`}
                </p>
              </div>
            </div>

            {/* Proof Document & Moderation Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <FileText className="h-3 w-3" /> Ownership Proof / Document
                </span>
                {claimProof ? (
                  isProofUrl ? (
                    <a
                      href={claimProof}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-primary hover:underline inline-flex items-center gap-1 break-all mt-1"
                    >
                      <span>View Uploaded Proof</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : (
                    <p className="font-bold text-foreground break-all mt-1">{claimProof}</p>
                  )
                ) : (
                  <p className="text-muted-foreground italic mt-1">No proof file uploaded</p>
                )}
              </div>

              <div className="rounded-xl border border-border bg-muted/15 p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <FileText className="h-3 w-3" /> Notes to Moderation Team
                </span>
                <p className="font-medium text-foreground whitespace-pre-wrap mt-1">
                  {claimNotes || 'No additional notes submitted by claimant.'}
                </p>
              </div>
            </div>
          </div>

          {/* 2. Target Event Details Being Claimed */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
              <h2 className="text-sm font-extrabold text-foreground flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" /> Target Exhibition Details
              </h2>
              <span className="text-[11px] font-mono text-muted-foreground">/{data.slug}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-border bg-muted/15 p-3">
                <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-primary" /> Exhibition Dates
                </span>
                <p className="font-bold text-foreground mt-1">
                  {data.dateTBA
                    ? 'To Be Announced'
                    : `${formatDateOnly(data.startDate)} – ${formatDateOnly(data.endDate)}`}
                </p>
                {data.timings && <p className="text-[11px] text-muted-foreground mt-0.5">{data.timings}</p>}
              </div>

              <div className="rounded-xl border border-border bg-muted/15 p-3">
                <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-primary" /> Venue &amp; Location
                </span>
                <p className="font-bold text-foreground mt-1">
                  {[data.venue, data.city, data.state, data.country].filter(Boolean).join(', ') || 'Not specified'}
                </p>
                {data.address && <p className="text-[11px] text-muted-foreground mt-0.5">{data.address}</p>}
              </div>

              <div className="rounded-xl border border-border bg-muted/15 p-3">
                <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                  <Tag className="h-3 w-3 text-primary" /> Categories &amp; Format
                </span>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  {(Array.isArray(data.categories) && data.categories.length > 0
                    ? data.categories
                    : ['Trade Exhibition']
                  ).map((cat, idx) => (
                    <span
                      key={idx}
                      className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary"
                    >
                      {cat}
                    </span>
                  ))}
                  <span className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] font-semibold text-foreground capitalize">
                    {data.eventType || 'physical'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/15 p-3">
                <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                  <Globe className="h-3 w-3 text-primary" /> Listing Record &amp; WordPress Sync
                </span>
                <p className="font-bold text-foreground mt-1">
                  Status: <span className="uppercase">{data.status || 'draft'}</span>
                  {data.wpPostId ? ` • WP #${data.wpPostId}` : ' • Local DB'}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Event Listed: {formatDateOnly(data.createdAt)}
                </p>
              </div>
            </div>

            {/* Collapsible Event Overview */}
            {cleanEventDesc && (
              <div className="rounded-xl border border-border bg-muted/10 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Exhibition Description
                  </span>
                  {cleanEventDesc.length > 360 && (
                    <button
                      type="button"
                      onClick={() => setShowFullEventDesc((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline cursor-pointer"
                    >
                      {showFullEventDesc ? (
                        <>
                          Show Less <ChevronUp className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        <>
                          Read Full Description <ChevronDown className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  )}
                </div>
                {hasHtmlEventDesc ? (
                  <div
                    className={`prose prose-sm dark:prose-invert max-w-none text-xs text-foreground leading-relaxed ${
                      !showFullEventDesc ? 'line-clamp-5' : ''
                    }`}
                    dangerouslySetInnerHTML={{ __html: cleanEventDesc }}
                  />
                ) : (
                  <p
                    className={`text-xs text-foreground leading-relaxed whitespace-pre-line ${
                      !showFullEventDesc ? 'line-clamp-5' : ''
                    }`}
                  >
                    {cleanEventDesc}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 3. Linked Organization Profile */}
          {linkedOrg && (
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
                <h2 className="text-sm font-extrabold text-foreground flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" /> Linked Organisation Profile
                </h2>
                {linkedOrg.createdAt && (
                  <span className="text-[11px] text-muted-foreground">
                    Created {formatDateOnly(linkedOrg.createdAt)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3.5">
                {linkedOrg.logo ? (
                  <img
                    src={linkedOrg.logo}
                    alt={linkedOrg.name}
                    className="h-14 w-14 rounded-xl object-contain border border-border bg-background p-1 shrink-0"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-lg shrink-0">
                    {(linkedOrg.name || 'O').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-base font-extrabold text-foreground">{linkedOrg.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[linkedOrg.address?.street, linkedOrg.address?.city, linkedOrg.address?.country]
                      .filter(Boolean)
                      .join(', ') || 'Registered Organisation'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-border bg-muted/15 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">Org Email</span>
                  <p className="font-semibold text-foreground break-all mt-0.5">
                    {linkedOrg.contact?.email || 'Not set'}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">Org Phone</span>
                  <p className="font-semibold text-foreground mt-0.5">{linkedOrg.contact?.phone || 'Not set'}</p>
                </div>
                <div className="rounded-xl border border-border bg-muted/15 p-3">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground block">Org Website</span>
                  {linkedOrg.website ? (
                    <a
                      href={normalizeUrl(linkedOrg.website)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-primary hover:underline inline-flex items-center gap-1 break-all mt-0.5"
                    >
                      {linkedOrg.website} <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : (
                    <p className="font-semibold text-muted-foreground mt-0.5">Not set</p>
                  )}
                </div>
              </div>

              {orgDescription && (
                <div className="rounded-xl border border-border bg-muted/10 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Organisation Bio / Profile
                    </span>
                    {orgDescription.length > 320 && (
                      <button
                        type="button"
                        onClick={() => setShowFullOrgDesc((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline cursor-pointer"
                      >
                        {showFullOrgDesc ? (
                          <>
                            Show Less <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            Read Full Bio <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <p
                    className={`text-xs text-foreground leading-relaxed whitespace-pre-line ${
                      !showFullOrgDesc ? 'line-clamp-4' : ''
                    }`}
                  >
                    {orgDescription}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 4. Claim Request Audit History Timeline */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-extrabold text-foreground flex items-center gap-2 border-b border-border/70 pb-3">
              <History className="h-4 w-4 text-primary" /> Claim Request History ({claimRequests.length})
            </h2>

            {claimRequests.length > 0 ? (
              <div className="space-y-2.5">
                {[...claimRequests].reverse().map((req, idx) => {
                  const u = req.user && typeof req.user === 'object' ? req.user : null;
                  const st = String(req.status || 'pending').toLowerCase();
                  return (
                    <div
                      key={req._id || idx}
                      className="rounded-xl border border-border bg-muted/15 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-foreground">
                          {u?.name || claimantName}
                          {u?.email ? <span className="font-normal text-muted-foreground ml-1.5">({u.email})</span> : null}
                        </p>
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                          <Clock className="h-3 w-3" /> Requested on {formatDateTime(req.submittedAt)}
                          {u?.phone ? ` • ${u.phone}` : ''}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                          st === 'approved'
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/25'
                            : st === 'rejected'
                              ? 'bg-rose-500/10 text-rose-600 border-rose-500/25'
                              : 'bg-amber-500/10 text-amber-600 border-amber-500/25'
                        }`}
                      >
                        {st}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Claim submitted on {formatDateTime(claimSubmittedAt)}.
              </p>
            )}
          </div>
        </div>

        {/* ================================================================= */}
        {/* RIGHT 4 COLUMNS: Claimant User Account + Moderation Decision      */}
        {/* ================================================================= */}
        <div className="lg:col-span-4 space-y-6">
          {/* Claimant User Account Details Card */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-border/70 pb-3">
              <h3 className="text-sm font-extrabold text-foreground flex items-center gap-2">
                <UserIcon className="h-4 w-4 text-primary" /> Claimant User Details
              </h3>
              {claimantUser?.role && (
                <span className="rounded-full bg-primary/10 border border-primary/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                  {claimantUser.role}
                </span>
              )}
            </div>

            {claimantUser ? (
              <>
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-lg shrink-0">
                    {(claimantUser.name || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-foreground truncate">{claimantUser.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {claimantCompany || 'Organiser Account'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="rounded-xl border border-border bg-muted/15 p-3">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <Mail className="h-3 w-3" /> Account Login Email
                    </span>
                    <p className="font-semibold text-foreground break-all mt-0.5">{claimantEmail || 'Not set'}</p>
                  </div>

                  {claimantWorkEmail && claimantWorkEmail !== claimantEmail && (
                    <div className="rounded-xl border border-border bg-muted/15 p-3">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                        <Briefcase className="h-3 w-3" /> Work Email
                      </span>
                      <p className="font-semibold text-foreground break-all mt-0.5">{claimantWorkEmail}</p>
                    </div>
                  )}

                  <div className="rounded-xl border border-border bg-muted/15 p-3">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <Phone className="h-3 w-3" /> Registered Phone
                    </span>
                    <p className="font-semibold text-foreground mt-0.5">{claimantPhone || 'Not provided'}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-border bg-muted/15 p-3">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground block">City</span>
                      <p className="font-semibold text-foreground mt-0.5">{claimantCity || 'Not set'}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-muted/15 p-3">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground block">Sign-In</span>
                      <p className="font-semibold text-foreground capitalize mt-0.5">
                        {claimantUser.authProvider || 'local'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-xl border border-border bg-muted/15 p-3">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground block">Plan</span>
                      <p className="font-semibold text-foreground capitalize mt-0.5">
                        {claimantPlan} {claimantUser.isPlanActive ? '(Active)' : ''}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-muted/15 p-3">
                      <span className="text-[10px] font-bold uppercase text-muted-foreground block">Joined</span>
                      <p className="font-semibold text-foreground mt-0.5">{formatDateOnly(claimantUser.createdAt)}</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/15 p-3 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                      <Hash className="h-3 w-3" /> User ID
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">{claimantUser._id}</span>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/15 p-3">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                      Claimant History on VisitExpo
                    </span>
                    <p className="font-semibold text-foreground mt-0.5">
                      {claimantStats.approvedClaims} Approved • {claimantStats.pendingClaims} Pending (
                      {claimantStats.totalClaimedEvents} Total)
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenEmailModal}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 hover:bg-primary/20 py-2.5 text-xs font-bold text-primary transition-colors cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" /> Email {claimantUser.name}
                </button>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-muted/15 p-4 text-xs text-muted-foreground">
                No linked user account is currently attached to this claim record.
              </div>
            )}
          </div>

          {/* Moderation Decision Card */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" /> Moderation Decision
            </h3>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {claimState === 'pending'
                ? 'Review the claimant account, corporate email/domain match, and proof notes above. Approving grants ownership of this event listing and publishes it live.'
                : claimState === 'approved'
                  ? `This claim has been approved and the event is published under ${claimantName}. You may revoke ownership if needed.`
                  : 'This claim was rejected and ownership has been released.'}
            </p>

            <div className="space-y-2.5">
              {claimState === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleClaimAction('approve')}
                    disabled={actionLoading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    <span>Approve Claim &amp; Publish Event</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClaimAction('reject')}
                    disabled={actionLoading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>Reject Claim &amp; Release Listing</span>
                  </button>
                </>
              )}

              {claimState === 'approved' && (
                <button
                  type="button"
                  onClick={() => handleClaimAction('reject')}
                  disabled={actionLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Revoke / Reject Claim</span>
                </button>
              )}

              <Link
                href="/moderation"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-secondary/60 hover:bg-secondary py-2.5 text-xs font-bold text-foreground transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Approval Queue
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Send Email Modal */}
      {emailModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <Mail className="h-4 w-4 text-primary" /> Email Claimant
              </h3>
              <button
                type="button"
                onClick={() => setEmailModal({ isOpen: false, to: '', subject: '', message: '' })}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSendEmailSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">
                  Recipient Email
                </label>
                <input
                  type="email"
                  required
                  value={emailModal.to}
                  onChange={(e) => setEmailModal((p) => ({ ...p, to: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={emailModal.subject}
                  onChange={(e) => setEmailModal((p) => ({ ...p, subject: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-muted-foreground mb-1">Message</label>
                <textarea
                  rows={5}
                  required
                  value={emailModal.message}
                  onChange={(e) => setEmailModal((p) => ({ ...p, message: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground leading-relaxed"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEmailModal({ isOpen: false, to: '', subject: '', message: '' })}
                  className="rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-bold text-foreground cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingEmail}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:bg-primary/90 px-5 py-2 text-xs font-bold text-primary-foreground cursor-pointer disabled:opacity-50"
                >
                  {sendingEmail ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  <span>{sendingEmail ? 'Sending...' : 'Send Email'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
