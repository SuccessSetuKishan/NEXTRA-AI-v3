import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileCode2,
  FlaskConical,
  History,
  Play,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { adminFetchJson, type AdminAuthCtx } from '../lib/adminApi';

type TestStatus = 'Passed' | 'Failed' | 'Running' | 'Blocked' | 'Not Run';

interface TestResultItem {
  id: string;
  group: string;
  name: string;
  status: TestStatus;
  durationMs: number;
  evidence: string;
  error?: string;
  automated: boolean;
}

interface TestSummary {
  total: number;
  passed: number;
  failed: number;
  blocked: number;
  notRun: number;
}

interface TestReportMeta {
  id: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  triggeredBy: string;
  summary: TestSummary;
}

interface TestReportFull extends TestReportMeta {
  baseUrl: string;
  results: TestResultItem[];
}

interface TestingStatusPayload {
  ok: boolean;
  running: boolean;
  suitePresent: boolean;
  ciWorkflowPresent: boolean;
  unitTestPresent: boolean;
  baseUrl: string;
  latestReportId: string | null;
  summary: TestSummary;
  lastRunAt: string | null;
  results: TestResultItem[];
}

interface Props {
  authCtx: AdminAuthCtx;
  onNotify: (msg: string) => void;
}

function badgeForStatus(status: TestStatus): string {
  switch (status) {
    case 'Passed':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'Failed':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
    case 'Running':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
    case 'Blocked':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    default:
      return 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-400/30';
  }
}

