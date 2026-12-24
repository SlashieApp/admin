import Image from 'next/image'

import { Card } from '@/components/Card'
import { slashieMarkSrc } from '@/lib/brand'

/** The card that Messages shows in Slashie's own thread, on the website and in the app. */
export function AnnouncementPreview({
  title,
  body,
  picture,
  onBroken,
}: {
  title: string
  body: string
  /** The address of a picture that can be shown. */
  picture: string | null
  onBroken: (address: string) => void
}) {
  return (
    <Card title="How it looks in Messages">
      <div className="thread">
        <p className="thread-from">
          <Image src={slashieMarkSrc()} alt="" width={24} height={24} unoptimized />
          Slashie
        </p>
        <div className="thread-card">
          {picture ? (
            // Not `next/image`: that takes only the hosts it is told about.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={picture}
              src={picture}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => onBroken(picture)}
            />
          ) : null}
          <p className="thread-title">
            <strong>{title.trim() || 'Title'}</strong>
            <span className="meta">Now</span>
          </p>
          <p className="thread-body">{body.trim() || 'Message'}</p>
        </div>
      </div>
    </Card>
  )
}
