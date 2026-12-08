import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getPoemById, updatePoem, deletePoem, uniqueSlug } from '@/lib/d1';
import { slugify } from '@/lib/slug';
import type { Poem } from '@/lib/types';

type RouteContext = { params: Promise<{ id: string }> };

// GET /api/admin/poems/[id]
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    const { id } = await params;
    const poem = await getPoemById(id);
    if (!poem) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(poem);
  } catch (err) {
    console.error('[GET /api/admin/poems/[id]]', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// PUT /api/admin/poems/[id] — update a poem
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const { id } = await params;
    const { roman, ...patch } = (await req.json()) as Partial<Omit<Poem, 'id'>> & { roman?: string };
    if (roman !== undefined) {
      const base = slugify(roman);
      if (!base) return NextResponse.json({ error: 'first line in Roman Urdu is required' }, { status: 400 });
      patch.slug = await uniqueSlug(base, id);
    }
    await updatePoem(id, patch);
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[PUT /api/admin/poems/[id]]', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// DELETE /api/admin/poems/[id]
export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  try {
    const { id } = await params;
    await deletePoem(id);
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/admin/poems/[id]]', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
