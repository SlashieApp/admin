'use client'

import { Eye, Mail, MailCheck, Undo2 } from 'lucide-react'
import Link from 'next/link'
import { useContext, useId } from 'react'

import { Facts } from '@/components/Card'
import { CopyButton } from '@/components/CopyButton'
import { EmailText } from '@/components/EmailText'
import {
  BarButton,
  BarLink,
  InboxPlace,
  ItemBar,
  ItemTop,
  LoadedPart,
  Said,
  useItemMenu,
} from '@/components/InboxItem'
import { analyseFeedback } from '@/lib/ai/questions'
import { shortWhen } from '@/lib/dossier'
import {
  categoryLabel,
  ratingLabel,
  submitterHref,
  submitterLabel,
  type FeedbackDraftReply,
  type FeedbackStatus,
} from '@/lib/feedback'
import { loadFeedbackDraftReply } from '@/lib/feedbackInbox'
import {
  itemKey,
  itemShow,
  itemState,
  type FeedbackItem,
} from '@/lib/inbox'
import { mailLink } from '@/lib/mailLink'
import { publicPageUrl } from '@/lib/publicLinks'
import { useDraft } from '@/lib/useDraft'
import { useOpenRow } from '@/lib/useOpenRow'

type Reply = {
  /** Undefined until someone changes what the API wrote. */
  subject?: string
  message?: string
  /** It was opened in the email app, so what is left is to say so. */
  isMailed?: boolean
}

/** One feedback message in the Inbox, with a reply to send. */
export function FeedbackDetail({
  item,
  saving,
  onStatus,
}: {
  item: FeedbackItem
  saving: boolean
  onStatus: (status: FeedbackStatus) => void
}) {
  const { row } = item
  const { bar } = useContext(InboxPlace)
  const href = submitterHref(row)
  const isSettled = itemShow(item) === 'settled'

  const draft = useOpenRow<FeedbackDraftReply>({
    id: row.id,
    load: loadFeedbackDraftReply,
  })
  const [reply, change] = useDraft<Reply>(itemKey(item), {})
  // Without a draft they still get their address, and write the rest there.
  const mailto = mailLink(row.email, {
    subject: reply.subject ?? draft.row?.subject ?? '',
    body: reply.message ?? draft.row?.bodyText ?? '',
  })

  function openMail() {
    // After the link has done its work, as it leaves the bar then.
    window.setTimeout(() => {
      change({ isMailed: true })
      window.requestAnimationFrame(() => bar?.querySelector('button')?.focus())
    })
  }

  const markReplied = {
    label: 'Mark as replied',
    icon: MailCheck,
    onChoose: () => onStatus('REPLIED'),
  }
  const menu = useItemMenu(
    item,
    analyseFeedback({
      id: row.id,
      category: row.category,
      name: submitterLabel(row),
    }),
    [
      reply.isMailed ? null : markReplied,
      row.status === 'REVIEWED'
        ? {
            label: 'Mark as waiting',
            icon: Undo2,
            onChoose: () => onStatus('OPEN'),
          }
        : {
            label: 'Mark as reviewed',
            icon: Eye,
            onChoose: () => onStatus('REVIEWED'),
          },
    ],
  )

  return (
    <>
      <ItemTop item={item}>
        {categoryLabel(row.category)} · sent {shortWhen(row.createdAt)}
      </ItemTop>
      <div>
        <h2>{submitterLabel(row)}</h2>
        <p className="inbox-from">
          <a href={mailLink(row.email)} className="inline-link">
            <EmailText email={row.email} />
          </a>
          <CopyButton
            value={row.email}
            what="the email address"
            className="link-button"
          />
          {href ? (
            <Link href={href} className="inline-link">
              Open the person page
            </Link>
          ) : (
            <span className="muted">Sent without an account</span>
          )}
        </p>
      </div>
      <Said who="Their message" words={row.message} />
      <Facts
        facts={[
          row.rating ? ['Rating', ratingLabel(row.rating)] : null,
          row.pageUrl
            ? ['Sent from', <PageLink key="page" href={row.pageUrl} />]
            : null,
          [
            'Automatic thank you email',
            row.ackEmailSentAt ? shortWhen(row.ackEmailSentAt) : 'Not sent',
          ],
        ]}
      />
      {row.userAgent ? (
        <Facts facts={[['Browser', row.userAgent]]} />
      ) : null}
      <section className="inbox-box">
        <h3>Your reply</h3>
        <p className="meta">
          Nothing is sent from here. Open the reply in your email app, or copy
          it. Copy a long one, as some email apps cut it short.
        </p>
        <LoadedPart
          part={draft}
          loading="Loading the reply…"
          failed="The reply could not be loaded."
          gone="There is no reply for this message."
        >
          {({ subject, bodyText }) => (
            <ReplyForm
              subject={reply.subject ?? subject}
              message={reply.message ?? bodyText}
              onChange={change}
            />
          )}
        </LoadedPart>
        {reply.isMailed || isSettled ? (
          <div className="button-row">
            <a href={mailto} className="btn">
              <Mail size={16} aria-hidden />
              Open in email app
            </a>
          </div>
        ) : null}
      </section>
      {isSettled ? (
        <ItemBar>
          <span className="inbox-state">{itemState(item)}</span>
          <BarButton busy={saving} onPress={() => onStatus('OPEN')}>
            Put back in the inbox
          </BarButton>
        </ItemBar>
      ) : (
        <ItemBar menu={menu}>
          {reply.isMailed ? (
            <BarButton
              letter="R"
              primary
              busy={saving}
              onPress={() => onStatus('REPLIED')}
            >
              Mark as replied
            </BarButton>
          ) : (
            <BarLink
              href={mailto}
              letter="R"
              icon={Mail}
              busy={saving || draft.loading}
              onPress={openMail}
            >
              Open in email app
            </BarLink>
          )}
          <BarButton
            letter="D"
            busy={saving}
            onPress={() => onStatus('DISMISSED')}
          >
            Dismiss
          </BarButton>
        </ItemBar>
      )}
    </>
  )
}

/** What Slashie would write. It can be changed before it goes to the email app. */
function ReplyForm({
  subject,
  message,
  onChange,
}: {
  subject: string
  message: string
  onChange: (reply: Partial<Reply>) => void
}) {
  const id = useId()
  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-subject`}>Subject</label>
        <input
          id={`${id}-subject`}
          className="input"
          value={subject}
          onChange={(event) => onChange({ subject: event.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${id}-message`}>Message</label>
        <textarea
          id={`${id}-message`}
          className="textarea"
          rows={8}
          value={message}
          onChange={(event) => onChange({ message: event.target.value })}
        />
      </div>
      <div className="button-row">
        <CopyButton value={subject} label="Copy subject" />
        <CopyButton value={message} label="Copy message" />
      </div>
    </>
  )
}

function PageLink({ href }: { href: string }) {
  const page = publicPageUrl(href)
  if (!page) return href
  return (
    <a className="inline-link" href={page} target="_blank" rel="noreferrer">
      {page.replace(/^https?:\/\/(www\.)?/, '')}
    </a>
  )
}
