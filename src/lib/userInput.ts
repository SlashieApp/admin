import type { FormProblem } from '@/lib/useFormValues'

export type UserEditFormValues = {
  name: string
  contactNumber: string
  emailVerified: boolean
  phoneVerified: boolean
}

export type UserEditSource = {
  emailVerified?: boolean | null
  phoneVerified?: boolean | null
  profile?: {
    name?: string | null
    contactNumber?: string | null
  } | null
}

export type AdminUpdateUserInput = Partial<UserEditFormValues>

export function userToFormValues(user: UserEditSource): UserEditFormValues {
  return {
    name: user.profile?.name?.trim() ?? '',
    contactNumber: user.profile?.contactNumber?.trim() ?? '',
    emailVerified: Boolean(user.emailVerified),
    phoneVerified: Boolean(user.phoneVerified),
  }
}

/** Nobody has verified a new number yet, so with one the tick goes. */
export function withContactNumber(
  contactNumber: string,
  saved: UserEditFormValues,
): Pick<UserEditFormValues, 'contactNumber' | 'phoneVerified'> {
  const isSaved = contactNumber.trim() === saved.contactNumber
  return { contactNumber, phoneVerified: isSaved && saved.phoneVerified }
}

/**
 * Only what was changed: the API leaves the rest as it is. An empty text clears
 * what is there. Null would not, the API passes over it.
 */
export function buildAdminUpdateUserInput(
  values: UserEditFormValues,
  saved: UserEditFormValues,
): AdminUpdateUserInput {
  const input: AdminUpdateUserInput = {}
  const name = values.name.trim()
  const contactNumber = values.contactNumber.trim()
  if (name !== saved.name) input.name = name
  const hasNewNumber = contactNumber !== saved.contactNumber
  if (hasNewNumber) input.contactNumber = contactNumber
  if (values.emailVerified !== saved.emailVerified) {
    input.emailVerified = values.emailVerified
  }
  // With a new number the API takes the tick away by itself.
  if (values.phoneVerified !== (saved.phoneVerified && !hasNewNumber)) {
    input.phoneVerified = values.phoneVerified
  }
  return input
}

const PROBLEMS: Record<string, FormProblem> = {
  INVALID_PHONE_NUMBER: {
    field: 'contactNumber',
    text: 'Enter a phone number, for example 07700 900123 or +44 7700 900123.',
  },
  'Phone number is already in use': {
    field: 'contactNumber',
    text: 'Another account has this phone number.',
  },
}

/** Why the API did not save it, and which field that is about. */
export function userEditProblem(message: string): FormProblem {
  return PROBLEMS[message.trim()] ?? { field: null, text: message }
}

export function isWorkerUser(
  user: { worker?: { id?: string | null } | null } | null | undefined,
): boolean {
  return Boolean(user?.worker?.id)
}
