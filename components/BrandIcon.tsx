'use client';

import React from 'react';
import Image from 'next/image';
import { BrandId } from '@/lib/types';
import { cn } from '@/lib/utils';

interface BrandIconProps {
  brandId: BrandId;
  size?: number;
  className?: string;
}

export default function BrandIcon({ brandId, size = 16, className }: BrandIconProps) {
  const src = brandId === 'exelth' ? '/images/exelth-icon.png' : '/images/egostix-media-icon.png';
  const alt = brandId === 'exelth' ? 'Exelth' : 'Egostix Media';

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded bg-white p-[1px] shrink-0 overflow-hidden',
        className
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src={src}
        alt={alt}
        width={size}
        height={size}
        className="w-full h-full object-contain"
      />
    </span>
  );
}
