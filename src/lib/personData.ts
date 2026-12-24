import {
  AdminEndWorkerPro,
  AdminSetUserDisabled,
  AdminSetWorkerPro,
  AdminUpdateUser,
  AdminUserDetail,
  AdminWorkerWork,
} from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { readReports } from '@/lib/reportInbox'
import { toAdminReportsVariables, type ReportPage } from '@/lib/reports'
import {
  buildAdminUpdateUserInput,
  type UserEditFormValues,
} from '@/lib/userInput'
import type {
  AdminEndWorkerProMutation,
  AdminSetUserDisabledMutation,
  AdminSetWorkerProMutation,
  AdminUpdateUserMutation,
  AdminUserDetailQuery,
  AdminWorkerWorkQuery,
} from '@codegen/schema'

export type Person = AdminUserDetailQuery['adminUsers']['items'][number]

export type PersonWorker = NonNullable<Person['worker']>

/** Everything about one person that their page shows at once. Null: there is no such person. */
export async function loadPerson(id: string): Promise<Person | null> {
  try {
    const result = await apolloClient.query<AdminUserDetailQuery>({
      query: AdminUserDetail,
      variables: { id },
      fetchPolicy: 'network-only',
    })
    return result.data?.adminUsers.items[0] ?? null
  } catch (err) {
    // What it says of an id that is cut short.
    if (graphqlErrorMessage(err) === 'USER_NOT_FOUND') return null
    throw err
  }
}

/** The most quotes the API gives. It has no next page of them. */
export const QUOTES_READ = 100

export type WorkerWork = NonNullable<
  AdminWorkerWorkQuery['adminUsers']['items'][number]['worker']
>

/** What a worker quoted for, and what people wrote about them. */
export async function loadWorkerWork(id: string): Promise<WorkerWork | null> {
  const result = await apolloClient.query<AdminWorkerWorkQuery>({
    query: AdminWorkerWork,
    variables: { id, quotes: QUOTES_READ },
    fetchPolicy: 'network-only',
  })
  return result.data?.adminUsers.items[0]?.worker ?? null
}

/** The newest reports about someone and what they posted or wrote, in any state. */
export function loadReportsAbout(id: string): Promise<ReportPage> {
  return readReports(
    toAdminReportsVariables({ status: 'ALL', targetType: 'ALL', about: id }),
  )
}

/** What the API sends back after a change: all but what only the page reads. */
export type PersonChange = AdminUpdateUserMutation['adminUpdateUser']

/** The person with that change, and with what it does not say as it was. */
export function changed(person: Person, change: PersonChange): Person {
  return {
    ...person,
    ...change,
    profile: { ...person.profile, ...change.profile },
    worker: person.worker,
  }
}

const NOT_SENT = 'The API did not send the person back.'

export async function savePerson(
  id: string,
  values: UserEditFormValues,
  /** As the form had them when nothing was typed yet. */
  saved: UserEditFormValues,
): Promise<PersonChange> {
  const result = await apolloClient.mutate<AdminUpdateUserMutation>({
    mutation: AdminUpdateUser,
    variables: { id, input: buildAdminUpdateUserInput(values, saved) },
  })
  const person = result.data?.adminUpdateUser
  if (!person) throw new Error(NOT_SENT)
  return person
}

export async function setPersonDisabled(
  id: string,
  disabled: boolean,
): Promise<PersonChange> {
  const result = await apolloClient.mutate<AdminSetUserDisabledMutation>({
    mutation: AdminSetUserDisabled,
    variables: { id, disabled },
  })
  const saved = result.data?.adminSetUserDisabled
  if (!saved) throw new Error(NOT_SENT)
  return saved
}

/** Null: with no end. */
export async function givePro(userId: string, until: Date | null) {
  await apolloClient.mutate<AdminSetWorkerProMutation>({
    mutation: AdminSetWorkerPro,
    variables: { userId, until: until?.toISOString() ?? null },
  })
}

export async function endPro(userId: string) {
  await apolloClient.mutate<AdminEndWorkerProMutation>({
    mutation: AdminEndWorkerPro,
    variables: { userId },
  })
}
