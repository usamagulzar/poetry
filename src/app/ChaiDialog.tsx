'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { qrMatrix } from '../lib/qr';
import { buildRaastPayload, CHAI_AMOUNTS, CHAI_IBAN, normalizeAmount } from '../lib/raast';


/** Teacup with a little steam. */
export function ChaiCup({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path className="chai-steam chai-steam-1" d="M8.5 6.2c-1-1-1-2.2 0-3.2" />
      <path className="chai-steam chai-steam-2" d="M12 6.2c-1-1-1-2.2 0-3.2" />
      <path className="chai-steam chai-steam-3" d="M15.5 6.2c-1-1-1-2.2 0-3.2" />
      <path d="M4.5 9.5h13v4.2a5.3 5.3 0 0 1-5.3 5.3h-2.4a5.3 5.3 0 0 1-5.3-5.3V9.5Z" />
      <path d="M17.5 10.5h1.2a2.4 2.4 0 0 1 0 4.8h-1.6" />
      <path d="M3 21.2h16" />
    </svg>
  );
}

function QrSvg({ matrix, className = '' }: { matrix: boolean[][]; className?: string }) {
  const n = matrix.length;
  const quiet = 3;
  const path = useMemo(() => {
    let d = '';
    matrix.forEach((row, r) => {
      let c = 0;
      while (c < n) {
        if (!row[c]) {
          c++;
          continue;
        }
        let end = c;
        while (end < n && row[end]) end++;
        d += `M${c + quiet} ${r + quiet}h${end - c}v1h-${end - c}z`;
        c = end;
      }
    });
    return d;
  }, [matrix, n]);
  return (
    <svg
      viewBox={`0 0 ${n + quiet * 2} ${n + quiet * 2}`}
      shapeRendering="crispEdges"
      className={className}
      role="img"
      aria-label="ادائیگی کا کیو آر کوڈ"
    >
      <rect width="100%" height="100%" fill="#fff" />
      <path d={path} fill="#241812" />
    </svg>
  );
}

function qrToPng(matrix: boolean[][]): Promise<Blob | null> {
  const n = matrix.length;
  const quiet = 4;
  const scale = Math.max(8, Math.ceil(800 / (n + quiet * 2)));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = (n + quiet * 2) * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#241812';
  matrix.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (dark) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
    })
  );
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

export default function ChaiDialog({ onClose }: { onClose: () => void }) {
  const [choice, setChoice] = useState<number | 'custom'>(0); // index into CHAI_AMOUNTS
  const [custom, setCustom] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const customAmount = normalizeAmount(custom);
  const amount = choice === 'custom' ? customAmount : String(CHAI_AMOUNTS[choice]);

  const matrix = useMemo(() => qrMatrix(buildRaastPayload(amount ?? '')), [amount]);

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
      if (timer.current) clearTimeout(timer.current);
    };
  }, [onClose]);

  const tell = (text: string) => {
    setMessage(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 1800);
  };

  const copyIban = async () => {
    try {
      await navigator.clipboard.writeText(CHAI_IBAN);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = CHAI_IBAN;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    tell('آئی بین کاپی ہو گیا');
  };

  const saveQr = async () => {
    const blob = await qrToPng(matrix);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ekcupchai-qr${amount ? `-Rs${amount}` : ''}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    tell('کیو آر محفوظ ہو گیا');
  };

  const actionClass =
    'nastaliq flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] px-3 pt-0.5 text-[0.9rem] leading-[2.4] text-[var(--foreground)] transition-colors hover:border-[var(--primary)]/50 hover:text-[var(--primary)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="ایک کپ چائے"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] border border-[var(--border)] bg-[var(--surface)] shadow-2xl relative sm:max-w-sm sm:rounded-[1.75rem]"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-5 py-1.5">
          <div className="flex items-center gap-2.5 text-[var(--primary)]">
            <ChaiCup size={22} />
            <h2 className="nastaliq m-0 pt-1 text-[1.2rem] leading-[2.3] text-[var(--foreground)]">ایک کپ چائے</h2>
          </div>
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

        <div className="min-h-0 flex-1 overflow-hidden px-5 pb-4 pt-2">
          <p className="nastaliq m-0 text-center text-[0.95rem] leading-[2.3] text-[var(--muted)] [@media(max-height:640px)]:hidden">
            اگر یہاں کا کلام اچھا لگا ہو تو ایک کپ چائے سے شکریہ کہہ دیجیے۔
          </p>

          <div className="mt-3 flex items-center justify-center gap-2">
            {CHAI_AMOUNTS.map((value, i) => {
              const on = choice === i;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setChoice(i);
                    setCustom('');
                  }}
                  aria-pressed={on}
                  className={`rounded-full border px-4 py-1.5 text-[1rem] font-semibold leading-tight transition-colors ${
                    on
                      ? 'border-[var(--primary)] bg-[var(--primary)] text-white dark:text-[#121212]'
                      : 'border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)]/50'
                  }`}
                >
                  {value}
                </button>
              );
            })}
            <label
              className={`flex w-24 items-center rounded-full border px-3 transition-colors ${
                choice === 'custom' ? 'border-[var(--primary)]' : 'border-[var(--border)]'
              }`}
            >
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={custom}
                placeholder="+"
                onFocus={() => custom && setChoice('custom')}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d.,]/g, '');
                  setCustom(v);
                  setChoice(v ? 'custom' : 0);
                }}
                className="w-0 min-w-0 flex-1 bg-transparent py-1.5 text-center text-[1rem] font-semibold leading-tight text-[var(--foreground)] outline-none placeholder:text-[var(--muted)]/70"
                aria-label="اپنی مرضی کی رقم (روپے)"
              />
            </label>
          </div>
          <p className="nastaliq m-0 mt-1 text-center text-[0.8rem] leading-[2.2] text-[var(--muted)]">
            {choice === 'custom' && !customAmount ? 'درست رقم لکھیں' : 'رقم روپوں میں'}
          </p>

          <div className="mt-2 flex justify-center">
            <QrSvg matrix={matrix} className="h-[min(13rem,27dvh)] w-[min(13rem,27dvh)] rounded-xl border border-[var(--border)] bg-white" />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/raast-logo.png" alt="راست" className="mx-auto mt-2.5 h-8 w-auto select-none" draggable={false} />
          <p className="nastaliq m-0 mt-1 text-center text-[0.85rem] leading-[2.3] text-[var(--primary)]">
            اپنی بینکنگ ایپ سے سکین کریں
          </p>
          <p className="m-0 break-all text-center text-[0.65rem] [@media(max-height:560px)]:hidden tracking-wide text-[var(--muted)]" dir="ltr">
            {CHAI_IBAN}
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={copyIban} className={actionClass}>
              آئی بین کاپی
            </button>
            <button type="button" onClick={saveQr} className={actionClass}>
              کیو آر محفوظ کریں
            </button>
          </div>
        </div>

        {message && (
          <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2">
            <span className="nastaliq whitespace-nowrap rounded-full bg-[var(--foreground)] px-4 text-[0.85rem] leading-[2.2] text-[var(--background)] shadow-lg">
              {message}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
