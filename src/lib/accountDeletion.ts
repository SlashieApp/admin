import { formatDay } from '@/lib/rightToWork'

/**
 * A person can ask for their own account to be deleted. It is off at once and
 * goes 30 days later. Nobody at Slashie can stop it: only the person can, by
 * signing in. Null when they have not asked.
 */
export function deletionNotice(
  name: string,
  scheduledFor: unknown,
): { title: string; text: string } | null {
  if (!scheduledFor) return null
  return {
    title: `${name} asked for their account to be deleted`,
    text: `The account is off now. On ${formatDay(scheduledFor)} their name, email, phone number and photos go for good. Only they can stop it, by signing in before then.`,
  }
}
