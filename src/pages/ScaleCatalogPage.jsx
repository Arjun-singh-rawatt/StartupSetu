import React, { useState } from 'react';
import { apiRequest, getDemoSession } from '../api/client.js';
import { useApi } from '../api/useApi.js';
import { EmptyState } from '../components/EmptyState.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';

function formatCurrency(value) {
  return value === null || value === undefined
    ? 'Not recorded'
    : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

export function ScaleCatalogPage() {
  const actorDepartmentId = getDemoSession()?.actor?.personaId;
  const [searchText, setSearchText] = useState('');
  const [sectorFilter, setSectorFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [query, setQuery] = useState({ q: '', sector: '', departmentId: '' });
  const [selectedId, setSelectedId] = useState('');
  const [adoptionNote, setAdoptionNote] = useState('');
  const listUrl = `/api/catalog?q=${encodeURIComponent(query.q)}&sector=${encodeURIComponent(query.sector)}&departmentId=${encodeURIComponent(query.departmentId)}`;
  const { data, loading, error, refetch: refetchList } = useApi(listUrl);
  const entries = data?.entries || [];
  const selected = entries.find((entry) => entry.id === selectedId) || entries[0] || null;
  const { data: detailData, loading: detailLoading, error: detailError, refetch: refetchDetail } = useApi(
    selected ? `/api/catalog/${selected.id}` : null,
    { enabled: Boolean(selected), deps: [selected?.id] },
  );
  const { data: requestData, loading: requestsLoading, error: requestsError, refetch: refetchRequests } = useApi('/api/catalog/adoption-requests');
  const adoptionRequests = requestData?.requests || [];
  const detail = selected && detailData?.entry?.id === selected.id ? detailData.entry : null;
  const selectedRequests = detailData?.adoptionRequests || [];
  const alreadyRequested = selectedRequests.some((item) => item.fromDepartmentId === actorDepartmentId && ['Requested', 'Acknowledged'].includes(item.status));

  async function applyFilters(event) {
    event.preventDefault();
    setQuery({ q: searchText.trim(), sector: sectorFilter, departmentId: departmentFilter });
  }

  async function requestAdoption() {
    if (!selected) return;
    await apiRequest(`/api/catalog/${selected.id}/adoption-requests`, {
      method: 'POST',
      body: { note: adoptionNote },
    });
    setAdoptionNote('');
    await Promise.all([refetchDetail(), refetchRequests()]);
  }

  async function acknowledge(requestId) {
    await apiRequest(`/api/catalog/adoption-requests/${requestId}/acknowledge`, { method: 'POST', body: {} });
    await Promise.all([refetchRequests(), refetchDetail()]);
  }

  return (
    <div className="space-y-5" data-testid="scale-catalog-page">
      <header>
        <h1 className="text-xl font-bold text-slate-900">Scale Catalog</h1>
        <p className="text-sm text-slate-600 mt-1">Browse solutions recorded after a Scale decision and coordinate inter-department adoption.</p>
      </header>

      <form onSubmit={applyFilters} className="grid sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_220px_auto] gap-2 bg-white rounded-xl border border-slate-200 p-4" data-testid="catalog-filters">
        <label className="text-xs text-slate-600">Search catalog
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Solution, startup, or sector" className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </label>
        <label className="text-xs text-slate-600">Sector
          <select value={sectorFilter} onChange={(event) => setSectorFilter(event.target.value)} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">All sectors</option>{(data?.sectors || []).map((sector) => <option key={sector}>{sector}</option>)}
          </select>
        </label>
        <label className="text-xs text-slate-600">Owning department
          <select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">All departments</option>{(data?.departments || []).map((department) => <option key={department.id} value={department.id}>{department.shortName}</option>)}
          </select>
        </label>
        <button type="submit" className="self-end px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-semibold">Apply filters</button>
      </form>

      {loading ? <p className="text-sm text-slate-500 py-4">Loading scale catalog…</p> : null}
      {error ? <EmptyState title="Catalog could not be loaded" description={error.message} /> : null}
      {!loading && !error && entries.length === 0 ? <EmptyState title="No scaled solutions match these filters" description="When an officer records a Scale decision, the validated solution will appear here." /> : null}

      {entries.length ? (
        <div className="grid lg:grid-cols-[minmax(260px,0.8fr)_minmax(0,1.5fr)] gap-5">
          <nav className="bg-white border border-slate-200 rounded-xl p-3 space-y-2" aria-label="Scaled solutions">
            {entries.map((entry) => (
              <button type="button" key={entry.id} onClick={() => setSelectedId(entry.id)} aria-current={selected?.id === entry.id ? 'true' : undefined} data-testid={`catalog-entry-${entry.id}`} className={`w-full text-left border rounded-lg p-3 ${selected?.id === entry.id ? 'border-indigo-300 bg-indigo-50' : 'border-slate-100 hover:bg-slate-50'}`}>
                <span className="block text-sm font-semibold text-slate-900">{entry.title}</span>
                <span className="block mt-1 text-xs text-slate-500">{entry.startupName} · {entry.sector}</span>
                <span className="block mt-2 text-xs text-slate-600">{formatCurrency(entry.cost)}</span>
              </button>
            ))}
          </nav>

          {detailLoading && !detail ? <p className="text-sm text-slate-500 py-4">Loading solution details…</p> : detailError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
              <p className="text-sm text-red-800">Solution details could not be loaded: {detailError.message}</p>
              <button type="button" onClick={() => refetchDetail()} className="mt-3 rounded-md bg-red-700 px-3 py-1.5 text-sm font-semibold text-white">Retry</button>
            </div>
          ) : detail ? (
            <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-4" data-testid="catalog-entry-detail">
              <div className="flex flex-wrap justify-between gap-3">
                <div><p className="text-xs text-slate-500">{detail.sector} · {detail.startupName}</p><h2 className="text-lg font-bold text-slate-900 mt-1">{detail.title}</h2></div>
                <StatusBadge status="Scaled" />
              </div>
              <p className="text-sm text-slate-700">{detail.summary}</p>
              <div className="grid sm:grid-cols-3 gap-3 text-sm">
                <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Validated implementation cost</p><p className="font-semibold mt-1">{formatCurrency(detail.cost)}</p></div>
                <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Validated by</p><p className="font-semibold mt-1">{detail.validatedBy || 'Not recorded'}</p></div>
                <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Decision date</p><p className="font-semibold mt-1">{new Date(detail.createdAt).toLocaleDateString()}</p></div>
              </div>
              <section>
                <h3 className="text-sm font-semibold text-slate-900">Validated KPI outcomes</h3>
                {(detail.kpiOutcomes || []).length ? (
                  <div className="overflow-x-auto mt-2"><table className="w-full text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">KPI</th><th className="py-2 pr-3">Achieved</th><th className="py-2 pr-3">Target</th><th className="py-2">Achievement</th></tr></thead><tbody>{detail.kpiOutcomes.map((kpi, index) => <tr key={kpi.id || `${kpi.name}-${index}`} className="border-b border-slate-100"><td className="py-2 pr-3 font-medium">{kpi.name}</td><td className="py-2 pr-3">{kpi.value ?? kpi.achieved ?? 'Insufficient data'} {kpi.unit || ''}</td><td className="py-2 pr-3">{kpi.target ?? 'Not recorded'} {kpi.unit || ''}</td><td className="py-2">{kpi.achievementPct === undefined ? 'Validated' : kpi.achievementPct === null ? 'Insufficient data' : `${kpi.achievementPct}%`}</td></tr>)}</tbody></table></div>
                ) : <p className="text-sm text-slate-500 mt-2">Validated KPI outcomes were not recorded for this catalog entry.</p>}
              </section>
              {detail.departmentId !== actorDepartmentId ? (
                alreadyRequested ? <p className="text-sm text-emerald-800 bg-emerald-50 rounded-lg p-3">Your department has already requested or acknowledged adoption.</p> : (
                  <div className="border-t border-slate-100 pt-4 space-y-2">
                    <label className="block text-xs text-slate-600">Adoption request note<textarea rows={2} value={adoptionNote} onChange={(event) => setAdoptionNote(event.target.value)} placeholder="Describe the intended use in your department" className="block w-full mt-1 rounded-md border border-slate-300 px-3 py-2 text-sm" /></label>
                    <button type="button" disabled={!adoptionNote.trim()} onClick={() => requestAdoption()} data-testid="request-adoption" className="px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-semibold disabled:opacity-50">Request adoption</button>
                  </div>
                )
              ) : <p className="text-sm text-slate-500">Your department owns this catalog entry.</p>}
            </article>
          ) : <EmptyState title="Select a catalog entry" description="Choose a scaled solution to review its validated outcomes." />}
        </div>
      ) : null}

      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3" data-testid="catalog-adoption-requests">
        <div><h2 className="font-bold text-slate-900">Adoption requests</h2><p className="text-xs text-slate-500 mt-1">Requests are visible to the requesting and owning departments.</p></div>
        {requestsLoading ? <p className="text-sm text-slate-500">Loading adoption requests…</p> : null}
        {requestsError ? <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3"><p className="text-sm text-red-800">Adoption requests could not be loaded: {requestsError.message}</p><button type="button" onClick={() => refetchRequests()} className="mt-2 rounded-md bg-red-700 px-3 py-1.5 text-sm font-semibold text-white">Retry adoption requests</button></div> : null}
        {!requestsLoading && !requestsError && adoptionRequests.length === 0 ? <p className="text-sm text-slate-500">No adoption requests for this department.</p> : null}
        {!requestsLoading && !requestsError && adoptionRequests.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border border-slate-100 rounded-lg p-3" data-testid={`adoption-request-${item.id}`}>
            <div><p className="text-sm font-semibold text-slate-900">{item.catalogEntry?.title || 'Catalog solution'} · {item.fromDepartment?.shortName} → {item.toDepartment?.shortName}</p><p className="text-xs text-slate-600 mt-1">{item.note}</p><p className="text-xs text-slate-500 mt-1">Requested {new Date(item.at).toLocaleDateString()}</p></div>
            <div className="flex items-center gap-2"><StatusBadge status={item.status} />{item.toDepartmentId === actorDepartmentId && item.status === 'Requested' ? <button type="button" onClick={() => acknowledge(item.id)} data-testid={`acknowledge-adoption-${item.id}`} className="px-3 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-semibold">Acknowledge</button> : null}</div>
          </div>
        ))}
      </section>
    </div>
  );
}
