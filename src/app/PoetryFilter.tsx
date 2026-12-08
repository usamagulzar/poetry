'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import PoemImageDialog from './PoemImageDialog';
import ChaiDialog, { ChaiCup } from './ChaiDialog';

type Poetry = {
  id: string;
  slug?: string | null;
  title: string;
  type: string;
  stanzaSize?: number;
  date?: string | null;
  lines: string[];
};

type Props = {
  data: Poetry[];
  tags: string[];
  /** Poem to open first (from its own link, e.g. /jo-tum-se-bichhre). */
  initialId?: string;
};

const POET = 'اسامہ گلزار';

// useLayoutEffect warns during server rendering; fall back to useEffect there.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const toUrduDigits = (n: number) =>
  String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

// Make search forgiving: ignore diacritics (zer/zabar/pesh...), and fold
// Arabic/Urdu letter variants that look alike on different keyboards.
const normalizeUrdu = (text: string) =>
  text
    .replace(/[ـً-ٰٟ]/g, '')
    .replace(/[يىئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[هۃ]/g, 'ہ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

// A poem's link: its Roman Urdu slug, or its id until one is set.
const linkOf = (poetry: Poetry) => poetry.slug || poetry.id;

const stanzaSizeOf = (poetry: Poetry) => poetry.stanzaSize ?? (poetry.type === 'NAZM' ? 0 : 2);

const TAG_PLURAL: Record<string, string> = { GHAZAL: 'غزلیات', NAZM: 'نظمیں', QITA: 'قطعات' };
const TAG_SINGULAR: Record<string, string> = { GHAZAL: 'غزل', NAZM: 'نظم', QITA: 'قطعہ' };
const pluralName = (tag: string) => TAG_PLURAL[tag] ?? tag;
// Ghazals have no title of their own, so the card simply says غزل.
const headingOf = (poetry: Poetry) => (poetry.type === 'GHAZAL' ? 'غزل' : poetry.title);
const singularName = (tag: string) => TAG_SINGULAR[tag] ?? tag;

/* ───────────────────────── Icons ───────────────────────── */

type IconProps = { size?: number; className?: string; strokeWidth?: number };
const Svg = ({ size = 18, className, strokeWidth = 1.8, children }: IconProps & { children: React.ReactNode }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {children}
  </svg>
);
const SearchIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Svg>
);
const CloseIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Svg>
);
const CopyIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="9" width="12" height="12" rx="2.5" />
    <path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
  </Svg>
);
const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 6 9 17l-5-5" />
  </Svg>
);
const ShareIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" />
    <path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" />
  </Svg>
);
const ImageIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <circle cx="9" cy="9" r="1.75" />
    <path d="m21 15-4.5-4.5L6 21" />
  </Svg>
);
const ChevronIcon = ({ dir, ...p }: IconProps & { dir: 'left' | 'right' }) => (
  <Svg {...p}>
    <path d={dir === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
  </Svg>
);

/* Small ornament: line · diamond · line */
const Ornament = ({ className = '' }: { className?: string }) => (
  <div className={`flex items-center gap-2.5 ${className}`} aria-hidden="true">
    <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[var(--border)]" />
    <span className="h-1.5 w-1.5 rotate-45 bg-[var(--primary)] opacity-80" />
    <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[var(--border)]" />
  </div>
);

/* ───────────────────────── Poem card ───────────────────────── */

const PoemCard = React.memo(function PoemCard({
  poetry,
  copied,
  onCopy,
  onShare,
  onImage,
}: {
  poetry: Poetry;
  copied: boolean;
  onCopy: (poetry: Poetry) => void;
  onShare: (poetry: Poetry) => void;
  onImage: (poetry: Poetry) => void;
}) {
  const stanzaSize = stanzaSizeOf(poetry);

  return (
    <article className="poem-card relative flex max-h-full w-full flex-col overflow-hidden rounded-[1.75rem]">
      {poetry.type !== 'GHAZAL' && (
        <span className="nastaliq absolute end-0 top-0 rounded-es-2xl bg-[var(--primary)]/10 px-4 pt-1 text-[0.8rem] leading-[2.1] text-[var(--primary)]">
          {singularName(poetry.type)}
        </span>
      )}
      <header className="shrink-0 px-14 pt-3 sm:pt-4">
        <h2
          className={`nastaliq m-0 text-center leading-[1.9] ${
            poetry.type === 'GHAZAL'
              ? 'text-[1.35rem] text-[var(--primary)] sm:text-[1.55rem]'
              : 'text-[1.3rem] text-[var(--foreground)] sm:text-[1.5rem]'
          }`}
        >
          {headingOf(poetry)}
        </h2>
        <Ornament className="mx-auto w-40" />
      </header>

      <div data-poetry-scroll className="poem-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 py-4 sm:px-10">
        <div className="flex min-h-full w-full flex-col items-center justify-center">
          <table className="poetry-table">
            <tbody>
              {poetry.lines.map((line, index) => {
                const hasStanzaGap =
                  stanzaSize > 0 && (index + 1) % stanzaSize === 0 && index !== poetry.lines.length - 1;
                return (
                  <tr key={index}>
                    <td style={hasStanzaGap ? { paddingBottom: '1.5rem' } : undefined}>{line}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <footer className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center border-t border-[var(--border)] px-3 py-1 sm:px-4">
        <span />
        <span className="nastaliq pt-1 text-center !text-[0.9rem] leading-[2.2] text-[var(--muted)]">{POET}</span>
        <div className="flex items-center justify-self-end">
          {[
            { label: 'تصویر بنائیں', onClick: () => onImage(poetry), icon: <ImageIcon size={17} />, active: false },
            { label: 'شیئر کریں', onClick: () => onShare(poetry), icon: <ShareIcon size={17} />, active: false },
            {
              label: copied ? 'نقل ہو گئی' : 'نقل کریں',
              onClick: () => onCopy(poetry),
              icon: copied ? <CheckIcon size={17} strokeWidth={2.2} /> : <CopyIcon size={17} />,
              active: copied,
            },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              onClick={b.onClick}
              title={b.label}
              aria-label={b.label}
              className={`grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-[var(--primary)]/10 hover:text-[var(--primary)] ${
                b.active ? 'text-[var(--primary)]' : 'text-[var(--muted)]'
              }`}
            >
              {b.icon}
            </button>
          ))}
        </div>
      </footer>
    </article>
  );
});

/* ───────────────────────── Main ───────────────────────── */

export default function PoetryFilter({ data, tags, initialId }: Props) {
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(initialId ?? null);
  const [query, setQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [flash, setFlash] = useState<{ id: string; text: string } | null>(null);
  const [imagePoem, setImagePoem] = useState<Poetry | null>(null);
  const [chaiOpen, setChaiOpen] = useState(false);
  const closeChai = useCallback(() => setChaiOpen(false), []);
  const imageData = useMemo(
    () =>
      imagePoem && {
        poem: { heading: headingOf(imagePoem), lines: imagePoem.lines, stanzaSize: stanzaSizeOf(imagePoem), poet: POET },
        fileName: `${headingOf(imagePoem)} - ${POET}`,
      },
    [imagePoem]
  );

  const trackRef = useRef<HTMLDivElement>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ── Filtering ── */
  const searchIndex = useMemo(
    () => new Map(data.map((item) => [item.id, normalizeUrdu(`${item.title} ${item.lines.join(' ')}`)])),
    [data]
  );
  const normalizedQuery = normalizeUrdu(query);
  const matchesQuery = (item: Poetry, q: string = normalizedQuery) =>
    !q || (searchIndex.get(item.id) ?? '').includes(q);

  const filteredData = data.filter((item) => (!selectedTag || item.type === selectedTag) && matchesQuery(item));
  const countFor = (tag: string | null) =>
    data.filter((item) => (!tag || item.type === tag) && matchesQuery(item)).length;

  const currentIndex = Math.max(0, filteredData.findIndex((item) => item.id === activeId));
  const currentPoem: Poetry | undefined = filteredData[currentIndex];
  const listKey = filteredData.map((item) => item.id).join('|');

  // When the category or search changes, stay on the poem being read if it is
  // still in the list; otherwise start from the first poem of the new list.
  const applyFilter = (tag: string | null, q: string) => {
    const nq = normalizeUrdu(q);
    const next = data.filter((item) => (!tag || item.type === tag) && matchesQuery(item, nq));
    const keep = next.find((item) => item.id === currentPoem?.id) ?? next[0];
    setActiveId(keep?.id ?? null);
    setSelectedTag(tag);
    setQuery(q);
  };
  const selectTag = (tag: string | null) => applyFilter(tag, query);
  const onSearch = (q: string) => applyFilter(selectedTag, q);

  /* ── Slider ── */
  const slideEls = () =>
    Array.from(trackRef.current?.querySelectorAll<HTMLElement>('[data-slide]') ?? []);

  // Slides glide with our own spring animation rather than the browser's
  // smooth scrolling (some systems turn it off, and then poems jump). The
  // spring keeps its speed when the target changes, so pressing an arrow
  // key again and again flows on smoothly instead of restarting each time.
  const anim = useRef<{ frame: number; target: number; v: number; last: number; t0: number } | null>(null);

  const stopAnim = useCallback(() => {
    if (!anim.current) return;
    cancelAnimationFrame(anim.current.frame);
    anim.current = null;
    if (trackRef.current) trackRef.current.style.scrollSnapType = '';
  }, []);

  // Distance from the middle of the track to the middle of a slide, from
  // layout numbers only (unaffected by the slides' own scaling).
  const offsetTo = (track: HTMLElement, slide: HTMLElement) =>
    slide.offsetLeft + slide.offsetWidth / 2 - (track.scrollLeft + track.clientWidth / 2);

  const goTo = useCallback(
    (index: number, behavior: 'smooth' | 'auto' = 'smooth') => {
      const track = trackRef.current;
      const slides = track?.querySelectorAll<HTMLElement>('[data-slide]');
      const slide = slides?.[index];
      if (!track || !slides || !slide) return;

      if (behavior === 'auto') {
        stopAnim();
        track.style.scrollSnapType = '';
        track.scrollLeft += offsetTo(track, slide);
        return;
      }
      // Already gliding: just aim at the new card, keeping the current speed.
      if (anim.current) {
        anim.current.target = index;
        return;
      }
      if (Math.abs(offsetTo(track, slide)) < 1) return;

      track.style.scrollSnapType = 'none';
      const OMEGA = 12; // critically damped spring: no overshoot
      const state = { frame: 0, target: index, v: 0, last: performance.now(), t0: performance.now() };
      anim.current = state;

      const tick = (now: number) => {
        if (anim.current !== state) return;
        const target = track.querySelectorAll<HTMLElement>('[data-slide]')[state.target];
        if (!target) return stopAnim();
        let dt = Math.min(0.05, (now - state.last) / 1000);
        state.last = now;
        let delta = offsetTo(track, target);
        while (dt > 0) {
          const h = Math.min(dt, 0.004);
          delta -= state.v * h;
          state.v += (OMEGA * OMEGA * delta - 2 * OMEGA * state.v) * h;
          dt -= h;
        }
        const move = offsetTo(track, target) - delta;
        track.scrollLeft += move;
        const left = offsetTo(track, target);
        if ((Math.abs(left) < 0.6 && Math.abs(state.v) < 30) || now - state.t0 > 3000) {
          track.scrollLeft += left;
          anim.current = null;
          track.style.scrollSnapType = '';
          return;
        }
        state.frame = requestAnimationFrame(tick);
      };
      state.frame = requestAnimationFrame(tick);
    },
    [stopAnim]
  );

  // Cards ease between "far" and "centred" in step with the scroll position:
  // as one rises into the middle the other sinks away, and halfway through
  // both sit at the same height.
  const updateSlides = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    // Only layout numbers are read (no getBoundingClientRect), so nothing
    // here forces the browser to recalculate while cards are moving.
    const mid = track.scrollLeft + track.clientWidth / 2;
    const els = track.children;
    for (let i = 0; i < els.length; i++) {
      const el = els[i] as HTMLElement;
      const pitch = el.offsetWidth + 16;
      const x = Math.min(1, Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid) / pitch);
      const e = x * x * (3 - 2 * x);
      const key = e.toFixed(3);
      if (el.dataset.p === key) continue;
      el.dataset.p = key;
      // Set on the card itself (not through an inherited CSS variable, which
      // would make the browser re-style every line of every poem per frame).
      el.style.transform = `translate3d(0, ${(e * 14).toFixed(2)}px, 0) scale(${(1 - e * 0.1).toFixed(4)})`;
      el.style.opacity = (1 - e * 0.6).toFixed(3);
    }
  }, []);

  // Keep the active poem centred whenever the visible list changes.
  useIsoLayoutEffect(() => {
    goTo(currentIndex, 'auto');
    updateSlides();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey]);

  // Follow the scroll position to know which poem is in the middle.
  const listRef = useRef(filteredData);
  useEffect(() => {
    listRef.current = filteredData;
  });
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        updateSlides();
        const mid = track.scrollLeft + track.clientWidth / 2;
        let best = -1;
        let bestDist = Infinity;
        for (let i = 0; i < track.children.length; i++) {
          const el = track.children[i] as HTMLElement;
          const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
          if (d < bestDist) {
            bestDist = d;
            best = i;
          }
        }
        const item = listRef.current[best];
        if (item) setActiveId((prev) => (prev === item.id ? prev : item.id));
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    // The reader takes over: stop any running glide.
    const interrupt = () => stopAnim();
    track.addEventListener('wheel', interrupt, { passive: true });
    track.addEventListener('touchstart', interrupt, { passive: true });
    return () => {
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('wheel', interrupt);
      track.removeEventListener('touchstart', interrupt);
      cancelAnimationFrame(frame);
    };
  }, [stopAnim, updateSlides]);

  // Mouse: drag sideways to change poem, drag up/down to scroll the poem.
  // (Touch uses the browser's native scrolling, which already does both.)
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    index: number;
    box: HTMLElement | null;
    axis: 'x' | 'y' | null;
  } | null>(null);
  const dragged = useRef(false);

  const onPointerDown = (e: React.PointerEvent) => {
    dragged.current = false;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    const track = trackRef.current;
    if (!track) return;
    const box = (e.target as HTMLElement).closest<HTMLElement>('[data-poetry-scroll]');
    stopAnim();
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      left: track.scrollLeft,
      top: box?.scrollTop ?? 0,
      index: currentIndex,
      box,
      axis: null,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const track = trackRef.current;
    if (!d || !track) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.axis) {
      if (Math.hypot(dx, dy) < 6) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      dragged.current = true;
      track.setPointerCapture(e.pointerId);
      if (d.axis === 'x') track.style.scrollSnapType = 'none';
    }
    if (d.axis === 'x') track.scrollLeft = d.left - dx;
    else if (d.box) d.box.scrollTop = d.top - dy * 1.5;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    const track = trackRef.current;
    if (!d || !track) return;
    if (track.hasPointerCapture(e.pointerId)) track.releasePointerCapture(e.pointerId);
    if (d.axis !== 'x') return;
    const dx = e.clientX - d.x;
    // RTL: the next poem sits to the left, so dragging right brings it in.
    const step = Math.abs(dx) > 50 ? (dx > 0 ? 1 : -1) : 0;
    goTo(Math.min(filteredData.length - 1, Math.max(0, d.index + step)));
  };

  // A drag should not count as a click on the card.
  const onClickCapture = (e: React.MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.stopPropagation();
    e.preventDefault();
  };

  /* ── Keyboard ── */
  const indexRef = useRef(currentIndex);
  const lengthRef = useRef(filteredData.length);
  useEffect(() => {
    indexRef.current = currentIndex;
    lengthRef.current = filteredData.length;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        // RTL: left = next, right = previous.
        e.preventDefault();
        const from = anim.current?.target ?? indexRef.current;
        const next = from + (e.key === 'ArrowLeft' ? 1 : -1);
        if (next >= 0 && next < lengthRef.current) goTo(next);
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const slide = slideEls()[indexRef.current];
        const box = slide?.querySelector<HTMLElement>('[data-poetry-scroll]');
        if (!box) return;
        e.preventDefault();
        const step = Math.max(80, box.clientHeight * 0.35);
        box.scrollBy({ top: e.key === 'ArrowDown' ? step : -step, behavior: e.repeat ? 'auto' : 'smooth' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goTo]);

  /* ── Links: each poem has its own address (/jo-tum-se-bichhre…) ── */
  // Old-style links (/#ghazal-1) still open the right poem.
  const centerOnLoad = useRef<string | null>(null);
  useEffect(() => {
    const hash = decodeURIComponent(window.location.hash.slice(1));
    const match = hash && data.find((item) => item.id === hash || item.slug === hash);
    if (match) {
      centerOnLoad.current = match.id;
      setActiveId(match.id);
    }
  }, [data]);

  useEffect(() => {
    if (centerOnLoad.current && currentPoem?.id === centerOnLoad.current) {
      centerOnLoad.current = null;
      goTo(currentIndex, 'auto');
    }
    // Only write the address once the reader has moved off the first poem.
    if (activeId && currentPoem) {
      const path = `/${encodeURIComponent(linkOf(currentPoem))}`;
      if (window.location.pathname !== path || window.location.hash) {
        window.history.replaceState(window.history.state, '', path);
      }
    }
  }, [activeId, currentPoem, currentIndex, goTo]);

  /* ── Copy & share ── */
  const showFlash = (id: string, text: string) => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
    setFlash({ id, text });
    flashTimer.current = setTimeout(() => setFlash(null), 2000);
  };

  const handleCopy = (poetry: Poetry) => {
    const stanzaSize = stanzaSizeOf(poetry);
    let formattedLines = '';
    poetry.lines.forEach((line, index) => {
      formattedLines += line;
      if (index !== poetry.lines.length - 1) {
        formattedLines += '\n';
        if (stanzaSize > 0 && (index + 1) % stanzaSize === 0) formattedLines += '\n';
      }
    });
    navigator.clipboard.writeText(`${headingOf(poetry)}\n\n${formattedLines}\n\n${POET}`);
    showFlash(poetry.id, 'نقل ہو گئی');
  };

  const handleShare = async (poetry: Poetry) => {
    const url = `${window.location.origin}/${encodeURIComponent(linkOf(poetry))}`;
    // Phones and tablets get the system share sheet; on a computer the link
    // is copied, with a message so it is clear that it worked.
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (isTouch && navigator.share) {
      try {
        await navigator.share({ title: `${headingOf(poetry)} — ${POET}`, url });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showFlash(poetry.id, 'ربط نقل ہو گیا');
    } catch {
      window.prompt('ربط نقل کریں', url);
    }
  };

  /* ── Progress sections: runs of the same category ── */
  const segments: { key: string; type: string; start: number; items: { id: string; title: string }[] }[] = [];
  filteredData.forEach((item, index) => {
    const last = segments[segments.length - 1];
    const entry = { id: item.id, title: item.type === 'GHAZAL' ? item.lines[0] ?? item.title : item.title };
    if (last && last.type === item.type) last.items.push(entry);
    else segments.push({ key: `${item.type}-${index}`, type: item.type, start: index, items: [entry] });
  });

  const categories = [
    { key: null as string | null, label: 'تمام' },
    ...tags.map((tag) => ({ key: tag as string | null, label: pluralName(tag) })),
  ];

  /* ── Pieces ── */
  const renderSearch = (autoFocus = false) => (
    <div className="relative flex items-center">
      <SearchIcon size={16} className="pointer-events-none absolute start-3.5 text-[var(--muted)]" />
      <input
        type="search"
        value={query}
        onChange={(e) => onSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onSearch('');
            e.currentTarget.blur();
          } else if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
        placeholder="کوئی مصرع یا لفظ تلاش کریں"
        aria-label="تلاش کریں"
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        className="nastaliq h-11 w-full appearance-none rounded-full border border-[var(--border)] bg-[var(--surface)] ps-10 pe-10 !text-[0.95rem] leading-[2] text-[var(--foreground)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--muted)] placeholder:opacity-70 focus:border-[var(--primary)]/60 focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_12%,transparent)] [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <button
          type="button"
          onClick={() => onSearch('')}
          aria-label="صاف کریں"
          className="absolute end-2 grid h-7 w-7 place-items-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--foreground)]/5 hover:text-[var(--foreground)]"
        >
          <CloseIcon size={14} strokeWidth={2.2} />
        </button>
      )}
    </div>
  );

  // Stable handlers, so the cards (memoised) don't re-render whenever the
  // centred poem changes while sliding.
  const handlersRef = useRef({ copy: handleCopy, share: handleShare });
  handlersRef.current = { copy: handleCopy, share: handleShare };
  const onCopyStable = useCallback((p: Poetry) => handlersRef.current.copy(p), []);
  const onShareStable = useCallback((p: Poetry) => handlersRef.current.share(p), []);

  const canPrev = currentIndex > 0;
  const canNext = currentIndex < filteredData.length - 1;
  const navButton = (which: 'prev' | 'next') => {
    const enabled = which === 'prev' ? canPrev : canNext;
    return (
      <button
        type="button"
        onClick={() => {
          const from = anim.current?.target ?? currentIndex;
          const next = from + (which === 'next' ? 1 : -1);
          if (next >= 0 && next < filteredData.length) goTo(next);
        }}
        disabled={!enabled}
        aria-label={which === 'next' ? 'اگلا' : 'پچھلا'}
        className="grid h-11 w-11 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] shadow-sm transition-all hover:border-[var(--primary)]/50 hover:text-[var(--primary)] disabled:pointer-events-none disabled:opacity-0"
      >
        {/* RTL: "next" points left */}
        <ChevronIcon dir={which === 'next' ? 'left' : 'right'} size={20} />
      </button>
    );
  };

  return (
    <div className="relative flex min-h-0 w-full flex-1 flex-col lg:flex-row">
      {/* ── Sidebar (lg+), on the right in RTL ── */}
      <aside className="hidden min-h-0 w-80 shrink-0 flex-col overflow-y-auto border-e border-[var(--border)] px-9 py-10 text-[16px] lg:flex xl:w-[22rem] [@media(max-height:600px)]:text-[14px] [@media(max-height:480px)]:text-[12px]">
        <header className="shrink-0 text-center">
          <h1 className="nastaliq m-0 text-[2.75em] leading-[1.85] text-[var(--foreground)]">قلم برداشتہ</h1>
          <p className="m-0 flex items-baseline justify-center gap-[0.6em] leading-[2]">
            <span className="nastaliq text-[0.95em] text-[var(--muted)]">از</span>
            <span className="nastaliq text-[1.15em] text-[var(--foreground)]/80">{POET}</span>
          </p>
          <Ornament className="mt-[1.1em]" />
        </header>

        <div className="mt-[1.9em] shrink-0">{renderSearch()}</div>

        {tags.length > 0 && (
          <nav className="mt-[1.6em] flex shrink-0 flex-col gap-[0.2em]" aria-label="اصناف">
            <p className="nastaliq m-0 mb-[0.2em] px-[0.9em] text-[0.9em] leading-[2] text-[var(--muted)]">
              اصناف
            </p>
            {categories.map(({ key, label }) => {
              const isActive = selectedTag === key;
              const count = countFor(key);
              return (
                <button
                  key={key ?? 'all'}
                  onClick={() => selectTag(key)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`group relative flex items-center gap-[0.8em] rounded-xl px-[0.9em] py-[0.3em] text-start transition-colors ${
                    isActive
                      ? 'bg-[var(--primary)]/[0.09] text-[var(--foreground)]'
                      : 'text-[var(--muted)] hover:bg-[var(--foreground)]/[0.04] hover:text-[var(--foreground)]'
                  }`}
                >
                  <span
                    className={`absolute start-0 top-1/2 h-[1.4em] w-[3px] -translate-y-1/2 rounded-full transition-opacity ${
                      isActive ? 'bg-[var(--primary)] opacity-100' : 'opacity-0'
                    }`}
                  />
                  <span className="nastaliq text-[1.25em] leading-[2.3]">{label}</span>
                  <span
                    className={`ms-auto inline-flex h-[1.7em] min-w-[2.2em] items-center justify-center rounded-full px-[0.55em] transition-colors ${
                      isActive
                        ? 'bg-[var(--primary)]/[0.12] text-[var(--primary)]'
                        : 'bg-[var(--foreground)]/[0.04] text-[var(--muted)]'
                    } ${count === 0 ? 'opacity-40' : ''}`}
                  >
                    <span className="nastaliq relative top-[0.14em] text-[1.3em] leading-none">{toUrduDigits(count)}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        <div className="mt-auto shrink-0 pt-[1.75em]">
          <button
            type="button"
            onClick={() => setChaiOpen(true)}
            className="group relative flex w-full items-center justify-center gap-[0.65em] overflow-hidden rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary)]/[0.07] px-[1em] py-[0.2em] text-[var(--primary)] transition-all hover:-translate-y-px hover:border-[var(--primary)]/60 hover:bg-[var(--primary)]/[0.13] hover:shadow-[0_10px_24px_-14px_var(--primary)] active:translate-y-0"
          >
            <ChaiCup size={19} className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
            <span className="nastaliq pt-[0.1em] text-[1.05em] leading-[2.2]">ایک کپ چائے</span>
          </button>
        </div>
      </aside>

      {/* ── Top bar (below lg) ── */}
      <div className="relative z-20 shrink-0 border-b border-[var(--border)] bg-[var(--background)]/90 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4 sm:h-16 sm:px-6">
          <div className="flex items-baseline gap-2">
            <h1 className="nastaliq m-0 whitespace-nowrap text-[1.3rem] leading-[2] text-[var(--foreground)] sm:text-[1.45rem]">
              قلم برداشتہ
            </h1>
            <span className="nastaliq hidden text-[0.85rem] leading-[2] text-[var(--muted)] sm:inline">از {POET}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="تلاش"
              aria-expanded={isSearchOpen}
              onClick={() => {
                if (isSearchOpen) onSearch('');
                setIsSearchOpen(!isSearchOpen);
              }}
              className={`grid h-10 w-10 place-items-center rounded-full transition-colors hover:bg-[var(--foreground)]/5 ${
                isSearchOpen ? 'text-[var(--primary)]' : 'text-[var(--foreground)]'
              }`}
            >
              {isSearchOpen ? <CloseIcon size={20} /> : <SearchIcon size={20} />}
            </button>
            <button
              type="button"
              onClick={() => setChaiOpen(true)}
              aria-label="ایک کپ چائے"
              title="ایک کپ چائے"
              className="-me-2 grid h-10 w-10 place-items-center rounded-full text-[var(--primary)] transition-colors hover:bg-[var(--primary)]/10"
            >
              <ChaiCup size={22} />
            </button>
          </div>
        </div>

        {isSearchOpen && <div className="px-4 pb-3 sm:px-6">{renderSearch(true)}</div>}

        {tags.length > 0 && (
          <nav className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3 sm:px-6" aria-label="اصناف">
            {categories.map(({ key, label }) => {
              const isActive = selectedTag === key;
              return (
                <button
                  key={key ?? 'all'}
                  onClick={() => selectTag(key)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 pt-1 transition-colors ${
                    isActive
                      ? 'border-[var(--foreground)] bg-[var(--foreground)] text-[var(--background)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]/75 hover:border-[var(--muted)]/50'
                  }`}
                >
                  <span className="nastaliq text-[0.92rem] leading-[2.4]">{label}</span>
                  <span className={`nastaliq relative top-[1px] text-[1.05rem] leading-none ${isActive ? 'opacity-70' : 'text-[var(--muted)]'}`}>
                    {toUrduDigits(countFor(key))}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* ── Reading area ── */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label="کلام">
        <div className="relative min-h-0 flex-1 [container-type:inline-size]">
          <div
            ref={trackRef}
            dir="rtl"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClickCapture={onClickCapture}
            className="poem-track absolute inset-0 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto overflow-y-hidden py-3 select-none sm:gap-6 sm:py-5 [--slide-w:min(34rem,86cqi)] [padding-inline:calc(50cqi-var(--slide-w)/2)] lg:cursor-grab lg:active:cursor-grabbing"
          >
            {filteredData.map((poetry, index) => (
              <div
                key={poetry.id}
                data-slide
                data-active={index === currentIndex}
                onClick={index === currentIndex ? undefined : () => goTo(index)}
                className="poem-slide flex w-[var(--slide-w)] shrink-0 snap-center items-center justify-center"
              >
                <div className="relative flex max-h-full w-full">
                  <PoemCard
                    poetry={poetry}
                    copied={flash?.id === poetry.id}
                    onCopy={onCopyStable}
                    onShare={onShareStable}
                    onImage={setImagePoem}
                  />
                  {flash?.id === poetry.id && (
                    <span
                      role="status"
                      className="nastaliq pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--foreground)] px-4 text-[0.85rem] leading-[2.2] text-[var(--background)] shadow-lg"
                    >
                      {flash.text}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Arrows (sm+) */}
          {filteredData.length > 1 && (
            <>
              <div className="pointer-events-none absolute inset-y-0 right-3 hidden items-center sm:flex xl:right-8">
                <div className="pointer-events-auto">{navButton('prev')}</div>
              </div>
              <div className="pointer-events-none absolute inset-y-0 left-3 hidden items-center sm:flex xl:left-8">
                <div className="pointer-events-auto">{navButton('next')}</div>
              </div>
            </>
          )}

          {filteredData.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]">
                <SearchIcon size={22} />
              </span>
              <p className="nastaliq m-0 text-[1.2rem] leading-[2] text-[var(--foreground)]">کوئی نتیجہ نہیں ملا</p>
              <button
                type="button"
                onClick={() => applyFilter(null, '')}
                className="nastaliq rounded-full border border-[var(--border)] px-4 text-[0.9rem] leading-[2.2] text-[var(--muted)] transition-colors hover:border-[var(--primary)]/50 hover:text-[var(--primary)]"
              >
                تلاش صاف کریں
              </button>
            </div>
          )}
        </div>

        {/* Progress: one slim row. Each category label sits before its own ticks;
            tapping a label jumps to the first poem of that category. */}
        {filteredData.length > 0 && (
          <div className="shrink-0 px-4 pb-1.5 sm:px-10 sm:pb-2.5">
            <div className="mx-auto flex w-full max-w-4xl items-center gap-3 sm:gap-5">
              {segments.map((seg) => {
                const hasCurrent = currentIndex >= seg.start && currentIndex < seg.start + seg.items.length;
                return (
                  <div
                    key={seg.key}
                    className="flex min-w-0 items-center gap-2 sm:gap-2.5"
                    style={{ flex: `${seg.items.length} 1 auto` }}
                  >
                    <button
                      type="button"
                      onClick={() => goTo(seg.start)}
                      className={`nastaliq shrink-0 whitespace-nowrap pt-1 text-[0.82rem] leading-[2.2] transition-colors hover:text-[var(--primary)] ${
                        hasCurrent ? 'text-[var(--foreground)]' : 'text-[var(--muted)]'
                      }`}
                    >
                      {pluralName(seg.type)}
                    </button>
                    <div className="flex h-5 min-w-0 flex-1 items-center gap-[3px]">
                      {seg.items.map(({ id, title }, i) => {
                        const index = seg.start + i;
                        const state = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'todo';
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => goTo(index)}
                            title={title}
                            aria-label={title}
                            aria-current={state === 'current' ? 'true' : undefined}
                            className="group flex h-full min-w-0 max-w-12 flex-1 items-center"
                          >
                            <span
                              className={`block w-full rounded-full transition-all duration-300 ${
                                state === 'current'
                                  ? 'h-2.5 bg-[var(--primary)]'
                                  : state === 'done'
                                  ? 'h-1.5 bg-[var(--primary)]/45 group-hover:h-2.5'
                                  : 'h-1.5 bg-[var(--border)] group-hover:h-2.5 group-hover:bg-[var(--muted)]/50'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {imageData && (
        <PoemImageDialog poem={imageData.poem} fileName={imageData.fileName} onClose={() => setImagePoem(null)} />
      )}

      {chaiOpen && <ChaiDialog onClose={closeChai} />}
    </div>
  );
}