export const AdminTestingPanel: React.FC<Props> = ({ authCtx, onNotify }) => {
  const [status, setStatus] = useState<TestingStatusPayload | null>(null);
  const [history, setHistory] = useState<TestReportMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | TestStatus>('All');
  const [activeReport, setActiveReport] = useState<TestReportFull | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    const [st, hi] = await Promise.all([
      adminFetchJson<TestingStatusPayload>('/api/testing/status', authCtx),
      adminFetchJson<{ history: TestReportMeta[] }>('/api/testing/history', authCtx),
    ]);
    if (!st.ok) {
      setError(st.error || 'Could not load automated testing status.');
    } else if (st.data) {
      setStatus(st.data);
    }
    if (hi.ok && hi.data) {
      setHistory(hi.data.history || []);
    }
    setLoading(false);
  }, [authCtx]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRunSuite = async () => {
    setRunning(true);
    setError('');
    const res = await adminFetchJson<{ ok: boolean; report?: TestReportFull; error?: string }>(
      '/api/testing/run',
      authCtx,
      { method: 'POST' },
    );
    if (res.ok && res.data?.report) {
      const rep = res.data.report;
      onNotify(`Test suite complete: ${rep.summary.passed} passed, ${rep.summary.failed} failed, ${rep.summary.blocked} blocked.`);
    } else {
      setError(res.error || 'Test run failed to start.');
    }
    setRunning(false);
    await loadAll();
  };

  const openReport = async (id: string) => {
    const res = await adminFetchJson<{ ok: boolean; report: TestReportFull }>(`/api/testing/reports/${encodeURIComponent(id)}`, authCtx);
    if (res.ok && res.data?.report) {
      setActiveReport(res.data.report);
    } else {
      setError(res.error || 'Could not load report details.');
    }
  };

  const groups = useMemo(() => {
    const set = new Set<string>();
    (status?.results || []).forEach((r) => set.add(r.group));
    return ['All', ...Array.from(set)];
  }, [status]);

  const filteredResults = useMemo(() => {
    return (status?.results || []).filter((r) => {
      if (groupFilter !== 'All' && r.group !== groupFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      return true;
    });
  }, [status, groupFilter, statusFilter]);

  const sum = status?.summary || { total: 30, passed: 0, failed: 0, blocked: 0, notRun: 30 };
  const passPct = sum.total > 0 ? Math.round((sum.passed / sum.total) * 100) : 0;
  const failPct = sum.total > 0 ? Math.round((sum.failed / sum.total) * 100) : 0;
  const blockPct = sum.total > 0 ? Math.round((sum.blocked / sum.total) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-[#793CFF]" /> Automated Testing System
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            30 safe, non-destructive verification checks with honest Passed, Failed, Blocked, and Not Run reporting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunSuite()}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#1769D2] to-[#7544D6] text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {running ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Running Safe Checks...' : 'Run Safe Test Suite'}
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

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {/* Failed tests alert */}
      {sum.failed > 0 && (
        <div className="p-4 rounded-2xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            <strong>{sum.failed} test(s) failed</strong> in the latest run. Inspect the evidence column below before deploying updates.
          </span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total Checks', value: sum.total, cls: 'text-slate-900 dark:text-white' },
          { label: 'Passed', value: sum.passed, cls: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Failed', value: sum.failed, cls: 'text-rose-600 dark:text-rose-400' },
          { label: 'Blocked', value: sum.blocked, cls: 'text-amber-600 dark:text-amber-400' },
          { label: 'Not Run', value: sum.notRun, cls: 'text-slate-500' },
        ].map((card) => (
          <div key={card.label} className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530]">
            <div className="text-[11px] text-slate-500">{card.label}</div>
            <div className={`font-display text-2xl font-extrabold tabular-nums mt-0.5 ${card.cls}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Animated progress bar */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold">Suite Breakdown</span>
          <span className="text-slate-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {status?.lastRunAt ? `Last run: ${new Date(status.lastRunAt).toLocaleString()}` : 'Not executed yet in this session'}
          </span>
        </div>
        <div className="h-3 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden flex">
          <div className="h-full bg-emerald-500 transition-all duration-700" style={{ width: `${passPct}%` }} />
          <div className="h-full bg-rose-500 transition-all duration-700" style={{ width: `${failPct}%` }} />
          <div className="h-full bg-amber-500 transition-all duration-700" style={{ width: `${blockPct}%` }} />
        </div>
        <div className="flex flex-wrap gap-4 text-[11px] text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1.5"><FileCode2 className="w-3.5 h-3.5 text-[#168BFF]" /> Playwright script: {status?.suitePresent ? 'Present' : 'Missing'}</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Unit tests: {status?.unitTestPresent ? 'Present' : 'Missing'}</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#793CFF]" /> GitHub Actions CI: {status?.ciWorkflowPresent ? 'Present' : 'Missing'}</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className="px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15">
          {groups.map((g) => <option key={g} value={g}>{g === 'All' ? 'All Categories' : g}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'All' | TestStatus)} className="px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#050816] border border-slate-200 dark:border-white/15">
          <option value="All">All Statuses</option>
          <option value="Passed">Passed</option>
          <option value="Failed">Failed</option>
          <option value="Blocked">Blocked</option>
          <option value="Not Run">Not Run</option>
        </select>
      </div>

      {/* Test Results Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 dark:bg-[#050816] text-left">
            <tr>
              <th className="p-3 font-semibold">Check</th>
              <th className="p-3 font-semibold">Group</th>
              <th className="p-3 font-semibold">Status</th>
              <th className="p-3 font-semibold">Time</th>
              <th className="p-3 font-semibold">Evidence / Error</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {filteredResults.map((row) => (
              <tr key={row.id}>
                <td className="p-3 font-semibold text-slate-900 dark:text-white">{row.name}</td>
                <td className="p-3 text-slate-500 whitespace-nowrap">{row.group}</td>
                <td className="p-3 whitespace-nowrap">
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${badgeForStatus(row.status)}`}>
                    {row.status}
                  </span>
                </td>
                <td className="p-3 font-mono text-slate-500 whitespace-nowrap">{row.durationMs > 0 ? `${row.durationMs}ms` : '—'}</td>
                <td className="p-3 text-slate-500">
                  <div>{row.evidence}</div>
                  {row.error && <div className="text-rose-500 font-mono text-[10px] mt-0.5">{row.error}</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Test Run History */}
      <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] space-y-3">
        <h3 className="font-display text-sm font-bold flex items-center gap-2">
          <History className="w-4 h-4 text-[#168BFF]" /> Saved Test Reports ({history.length})
        </h3>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500">Click "Run Safe Test Suite" above to execute live non-destructive verification checks.</p>
        ) : (
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold">
                    <span className="font-mono mr-2">{h.id}</span>
                    {new Date(h.startedAt).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {h.summary.passed} passed · {h.summary.failed} failed · {h.summary.blocked} blocked · {h.durationMs}ms · by {h.triggeredBy}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void openReport(h.id)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> View Report
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Report Detail Modal */}
      {activeReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Test Report ${activeReport.id}`}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm p-4 flex items-center justify-center"
        >
          <div className="w-full max-w-3xl max-h-[85vh] rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-[#D6B36A]/35 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold">Report {activeReport.id}</h3>
                <p className="text-[11px] text-slate-500">
                  {new Date(activeReport.startedAt).toLocaleString()} · {activeReport.durationMs}ms · {activeReport.baseUrl}
                </p>
              </div>
              <button type="button" onClick={() => setActiveReport(null)} aria-label="Close report" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2 text-xs">
              {activeReport.results.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#050816] flex items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{r.evidence}</div>
                    {r.error && <div className="text-[10px] font-mono text-rose-500 mt-0.5">{r.error}</div>}
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border whitespace-nowrap ${badgeForStatus(r.status)}`}>{r.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
