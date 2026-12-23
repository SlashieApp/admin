type Account = {
  disabled?: boolean | null
  deletionScheduledFor?: unknown
}

/**
 * Active, or why not. Slashie disables an account, and a person can ask for
 * theirs to be deleted. Both can be true at once.
 */
export function AccountPills({ user }: { user: Account }) {
  const leaving = Boolean(user.deletionScheduledFor)
  if (!user.disabled && !leaving) {
    return <span className="pill pill-ok">Active</span>
  }
  return (
    <span className="pills">
      {user.disabled ? <span className="pill pill-warn">Disabled</span> : null}
      {leaving ? <span className="pill pill-warn">Leaving</span> : null}
    </span>
  )
}
