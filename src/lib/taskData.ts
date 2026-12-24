import {
  AdminSetTaskSuspended,
  AdminTask,
  AdminTaskPhotos,
  AdminUpdateTask,
} from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import type {
  AdminSetTaskSuspendedMutation,
  AdminTaskPhotosQuery,
  AdminTaskQuery,
  AdminUpdateTaskInput,
  AdminUpdateTaskMutation,
} from '@codegen/schema'

/** One task with who posted it, its quotes and bookings, and what happened. */
export type Dossier = AdminTaskQuery['adminTask']

export type Task = Dossier['task']

export type Quote = Dossier['quotes'][number]

export type Booking = Dossier['orders'][number]

/** Null: there is no such task. */
export async function loadTask(id: string): Promise<Dossier | null> {
  try {
    const result = await apolloClient.query<AdminTaskQuery>({
      query: AdminTask,
      variables: { id },
      fetchPolicy: 'network-only',
    })
    return result.data?.adminTask ?? null
  } catch (err) {
    if (graphqlErrorMessage(err) === 'TASK_NOT_FOUND') return null
    throw err
  }
}

/** The addresses of its photos, in the order the customer gave them. */
export async function loadTaskPhotos(id: string): Promise<string[] | null> {
  const result = await apolloClient.query<AdminTaskPhotosQuery>({
    query: AdminTaskPhotos,
    variables: { id },
    // It asks for less of the same thing as `AdminTask`, and must not replace it.
    fetchPolicy: 'no-cache',
  })
  return result.data?.adminTask.task.images ?? null
}

const NOT_SENT = 'The API did not send the task back.'

export async function saveTask(
  id: string,
  input: AdminUpdateTaskInput,
): Promise<Task> {
  const result = await apolloClient.mutate<AdminUpdateTaskMutation>({
    mutation: AdminUpdateTask,
    variables: { id, input },
  })
  const task = result.data?.adminUpdateTask
  if (!task) throw new Error(NOT_SENT)
  return task
}

export async function setTaskSuspended(
  id: string,
  suspended: boolean,
): Promise<Task> {
  const result = await apolloClient.mutate<AdminSetTaskSuspendedMutation>({
    mutation: AdminSetTaskSuspended,
    variables: { id, suspended },
  })
  const task = result.data?.adminSetTaskSuspended
  if (!task) throw new Error(NOT_SENT)
  return task
}
