export type Result = { tone: 'ok' | 'error'; text: string }

/**
 * What came of a button, in the same row as the button. The region is always on
 * the page, so a screen reader reads what appears in it.
 */
export function ActionResult({ result }: { result: Result | null }) {
  return (
    <div className="action-result" role="status">
      {result ? (
        <p className={`banner banner-${result.tone}`}>{result.text}</p>
      ) : null}
    </div>
  )
}
