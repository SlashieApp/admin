type Account = {
  worker?: object | null
  disabled?: boolean | null
  deletionScheduledFor?: unknown
}

/**
 * Whether someone works on Slashie, and what is wrong with their account.
 * Slashie disables one, and a person can ask for theirs to be deleted. Both can
 * be true at once.
 */
export function AccountPills({ user }: { user: Account }) {
  return (
    <>
      {user.worker ? (
        <span className="pill pill-ok">Worker</span>
      ) : (
        <span className="pill">Not a worker</span>
      )}
      {user.disabled ? <span className="pill pill-bad">Disabled</span> : null}
      {user.deletionScheduledFor ? (
        <span className="pill pill-warn">Leaving</span>
      ) : null}
    </>
  )
}
