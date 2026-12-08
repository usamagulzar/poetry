'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { Poem, PoemType } from '@/lib/types';
import { POEM_TYPES, URDU_TYPE_LABELS } from '@/lib/types';
import { slugify, slugToWords } from '@/lib/slug';

interface Props {
  /** Pass existing poem to pre-populate (edit mode). Omit for new poem. */
  poem?: Poem;
}

// ── Inline mini preview of the poetry card ───────────────────────────────────
function PoetryPreview({ title, type, stanzaSize, lines }: {
  title: string; type: PoemType; stanzaSize: number; lines: string[];
}) {
  const sz = stanzaSize > 0 ? stanzaSize : 0;

  return (
    <div className="rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 shadow-sm select-none">
      {/* Header — matches main site */}
      <div className="bg-blue-500 text-white py-2 px-4 text-center">
        <p
          dir="rtl"
          style={{ fontFamily: 'var(--font-mehr-nastaliq), serif', fontSize: '1.1rem', margin: 0, lineHeight: 1.6 }}
        >
          {title || 'عنوان'}
        </p>
      </div>

      {/* Lines */}
      <div className="p-4 bg-white dark:bg-gray-900 max-h-64 overflow-y-auto">
        {lines.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-4">No lines yet</p>
        ) : (
          <table style={{ margin: '0 auto', borderCollapse: 'collapse' }}>
            <tbody>
              {lines.map((line, i) => {
                const gap = sz > 0 && (i + 1) % sz === 0 && i !== lines.length - 1;
                return (
                  <tr key={i}>
                    <td
                      dir="rtl"
                      style={{
                        fontFamily: 'var(--font-mehr-nastaliq), serif',
                        fontSize: '1.1rem',
                        lineHeight: 1.8,
                        paddingBottom: gap ? '1rem' : '0',
                        textAlign: 'center',
                      }}
                    >
                      {line || '\u200b'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer */}
      <div className="bg-gray-100 dark:bg-gray-800/60 border-t border-gray-200 dark:border-gray-700 py-1.5 px-4 text-center">
        <span
          dir="rtl"
          style={{ fontFamily: 'var(--font-mehr-nastaliq), serif', fontSize: '0.8rem', color: '#6b7280' }}
        >
          {URDU_TYPE_LABELS[type]} · اسامہ گلزار
        </span>
      </div>
    </div>
  );
}

// ── Main form ─────────────────────────────────────────────────────────────────
export default function PoemForm({ poem }: Props) {
  const isEdit = !!poem;
  const router = useRouter();

  const [title, setTitle]           = useState(poem?.title ?? '');
  const [roman, setRoman]           = useState(slugToWords(poem?.slug));
  const [type, setType]             = useState<PoemType>(poem?.type ?? 'GHAZAL');
  const [stanzaSize, setStanzaSize] = useState(poem?.stanzaSize ?? 2);
  const [lines, setLines]           = useState<string[]>(poem?.lines ?? ['', '']);
  const [date, setDate]             = useState(poem?.date ?? '');
  const [saving, setSaving]         = useState(false);
  const [error, setError]           = useState('');

  // ── Lines management ────────────────────────────────────────────────────────
  const setLine = (idx: number, val: string) => {
    setLines((prev) => { const a = [...prev]; a[idx] = val; return a; });
  };

  const addLine = (afterIdx: number) => {
    setLines((prev) => {
      const a = [...prev];
      a.splice(afterIdx + 1, 0, '');
      return a;
    });
  };

  const removeLine = (idx: number) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveLine = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= lines.length) return;
    setLines((prev) => {
      const a = [...prev];
      [a[idx], a[target]] = [a[target], a[idx]];
      return a;
    });
  };

  // Paste handler: split pasted text into lines automatically
  const handlePaste = useCallback((idx: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    const pasted = text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (pasted.length <= 1) return; // let default paste handle single lines
    e.preventDefault();
    setLines((prev) => {
      const a = [...prev];
      a.splice(idx, 1, ...pasted);
      return a;
    });
  }, []);

  // ── Submit ──────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanLines = lines.map((l) => l.trim()).filter(Boolean);
    if (!title.trim()) { setError('Title is required'); return; }
    if (!slugify(roman)) { setError('Write the first line in Roman Urdu — it becomes the poem\'s link'); return; }
    if (cleanLines.length === 0) { setError('At least one line is required'); return; }

    setSaving(true);
    try {
      const payload = { title: title.trim(), roman: roman.trim(), type, stanzaSize, lines: cleanLines, date: date || null };

      const res = isEdit
        ? await fetch(`/api/admin/poems/${poem!.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await fetch('/api/admin/poems', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const data = await res.json() as { error: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }

      router.push('/admin');
      router.refresh();
    } catch (err) {
      setError(String(err));
      setSaving(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="flex gap-8 items-start flex-wrap lg:flex-nowrap">
      {/* ── Form column ─────────────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="flex-1 min-w-0">
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm divide-y divide-gray-100 dark:divide-gray-800">
          {/* Title */}
          <div className="p-5">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Title <span className="text-gray-400 font-normal">(عنوان)</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              dir="rtl"
              placeholder="عنوان درج کریں"
              style={{ fontFamily: 'var(--font-mehr-nastaliq), serif', fontSize: '1.2rem' }}
              className="w-full border border-gray-300 dark:border-gray-700 rounded-lg px-4 py-2.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed"
            />
          </div>

          {/* First line in Roman Urdu → link */}
          <div className="p-5">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              First line in Roman Urdu <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-gray-400 mb-2">
              Write the poem&apos;s first line in simple Roman Urdu. It becomes the poem&apos;s link.
            </p>
            {lines[0]?.trim() && (
              <p
                dir="rtl"
                className="text-gray-500 dark:text-gray-400 mb-2"
                style={{ fontFamily: 'var(--font-mehr-nastaliq), serif', fontSize: '1rem', lineHeight: 2 }}
              >
                {lines[0]}
              </p>
            )}
            <input
              type="text"
              value={roman}
              onChange={(e) => setRoman(e.target.value)}
              dir="ltr"
              placeholder="e.g. jo tum se bichhre to yaad e maazi"
              autoComplete="off"
              spellCheck={false}
              className="w-full border border-gray-300 dark:border-gray-700 rounded-lg px-4 py-2.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs mt-2 font-mono break-all">
              {slugify(roman) ? (
                <span className="text-gray-500 dark:text-gray-400">
                  poetry.usamagulzar.com/<span className="text-blue-600 dark:text-blue-400">{slugify(roman)}</span>
                </span>
              ) : (
                <span className="text-amber-600">No link yet</span>
              )}
            </p>
          </div>

          {/* Type + Stanza Size */}
          <div className="p-5 grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as PoemType)}
                className="w-full border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {POEM_TYPES.map((t) => (
                  <option key={t} value={t}>{t} ({URDU_TYPE_LABELS[t]})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Stanza Size
                <span className="text-xs text-gray-400 font-normal ml-1">(lines per stanza)</span>
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={stanzaSize}
                onChange={(e) => setStanzaSize(Number(e.target.value))}
                className="w-full border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-400 mt-1">0 = no stanza gaps (use for Nazm)</p>
            </div>
          </div>

          {/* Date (optional) */}
          <div className="p-5">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Date <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              placeholder="e.g. 2024-03"
              className="w-full border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Lines editor */}
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Lines <span className="text-gray-400 font-normal">({lines.length})</span>
              </label>
              <p className="text-xs text-gray-400">Tip: paste multiple lines at once</p>
            </div>

            <div className="flex flex-col gap-1.5">
              {lines.map((line, idx) => {
                const isStanzaEnd = stanzaSize > 0 && (idx + 1) % stanzaSize === 0 && idx !== lines.length - 1;
                return (
                  <div key={idx}>
                    <div className="flex items-center gap-2 group">
                      {/* Line number */}
                      <span className="text-xs text-gray-400 w-6 text-right shrink-0 tabular-nums select-none">
                        {idx + 1}
                      </span>

                      {/* Text input */}
                      <input
                        type="text"
                        value={line}
                        onChange={(e) => setLine(idx, e.target.value)}
                        onPaste={(e) => handlePaste(idx, e)}
                        dir="rtl"
                        style={{ fontFamily: 'var(--font-mehr-nastaliq), serif', fontSize: '1.05rem' }}
                        placeholder={`Line ${idx + 1}`}
                        className="flex-1 min-w-0 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 bg-gray-50 dark:bg-gray-800/50 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-gray-800 leading-relaxed transition"
                      />

                      {/* Move + delete buttons (visible on hover) */}
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                        <button type="button" onClick={() => moveLine(idx, -1)} disabled={idx === 0}
                          className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 disabled:opacity-30 transition-colors" title="Move up">
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
                        </button>
                        <button type="button" onClick={() => moveLine(idx, 1)} disabled={idx === lines.length - 1}
                          className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 disabled:opacity-30 transition-colors" title="Move down">
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                        </button>
                        <button type="button" onClick={() => addLine(idx)}
                          className="p-1 rounded text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors" title="Insert line below">
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        </button>
                        <button type="button" onClick={() => removeLine(idx)} disabled={lines.length <= 1}
                          className="p-1 rounded text-gray-400 hover:text-red-500 disabled:opacity-30 transition-colors" title="Delete line">
                          <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                      </div>
                    </div>

                    {/* Stanza divider */}
                    {isStanzaEnd && (
                      <div className="flex items-center gap-2 my-1.5 ml-8">
                        <div className="flex-1 border-t border-dashed border-blue-200 dark:border-blue-900" />
                        <span className="text-xs text-blue-400">stanza break</span>
                        <div className="flex-1 border-t border-dashed border-blue-200 dark:border-blue-900" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Add line button */}
            <button
              type="button"
              onClick={() => addLine(lines.length - 1)}
              className="mt-3 flex items-center gap-1.5 text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Add line
            </button>
          </div>

          {/* Error + submit */}
          <div className="p-5 flex items-center justify-between gap-4">
            <div className="flex-1">
              {error && (
                <p className="text-red-500 text-sm flex items-center gap-1.5">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  {error}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => router.push('/admin')}
                className="text-sm px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="text-sm px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium transition-colors"
              >
                {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Poem'}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* ── Live preview column ──────────────────────────────────────────────── */}
      <div className="w-full lg:w-80 shrink-0">
        <div className="sticky top-24">
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            Live Preview
          </p>
          <PoetryPreview
            title={title}
            type={type}
            stanzaSize={stanzaSize}
            lines={lines.filter(Boolean)}
          />
          <p className="text-xs text-gray-400 mt-3 text-center">
            {lines.filter(Boolean).length} lines · stanza size {stanzaSize > 0 ? stanzaSize : 'none'}
          </p>
        </div>
      </div>
    </div>
  );
}
