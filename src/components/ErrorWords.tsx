/** What a fault says of itself, small, for whoever has to mend it. */
export function ErrorWords({ error }: { error: Error & { digest?: string } }) {
  return (
    <p className="meta error-words">
      For whoever mends it:{' '}
      <code>
        {/* Of a fault on the server the browser gets only its number in the log. */}
        {error.digest ? `Server log ${error.digest}` : String(error)}
      </code>
    </p>
  )
}
