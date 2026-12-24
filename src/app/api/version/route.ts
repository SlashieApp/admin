// Written once, when it is built. The build that is live is the one that answers.
export const dynamic = 'force-static'

/** When this build was made. `next dev` has none: it changes all the time. */
const BUILD =
  process.env.NODE_ENV === 'production' ? new Date().toISOString() : ''

export function GET() {
  return Response.json({ build: BUILD })
}
