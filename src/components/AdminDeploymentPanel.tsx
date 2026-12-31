import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Download,
  ExternalLink,
  GitBranch,
  Globe,
  HardDrive,
  History,
  Info,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import { adminFetchJson, type AdminAuthCtx } from '../lib/adminApi';

interface DeploymentCapability {
  id: number;
  name: string;
  status: string;
  detail: string;
}

interface EnvPresenceItem {
  key: string;
  present: boolean;
  required: boolean;
  scope: string;
  note: string;
}

interface DeploymentStatusPayload {
  ok: boolean;
  checkedAt: string;
  environment: string;
  version: string;
  nodeVersion: string;
  startedAt: string;
  uptimeSeconds: number;
  memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number };
  ssl: { active: boolean; protocol: string };
  pwa: { manifestPresent: boolean; robotsPresent: boolean; sitemapPresent: boolean };
  services: {
    firebaseConfigPresent: boolean;
    geminiConfigured: boolean;
    emailProvider: string;
    githubConfigured: boolean;
    githubRepository: string;
    hostingConfigured: boolean;
    deploymentProvider: string;
    ciWorkflowPresent: boolean;
    distBuilt: boolean;
  };
  envPresence: EnvPresenceItem[];
  missingVars: string[];
  lastTestSummary: { total: number; passed: number; failed: number; blocked: number; notRun: number } | null;
  customDomainNotice: string;
  restartNotice: string;
  capabilities: DeploymentCapability[];
}

interface HistoryEntry {
  id: string;
  timestamp: string;
  environment: string;
  mode: string;
  provider: string;
  version: string;
  status: string;
  actor: string;
  summary: string;
  externalUrl?: string;
}

interface GitHubCommit {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

interface LogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  source: string;
  message: string;
  actor?: string;
}

interface Props {
  authCtx: AdminAuthCtx;
  onNotify: (msg: string) => void;
}

