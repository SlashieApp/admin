import {
  Flag,
  MessageSquareText,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'

import type { WaitingKind } from '@/lib/waiting'

/** What each kind of work is called in the Inbox, and what it looks like. */
export const INBOX_KINDS: Record<
  WaitingKind,
  { icon: LucideIcon; name: string; many: string }
> = {
  reports: { icon: Flag, name: 'Report', many: 'Reports' },
  checks: { icon: ShieldCheck, name: 'Right to work', many: 'Checks' },
  feedback: { icon: MessageSquareText, name: 'Feedback', many: 'Feedback' },
}
