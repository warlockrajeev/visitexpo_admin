'use client';

/**
 * @file page.js
 * @description Admin Database Backups & Google Drive Automated Backup Scheduler (Daily / Weekly / Manual).
 */

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  HardDrive,
  CloudUpload,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  Download,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Database,
  Loader2,
  Save,
  Copy,
  Check,
  AlertTriangle,
  Terminal,
  ChevronDown,
  ChevronUp,
  Layers
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.js';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const DAYS_OF_WEEK = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' }
];

const HOURS_IST = Array.from({ length: 24 }, (_, hour) => {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return {
    value: hour,
    label: `${String(h12).padStart(2, '0')}:00 ${suffix} IST`
  };
});

function formatBytes(bytes) {
  const val = Number(bytes || 0);
  if (val <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(val) / Math.log(1024)));
  return `${(val / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

function formatDateTime(dateValue) {
  if (!dateValue) return 'Never';
  try {
    return new Date(dateValue).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return String(dateValue);
  }
}

function formatDuration(ms) {
  const n = Number(ms || 0);
  if (n < 1000) return `${n} ms`;
  return `${(n / 1000).toFixed(1)} s`;
}

export default function DatabaseBackupsPage() {
  const { accessToken, isSuperAdmin, hasPermission } = useAuth();
  const canWrite = isSuperAdmin || hasPermission('backups.write');
  const canDelete = isSuperAdmin || hasPermission('backups.delete');

  const [statusData, setStatusData] = useState(null);
  const [history, setHistory] = useState([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Schedule form state
  const [form, setForm] = useState({
    enabled: true,
    dailyEnabled: true,
    dailyHourIST: 2,
    weeklyEnabled: true,
    weeklyDayOfWeek: 0,
    weeklyHourIST: 3,
    dailyRetentionCount: 7,
    weeklyRetentionCount: 4,
    manualRetentionCount: 15,
    includeActivityLogs: false
  });
  const [savingConfig, setSavingConfig] = useState(false);

  // Action states
  const [runningBackup, setRunningBackup] = useState(false);
  const [testingDrive, setTestingDrive] = useState(false);
  const [driveTestResult, setDriveTestResult] = useState(null);
  const [downloadingId, setDownloadingId] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const [expandedLogId, setExpandedLogId] = useState('');
  const [showCronHelper, setShowCronHelper] = useState(false);
  const [copiedCron, setCopiedCron] = useState(false);

  const [feedback, setFeedback] = useState(null);

  const showToast = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 6000);
  };

  const fetchAll = useCallback(
    async (silent = false) => {
      if (!accessToken) return;
      if (!silent) setLoading(true);
      setRefreshing(true);
      try {
        const headers = { Authorization: `Bearer ${accessToken}` };
        const [statusRes, historyRes] = await Promise.all([
          axios.get(`${API_URL}/admin/backups/status`, { headers }),
          axios.get(`${API_URL}/admin/backups/history?type=${typeFilter}&limit=50`, { headers })
        ]);

        if (statusRes.data?.success && statusRes.data?.data) {
          const data = statusRes.data.data;
          setStatusData(data);
          if (data.config) {
            setForm({
              enabled: Boolean(data.config.enabled),
              dailyEnabled: Boolean(data.config.dailyEnabled),
              dailyHourIST: Number(data.config.dailyHourIST ?? 2),
              weeklyEnabled: Boolean(data.config.weeklyEnabled),
              weeklyDayOfWeek: Number(data.config.weeklyDayOfWeek ?? 0),
              weeklyHourIST: Number(data.config.weeklyHourIST ?? 3),
              dailyRetentionCount: Number(data.config.dailyRetentionCount ?? 7),
              weeklyRetentionCount: Number(data.config.weeklyRetentionCount ?? 4),
              manualRetentionCount: Number(data.config.manualRetentionCount ?? 15),
              includeActivityLogs: Boolean(data.config.includeActivityLogs)
            });
          }
        }
        if (historyRes.data?.success) {
          setHistory(historyRes.data.data || []);
        }
      } catch (err) {
        console.error('Failed to load backup status:', err);
        showToast('error', err.response?.data?.error || 'Could not load database backup status.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, typeFilter]
  );

  useEffect(() => {
    fetchAll(false);
  }, [fetchAll]);

  // Auto-poll every 3 seconds while a backup is running on the server
  useEffect(() => {
    const isActive = runningBackup || Boolean(statusData?.isRunning);
    if (!isActive || !accessToken) return;

    const timer = setInterval(() => {
      fetchAll(true);
    }, 3000);
    return () => clearInterval(timer);
  }, [runningBackup, statusData?.isRunning, accessToken, fetchAll]);

  useEffect(() => {
    if (runningBackup && statusData && !statusData.isRunning) {
      setRunningBackup(false);
      if (statusData.config?.lastBackupStatus === 'completed') {
        showToast('success', 'Database backup uploaded to Google Drive!');
      } else if (statusData.config?.lastBackupStatus === 'failed') {
        showToast('error', statusData.config?.lastBackupError || 'Database backup failed.');
      }
    }
  }, [runningBackup, statusData]);

  const handleTestDrive = async () => {
    setTestingDrive(true);
    setDriveTestResult(null);
    try {
      const res = await axios.post(
        `${API_URL}/admin/backups/test-connection`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (res.data?.success) {
        setDriveTestResult({ ok: true, ...res.data.data });
        showToast('success', `Connected to Google Drive folder "${res.data.data?.folderName || 'Backups'}"`);
      }
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Google Drive connection failed.';
      setDriveTestResult({ ok: false, error: msg });
      showToast('error', msg);
    } finally {
      setTestingDrive(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!canWrite) return;
    setSavingConfig(true);
    try {
      const res = await axios.put(`${API_URL}/admin/backups/config`, form, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (res.data?.success) {
        showToast('success', 'Backup schedule and retention policy saved.');
        fetchAll(true);
      }
    } catch (err) {
      showToast('error', err.response?.data?.error || 'Could not save backup configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleRunBackupNow = async (type = 'manual') => {
    if (!canWrite || runningBackup || statusData?.isRunning) return;
    setRunningBackup(true);
    try {
      const res = await axios.post(
        `${API_URL}/admin/backups/run`,
        { type },
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          timeout: 30000
        }
      );
      if (res.data?.success) {
        showToast('success', res.data.message || 'Backup started in background. This page will auto-refresh when finished.');
        setTimeout(() => fetchAll(true), 1200);
      }
    } catch (err) {
      setRunningBackup(false);
      showToast('error', err.response?.data?.error || err.message || 'Could not start backup.');
      fetchAll(true);
    }
  };

  const handleDownload = async (log) => {
    if (!log?._id) return;
    setDownloadingId(log._id);
    try {
      const res = await axios.get(`${API_URL}/admin/backups/history/${log._id}/download`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = log.fileName || 'visitexpo-backup.json.gz';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      showToast('error', err.response?.data?.error || 'Failed to download backup from Google Drive.');
    } finally {
      setDownloadingId('');
    }
  };

  const handleDelete = async (log) => {
    if (!canDelete || !log?._id) return;
    const confirmed = window.confirm(
      `Delete "${log.fileName}" permanently from Google Drive and backup history?`
    );
    if (!confirmed) return;

    setDeletingId(log._id);
    try {
      const res = await axios.delete(`${API_URL}/admin/backups/history/${log._id}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (res.data?.success) {
        showToast('success', 'Backup deleted from Google Drive and history.');
        fetchAll(true);
      }
    } catch (err) {
      showToast('error', err.response?.data?.error || 'Failed to delete backup.');
    } finally {
      setDeletingId('');
    }
  };

  const handleCopyCron = () => {
    if (!statusData?.cronEndpoint) return;
    const cmd = `curl -s "${statusData.cronEndpoint}" >/dev/null 2>&1`;
    navigator.clipboard.writeText(cmd);
    setCopiedCron(true);
    setTimeout(() => setCopiedCron(false), 2500);
  };

  const stats = statusData?.stats || {};
  const scheduleSummary = statusData?.scheduleSummary || {};
  const backupInProgress = runningBackup || Boolean(statusData?.isRunning);

  return (
    <div className="space-y-6 pb-12">
      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold shadow-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs opacity-70 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Action Bar */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <HardDrive className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-foreground">
                  Database Backups &amp; Google Drive Sync
                </h2>
                {statusData?.driveConfigured ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Google Drive Configured
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-bold text-rose-600 dark:text-rose-400 border border-rose-500/20">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Drive Not Configured
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Automatically exports all MongoDB collections into compressed <code>.json.gz</code> archives and stores them safely in your Google Drive folder with Daily &amp; Weekly retention cleanup.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {statusData?.folderUrl && (
              <a
                href={statusData.folderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground hover:bg-secondary transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Drive Folder
              </a>
            )}
            <button
              type="button"
              onClick={handleTestDrive}
              disabled={testingDrive}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground hover:bg-secondary disabled:opacity-50 cursor-pointer"
            >
              {testingDrive ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              )}
              Test Drive Connection
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={() => handleRunBackupNow('manual')}
                disabled={backupInProgress || !statusData?.driveConfigured}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-extrabold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {backupInProgress ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Backing up to Drive...
                  </>
                ) : (
                  <>
                    <CloudUpload className="h-4 w-4" />
                    Backup Now
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Live Backup Progress Banner */}
        {backupInProgress && (
          <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
                <span>
                  {statusData?.progress?.phase === 'uploading'
                    ? statusData.progress.currentCollection
                    : statusData?.progress?.totalCollections > 0
                      ? `Exporting ${statusData.progress.completedCollections} / ${statusData.progress.totalCollections} collections (${(statusData.progress.documentsProcessed || 0).toLocaleString()} docs)...`
                      : 'Starting MongoDB export...'}
                </span>
              </div>
              {statusData?.progress?.totalCollections > 0 && (
                <span className="font-mono text-[11px] font-bold text-primary">
                  {statusData.progress.phase === 'uploading'
                    ? '95%'
                    : `${Math.min(90, Math.round((statusData.progress.completedCollections / statusData.progress.totalCollections) * 90))}%`}
                </span>
              )}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{
                  width:
                    statusData?.progress?.phase === 'uploading'
                      ? '95%'
                      : statusData?.progress?.totalCollections > 0
                        ? `${Math.max(5, Math.min(90, Math.round((statusData.progress.completedCollections / statusData.progress.totalCollections) * 90)))}%`
                        : '10%'
                }}
              />
            </div>
            {statusData?.progress?.currentCollection && statusData?.progress?.phase !== 'uploading' && (
              <p className="text-[11px] text-muted-foreground truncate">
                Current batch: <span className="font-mono">{statusData.progress.currentCollection}</span>
              </p>
            )}
          </div>
        )}

        {/* Live Drive Test Result Banner */}
        {driveTestResult && (
          <div
            className={`mt-4 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
              driveTestResult.ok
                ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/5 text-rose-700 dark:text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {driveTestResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0" />
              )}
              <span>
                {driveTestResult.ok
                  ? `OAuth 2.0 verified! Target folder: "${driveTestResult.folderName}" (${driveTestResult.folderId})`
                  : driveTestResult.error}
              </span>
            </div>
            {driveTestResult.folderUrl && (
              <a
                href={driveTestResult.folderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold underline shrink-0"
              >
                Open Folder
              </a>
            )}
          </div>
        )}

        {/* KPI Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <span>Last Successful Backup</span>
              <Clock className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-1.5 text-sm font-extrabold text-foreground">
              {stats.latestBackup ? formatDateTime(stats.latestBackup.completedAt || stats.latestBackup.createdAt) : 'No backups yet'}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {stats.latestBackup
                ? `${stats.latestBackup.type.toUpperCase()} • ${formatBytes(stats.latestBackup.sizeBytes)} • ${stats.latestBackup.documentsCount?.toLocaleString() || 0} docs`
                : 'Click "Backup Now" to run your first backup'}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <span>Stored in Google Drive</span>
              <Database className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-1.5 text-xl font-black text-foreground">
              {stats.activeInDrive || 0}{' '}
              <span className="text-xs font-semibold text-muted-foreground">archives</span>
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Total size: {formatBytes(stats.totalBytesInDrive || 0)}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <span>Daily Schedule</span>
              <Calendar className="h-4 w-4 text-blue-500" />
            </div>
            <p className="mt-1.5 text-sm font-extrabold text-foreground">
              {scheduleSummary.dailyLabel || 'Loading...'}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Keeps last {form.dailyRetentionCount} daily backups
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <span>Weekly Schedule</span>
              <Calendar className="h-4 w-4 text-purple-500" />
            </div>
            <p className="mt-1.5 text-sm font-extrabold text-foreground">
              {scheduleSummary.weeklyLabel || 'Loading...'}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Keeps last {form.weeklyRetentionCount} weekly backups
            </p>
          </div>
        </div>
      </section>

      {/* Automated Schedule & Retention Settings */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <form onSubmit={handleSaveConfig} className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
            <div>
              <h3 className="text-base font-extrabold text-foreground">
                Automated Daily &amp; Weekly Backup Schedule
              </h3>
              <p className="text-xs text-muted-foreground">
                Configure automatic backup timing (IST) and how many older archives to retain in Google Drive before auto-cleanup.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.enabled}
                disabled={!canWrite}
                onChange={(e) => setForm((prev) => ({ ...prev, enabled: e.target.checked }))}
                className="h-4 w-4 rounded accent-primary"
              />
              <span className="text-xs font-bold text-foreground">
                {form.enabled ? 'Auto-Backup Enabled' : 'Auto-Backup Paused'}
              </span>
            </label>
          </div>

          <div className={`grid grid-cols-1 gap-4 lg:grid-cols-3 ${!form.enabled ? 'opacity-60' : ''}`}>
            {/* Daily Backup Card */}
            <div className="rounded-xl border border-border bg-background p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Daily Backup
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.dailyEnabled}
                    disabled={!canWrite || !form.enabled}
                    onChange={(e) => setForm((prev) => ({ ...prev, dailyEnabled: e.target.checked }))}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  Active
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                  Run Time (IST)
                </label>
                <select
                  value={form.dailyHourIST}
                  disabled={!canWrite || !form.enabled || !form.dailyEnabled}
                  onChange={(e) => setForm((prev) => ({ ...prev, dailyHourIST: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground"
                >
                  {HOURS_IST.map((h) => (
                    <option key={h.value} value={h.value}>
                      {h.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                  Keep Last N Daily Backups
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={form.dailyRetentionCount}
                  disabled={!canWrite}
                  onChange={(e) => setForm((prev) => ({ ...prev, dailyRetentionCount: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground"
                />
              </div>
            </div>

            {/* Weekly Backup Card */}
            <div className="rounded-xl border border-border bg-background p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                  Weekly Backup
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.weeklyEnabled}
                    disabled={!canWrite || !form.enabled}
                    onChange={(e) => setForm((prev) => ({ ...prev, weeklyEnabled: e.target.checked }))}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  Active
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                    Day of Week
                  </label>
                  <select
                    value={form.weeklyDayOfWeek}
                    disabled={!canWrite || !form.enabled || !form.weeklyEnabled}
                    onChange={(e) => setForm((prev) => ({ ...prev, weeklyDayOfWeek: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-border bg-card px-2.5 py-2 text-xs font-semibold text-foreground"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                    Run Time (IST)
                  </label>
                  <select
                    value={form.weeklyHourIST}
                    disabled={!canWrite || !form.enabled || !form.weeklyEnabled}
                    onChange={(e) => setForm((prev) => ({ ...prev, weeklyHourIST: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-border bg-card px-2.5 py-2 text-xs font-semibold text-foreground"
                  >
                    {HOURS_IST.map((h) => (
                      <option key={h.value} value={h.value}>
                        {h.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                  Keep Last N Weekly Backups
                </label>
                <input
                  type="number"
                  min={1}
                  max={52}
                  value={form.weeklyRetentionCount}
                  disabled={!canWrite}
                  onChange={(e) => setForm((prev) => ({ ...prev, weeklyRetentionCount: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground"
                />
              </div>
            </div>

            {/* Manual Retention Card */}
            <div className="rounded-xl border border-border bg-background p-4 space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <span className="block text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Manual Backups Retention
                </span>
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                    Keep Last N Manual Backups (0 = Unlimited)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.manualRetentionCount}
                    disabled={!canWrite}
                    onChange={(e) => setForm((prev) => ({ ...prev, manualRetentionCount: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Older archives beyond the retention limit are automatically removed from Google Drive to save storage space.
                </p>
                <label className="flex items-start gap-2 rounded-lg border border-border bg-card p-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.includeActivityLogs}
                    disabled={!canWrite}
                    onChange={(e) => setForm((prev) => ({ ...prev, includeActivityLogs: e.target.checked }))}
                    className="mt-0.5 h-3.5 w-3.5 accent-primary"
                  />
                  <span className="text-[11px] leading-snug text-muted-foreground">
                    <strong className="text-foreground">Include Activity Telemetry Logs</strong> (<code>useractivities</code>) — optional; leave unchecked for fast backups of all core platform data.
                  </span>
                </label>
              </div>

              {canWrite && (
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-xs font-bold text-background hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {savingConfig ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save Schedule Settings
                </button>
              )}
            </div>
          </div>
        </form>

        {/* MilesWeb cPanel Cron Helper */}
        {statusData?.cronEndpoint && (
          <div className="mt-4 rounded-xl border border-border bg-background/70">
            <button
              type="button"
              onClick={() => setShowCronHelper((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-bold text-foreground cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Terminal className="h-4 w-4 text-primary" />
                MilesWeb cPanel Cron Job Setup (Recommended so shared hosting never misses a scheduled backup)
              </span>
              {showCronHelper ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showCronHelper && (
              <div className="border-t border-border px-4 py-3 space-y-2 text-xs text-muted-foreground">
                <p>
                  In MilesWeb cPanel → <strong>Cron Jobs</strong>, add an hourly cron job (<code>0 * * * *</code>) with this command:
                </p>
                <div className="flex items-center gap-2 rounded-lg border border-border bg-card p-2.5 font-mono text-[11px] text-foreground">
                  <code className="flex-1 break-all">
                    curl -s &quot;{statusData.cronEndpoint}&quot; &gt;/dev/null 2&gt;&amp;1
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCron}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-bold hover:bg-secondary cursor-pointer shrink-0"
                  >
                    {copiedCron ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedCron ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Backup History Table */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-extrabold text-foreground">Backup History</h3>
            <p className="text-xs text-muted-foreground">
              All manual, daily, and weekly MongoDB snapshots uploaded to Google Drive.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {['all', 'daily', 'weekly', 'manual'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTypeFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition-colors cursor-pointer ${
                  typeFilter === tab
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab}
              </button>
            ))}
            <button
              type="button"
              onClick={() => fetchAll(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-bold text-foreground hover:bg-secondary disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground gap-2 text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            Loading backup history...
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center">
            <HardDrive className="mx-auto h-8 w-8 text-muted-foreground/60" />
            <p className="mt-2 text-sm font-bold text-foreground">No backups recorded yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Click <strong>Backup Now</strong> above to create your first MongoDB snapshot in Google Drive.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 pr-4">Archive &amp; Date</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Data</th>
                  <th className="py-3 px-3">Size</th>
                  <th className="py-3 px-3">Triggered By</th>
                  <th className="py-3 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {history.map((log) => {
                  const isExpanded = expandedLogId === log._id;
                  const typeBadge =
                    log.type === 'daily'
                      ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                      : log.type === 'weekly'
                        ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                        : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';

                  return (
                    <React.Fragment key={log._id}>
                      <tr className="hover:bg-secondary/30 transition-colors">
                        <td className="py-3.5 pr-4">
                          <div className="font-bold text-foreground break-all">{log.fileName || 'Unnamed backup'}</div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {formatDateTime(log.completedAt || log.startedAt || log.createdAt)}
                            {log.durationMs ? ` • ${formatDuration(log.durationMs)}` : ''}
                          </div>
                          {log.errorMessage && (
                            <div className="mt-1 text-[11px] font-semibold text-rose-500">
                              Error: {log.errorMessage}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${typeBadge}`}>
                            {log.type}
                          </span>
                        </td>

                        <td className="py-3.5 px-3">
                          {log.status === 'completed' ? (
                            log.deletedFromDrive ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-500/10 px-2.5 py-0.5 text-[10px] font-bold text-zinc-500">
                                {log.prunedByRetention ? 'Pruned (Retention)' : 'Deleted'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" />
                                Stored in Drive
                              </span>
                            )
                          ) : log.status === 'running' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-600">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Running
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-bold text-rose-600">
                              <XCircle className="h-3 w-3" />
                              Failed
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-semibold text-foreground">
                            {log.collectionsCount || 0} collections
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {(log.documentsCount || 0).toLocaleString()} docs
                          </div>
                          {Array.isArray(log.collectionStats) && log.collectionStats.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedLogId(isExpanded ? '' : log._id)}
                              className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-primary hover:underline cursor-pointer"
                            >
                              <Layers className="h-3 w-3" />
                              {isExpanded ? 'Hide breakdown' : 'View breakdown'}
                            </button>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-bold text-foreground">{formatBytes(log.sizeBytes)}</div>
                          {log.uncompressedBytes > 0 && (
                            <div className="text-[10px] text-muted-foreground">
                              Raw: {formatBytes(log.uncompressedBytes)}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          <div className="font-semibold text-foreground">
                            {log.triggeredBy?.name || 'Automated'}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {log.triggerSource === 'cpanel_cron'
                              ? 'cPanel Cron'
                              : log.triggerSource === 'auto_scheduler'
                                ? 'Auto Scheduler'
                                : 'Admin Panel'}
                          </div>
                        </td>

                        <td className="py-3.5 pl-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {log.driveWebViewLink && !log.deletedFromDrive && (
                              <a
                                href={log.driveWebViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open in Google Drive"
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-bold text-foreground hover:bg-secondary"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Drive
                              </a>
                            )}
                            {log.driveFileId && !log.deletedFromDrive && log.status === 'completed' && (
                              <button
                                type="button"
                                onClick={() => handleDownload(log)}
                                disabled={downloadingId === log._id}
                                title="Download .json.gz archive"
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] font-bold text-foreground hover:bg-secondary disabled:opacity-50 cursor-pointer"
                              >
                                {downloadingId === log._id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Download className="h-3.5 w-3.5" />
                                )}
                                Download
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDelete(log)}
                                disabled={deletingId === log._id}
                                title="Delete backup"
                                className="inline-flex items-center rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-600 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                              >
                                {deletingId === log._id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {isExpanded && Array.isArray(log.collectionStats) && (
                        <tr className="bg-secondary/20">
                          <td colSpan={7} className="px-4 py-3">
                            <div className="text-[11px] font-bold text-muted-foreground mb-2">
                              Collections included in this snapshot ({log.collectionStats.length}):
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {log.collectionStats.map((c) => (
                                <span
                                  key={c.name}
                                  className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px]"
                                >
                                  <span className="font-mono font-semibold text-foreground">{c.name}</span>
                                  <span className="text-muted-foreground">({c.count})</span>
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
