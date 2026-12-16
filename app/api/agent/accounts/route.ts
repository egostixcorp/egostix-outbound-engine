import { NextRequest, NextResponse } from 'next/server';
import {
  createAccount,
  deleteAccount,
  listAccounts,
  syncAccountsWithResendDomains,
  updateAccount,
} from '@/lib/accounts-store';
import { BrandId } from '@/lib/types';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const brandId = searchParams.get('brand_id') as BrandId | null;
    const accounts = await listAccounts(brandId || undefined);
    return NextResponse.json({ ok: true, count: accounts.length, accounts });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to list accounts' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.action === 'sync_resend') {
      const result = await syncAccountsWithResendDomains();
      return NextResponse.json({
        ok: true,
        message:
          result.verifiedDomains.length > 0
            ? `Synced with Resend. Verified domains: ${result.verifiedDomains.join(', ')}`
            : 'Synced with Resend. No verified domains found.',
        ...result,
      });
    }

    if (body.action === 'test' && body.id) {
      const updated = await updateAccount(body.id, { isVerified: true });
      if (!updated) {
        return NextResponse.json({ ok: false, error: 'Account not found' }, { status: 404 });
      }
      return NextResponse.json({
        ok: true,
        message: `Verified ${updated.email} (${updated.provider.toUpperCase()})`,
        account: updated,
      });
    }

    if (!body.label || !body.email || !body.brand_id) {
      return NextResponse.json(
        { ok: false, error: 'Missing required fields: label, email, brand_id' },
        { status: 400 }
      );
    }

    const account = await createAccount({
      label: body.label,
      email: body.email,
      provider: body.provider || 'resend',
      brandId: body.brand_id,
      dailyLimit: body.daily_limit ? Number(body.daily_limit) : 20,
    });

    return NextResponse.json({ ok: true, account }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to create account' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ ok: false, error: 'Missing account id' }, { status: 400 });
    }
    const updated = await updateAccount(body.id, {
      ...(body.status ? { status: body.status } : {}),
      ...(body.daily_limit ? { dailyLimit: Number(body.daily_limit) } : {}),
    });
    if (!updated) {
      return NextResponse.json({ ok: false, error: 'Account not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, account: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to update account' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ ok: false, error: 'Missing id' }, { status: 400 });
    }
    await deleteAccount(id);
    return NextResponse.json({ ok: true, deletedId: id });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to delete account' },
      { status: 500 }
    );
  }
}
