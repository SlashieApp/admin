import Image from 'next/image'

import {
  slashieMarkSrc,
  slashieWordmarkSrc,
  type BrandSurface,
} from '@/lib/brand'

type Props = {
  surface: BrandSurface
  className?: string
}

export function BrandLogo({ surface, className }: Props) {
  return (
    <Image
      src={slashieWordmarkSrc(surface)}
      alt="Slashie"
      width={148}
      height={34}
      className={className ?? 'brand-logo'}
      unoptimized
      priority
    />
  )
}

/** The mark without the name, where there is room for an icon only. */
export function BrandMark() {
  return (
    <Image
      src={slashieMarkSrc()}
      alt="Slashie"
      width={26}
      height={26}
      className="brand-mark"
      unoptimized
      priority
    />
  )
}
