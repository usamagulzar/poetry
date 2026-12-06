import React from 'react';
import PoetryFilter from './PoetryFilter';
import { getAllPoems, isD1Configured } from '@/lib/d1';

// Revalidate the public page every hour.
// Changes made in the admin will be live within 60 minutes.
export const revalidate = 3600;

export default async function Home() {
  let poetryData: {
    id: string;
    title: string;
    type: string;
    stanzaSize?: number;
    date?: string | null;
    lines: string[];
  }[];

  if (isD1Configured()) {
    // Live data from Cloudflare D1
    poetryData = await getAllPoems();
  } else {
    // Local development fallback — use the static JSON file
    const { default: jsonData } = await import('../data/poetry.json');
    poetryData = jsonData;
  }

  const uniqueTags = Array.from(new Set(poetryData.map((item) => item.type))).filter(Boolean);

  return (
    <main className="flex-1 flex flex-col items-center min-h-0 w-full pt-0">
      <PoetryFilter data={poetryData} tags={uniqueTags} />
    </main>
  );
}
