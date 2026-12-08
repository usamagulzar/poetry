import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getAllPoems, createPoem, uniqueSlug } from '@/lib/d1';
import { slugify } from '@/lib/slug';
import type { PoemType } from '@/lib/types';

// GET /api/admin/poems — list all poems
export async function GET() {
  try {
    const poems = await getAllPoems();
    return NextResponse.json(poems);
  } catch (err) {
    console.error('[GET /api/admin/poems]', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// POST /api/admin/poems — create a new poem
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      title: string;
      roman: string;
      type: PoemType;
      stanzaSize?: number;
      date?: string | null;
      lines: string[];
    };

    const { title, roman, type, stanzaSize = 2, date = null, lines } = body;

    if (!title?.trim()) {
      return NextResponse.json({ error: 'title is required' }, { status: 400 });
    }
    const baseSlug = slugify(roman ?? '');
    if (!baseSlug) {
      return NextResponse.json({ error: 'first line in Roman Urdu is required' }, { status: 400 });
    }
    if (!['GHAZAL', 'NAZM', 'QITA'].includes(type)) {
      return NextResponse.json({ error: 'invalid type' }, { status: 400 });
    }
    if (!Array.isArray(lines) || lines.length === 0) {
      return NextResponse.json({ error: 'lines must be a non-empty array' }, { status: 400 });
    }

    const id = `${type.toLowerCase()}-${Date.now()}`;
    const slug = await uniqueSlug(baseSlug);
    await createPoem({ id, slug, title: title.trim(), type, stanzaSize, date, lines });

    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, id, slug }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/admin/poems]', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
