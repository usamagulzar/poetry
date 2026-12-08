import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { bulkUpdateOrder } from '@/lib/d1';

// POST /api/admin/reorder — bulk update sort_order for poems
export async function POST(req: NextRequest) {
  try {
    const { orders } = (await req.json()) as { orders: { id: string; sort_order: number }[] };

    if (!Array.isArray(orders)) {
      return NextResponse.json({ error: 'orders must be an array' }, { status: 400 });
    }
    if (orders.some((o) => typeof o.id !== 'string' || typeof o.sort_order !== 'number')) {
      return NextResponse.json({ error: 'each order must have id (string) and sort_order (number)' }, { status: 400 });
    }

    await bulkUpdateOrder(orders);
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[POST /api/admin/reorder]', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
