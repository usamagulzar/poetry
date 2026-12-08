'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import type { Poem, PoemType } from '@/lib/types';
import { URDU_TYPE_LABELS } from '@/lib/types';

const TYPE_BADGE: Record<string, string> = {
  GHAZAL: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  NAZM:   'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
  QITA:   'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
};

export default function AdminPoemsPage() {
  const [poems, setPoems] = useState<Poem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<PoemType | 'ALL'>('ALL');
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Drag state
  const dragItem   = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);

  // ── Fetch all poems ──────────────────────────────────────────────────────────
  const fetchPoems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/poems');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as Poem[];
      setPoems(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPoems(); }, [fetchPoems]);

  // ── Delete ───────────────────────────────────────────────────────────────────
  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/poems/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setPoems((prev) => prev.filter((p) => p.id !== id));
      setDeleteId(null);
    } catch (e) {
      alert(`Delete failed: ${e}`);
    } finally {
      setSaving(false);
    }
  };

  // ── Drag-to-reorder (HTML5 DnD) ──────────────────────────────────────────────
  const handleDragStart = (index: number) => {
    dragItem.current = index;
  };

  const handleDragEnter = (index: number) => {
    dragOverItem.current = index;
    if (dragItem.current === null || dragItem.current === index) return;
    setPoems((prev) => {
      const arr = [...prev];
      const [moved] = arr.splice(dragItem.current!, 1);
      arr.splice(index, 0, moved);
      dragItem.current = index;
      return arr;
    });
  };

  const handleDragEnd = async () => {
    dragItem.current = null;
    dragOverItem.current = null;
    // Persist new order
    setSaving(true);
    try {
      const orders = poems.map((p, i) => ({ id: p.id, sort_order: i }));
      const res = await fetch('/api/admin/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      alert(`Failed to save order: ${e}`);
    } finally {
      setSaving(false);
    }
  };

  // ── Move up / down buttons ───────────────────────────────────────────────────
  const move = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= poems.length) return;
    setSaving(true);
    const arr = [...poems];
    [arr[index], arr[target]] = [arr[target], arr[index]];
    setPoems(arr);
    try {
      const orders = arr.map((p, i) => ({ id: p.id, sort_order: i }));
      await fetch('/api/admin/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders }),
      });
    } catch (e) {
      alert(`Failed to save order: ${e}`);
    } finally {
      setSaving(false);
    }
  };

  // ── Filtered view ────────────────────────────────────────────────────────────
  const displayed = filter === 'ALL' ? poems : poems.filter((p) => p.type === filter);

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div>
      {/* Header row */}
      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Poems</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {poems.length} total · drag rows to reorder
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saving && (
            <span className="text-xs text-gray-400 flex items-center gap-1.5">
              <svg className="animate-spin" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
              Saving…
            </span>
          )}
          <Link
            href="/admin/poem/new"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            New Poem
          </Link>
        </div>
      </div>

      {/* Type filter pills */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {(['ALL', 'GHAZAL', 'NAZM', 'QITA'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`text-sm px-3 py-1 rounded-full border transition-colors ${
              filter === t
                ? 'bg-blue-600 text-white border-blue-600'
                : 'border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-400'
            }`}
          >
            {t === 'ALL' ? 'All' : `${t} (${URDU_TYPE_LABELS[t]})`}
          </button>
        ))}
      </div>

      {/* States */}
      {loading && (
        <div className="flex items-center justify-center h-40 text-gray-400">
          <svg className="animate-spin mr-2" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
          Loading poems…
        </div>
      )}
      {!loading && error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 text-red-700 dark:text-red-400 text-sm">
          {error} — <button onClick={fetchPoems} className="underline">retry</button>
        </div>
      )}

      {/* Table */}
      {!loading && !error && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                <th className="w-8 py-3 px-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">#</th>
                <th className="py-3 px-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400">Title</th>
                <th className="py-3 px-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400">Type</th>
                <th className="py-3 px-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400">Lines</th>
                <th className="py-3 px-4 text-left text-xs font-medium text-gray-500 dark:text-gray-400">Order</th>
                <th className="py-3 px-4 text-right text-xs font-medium text-gray-500 dark:text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayed.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-gray-400 py-12">No poems found.</td>
                </tr>
              )}
              {displayed.map((poem, idx) => {
                // Find real index in full poems array for move operations
                const realIdx = poems.findIndex((p) => p.id === poem.id);
                return (
                  <tr
                    key={poem.id}
                    draggable={filter === 'ALL'}
                    onDragStart={() => handleDragStart(realIdx)}
                    onDragEnter={() => handleDragEnter(realIdx)}
                    onDragEnd={handleDragEnd}
                    onDragOver={(e) => e.preventDefault()}
                    className={`border-b border-gray-100 dark:border-gray-800 last:border-0 hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors ${
                      dragItem.current === realIdx ? 'opacity-50' : ''
                    }`}
                  >
                    {/* Drag handle + index */}
                    <td className="py-3 px-3 text-gray-400 select-none">
                      <div className="flex items-center gap-1">
                        {filter === 'ALL' && (
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="cursor-grab active:cursor-grabbing flex-shrink-0"><circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/></svg>
                        )}
                        <span className="text-xs text-gray-400">{idx + 1}</span>
                      </div>
                    </td>

                    {/* Title (Urdu, Nastaliq) */}
                    <td className="py-3 px-4 font-medium text-gray-900 dark:text-white max-w-xs">
                      <span
                        dir="rtl"
                        className="text-base leading-normal"
                        style={{ fontFamily: 'var(--font-mehr-nastaliq), serif' }}
                      >
                        {poem.title}
                      </span>
                      <div className="mt-0.5 text-xs font-normal font-mono truncate">
                        {poem.slug ? (
                          <a href={`/${poem.slug}`} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-blue-600">
                            /{poem.slug}
                          </a>
                        ) : (
                          <Link href={`/admin/poem/${poem.id}`} className="text-amber-600 hover:underline">
                            Add Roman Urdu first line →
                          </Link>
                        )}
                      </div>
                    </td>

                    {/* Type badge */}
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_BADGE[poem.type] ?? ''}`}>
                        {poem.type} · <span dir="rtl" style={{ fontFamily: 'var(--font-mehr-nastaliq), serif' }} className="mr-1">{URDU_TYPE_LABELS[poem.type as PoemType]}</span>
                      </span>
                    </td>

                    {/* Lines count */}
                    <td className="py-3 px-4 text-gray-600 dark:text-gray-400 tabular-nums">
                      {poem.lines.length}
                    </td>

                    {/* Move buttons */}
                    <td className="py-3 px-4">
                      {filter === 'ALL' && (
                        <div className="flex items-center gap-0.5">
                          <button
                            onClick={() => move(realIdx, -1)}
                            disabled={realIdx === 0 || saving}
                            className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 disabled:opacity-30 transition-colors"
                            title="Move up"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
                          </button>
                          <button
                            onClick={() => move(realIdx, 1)}
                            disabled={realIdx === poems.length - 1 || saving}
                            className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 disabled:opacity-30 transition-colors"
                            title="Move down"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                          </button>
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/poem/${poem.id}`}
                          className="text-xs px-3 py-1.5 rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                        >
                          Edit
                        </Link>
                        <button
                          onClick={() => setDeleteId(poem.id)}
                          className="text-xs px-3 py-1.5 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 p-6 max-w-sm w-full">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Delete poem?</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              This action cannot be undone. The poem will be permanently removed from the database.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteId(null)}
                className="flex-1 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg py-2 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteId)}
                disabled={saving}
                className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg py-2 text-sm font-medium transition-colors"
              >
                {saving ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
