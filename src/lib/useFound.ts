'use client'

import type {
  AdminFindPeopleQuery,
  AdminFindTasksQuery,
} from '@codegen/schema'
import { useCallback, useEffect, useState } from 'react'

import { AdminFindPeople, AdminFindTasks } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { HITS_SHOWN, personHit, taskHit, type Hit } from '@/lib/quickSearch'
import {
  toAdminTaskListVariables,
  toAdminUserListVariables,
} from '@/lib/search'

export async function findPeople(text: string): Promise<Hit[]> {
  const result = await apolloClient.query<AdminFindPeopleQuery>({
    query: AdminFindPeople,
    variables: toAdminUserListVariables(text, HITS_SHOWN),
    fetchPolicy: 'no-cache',
  })
  return result.data?.adminUsers.items.map(personHit) ?? []
}

export async function findTasks(text: string): Promise<Hit[]> {
  const result = await apolloClient.query<AdminFindTasksQuery>({
    query: AdminFindTasks,
    variables: toAdminTaskListVariables(text, HITS_SHOWN),
    fetchPolicy: 'no-cache',
  })
  return result.data?.adminTasks.items.map(taskHit) ?? []
}

/** Long enough that a word being typed is one question and not six. */
const PAUSE_MS = 250

type Answer = {
  /** What it answers. Null before there is one. */
  text: string | null
  hits: Hit[]
  failed: boolean
}

const NO_ANSWER: Answer = { text: null, hits: [], failed: false }

/**
 * What a search finds while someone types. The last answer stays, dimmed, until
 * the next one is there. People and tasks are asked for one by one, so one that
 * fails never empties the other.
 */
export function useFound(
  text: string,
  /** The same function each time, or it asks again. */
  find: (text: string) => Promise<Hit[]>,
  /** Also asks before anything is typed: `find` then gets an empty text. */
  { atStart = false } = {},
) {
  const [answer, setAnswer] = useState(NO_ANSWER)
  const [tries, setTries] = useState(0)
  const isAsked = atStart || text !== ''

  useEffect(() => {
    if (!isAsked) return
    let dropped = false
    const timer = window.setTimeout(() => {
      find(text).then(
        (hits) => {
          if (!dropped) setAnswer({ text, hits, failed: false })
        },
        () => {
          if (!dropped) setAnswer({ text, hits: [], failed: true })
        },
      )
    }, text ? PAUSE_MS : 0)
    return () => {
      dropped = true
      window.clearTimeout(timer)
    }
  }, [text, isAsked, find, tries])

  const retry = useCallback(() => {
    setAnswer(NO_ANSWER)
    setTries((count) => count + 1)
  }, [])

  const isAnswer = answer.text === text
  return {
    hits: answer.hits,
    loading: isAsked && !isAnswer,
    failed: isAnswer && answer.failed,
    retry,
  }
}
