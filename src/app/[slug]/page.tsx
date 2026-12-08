import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PoetryFilter from '../PoetryFilter';
import { linkOf, loadPoems, tagsOf } from '@/lib/poems';

// A poem's own link, e.g. /jo-tum-se-bichhre-to-yaad-e-maazi
// Same reading page as "/", opened on that poem.
export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

const POET = 'اسامہ گلزار';

async function findPoem(slug: string) {
  const poems = await loadPoems();
  const wanted = decodeURIComponent(slug);
  const poem = poems.find((p) => linkOf(p) === wanted || p.id === wanted);
  return { poems, poem };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { poem } = await findPoem(slug);
  if (!poem) return {};
  const heading = poem.type === 'GHAZAL' ? 'غزل' : poem.title;
  return {
    title: `${heading} | ${POET}`,
    description: poem.lines.slice(0, 2).join(' / '),
    alternates: { canonical: `/${linkOf(poem)}` },
  };
}

export default async function PoemPage({ params }: Props) {
  const { slug } = await params;
  const { poems, poem } = await findPoem(slug);
  if (!poem) notFound();

  return (
    <main className="flex-1 flex flex-col items-center min-h-0 w-full pt-0">
      <PoetryFilter data={poems} tags={tagsOf(poems)} initialId={poem.id} />
    </main>
  );
}
