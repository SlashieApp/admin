import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

/** The way back to a list, beside the title of what was opened from it. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="round" aria-label={`Back to ${label}`}>
      <ArrowLeft size={18} aria-hidden />
    </Link>
  )
}
