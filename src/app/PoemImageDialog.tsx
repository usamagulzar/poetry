'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DESIGNS,
  PALETTES,
  SIZES,
  drawDesignThumb,
  drawPoemImage,
  type Design,
  type Palette,
  type PoemForImage,
} from '@/lib/poemImage';

type Props = {
  poem: PoemForImage;
  fileName: string;
  onClose: () => void;
};

const toUrduDigits = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

// The font that next/font registered for Nastaliq, read from the page itself.
function nastaliqFamily() {
  const probe = document.createElement('span');
  probe.className = 'nastaliq';
  probe.style.position = 'absolute';
  probe.style.visibility = 'hidden';
  document.body.appendChild(probe);
  const family = getComputedStyle(probe).fontFamily;
  probe.remove();
  return family || 'serif';
}

function DesignThumb({ design, palette, active, onClick }: { design: Design; palette: Palette; active: boolean; onClick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawDesignThumb(ref.current, design, palette);
  }, [design, palette]);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="group flex flex-col items-center gap-1"
    >
      <canvas
        ref={ref}
        width={108}
        height={135}
        className={`w-full rounded-lg border transition-all ${
          active
            ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/30'
            : 'border-[var(--border)] group-hover:border-[var(--muted)]'
        }`}
      />
      <span
        className={`nastaliq text-[0.78rem] leading-[2.1] ${active ? 'text-[var(--foreground)]' : 'text-[var(--muted)]'}`}
      >
        {design.name}
      </span>
    </button>
  );
}

