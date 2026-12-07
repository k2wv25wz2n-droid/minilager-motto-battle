
import { useEffect, useState } from 'react'
import {
  CheckCircle, Circle, Swords, Trophy
} from 'lucide-react'
import {
  doc, onSnapshot, setDoc, serverTimestamp
} from 'firebase/firestore'
import { db } from '../firebase'
import { getMotto, getRemaining } from './tournament'

export default function TournamentParticipant({
  user,
  game,
  match,
  mottos
}) {
  const [selected, setSelected] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const timer = setInterval(
      () => setNow(Date.now()),
      250
    )

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    setSelected(null)
    setSubmitted(false)
    setReady(false)
    setError('')

    if (!user || !match?.id) return

    return onSnapshot(
      doc(db, 'matches', match.id, 'votes', user.uid),
      snapshot => {
        if (snapshot.exists()) {
          setSelected(snapshot.data().choice)
          setSubmitted(true)
        }

        setReady(true)
      },
      err => setError(err.message)
    )
  }, [user, match?.id])

  const remaining = getRemaining(match?.endsAt, now)

  const open =
    game.phase === 'voting' &&
    match?.status === 'open' &&
    remaining > 0

  async function submitVote() {
    if (
      !open ||
      !selected ||
      !ready ||
      submitted ||
      busy
    ) return

    setBusy(true)
    setError('')

    try {
      await setDoc(
        doc(
          db,
          'matches',
          match.id,
          'votes',
          user.uid
        ),
        {
          choice: selected,
          createdAt: serverTimestamp()
        }
      )

      setSubmitted(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (game.phase === 'winner') {
    return (
      <div className="waiting">
        <Trophy size={56} />
        <h2>Unser Siegermotto!</h2>
        <h3>
          {getMotto(mottos, game.winnerId).title}
        </h3>
      </div>
    )
  }

  if (!match || match.id !== game.activeMatchId) {
    return (
      <div className="waiting">
        Duell wird geladen …
      </div>
    )
  }

  return (
    <section className="qualification">
      <div className="eyebrow">
        {match.roundName}
      </div>

      <h2>
        {match.attempt > 1
          ? 'Stichwahl'
          : match.roundName}
      </h2>

      <p>Duell {match.matchNumber}</p>

      {error && (
        <div className="message error-message">
          {error}
        </div>
      )}

      {game.phase === 'voting' && (
        <div className="qualification-timer">
          {remaining}s
        </div>
      )}

      {game.phase === 'duel_intro' && (
        <div className="waiting">
          <Swords size={32} />
          Die Abstimmung beginnt gleich.
        </div>
      )}

      {match.options.map((id, index) => {
        const item = getMotto(mottos, id)

        return (
          <button
            key={id}
            className="motto-card"
            style={{
              width: '100%',
              color: 'white',
              borderColor: selected === id
                ? '#a5b4fc'
                : index === 0
                  ? '#3b82f655'
                  : '#f9731655',
              background: selected === id
                ? '#6366f133'
                : '#ffffff06'
            }}
            aria-pressed={selected === id}
            disabled={
              !open || submitted || busy || !ready
            }
            onClick={() => setSelected(id)}
          >
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12
            }}>
              <h3>{item.title}</h3>

              {selected === id
                ? <CheckCircle color="#a5b4fc" />
                : <Circle color="#64748b" />}
            </div>

            <p>{item.description}</p>

            {item.ideas && (
              <div className="motto-ideas">
                <span>PROGRAMMIDEEN</span>
                <p>{item.ideas}</p>
              </div>
            )}

            {match.status === 'revealed' && (
              <h3>
                {index === 0
                  ? match.scoreA
                  : match.scoreB} Stimmen
              </h3>
            )}
          </button>
        )
      })}

      {open && !submitted && (
        <button
          className="primary-button"
          style={{ width: '100%' }}
          disabled={!selected || !ready || busy}
          onClick={submitVote}
        >
          Stimme verbindlich abgeben
        </button>
      )}

      {submitted && game.phase === 'voting' && (
        <div className="waiting">
          <CheckCircle size={40} />
          Deine Stimme wurde gespeichert!
        </div>
      )}

      {(
        game.phase === 'duel_closed' ||
        (game.phase === 'voting' && remaining === 0)
      ) && (
        <div className="waiting">
          Warte auf die Ergebnisenthüllung.
        </div>
      )}

      {game.phase === 'duel_result' &&
        match.status === 'revealed' && (
        <div className="waiting">
          <Trophy size={40} />

          {match.tie
            ? 'Gleichstand – es folgt eine Stichwahl!'
            : getMotto(mottos, match.winnerId).title +
              ' ist weiter!'}
        </div>
      )}
    </section>
  )
}
