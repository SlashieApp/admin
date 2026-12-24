import {
  Flag,
  MessageSquareText,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'

import type { WaitingKind } from '@/lib/waiting'

type InboxKind = {
  icon: LucideIcon
  name: string
  many: string
  /** In a sentence, where nothing around it says what is meant. */
  inFull: string
}

/** What each kind of work is called in the Inbox, and what it looks like. */
export const INBOX_KINDS: Record<WaitingKind, InboxKind> = {
  reports: {
    icon: Flag,
    name: 'Report',
    many: 'Reports',
    inFull: 'Reports',
  },
  checks: {
    icon: ShieldCheck,
    name: 'Right to work',
    many: 'Checks',
    inFull: 'Right to work checks',
  },
  feedback: {
    icon: MessageSquareText,
    name: 'Feedback',
    many: 'Feedback',
    inFull: 'Feedback',
  },
}
