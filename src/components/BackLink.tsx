import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

/** The way back to a list, above the title of what was opened from it. */
export function BackLink({
  href,
  children,
}: {
  href: string
  children: string
}) {
  return (
    <Link href={href} className="back-link">
      <ArrowLeft size={16} aria-hidden />
      {children}
    </Link>
  )
}
