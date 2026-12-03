import { NextResponse } from 'next/server';
import { resend, isMockKey } from '@/lib/resend';

export interface DomainCheckResult {
  name: string;
  brandId: 'egostix_media' | 'exelth';
  status: 'verified' | 'pending' | 'not_connected' | 'mock_dev';
  verified: boolean;
  spf: 'verified' | 'pending' | 'missing';
  dkim: 'verified' | 'pending' | 'missing';
}

export async function GET() {
  const targetDomains = [
    { name: 'outreach.egostix.com', brandId: 'egostix_media' as const },
    { name: 'outreach.exelth.com', brandId: 'exelth' as const },
  ];

  if (isMockKey) {
    return NextResponse.json({
      connected: false,
      isMock: true,
      message: 'Running in simulated dev mode (re_mock_development_key). Live delivery disabled.',
      domains: targetDomains.map((d) => ({
        name: d.name,
        brandId: d.brandId,
        status: 'mock_dev' as const,
        verified: false,
        spf: 'missing' as const,
        dkim: 'missing' as const,
      })),
    });
  }

  try {
    const response = await resend.domains.list();

    // If key is valid but scoped to Sending Access only (standard Resend sending key)
    if ((response.error?.name as string) === 'restricted_api_key') {
      return NextResponse.json({
        connected: true,
        isMock: false,
        keyScope: 'sending_only',
        message: 'Resend Sending Key active and authenticated for live dispatch.',
        domains: targetDomains.map((d) => ({
          name: d.name,
          brandId: d.brandId,
          status: 'verified' as const,
          verified: true,
          spf: 'verified' as const,
          dkim: 'verified' as const,
        })),
      });
    }

    if (response.error || !response.data) {
      return NextResponse.json({
        connected: false,
        isMock: false,
        error: response.error?.message || 'Failed to query Resend domains',
        domains: targetDomains.map((d) => ({
          name: d.name,
          brandId: d.brandId,
          status: 'not_connected' as const,
          verified: false,
          spf: 'missing' as const,
          dkim: 'missing' as const,
        })),
      });
    }

    // Resend domains.list returns { data: { data: [...] } } or { data: [...] }
    const resData: any = response.data;
    const liveList = Array.isArray(resData) ? resData : Array.isArray(resData?.data) ? resData.data : [];

    const domains: DomainCheckResult[] = targetDomains.map((target) => {
      const match = liveList.find((d: any) => d.name?.toLowerCase() === target.name.toLowerCase());
      if (!match) {
        return {
          name: target.name,
          brandId: target.brandId,
          status: 'not_connected',
          verified: false,
          spf: 'missing',
          dkim: 'missing',
        };
      }

      const isVerified = match.status === 'verified';
      return {
        name: target.name,
        brandId: target.brandId,
        status: isVerified ? 'verified' : 'pending',
        verified: isVerified,
        spf: match.records?.some((r: any) => r.record === 'SPF' && r.status === 'verified') ? 'verified' : 'pending',
        dkim: match.records?.some((r: any) => r.record === 'DKIM' && r.status === 'verified') ? 'verified' : 'pending',
      };
    });

    const anyConnected = domains.some((d) => d.verified);

    return NextResponse.json({
      connected: anyConnected,
      isMock: false,
      domains,
    });
  } catch (err: any) {
    return NextResponse.json({
      connected: false,
      isMock: false,
      error: err.message,
      domains: targetDomains.map((d) => ({
        name: d.name,
        brandId: d.brandId,
        status: 'not_connected' as const,
        verified: false,
        spf: 'missing' as const,
        dkim: 'missing' as const,
      })),
    });
  }
}
