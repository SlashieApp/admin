/** Whether someone folded the menu to its icons. Kept in this browser. */
const KEY = 'slashie-admin-menu'

export function readFolded(): boolean {
  try {
    return window.localStorage.getItem(KEY) === 'folded'
  } catch {
    // Storage can be switched off. The menu then opens with its words.
    return false
  }
}

export function saveFolded(folded: boolean) {
  try {
    if (folded) window.localStorage.setItem(KEY, 'folded')
    else window.localStorage.removeItem(KEY)
  } catch {
    // It stays as it is until the panel is loaded again.
  }
}
