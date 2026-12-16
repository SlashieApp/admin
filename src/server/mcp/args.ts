export class ToolInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ToolInputError'
  }
}

export function argsOf(
  value: unknown,
  allowed: readonly string[],
): Record<string, unknown> {
  if (value === undefined || value === null) return {}
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new ToolInputError('Arguments must be an object.')
  }
  const record = value as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) {
      throw new ToolInputError(`Unknown argument "${key}".`)
    }
  }
  return record
}

export function requireConfirm(
  record: Record<string, unknown>,
  because: string,
): void {
  if (record.confirm !== true) {
    throw new ToolInputError(`Pass confirm: true. ${because}`)
  }
}

export function optString(record: Record<string, unknown>, key: string): string {
  if (!(key in record) || record[key] === undefined) return ''
  if (typeof record[key] !== 'string') {
    throw new ToolInputError(`${key} must be a string.`)
  }
  return (record[key] as string).trim()
}

export function requireId(record: Record<string, unknown>, key = 'id'): string {
  const id = optString(record, key)
  if (!id) throw new ToolInputError(`${key} is required.`)
  if (id.length > 200) throw new ToolInputError(`${key} is too long.`)
  return id
}

export function optBoolean(
  record: Record<string, unknown>,
  key: string,
): boolean | undefined {
  if (!(key in record) || record[key] === undefined) return undefined
  if (typeof record[key] !== 'boolean') {
    throw new ToolInputError(`${key} must be a boolean.`)
  }
  return record[key] as boolean
}

export function requireBoolean(
  record: Record<string, unknown>,
  key: string,
): boolean {
  const value = optBoolean(record, key)
  if (value === undefined) throw new ToolInputError(`${key} is required.`)
  return value
}

export function optEnum<T extends string>(
  record: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
): T | undefined {
  if (!(key in record) || record[key] === undefined) return undefined
  const value = record[key]
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
    throw new ToolInputError(
      `${key} must be one of ${allowed.join(', ')}.`,
    )
  }
  return value as T
}

export function optInt(
  record: Record<string, unknown>,
  key: string,
  bounds: { min: number; max: number },
): number | undefined {
  if (!(key in record) || record[key] === undefined) return undefined
  const value = record[key]
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < bounds.min ||
    value > bounds.max
  ) {
    throw new ToolInputError(
      `${key} must be a whole number from ${bounds.min} to ${bounds.max}.`,
    )
  }
  return value
}

/** Page size. Defaults to the panel table size. */
export function pageSize(record: Record<string, unknown>): number {
  return optInt(record, 'first', { min: 1, max: 100 }) ?? 25
}

/** `YYYY-MM-DD`, or `''` when omitted. Invalid dates are rejected, not dropped. */
export function optDay(record: Record<string, unknown>, key: string): string {
  const raw = optString(record, key)
  if (!raw) return ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new ToolInputError(`${key} must be YYYY-MM-DD.`)
  }
  return raw
}

export function optNumber(
  record: Record<string, unknown>,
  key: string,
): number | undefined {
  if (!(key in record) || record[key] === undefined) return undefined
  const value = record[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ToolInputError(`${key} must be a number.`)
  }
  return value
}

export function stringList(value: unknown, key: string): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) {
    throw new ToolInputError(`${key} must be an array of strings.`)
  }
  return value.map((item, index) => {
    if (typeof item !== 'string' || !item.trim()) {
      throw new ToolInputError(`${key}[${index}] must be a non-empty string.`)
    }
    return item.trim()
  })
}
