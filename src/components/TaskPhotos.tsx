'use client'

import { ChevronLeft, ChevronRight, ImageOff, X } from 'lucide-react'
import { useState } from 'react'

import { Layer } from '@/components/Layer'
import { LoadError } from '@/components/LoadError'

/** The photos someone gave with their task. Each opens large, over the page. */
export function TaskPhotos({
  photos,
  error,
  onRetry,
}: {
  /** Their addresses. Null while they are read. */
  photos: readonly string[] | null
  error: string | null
  onRetry: () => void
}) {
  const [open, setOpen] = useState(false)
  /** The one that is large. It is still there while the layer goes away. */
  const [chosen, setChosen] = useState(0)

  if (error) {
    return (
      <LoadError onRetry={onRetry}>
        The photos could not be loaded. {error}
      </LoadError>
    )
  }
  if (!photos?.length) return null

  const count = photos.length
  // There can be fewer once the page has loaded again.
  const at = Math.min(chosen, count - 1)
  const nameOf = (index: number) => `Photo ${index + 1} of ${count}`
  const move = (steps: number) => setChosen((at + steps + count) % count)

  return (
    <>
      <ul className="photos" aria-label="Photos">
        {photos.map((address, index) => (
          <li key={address}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                setChosen(index)
                setOpen(true)
              }}
            >
              <Photo address={address} name={nameOf(index)} />
            </button>
          </li>
        ))}
      </ul>
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="photo"
        label="Photos of this task"
      >
        <div
          className="photo-view"
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') move(-1)
            if (event.key === 'ArrowRight') move(1)
          }}
        >
          <div className="photo-large">
            <Photo key={photos[at]} address={photos[at]} name={nameOf(at)} />
          </div>
          <button
            type="button"
            className="round photo-close"
            aria-label="Close"
            data-autofocus
            onClick={() => setOpen(false)}
          >
            <X size={18} aria-hidden />
          </button>
          {count > 1 ? (
            <div className="photo-foot">
              <button
                type="button"
                className="round"
                aria-label="Previous photo"
                onClick={() => move(-1)}
              >
                <ChevronLeft size={18} aria-hidden />
              </button>
              <p aria-live="polite">{nameOf(at)}</p>
              <button
                type="button"
                className="round"
                aria-label="Next photo"
                onClick={() => move(1)}
              >
                <ChevronRight size={18} aria-hidden />
              </button>
            </div>
          ) : null}
        </div>
      </Layer>
    </>
  )
}

function Photo({ address, name }: { address: string; name: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return (
      <span className="photo-none">
        <ImageOff size={20} aria-hidden />
        <span>
          <span className="visually-hidden">{name}. </span>
          Could not be shown
        </span>
      </span>
    )
  }
  return (
    // Not `next/image`: that takes only the hosts it is told about, and breaks
    // the page over any other. Where the API keeps the photos can change.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={address}
      alt={name}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  )
}
