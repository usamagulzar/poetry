'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';

type Poetry = {
  id: string;
  title: string;
  type: string;
  stanzaSize?: number;
  date?: string;
  lines: string[];
};

function ScrollablePoetryContent({ poetry }: { poetry: Poetry }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const startY = useRef(0);
  const scrollTop = useRef(0);

  const stanzaSize = poetry.stanzaSize ?? (poetry.type === 'NAZM' ? 0 : 2);

  const onMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true;
    startY.current = e.pageY - (contentRef.current?.offsetTop || 0);
    scrollTop.current = contentRef.current?.scrollTop || 0;
  };

  const onMouseLeaveOrUp = () => {
    isDragging.current = false;
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current || !contentRef.current) return;
    e.preventDefault();
    const y = e.pageY - (contentRef.current.offsetTop || 0);
    const walk = (y - startY.current) * 1.5;
    contentRef.current.scrollTop = scrollTop.current - walk;
  };

  return (
    <div
      ref={contentRef}
      data-poetry-scroll
      onMouseDown={onMouseDown}
      onMouseLeave={onMouseLeaveOrUp}
      onMouseUp={onMouseLeaveOrUp}
      onMouseMove={onMouseMove}
      className="w-full flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6 cursor-grab active:cursor-grabbing select-none"
    >
      <div className="min-h-full w-full flex flex-col items-center justify-center">
        <table className="poetry-table">
          <tbody>
            {poetry.lines.map((line, index) => {
              const hasStanzaGap =
                stanzaSize > 0 &&
                (index + 1) % stanzaSize === 0 &&
                index !== poetry.lines.length - 1;

              return (
                <tr key={index}>
                  <td style={hasStanzaGap ? { paddingBottom: '1.5rem' } : undefined}>
                    {line}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}



const toUrduDigits = (n: number) =>
  String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

// Make search forgiving: ignore diacritics (zer/zabar/pesh...), and fold
// Arabic/Urdu letter variants that look alike on different keyboards.
const normalizeUrdu = (text: string) =>
  text
    .replace(/[\u0640\u064B-\u065F\u0670]/g, '')
    .replace(/[يىئ]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[هۃ]/g, 'ہ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

type Props = {
  data: Poetry[];
  tags: string[];
};

import { Swiper, SwiperSlide } from 'swiper/react';
import { EffectCoverflow, Navigation, Keyboard } from 'swiper/modules';

import 'swiper/css';
import 'swiper/css/effect-coverflow';
import 'swiper/css/navigation';
import 'swiper/css/keyboard';

export default function PoetryFilter({ data, tags }: Props) {
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const swiperRef = useRef<{
    slides: HTMLElement[];
    activeIndex: number;
    slideTo: (index: number, speed?: number) => void;
  } | null>(null);

  const handleCopy = (poetry: Poetry) => {
    const stanzaSize = poetry.stanzaSize ?? (poetry.type === 'NAZM' ? 0 : 2);
    let formattedLines = "";
    
    poetry.lines.forEach((line, index) => {
      formattedLines += line;
      if (index !== poetry.lines.length - 1) {
        formattedLines += "\n";
        if (stanzaSize > 0 && (index + 1) % stanzaSize === 0) {
          formattedLines += "\n";
        }
      }
    });

    const text = `${poetry.title}\n\n${formattedLines}\n\nاسامہ گلزار`;
    navigator.clipboard.writeText(text);
    setCopiedId(poetry.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const searchIndex = useMemo(
    () =>
      new Map(
        data.map((item) => [item.id, normalizeUrdu(`${item.title} ${item.lines.join(' ')}`)])
      ),
    [data]
  );
  const normalizedQuery = normalizeUrdu(query);
  const matchesQuery = (item: Poetry, q: string = normalizedQuery) =>
    !q || (searchIndex.get(item.id) ?? '').includes(q);

  const filteredData = data.filter(
    (item) => (!selectedTag || item.type === selectedTag) && matchesQuery(item)
  );
  const countFor = (tag: string | null) =>
    data.filter((item) => (!tag || item.type === tag) && matchesQuery(item)).length;

  const currentIndex = Math.max(
    0,
    filteredData.findIndex((item) => item.id === activeId)
  );
  const currentPoem: Poetry | undefined = filteredData[currentIndex];
  const initialSlide = currentIndex;
  // The slider only remounts when the visible list really changes.
  const swiperKey = filteredData.map((item) => item.id).join('|') || 'empty';

  // When the category or search changes, stay on the poem being read if it is
  // still in the list; otherwise start from the first poem of the new list.
  const applyFilter = (tag: string | null, q: string) => {
    const nq = normalizeUrdu(q);
    const next = data.filter(
      (item) => (!tag || item.type === tag) && matchesQuery(item, nq)
    );
    const keep = next.find((item) => item.id === currentPoem?.id) ?? next[0];
    setActiveId(keep?.id ?? null);
    setSelectedTag(tag);
    setQuery(q);
  };
  const selectTag = (tag: string | null) => applyFilter(tag, query);
  const onSearch = (q: string) => applyFilter(selectedTag, q);
  const goTo = (index: number) => swiperRef.current?.slideTo(index);

  // Progress bar sections: runs of the same category (so "All" shows where one
  // category ends and the next begins).
  const segments: {
    key: string;
    type: string;
    start: number;
    items: { id: string; title: string }[];
  }[] = [];
  filteredData.forEach((item, index) => {
    const last = segments[segments.length - 1];
    const entry = { id: item.id, title: item.title };
    if (last && last.type === item.type) last.items.push(entry);
    else segments.push({ key: `${item.type}-${index}`, type: item.type, start: index, items: [entry] });
  });

  const renderSearch = (autoFocus = false) => (
    <div className="relative flex items-center">
      <svg
        className="pointer-events-none absolute start-[0.2em] text-[var(--muted)]"
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="11" cy="11" r="7"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
      <input
        type="text"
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
        placeholder="تلاش کریں"
        aria-label="تلاش کریں"
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        className="urdu-title w-full border-b border-[var(--border)] bg-transparent py-[0.1em] ps-[2em] pe-[1.8em] !text-[1.1em] leading-[2.1] text-[var(--foreground)] outline-none transition-colors placeholder:text-[var(--muted)] placeholder:opacity-70 focus:border-[var(--primary)]"
      />
      {query && (
        <button
          type="button"
          onClick={() => onSearch('')}
          aria-label="صاف کریں"
          className="absolute end-0 p-1 text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      )}
    </div>
  );

  // Up / Down arrows scroll the poem on the active slide, without needing focus
  // on the card. (Left / Right are handled by Swiper's keyboard module.)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      ) {
        return;
      }
      const swiper = swiperRef.current;
      const slide = swiper?.slides?.[swiper.activeIndex];
      const box = slide?.querySelector<HTMLElement>('[data-poetry-scroll]');
      if (!box) return;
      e.preventDefault();
      const step = Math.max(80, box.clientHeight * 0.35);
      box.scrollBy({
        top: e.key === 'ArrowDown' ? step : -step,
        behavior: e.repeat ? 'auto' : 'smooth',
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const getTagColor =(tag: string) => {
    switch (tag) {
      case 'GHAZAL': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'NAZM': return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
      case 'QITA': return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200';
    }
  };

  const getUrduTagName = (tag: string) => {
    switch (tag) {
      case 'GHAZAL': return 'غزلیات';
      case 'NAZM': return 'نظمیں';
      case 'QITA': return 'قطعات';
      default: return tag;
    }
  };

  return (
    <div className="w-full flex-1 flex flex-col lg:flex-row items-center lg:items-stretch min-h-0 relative">
      {/* Sidebar (widescreen): sits on the right in RTL.
          Everything inside is sized in em, and the font size follows the
          viewport height, so the whole sidebar shrinks on short screens. */}
      <aside
        style={{ fontSize: 'clamp(11px, 1.9vh, 16px)' }}
        className="hidden lg:flex flex-col w-72 xl:w-80 shrink-0 min-h-0 overflow-y-auto border-e border-[var(--border)] bg-black/[0.015] dark:bg-white/[0.02] px-[2.25em] py-[2.5em]"
      >
        <header className="shrink-0 text-center">
          <h1 className="urdu-title m-0 !text-[2.6em] leading-[1.9] text-[var(--foreground)]">
            قلم برداشتہ
          </h1>
          <p className="m-0 flex items-baseline justify-center gap-[0.8em] leading-[2]">
            <span className="urdu-title !text-[1em] text-[var(--muted)] opacity-70">از</span>
            <span className="urdu-title !text-[1.15em] text-[var(--foreground)] opacity-80">
              اسامہ گلزار
            </span>
          </p>
          <div className="mt-[1.25em] flex items-center gap-[0.75em]" aria-hidden="true">
            <span className="h-px flex-1 bg-[var(--border)]"></span>
            <span className="h-[0.4em] w-[0.4em] rotate-45 bg-[var(--primary)]"></span>
            <span className="h-px flex-1 bg-[var(--border)]"></span>
          </div>
        </header>

        <div className="mt-[1.75em] shrink-0">{renderSearch()}</div>

        {tags.length > 0 && (
          <nav className="mt-[1.5em] flex shrink-0 flex-col gap-[0.25em]" aria-label="اصناف">
            <p className="urdu-title m-0 mb-[0.25em] !text-[0.95em] text-[var(--muted)] opacity-80">
              اصناف
            </p>
            {[{ key: null as string | null, label: 'تمام' },
              ...tags.map((tag) => ({
                key: tag as string | null,
                label: getUrduTagName(tag),
              }))].map(({ key, label }) => {
              const isActive = selectedTag === key;
              return (
                <button
                  key={key ?? 'all'}
                  onClick={() => selectTag(key)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`group flex items-center gap-[0.75em] rounded-lg px-[0.75em] py-[0.15em] text-start transition-colors ${
                    isActive
                      ? 'bg-[var(--primary)]/10 text-[var(--foreground)]'
                      : 'text-[var(--muted)] hover:bg-black/5 dark:hover:bg-white/5 hover:text-[var(--foreground)]'
                  }`}
                >
                  <span
                    className={`h-[0.4em] w-[0.4em] shrink-0 rounded-full transition-colors ${
                      isActive
                        ? 'bg-[var(--primary)]'
                        : 'bg-transparent group-hover:bg-[var(--border)]'
                    }`}
                  ></span>
                  <span className="urdu-title !text-[1.3em] leading-[2]">{label}</span>
                  <span
                    className={`urdu-title ms-auto !text-[1.2em] leading-[2] ${
                      isActive ? 'text-[var(--primary)]' : 'text-[var(--muted)]'
                    }`}
                  >
                    {toUrduDigits(countFor(key))}
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        <div className="mt-auto flex shrink-0 flex-col pt-[1.5em]">
          {currentPoem && (
            <div className="mb-[1.25em] [@media(max-height:560px)]:hidden">
              <p className="urdu-title m-0 !text-[0.95em] text-[var(--muted)] opacity-80">
                زیرِ مطالعہ
              </p>
              <p className="urdu-title m-0 mt-[0.25em] !text-[1.35em] leading-[2] text-[var(--foreground)]">
                {currentPoem.title}
              </p>
              <p className="urdu-title m-0 flex gap-[0.5em] !text-[1.05em] leading-[2] text-[var(--muted)]">
                <span>{toUrduDigits(currentIndex + 1)}</span>
                <span>از</span>
                <span>{toUrduDigits(filteredData.length)}</span>
              </p>
            </div>
          )}

          <a
            href="https://pay.usamagulzar.com"
            target="_blank"
            rel="noopener noreferrer"
            className="urdu-title flex items-center gap-[0.5em] border-t border-[var(--border)] pt-[1.1em] !text-[1.1em] leading-[2.2] text-[var(--muted)] transition-colors hover:text-[var(--primary)]"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
            ایک کپ چائے
          </a>
        </div>
      </aside>

      {/* Top Bar (below lg) */}
      <div className="w-full h-14 sm:h-16 lg:hidden bg-white dark:bg-[#1a1a1a] border-b border-[var(--border)] shadow-sm shrink-0 z-50 relative">
        <div className="w-full h-full max-w-7xl mx-auto px-4 sm:px-6 flex flex-row items-center justify-between">
          
          <h1 className="urdu-title m-0 !text-[1.2rem] sm:!text-[1.3rem] text-[var(--foreground)] whitespace-nowrap shrink-0">
            قلم برداشتہ
          </h1>

          <div className="flex items-center gap-2">
          {/* Desktop Nav */}
          <div className="hidden md:flex flex-row items-center justify-end gap-3 w-max">
            {tags.length > 0 && (
              <>
                <button
                  onClick={() => selectTag(null)}
                  className={`urdu-title px-4 py-1 rounded-full !text-[0.95rem] transition-colors ${
                    selectedTag === null
                      ? 'bg-gray-800 text-white dark:bg-gray-200 dark:text-black'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                  }`}
                >
                  تمام
                </button>
                {tags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => selectTag(tag)}
                    className={`urdu-title px-4 py-1 rounded-full !text-[0.95rem] transition-colors ${
                      selectedTag === tag
                        ? 'bg-[var(--primary)] text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                    }`}
                  >
                    {getUrduTagName(tag)}
                  </button>
                ))}
              </>
            )}

            <div className="h-6 w-[1px] bg-gray-300 dark:bg-gray-700 mx-1"></div>
            
            <a 
              href="https://pay.usamagulzar.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="urdu-title !text-[0.95rem] px-4 py-1 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm transition-all whitespace-nowrap flex items-center gap-1.5"
            >
              ایک کپ چائے
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
            </a>
          </div>

          {/* Search toggle (below lg; the sidebar has its own search) */}
          <button
            type="button"
            className={`lg:hidden p-2 transition-colors ${
              isSearchOpen ? 'text-[var(--primary)]' : 'text-[var(--foreground)]'
            }`}
            aria-label="تلاش"
            aria-expanded={isSearchOpen}
            onClick={() => {
              if (isSearchOpen) onSearch('');
              setIsSearchOpen(!isSearchOpen);
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </button>

          {/* Mobile Menu Toggle */}
          <button 
            className="md:hidden p-2 -me-2 text-[var(--foreground)]"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="6" x2="20" y2="6"></line><line x1="4" y1="18" x2="20" y2="18"></line></svg>
            )}
          </button>
          </div>
        </div>
      </div>

      {isSearchOpen && (
        <div className="lg:hidden w-full shrink-0 border-b border-[var(--border)] bg-white dark:bg-[#1a1a1a] px-4 sm:px-6 py-2">
          <div className="mx-auto max-w-7xl">{renderSearch(true)}</div>
        </div>
      )}

      {/* Mobile Dropdown Menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-14 left-0 w-full bg-white dark:bg-[#1a1a1a] border-b border-[var(--border)] shadow-lg z-40 flex flex-col p-4 gap-4 animate-in slide-in-from-top-2">
          {tags.length > 0 && (
            <div className="flex flex-row flex-wrap gap-2">
              <button
                onClick={() => { selectTag(null); setIsMobileMenuOpen(false); }}
                className={`urdu-title px-4 py-1 rounded-full !text-[0.95rem] transition-colors ${
                  selectedTag === null
                    ? 'bg-gray-800 text-white dark:bg-gray-200 dark:text-black'
                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                }`}
              >
                تمام
              </button>
              {tags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => { selectTag(tag); setIsMobileMenuOpen(false); }}
                  className={`urdu-title px-4 py-1 rounded-full !text-[0.95rem] transition-colors ${
                    selectedTag === tag
                      ? 'bg-[var(--primary)] text-white'
                      : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                  }`}
                >
                  {getUrduTagName(tag)}
                </button>
              ))}
            </div>
          )}
          
          <div className="h-[1px] w-full bg-gray-200 dark:bg-gray-800"></div>
          
          <a 
            href="https://pay.usamagulzar.com" 
            target="_blank" 
            rel="noopener noreferrer"
            className="urdu-title w-full justify-center px-4 py-1.5 rounded-xl !text-base bg-emerald-500 text-white shadow-sm transition-all flex items-center gap-2"
          >
            ایک کپ چائے
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
          </a>
        </div>
      )}

      {/* Poetry Feed */}
      <div className="w-full lg:w-auto flex-1 min-h-0 min-w-0 flex flex-col">
       <div className="relative flex-1 min-h-0">
        <div className="absolute inset-0 flex items-center justify-center">
          <Swiper
            key={swiperKey}
            initialSlide={initialSlide}
            onSwiper={(swiper) => {
              swiperRef.current = swiper;
            }}
            onSlideChange={(swiper) => {
              const current = filteredData[swiper.activeIndex];
              if (current) setActiveId(current.id);
            }}
            effect={'coverflow'}
            grabCursor={true}
            centeredSlides={true}
            slidesPerView={'auto'}
            dir="rtl"
            navigation={true}
            keyboard={{
              enabled: true,
              onlyInViewport: false,
            }}
            coverflowEffect={{
              rotate: 15,
              stretch: 0,
              depth: 150,
              modifier: 1,
              slideShadows: false,
            }}
            modules={[EffectCoverflow, Navigation, Keyboard]}
            className="w-full h-full"
          >
            {filteredData.map((poetry) => (
              <SwiperSlide key={poetry.id} className="w-[85%] sm:w-[75%] max-w-lg">
                <article
                  className="w-full bg-white dark:bg-[#1a1a1a] rounded-2xl shadow-sm border border-[var(--border)] h-auto max-h-[95%] flex flex-col overflow-hidden"
                >
                  {/* Blue Header */}
                  <div className="text-center shrink-0 bg-[var(--primary)] text-white py-2 px-4 shadow-sm z-10">
                    <h2 className="urdu-title !text-base sm:!text-lg m-0 leading-tight">{poetry.title}</h2>
                  </div>

                  {/* Poetry Content */}
                  <ScrollablePoetryContent poetry={poetry} />

                  {/* Gray Footer */}
                  <div className="relative shrink-0 bg-gray-100 dark:bg-gray-800/60 text-gray-500 dark:text-gray-400 py-1.5 px-4 border-t border-[var(--border)] flex items-center justify-center">
                    <span className="urdu-title !text-xs sm:!text-sm">اسامہ گلزار</span>
                    
                    <button
                      onClick={() => handleCopy(poetry)}
                      className="absolute left-4 p-1.5 text-gray-400 hover:text-[var(--primary)] transition-colors rounded-md hover:bg-gray-200 dark:hover:bg-gray-700"
                      title="Copy Poetry"
                    >
                      {copiedId === poetry.id ? (
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-500"><polyline points="20 6 9 17 4 12"></polyline></svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                      )}
                    </button>
                  </div>
                </article>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>

        {filteredData.length === 0 && (
          <div className="urdu-title text-center text-[var(--muted)] py-12 absolute inset-0 flex items-center justify-center">
            کوئی نتیجہ نہیں ملا
          </div>
        )}
       </div>

        {/* Progress: one tick per poem, grouped into sections by category */}
        {filteredData.length > 0 && (
          <div className="shrink-0 px-5 sm:px-10 pb-3 sm:pb-4 pt-1">
            <div className="mx-auto flex w-full max-w-5xl items-start gap-3 sm:gap-5">
              {segments.map((seg, segIndex) => {
                const hasCurrent =
                  currentIndex >= seg.start && currentIndex < seg.start + seg.items.length;
                return (
                  <React.Fragment key={seg.key}>
                    {segIndex > 0 && (
                      <span className="mt-1 h-5 w-px shrink-0 bg-[var(--border)]" aria-hidden="true"></span>
                    )}
                    <div
                      className="flex min-w-0 flex-col"
                      style={{ flex: `${seg.items.length} 1 0%` }}
                    >
                      <div className="flex h-6 items-end gap-[3px]">
                        {seg.items.map(({ id, title }, i) => {
                          const index = seg.start + i;
                          const state =
                            index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'todo';
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => goTo(index)}
                              title={title}
                              aria-label={title}
                              aria-current={state === 'current' ? 'true' : undefined}
                              className="group flex h-full min-w-0 flex-1 items-end"
                            >
                              <span
                                className={`block w-full rounded-full transition-all duration-300 ${
                                  state === 'current'
                                    ? 'h-6 bg-[var(--primary)]'
                                    : state === 'done'
                                    ? 'h-3 bg-[var(--primary)]/50 group-hover:h-4'
                                    : 'h-3 bg-[var(--border)] group-hover:h-4 group-hover:bg-[var(--muted)]/50'
                                }`}
                              ></span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <span
                          className={`urdu-title truncate !text-[0.95rem] leading-[1.9] ${
                            hasCurrent ? 'text-[var(--foreground)]' : 'text-[var(--muted)]'
                          }`}
                        >
                          {getUrduTagName(seg.type)}
                        </span>
                        <span
                          className={`urdu-title hidden shrink-0 whitespace-nowrap !text-[0.9rem] leading-[1.9] sm:inline ${
                            hasCurrent ? 'text-[var(--primary)]' : 'text-[var(--muted)] opacity-60'
                          }`}
                        >
                          {hasCurrent
                            ? `${toUrduDigits(currentIndex - seg.start + 1)} از ${toUrduDigits(seg.items.length)}`
                            : toUrduDigits(seg.items.length)}
                        </span>
                      </div>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
