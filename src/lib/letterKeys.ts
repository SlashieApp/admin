/**
 * Whether single letters work in the Inbox: J, K, R, D and Z. They are on until
 * someone turns them off, as speech software and a hand on the keyboard can
 * press them by mistake. Kept in this browser.
 */
const KEY = 'slashie-admin-letter-keys'

export function readLetterKeys(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== 'off'
  } catch {
    // Storage can be switched off.
    return true
  }
}

export function saveLetterKeys(on: boolean) {
  try {
    if (on) window.localStorage.removeItem(KEY)
    else window.localStorage.setItem(KEY, 'off')
  } catch {
    // It stays as it is until the panel is loaded again.
  }
}
