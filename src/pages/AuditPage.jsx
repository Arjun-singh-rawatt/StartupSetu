import React, { useState } from 'react';
import { apiRequest } from '../api/client.js';
import { useApi } from '../api/useApi.js';
import { EmptyState } from '../components/EmptyState.jsx';

const ENTITY_TYPES = ['challenge', 'proposal', 'pilot', 'milestone', 'evidence', 'catalogEntry', 'adoptionRequest'];

export function AuditPage({ title = 'Audit Trail' }) {
  const [entityTypeInput, setEntityTypeInput] = useState('');
  const [entityIdInput, setEntityIdInput] = useState('');
  const [filters, setFilters] = useState({ entityType: '', entityId: '' });
  const [verification, setVerification] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const params = new URLSearchParams();
  if (filters.entityType) params.set('entityType', filters.entityType);
  if (filters.entityId) params.set('entityId', filters.entityId);
  const url = `/api/audit${params.size ? `?${params.toString()}` : ''}`;
  const { data, loading, error } = useApi(url);
  const entries = data?.entries || [];

  function applyFilters(event) {
    event.preventDefault();
    setFilters({ entityType: entityTypeInput, entityId: entityIdInput.trim() });
    setVerification(null);
  }

  async function verifyIntegrity() {
    setVerifying(true);
    try {
      const result = await apiRequest('/api/audit/verify');
      setVerification(result);
    } catch {
      setVerification(null);
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="space-y-5" data-testid="audit-page">
      <header>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600 mt-1">Read-only audit entries with a SHA-256 hash chain. Integrity checks detect edits; they do not make local files tamper-proof.</p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4">
        <p className="text-sm text-slate-600">{data?.total ?? 0} matching audit entr{data?.total === 1 ? 'y' : 'ies'}</p>
        <button type="button" disabled={verifying} onClick={() => verifyIntegrity()} data-testid="verify-integrity" className="px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-semibold disabled:opacity-50">{verifying ? 'Verifying…' : 'Verify integrity'}</button>
      </div>
      {verification ? (
        <div role="status" data-testid="audit-verification-result" className={`rounded-lg border p-4 text-sm ${verification.valid ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-900'}`}>
          {verification.valid
            ? `Integrity verified across ${verification.count} entries. Head hash: ${verification.headHash}`
            : `Integrity verification failed at sequence ${verification.brokenAtSeq}: ${verification.reason}`}
        </div>
      ) : null}

      <form onSubmit={applyFilters} className="grid sm:grid-cols-[220px_minmax(0,1fr)_auto] gap-3 bg-white border border-slate-200 rounded-xl p-4" data-testid="audit-filters">
        <label className="text-xs text-slate-600">Entity type
          <select value={entityTypeInput} onChange={(event) => setEntityTypeInput(event.target.value)} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">All entities</option>{ENTITY_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-600">Entity ID
          <input value={entityIdInput} onChange={(event) => setEntityIdInput(event.target.value)} placeholder="Filter by exact entity ID" className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </label>
        <button type="submit" className="self-end px-4 py-2 rounded-md bg-slate-100 text-slate-800 text-sm font-semibold">Apply filters</button>
      </form>

      {loading ? <p className="text-sm text-slate-500 py-4">Loading audit entries…</p> : null}
      {error ? <EmptyState title="Audit entries could not be loaded" description={error.message} /> : null}
      {!loading && !error && entries.length === 0 ? <EmptyState title="No audit entries match these filters" description="Clear the entity filters to see the full audit trail." action={<button type="button" onClick={() => { setEntityTypeInput(''); setEntityIdInput(''); setFilters({ entityType: '', entityId: '' }); }} className="text-sm font-semibold text-indigo-700">Clear filters</button>} /> : null}

      {entries.length ? (
        <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl" data-testid="audit-entries">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500"><tr><th className="p-3">Seq / time</th><th className="p-3">Actor</th><th className="p-3">Action</th><th className="p-3">Entity</th><th className="p-3">Details / hash</th></tr></thead>
            <tbody>{entries.map((entry) => (
              <tr key={entry.seq} className="border-b border-slate-100 align-top" data-testid={`audit-entry-${entry.seq}`}>
                <td className="p-3 whitespace-nowrap"><strong>#{entry.seq}</strong><span className="block text-xs text-slate-500 mt-1">{new Date(entry.ts).toLocaleString()}</span></td>
                <td className="p-3">{entry.actorRole}<span className="block text-xs text-slate-500">{entry.actorId}</span></td>
                <td className="p-3 font-medium">{entry.action}</td>
                <td className="p-3">{entry.entityType}<span className="block font-mono text-xs text-slate-500">{entry.entityId}</span></td>
                <td className="p-3 max-w-[28rem]"><pre className="whitespace-pre-wrap break-all text-[11px] text-slate-600">{JSON.stringify(entry.details, null, 2)}</pre><span className="block mt-2 text-[10px] text-slate-400">hash {entry.hash}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