function statusBadgeClass(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('online') || s.includes('active') || s.includes('healthy') || s.includes('connected') || s.includes('ready') || s.includes('built') || s.includes('succeeded') || s.includes('clean') || s.includes('configured') || s.includes('found') || s.startsWith('v')) {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
  if (s.includes('error') || s.includes('fail') || s.includes('missing')) {
    return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
  }
  if (s.includes('blocked') || s.includes('unconfigured') || s.includes('paid') || s.includes('standby') || s.includes('manual') || s.includes('dev') || s.includes('platform') || s.includes('local')) {
    return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
  }
  return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-400/30';
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export const AdminDeploymentPanel: React.FC<Props> = ({ authCtx, onNotify }) => {
  const [status, setStatus] = useState<DeploymentStatusPayload | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [commits, setCommits] = useState<GitHubCommit[]>([]);
  const [githubNote, setGithubNote] = useState('');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [deployEnv, setDeployEnv] = useState<'production' | 'staging'>('production');
  const [rollbackId, setRollbackId] = useState('');
  const [subTab, setSubTab] = useState<'overview' | 'env' | 'history' | 'logs'>('overview');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    const [st, hi, lg] = await Promise.all([
      adminFetchJson<DeploymentStatusPayload>('/api/deployment/status', authCtx),
      adminFetchJson<{ history: HistoryEntry[]; githubCommits: GitHubCommit[]; githubNote: string }>('/api/deployment/history', authCtx),
      adminFetchJson<{ logs: LogEntry[] }>('/api/deployment/logs', authCtx),
    ]);
    if (!st.ok) {
      setError(st.error || 'Could not load deployment status.');
    } else if (st.data) {
      setStatus(st.data);
    }
    if (hi.ok && hi.data) {
      setHistory(hi.data.history || []);
      setCommits(hi.data.githubCommits || []);
      setGithubNote(hi.data.githubNote || '');
    }
    if (lg.ok && lg.data) {
      setLogs(lg.data.logs || []);
    }
    setLoading(false);
  }, [authCtx]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleTrigger = async (mode: 'deploy' | 'redeploy') => {
    setBusy(mode);
    setActionMsg(null);
    const res = await adminFetchJson<{ ok: boolean; status: string; error?: string; entry?: HistoryEntry }>(
      '/api/deployment/trigger',
      authCtx,
      { method: 'POST', body: JSON.stringify({ environment: deployEnv, mode }) },
    );
    if (res.ok) {
      const msg = `Deployment request (${deployEnv}/${mode}) dispatched via provider.`;
      setActionMsg({ type: 'ok', text: msg });
      onNotify(msg);
    } else {
      setActionMsg({ type: 'warn', text: res.error || 'Deployment could not be started.' });
    }
    setBusy('');
    await loadAll();
  };

  const handleRollback = async () => {
    if (!rollbackId.trim()) {
      setActionMsg({ type: 'err', text: 'Enter a target deployment ID before requesting a rollback.' });
      return;
    }
    setBusy('rollback');
    setActionMsg(null);
    const res = await adminFetchJson<{ ok: boolean; error?: string }>(
      '/api/deployment/rollback',
      authCtx,
      { method: 'POST', body: JSON.stringify({ deploymentId: rollbackId.trim() }) },
    );
    if (res.ok) {
      setActionMsg({ type: 'ok', text: 'Rollback dispatched.' });
    } else {
      setActionMsg({ type: 'warn', text: res.error || 'Rollback blocked.' });
    }
    setBusy('');
    await loadAll();
  };

  const handleBackup = async () => {
    setBusy('backup');
    setActionMsg(null);
    const res = await adminFetchJson<{ ok: boolean; filename: string; snapshot: Record<string, unknown> }>(
      '/api/deployment/backup',
      authCtx,
      { method: 'POST' },
    );
    if (res.ok && res.data) {
      const blob = new Blob([JSON.stringify(res.data.snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.data.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setActionMsg({ type: 'ok', text: `Downloaded sanitized backup snapshot (${res.data.filename}).` });
      onNotify('Configuration backup downloaded.');
    } else {
      setActionMsg({ type: 'err', text: res.error || 'Could not generate backup snapshot.' });
    }
    setBusy('');
    await loadAll();
  };

  if (loading && !status) {
    return (
      <div className="p-10 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] text-center space-y-3">
        <RefreshCw className="w-6 h-6 animate-spin text-[#168BFF] mx-auto" />
        <p className="text-xs text-slate-500">Loading real runtime deployment telemetry...</p>
      </div>
    );
  }

  if (error && !status) {
    return (
      <div className="p-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-sm text-rose-700 dark:text-rose-300 space-y-3">
        <div className="flex items-center gap-2 font-bold">
          <XCircle className="w-4 h-4" /> Could not load Live Deployment status
        </div>
        <p className="text-xs">{error}</p>
        <button type="button" onClick={() => void loadAll()} className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer">
          Retry
        </button>
      </div>
    );
  }

  const envSetCount = status?.envPresence.filter((e) => e.present).length || 0;
  const envTotal = status?.envPresence.length || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <CloudUpload className="w-5 h-5 text-[#168BFF]" /> Live Deployment &amp; Hosting
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            25 runtime checks, CI/CD workflow readiness, environment key monitor, backups, and honest integration statuses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy === 'backup'}
            onClick={() => void handleBackup()}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {busy === 'backup' ? 'Creating...' : 'Download Backup JSON'}
          </button>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/20 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Missing Credentials Honest Banner */}
      {status && status.missingVars.length > 0 && (
        <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-200 space-y-2">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            External GitHub &amp; Hosting Deployment Not Connected Yet
          </div>
          <p>
            To trigger live remote deployments, pull commit history, or roll back builds, add these keys in <strong>Settings → Secrets</strong> (never commit real secrets to code):{' '}
            <span className="font-mono font-semibold">{status.missingVars.join(', ')}</span>.
          </p>
        </div>
      )}

      {actionMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            actionMsg.type === 'ok'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : actionMsg.type === 'warn'
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {actionMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {/* Runtime Telemetry Cards */}
      {status && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-emerald-500" /> Backend Status
            </div>
            <div className="font-display text-lg font-extrabold mt-1 text-emerald-600 dark:text-emerald-400">Online</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{status.nodeVersion} · v{status.version}</div>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#168BFF]" /> Uptime &amp; Heap
            </div>
            <div className="font-display text-lg font-extrabold mt-1 tabular-nums">{formatUptime(status.uptimeSeconds)}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Heap {status.memory.heapUsedMb} MB / RSS {status.memory.rssMb} MB</div>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D6B36A]" /> SSL &amp; Build
            </div>
            <div className="font-display text-lg font-extrabold mt-1">{status.ssl.active ? 'HTTPS Active' : 'Local HTTP'}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{status.services.distBuilt ? 'Production dist ready' : 'Dev middleware mode'}</div>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]">
            <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#793CFF]" /> Env Keys Set
            </div>
            <div className="font-display text-lg font-extrabold mt-1 tabular-nums">{envSetCount} / {envTotal}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Secret values hidden</div>
          </div>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-white/10 pb-3">
        {([
          { id: 'overview', label: 'All 25 Capabilities', icon: <Globe className="w-3.5 h-3.5" /> },
          { id: 'env', label: 'Environment Keys', icon: <KeyRound className="w-3.5 h-3.5" /> },
          { id: 'history', label: 'Deploy History & GitHub', icon: <History className="w-3.5 h-3.5" /> },
          { id: 'logs', label: `Logs (${logs.length})`, icon: <Terminal className="w-3.5 h-3.5" /> },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === t.id
                ? 'bg-[#1769D2] dark:bg-[#168BFF] text-white'
                : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Controls: Trigger Deploy / Redeploy / Rollback */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F3F6FC] dark:bg-[#0B1530] grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-3">
          <div className="text-xs font-bold flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#168BFF]" /> Trigger Deployment / Redeploy
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deployEnv}
              onChange={(e) => setDeployEnv(e.target.value as 'production' | 'staging')}
              className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            >
              <option value="production">Production (main)</option>
              <option value="staging">Staging (staging)</option>
            </select>
            <button
              type="button"
              disabled={busy !== ''}
              onClick={() => void handleTrigger('deploy')}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#1769D2] hover:bg-[#168BFF] text-white cursor-pointer disabled:opacity-60"
            >
              {busy === 'deploy' ? 'Triggering...' : 'Deploy Now'}
            </button>
            <button
              type="button"
              disabled={busy !== ''}
              onClick={() => void handleTrigger('redeploy')}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/20 cursor-pointer disabled:opacity-60"
            >
              {busy === 'redeploy' ? 'Triggering...' : 'Redeploy'}
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-bold flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-[#D6B36A]" /> Rollback Deployment
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={rollbackId}
              onChange={(e) => setRollbackId(e.target.value)}
              placeholder="Deployment ID (e.g. dep-a1b2c3)"
              className="flex-1 min-w-[180px] px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15"
            />
            <button
              type="button"
              disabled={busy !== ''}
              onClick={() => void handleRollback()}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer disabled:opacity-60"
            >
              {busy === 'rollback' ? 'Checking...' : 'Request Rollback'}
            </button>
          </div>
        </div>
      </div>

      {subTab === 'overview' && status && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {status.capabilities.map((cap) => (
              <div
                key={cap.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] flex items-start justify-between gap-3 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    <span className="font-mono text-[10px] text-slate-400 mr-1.5">#{String(cap.id).padStart(2, '0')}</span>
                    {cap.name}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">{cap.detail}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border whitespace-nowrap shrink-0 ${statusBadgeClass(cap.status)}`}>
                  {cap.status}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-4 rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-900 dark:text-sky-200 flex gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Custom Domain &amp; SSL Policy</div>
                <p className="text-[11px] mt-0.5 opacity-90">{status.customDomainNotice}</p>
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-300/60 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 flex gap-2.5">
              <HardDrive className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Server Restart Management</div>
                <p className="text-[11px] mt-0.5 opacity-90">{status.restartNotice}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'env' && status && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-[#050816] text-left">
              <tr>
                <th className="p-3 font-semibold">Variable Key</th>
                <th className="p-3 font-semibold">Scope</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {status.envPresence.map((item) => (
                <tr key={item.key}>
                  <td className="p-3 font-mono font-semibold whitespace-nowrap">{item.key}</td>
                  <td className="p-3 text-slate-500 whitespace-nowrap">{item.scope}</td>
                  <td className="p-3 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${item.present ? statusBadgeClass('Active') : item.required ? statusBadgeClass('Unconfigured') : statusBadgeClass('Optional')}`}>
                      {item.present ? 'Configured' : item.required ? 'Missing' : 'Not Set'}
                    </span>
                  </td>
                  <td className="p-3 text-slate-500">{item.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'history' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#168BFF]" /> Recent GitHub Commits
              </h3>
              <span className="text-[11px] text-slate-500">{githubNote}</span>
            </div>
            {commits.length === 0 ? (
              <p className="text-xs text-slate-500">No live commits loaded yet. Connect GITHUB_TOKEN and GITHUB_REPOSITORY in Settings → Secrets.</p>
            ) : (
              <div className="space-y-2">
                {commits.map((c) => (
                  <div key={c.sha} className="p-3 rounded-lg bg-slate-50 dark:bg-[#050816] flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{c.message}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        <span className="font-mono">{c.sha}</span> · {c.author} · {c.date ? new Date(c.date).toLocaleString() : ''}
                      </div>
                    </div>
                    {c.url && (
                      <a href={c.url} target="_blank" rel="noreferrer" className="text-[#168BFF] shrink-0" aria-label={`Open commit ${c.sha}`}>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-[#050816] text-left">
                <tr>
                  <th className="p-3 font-semibold">Time</th>
                  <th className="p-3 font-semibold">ID</th>
                  <th className="p-3 font-semibold">Action</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">No deployment, rollback, or backup actions recorded yet.</td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id}>
                      <td className="p-3 whitespace-nowrap text-slate-500">{new Date(h.timestamp).toLocaleString()}</td>
                      <td className="p-3 font-mono whitespace-nowrap">{h.id}</td>
                      <td className="p-3 whitespace-nowrap">{h.mode} ({h.environment})</td>
                      <td className="p-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${statusBadgeClass(h.status)}`}>{h.status}</span>
                      </td>
                      <td className="p-3 text-slate-500">{h.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'logs' && (
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#050816] text-slate-200 font-mono text-[11px] space-y-2 max-h-[420px] overflow-y-auto">
          {logs.map((entry) => (
            <div key={entry.id} className="flex flex-wrap gap-2 border-b border-white/5 pb-1.5">
              <span className="text-slate-500 shrink-0">{new Date(entry.timestamp).toLocaleTimeString()}</span>
              <span
                className={`uppercase font-bold shrink-0 ${
                  entry.level === 'error' ? 'text-rose-400' : entry.level === 'warn' ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                [{entry.level}]
              </span>
              <span className="text-sky-300 shrink-0">({entry.source})</span>
              <span className="text-slate-100 break-all">{entry.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
