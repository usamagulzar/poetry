import React from 'react';
import PoetryFilter from './PoetryFilter';
import { loadPoems, tagsOf } from '@/lib/poems';

// Revalidate the public page every hour.
// Changes made in the admin are pushed live straight away (revalidatePath).
export const revalidate = 3600;

export default async function Home() {
  const poems = await loadPoems();

  return (
    <main className="flex-1 flex flex-col items-center min-h-0 w-full pt-0">
      <PoetryFilter data={poems} tags={tagsOf(poems)} />
    </main>
  );
}