export default function PoemImageDialog({ poem, fileName, onClose }: Props) {
  const [palette, setPalette] = useState<Palette>(PALETTES[0]);
  const [design, setDesign] = useState<Design>(DESIGNS[1]);
  const [chosenSize, setChosenSize] = useState<(typeof SIZES)[number] | null>(null);

  // Split the poem into parts using its stanza size (poems without stanza
  // breaks are split into couplets, so they can still be picked from).
  const partSize = poem.stanzaSize > 0 ? poem.stanzaSize : 2;
  const parts = useMemo(() => {
    const out: string[][] = [];
    for (let i = 0; i < poem.lines.length; i += partSize) out.push(poem.lines.slice(i, i + partSize));
    return out;
  }, [poem.lines, partSize]);
  const [mode, setMode] = useState<'all' | 'parts'>('all');
  // 'select' shows the poem itself so parts can be tapped on/off; 'design' is the usual studio.
  const [step, setStep] = useState<'design' | 'select'>('design');
  const selecting = step === 'select';
  const [picked, setPicked] = useState<boolean[]>(() => parts.map(() => true));
  const pickedCount = picked.filter(Boolean).length;

  const shownLines = useMemo(
    () => (mode === 'all' ? poem.lines : parts.filter((_, i) => picked[i]).flat()),
    [mode, poem.lines, parts, picked]
  );
  const drawPoem = useMemo(() => ({ ...poem, lines: shownLines }), [poem, shownLines]);
  const nothingPicked = shownLines.length === 0;

  // Long selections read better on a tall story-sized image, until the reader picks a size.
  const size = chosenSize ?? (shownLines.length > 14 ? SIZES[2] : SIZES[0]);
  const [family, setFamily] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [canShareFiles, setCanShareFiles] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Wait for the Nastaliq font before drawing, or the canvas would use a fallback.
  useEffect(() => {
    const fam = nastaliqFamily();
    document.fonts.load(`40px ${fam}`, 'غزل').finally(() => setFamily(fam));
    try {
      const test = new File([new Blob()], 't.png', { type: 'image/png' });
      setCanShareFiles(!!navigator.canShare?.({ files: [test] }));
    } catch {
      setCanShareFiles(false);
    }
  }, []);

  useEffect(() => {
    if (family && canvasRef.current && !nothingPicked)
      drawPoemImage(canvasRef.current, drawPoem, { palette, design, size, fontFamily: family });
  }, [family, drawPoem, nothingPicked, palette, design, size, step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  // canvas.toBlob() hands the file to a callback (it returns nothing itself).
  const toBlob = () =>
    new Promise<Blob | null>((resolve) => {
      const canvas = canvasRef.current;
      if (!canvas) return resolve(null);
      try {
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    });

  const [message, setMessage] = useState<string | null>(null);
  const tell = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(null), 2500);
  };

  const download = async () => {
    setBusy(true);
    const blob = await toBlob();
    setBusy(false);
    if (!blob) return tell('تصویر نہیں بن سکی، دوبارہ کوشش کریں');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    tell('تصویر محفوظ ہو گئی');
  };

  const share = async () => {
    setBusy(true);
    const blob = await toBlob();
    setBusy(false);
    if (!blob) return tell('تصویر نہیں بن سکی، دوبارہ کوشش کریں');
    try {
      await navigator.share({ files: [new File([blob], `${fileName}.png`, { type: 'image/png' })] });
    } catch (err) {
      // Closing the share sheet is fine; anything else, save the image instead.
      if ((err as DOMException)?.name !== 'AbortError') await download();
    }
  };

  const pickMode = (id: 'all' | 'parts') => {
    setMode(id);
    setStep(id === 'parts' ? 'select' : 'design');
  };
  const setAllPicked = (value: boolean) => setPicked(parts.map(() => value));
  const togglePart = (i: number) => setPicked((prev) => prev.map((v, j) => (j === i ? !v : v)));

  const label = 'nastaliq m-0 mb-1 text-[0.85rem] leading-[2.2] text-[var(--muted)]';

  const closeBtn = (
    <button
      type="button"
      onClick={onClose}
      aria-label="بند کریں"
      className="-me-2 grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--foreground)]/5 hover:text-[var(--foreground)]"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </button>
  );

  const selectView = (
    <>
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-5 py-1.5">
        <h2 className="nastaliq m-0 pt-1 text-[1.15rem] leading-[2.3] text-[var(--foreground)]">حصے منتخب کریں</h2>
        {closeBtn}
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-5 pt-3">
        <div className="grid grid-cols-2 gap-1 rounded-full border border-[var(--border)] p-1">
          {(
            [
              ['all', 'پورا کلام'],
              ['parts', 'منتخب حصے'],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              type="button"
              onClick={() => pickMode(id)}
              aria-pressed={mode === id}
              className={`nastaliq rounded-full px-4 pt-0.5 text-[0.85rem] leading-[2.1] transition-colors ${
                mode === id ? 'bg-[var(--foreground)] text-[var(--background)]' : 'text-[var(--muted)] hover:text-[var(--foreground)]'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="nastaliq text-[0.95rem] leading-[2.1] text-[var(--muted)]">
            {toUrduDigits(pickedCount)} از {toUrduDigits(parts.length)} حصے
          </span>
          {(
            [
              ['سب', true],
              ['صاف', false],
            ] as const
          ).map(([name, value]) => (
            <button
              key={name}
              type="button"
              onClick={() => setAllPicked(value)}
              className="nastaliq rounded-full border border-[var(--border)] px-3 pt-0.5 text-[0.8rem] leading-[2.1] text-[var(--muted)] transition-colors hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <p className="nastaliq m-0 shrink-0 px-5 pt-1 text-[0.8rem] leading-[2.1] text-[var(--muted)]">
        جو حصے تصویر میں چاہیں انہیں چھوئیں؛ مدھم حصے شامل نہیں ہوں گے۔
      </p>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-6">
        <div className="poem-card rounded-[1.5rem] px-4 py-4 sm:px-8">
          <h3 className="nastaliq m-0 mb-3 text-center text-[1.3rem] leading-[1.9] text-[var(--primary)]">{poem.heading}</h3>
          <div className="flex w-full justify-center">
            <table className="poetry-table select-none">
              {parts.map((part, i) => {
                const on = picked[i];
                const last = i === parts.length - 1;
                return (
                  <tbody
                    key={i}
                    role="checkbox"
                    aria-checked={on}
                    tabIndex={0}
                    onClick={() => togglePart(i)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        togglePart(i);
                      }
                    }}
                    className={`stanza cursor-pointer ${on ? '' : 'stanza-off'}`}
                  >
                    {part.map((line, k) => (
                      <tr key={k}>
                        {k === 0 && (
                          <th rowSpan={part.length} className="stanza-box">
                            <span
                              className={`grid h-5 w-5 place-items-center rounded-full border transition-colors ${
                                on ? 'border-[var(--primary)] bg-[var(--primary)] text-white dark:text-[#121212]' : 'border-[var(--muted)]/60'
                              }`}
                            >
                              {on && (
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M20 6 9 17l-5-5" />
                                </svg>
                              )}
                            </span>
                          </th>
                        )}
                        <td
                          style={
                            k === part.length - 1 && !last
                              ? { paddingBottom: poem.stanzaSize > 0 ? '1.5rem' : '0.75rem' }
                              : undefined
                          }
                        >
                          {line}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 gap-2 border-t border-[var(--border)] px-5 py-3">
        <button
          type="button"
          onClick={() => setStep('design')}
          disabled={nothingPicked}
          className="nastaliq flex-1 rounded-full bg-[var(--primary)] pt-0.5 text-[1rem] leading-[2.4] text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:text-[#121212]"
        >
          {nothingPicked ? 'کم از کم ایک حصہ منتخب کریں' : 'آگے بڑھیں'}
        </button>
      </div>
    </>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="تصویر بنائیں"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] border border-[var(--border)] bg-[var(--surface)] shadow-2xl sm:rounded-[1.75rem] ${
          selecting ? 'sm:max-w-2xl' : 'sm:max-w-4xl sm:flex-row'
        }`}
      >
        {selecting ? selectView : (<>
        {/* Preview */}
        <div className="flex min-h-0 shrink-0 items-center justify-center bg-[var(--background)] p-4 sm:flex-1 sm:p-8">
          <canvas
            ref={canvasRef}
            className={`h-auto max-h-[38dvh] w-auto max-w-full rounded-xl shadow-[0_12px_40px_-12px_rgba(0,0,0,0.35)] sm:max-h-[78dvh] ${
              nothingPicked ? 'hidden' : ''
            }`}
          />
          {nothingPicked && (
            <p className="nastaliq m-0 px-6 text-center text-[1rem] leading-[2.2] text-[var(--muted)]">
              کم از کم ایک حصہ منتخب کریں
            </p>
          )}
        </div>

        {/* Options */}
        <div className="flex min-h-0 w-full flex-col sm:w-[22rem]">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-5 py-1.5">
            <h2 className="nastaliq m-0 pt-1 text-[1.15rem] leading-[2.3] text-[var(--foreground)]">تصویر بنائیں</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="بند کریں"
              className="-me-2 grid h-9 w-9 place-items-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--foreground)]/5 hover:text-[var(--foreground)]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <section>
              <p className={label}>کلام</p>
              <div className="grid grid-cols-2 gap-1 rounded-full border border-[var(--border)] p-1">
                {(
                  [
                    ['all', 'پورا کلام'],
                    ['parts', 'منتخب حصے'],
                  ] as const
                ).map(([id, name]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => pickMode(id)}
                    aria-pressed={mode === id}
                    disabled={id === 'parts' && parts.length < 2}
                    className={`nastaliq rounded-full pt-0.5 text-[0.85rem] leading-[2.1] transition-colors disabled:opacity-40 ${
                      mode === id ? 'bg-[var(--foreground)] text-[var(--background)]' : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>

              {mode === 'parts' && (
                <button
                  type="button"
                  onClick={() => setStep('select')}
                  className="mt-3 flex w-full items-center justify-between rounded-xl border border-[var(--border)] px-4 py-0.5 transition-colors hover:border-[var(--primary)]/50"
                >
                  <span className="nastaliq text-[0.95rem] leading-[2.2] text-[var(--foreground)]">
                    {toUrduDigits(pickedCount)} از {toUrduDigits(parts.length)} حصے
                  </span>
                  <span className="nastaliq text-[0.85rem] leading-[2.2] text-[var(--primary)]">تبدیل کریں</span>
                </button>
              )}
            </section>

            <section>
              <p className={label}>رنگ</p>
              <div className="grid grid-cols-5 gap-2.5">
                {PALETTES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    title={p.name}
                    aria-label={p.name}
                    aria-pressed={p.id === palette.id}
                    onClick={() => setPalette(p)}
                    className={`relative aspect-square overflow-hidden rounded-full border transition-all ${
                      p.id === palette.id
                        ? 'scale-105 border-[var(--primary)] ring-2 ring-[var(--primary)]/35 ring-offset-2 ring-offset-[var(--surface)]'
                        : 'border-[var(--border)] hover:scale-105'
                    }`}
                    style={{ background: `linear-gradient(135deg, ${p.bg} 0 55%, ${p.accent} 55% 100%)` }}
                  >
                    <span className="absolute inset-[30%] rounded-full" style={{ background: p.ink, opacity: 0.85 }} />
                  </button>
                ))}
              </div>
            </section>

            <section>
              <p className={label}>ڈیزائن</p>
              <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-3">
                {DESIGNS.map((d) => (
                  <DesignThumb key={d.id} design={d} palette={palette} active={d.id === design.id} onClick={() => setDesign(d)} />
                ))}
              </div>
            </section>

            <section>
              <p className={label}>ناپ</p>
              <div className="grid grid-cols-3 gap-1 rounded-full border border-[var(--border)] p-1">
                {SIZES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setChosenSize(s)}
                    aria-pressed={s.id === size.id}
                    className={`nastaliq rounded-full pt-0.5 text-[0.85rem] leading-[2.1] transition-colors ${
                      s.id === size.id ? 'bg-[var(--foreground)] text-[var(--background)]' : 'text-[var(--muted)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <div className="relative flex shrink-0 gap-2 border-t border-[var(--border)] px-5 py-3">
            {message && (
              <span
                role="status"
                className="nastaliq absolute -top-11 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--foreground)] px-4 pt-0.5 text-[0.85rem] leading-[2.2] text-[var(--background)] shadow-lg"
              >
                {message}
              </span>
            )}
            <button
              type="button"
              onClick={download}
              disabled={!family || busy || nothingPicked}
              className="nastaliq flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--primary)] pt-0.5 text-[1rem] leading-[2.4] text-white transition-opacity hover:opacity-90 disabled:opacity-50 dark:text-[#121212]"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12m-4.5-4.5L12 15l4.5-4.5M5 19h14" />
              </svg>
              ڈاؤن لوڈ کریں
            </button>
            {canShareFiles && (
              <button
                type="button"
                onClick={share}
                disabled={!family || busy || nothingPicked}
                className="nastaliq rounded-full border border-[var(--border)] px-5 pt-0.5 text-[1rem] leading-[2.4] text-[var(--foreground)] transition-colors hover:border-[var(--primary)]/50 disabled:opacity-50"
              >
                شیئر
              </button>
            )}
          </div>
        </div>
        </>)}
      </div>
    </div>
  );
}
