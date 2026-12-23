/**
 * What the dot before a state looks like (`StateWord`). The word says what it
 * is: the dot is for finding it in a long list.
 */
export type StateTone =
  /** A green ring: going on, and nothing is settled yet. */
  | 'open'
  /** Green. */
  | 'done'
  /** Grey: over, and nothing to do. */
  | 'off'
  /** A grey ring: not begun. */
  | 'draft'
  /** Amber: someone has to do something. */
  | 'warn'
  /** Red: stopped. */
  | 'bad'
  /** No dot. */
  | 'plain'
