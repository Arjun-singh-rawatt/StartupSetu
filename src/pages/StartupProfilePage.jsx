import React, { useState, useEffect } from 'react';
import { Save } from 'lucide-react';
import { useApi } from '../api/useApi.js';
import { apiRequest } from '../api/client.js';
import { useToast } from '../components/Toast.jsx';
import { EmptyState } from '../components/EmptyState.jsx';

export function StartupProfilePage() {
  const { addToast } = useToast();
  const { data, loading, error, refetch } = useApi('/api/startups/me');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data?.startup) {
      setForm({
        ...data.startup,
        certificationsText: (data.startup.certifications || []).join(', '),
        sectorsText: (data.startup.sectors || []).join(', '),
      });
    }
  }, [data]);

  if (loading) return <div className="text-sm text-slate-500 py-8">Loading profile...</div>;
  if (error) return <EmptyState title="Startup profile could not be loaded" description={error.message} />;
  if (!form) return <EmptyState title="Startup profile is unavailable" description="Switch to a registered startup persona to edit its profile." />;

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/startups/me', {
        method: 'PUT',
        body: {
          name: form.name,
          dpiitRecognised: form.dpiitRecognised,
          incorporationYear: Number(form.incorporationYear),
          annualTurnover: Number(form.annualTurnover),
          certifications: form.certificationsText.split(',').map((s) => s.trim()).filter(Boolean),
          sectors: form.sectorsText.split(',').map((s) => s.trim()).filter(Boolean),
          teamSize: Number(form.teamSize),
          priorGovWork: Number(form.priorGovWork),
          profileText: form.profileText,
          website: form.website,
        },
      });
      addToast('success', 'Startup profile saved.');
      await refetch();
    } catch {
      // toast emitted
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4" data-testid="startup-profile-page">
      <h2 className="text-lg font-bold text-slate-900">Startup Profile</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="flex items-center pt-5">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={form.dpiitRecognised}
              onChange={(e) => setForm({ ...form, dpiitRecognised: e.target.checked })}
            />
            DPIIT Recognised Startup
          </label>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Incorporation Year</label>
          <input
            type="number"
            value={form.incorporationYear}
            onChange={(e) => setForm({ ...form, incorporationYear: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Annual Turnover (₹ Lakhs)</label>
          <input
            type="number"
            value={form.annualTurnover}
            onChange={(e) => setForm({ ...form, annualTurnover: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Certifications (comma-separated)</label>
          <input
            type="text"
            value={form.certificationsText}
            onChange={(e) => setForm({ ...form, certificationsText: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Sectors (comma-separated)</label>
          <input
            type="text"
            value={form.sectorsText}
            onChange={(e) => setForm({ ...form, sectorsText: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Technical Profile Summary (used by AI matching)</label>
          <textarea
            rows={3}
            value={form.profileText}
            onChange={(e) => setForm({ ...form, profileText: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>
      <div className="flex justify-end pt-3 border-t border-slate-200">
        <button
          type="submit"
          disabled={saving}
          data-testid="save-profile-btn"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </div>
    </form>
  );
}
