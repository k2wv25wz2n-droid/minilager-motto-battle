
import { useEffect, useState } from 'react'
import { CheckCircle, Circle, Trophy } from 'lucide-react'
import {
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp
} from 'firebase/firestore'
import { db } from '../firebase'

export default function Qualification({
  user,
  round,
  mottos
}) {
  const [selected, setSelected] = useState([])
  const [submitted, setSubmitted] = useState(false)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())

  const remaining = Math.max(
    0,
    Math.ceil(
      ((round.endsAt?.toMillis() || 0) - now) / 1000
    )
  )

  const open = round.status === 'open' && remaining > 0

  const options = round.options
    .map(id => mottos.find(item => item.id === id))
    .filter(Boolean)

  useEffect(() => {
    const timer = setInterval(
      () => setNow(Date.now()),
      250
    )

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    setReady(false)
    setSelected([])
    setSubmitted(false)
    setError('')

    if (!user || !round.id) return

    return onSnapshot(
      doc(
        db,
        'qualifications',
        round.id,
        'votes',
        user.uid
      ),
      snapshot => {
        if (snapshot.exists()) {
          setSelected(snapshot.data().choices)
          setSubmitted(true)
        }

        setReady(true)
      },
      err => setError(err.message)
    )
  }, [user, round.id])

  function toggle(id) {
    if (!open || submitted || busy || !ready) return

    setSelected(previous => {
      if (previous.includes(id)) {
        return previous.filter(item => item !== id)
      }

      if (previous.length >= round.maxChoices) {
        return previous
      }

      return [...previous, id]
    })
  }

  async function submitVote() {
    if (
      !ready ||
      !open ||
      submitted ||
      busy ||
      selected.length === 0
    ) return

    setBusy(true)
    setError('')

    try {
      await setDoc(
        doc(
          db,
          'qualifications',
          round.id,
          'votes',
          user.uid
        ),
        {
          choices: selected,
          createdAt: serverTimestamp()
        }
      )

      setSubmitted(true)
    } catch (err) {
      setError(
        'Die Stimme konnte nicht gespeichert werden. ' +
        err.message
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="qualification">

      <div className="eyebrow">
        MOTTO BATTLE 2027
      </div>

      <h2>
        {round.type === 'tiebreak'
          ? 'Stichwahl'
          : 'Qualifikation'}
      </h2>

      <p>
        Wähle bis zu {round.maxChoices} Favoriten.
      </p>

      <div className="qualification-timer">
        {Math.floor(remaining / 60)
          .toString().padStart(2, '0')}
        :
        {(remaining % 60)
          .toString().padStart(2, '0')}
      </div>

      {error && (
        <div className="message error-message">
          {error}
        </div>
      )}

      {submitted ? (
        <div className="waiting">
          <CheckCircle size={48} />
          <h3>Stimme abgegeben!</h3>
          <p>Warte auf die Auswertung.</p>
        </div>
      ) : !ready ? (
        <div className="waiting">
          Abstimmung wird geladen …
        </div>
      ) : !open ? (
        <div className="waiting">
          <Trophy size={36} />
          Abstimmung beendet.
        </div>
      ) : (
        <>
          <div className="section-heading">
            <h3>Deine Favoriten</h3>
            <span>
              {selected.length}/{round.maxChoices}
            </span>
          </div>

          {options.map(item => (
            <button
              key={item.id}
              type="button"
              className="motto-card"
              onClick={() => toggle(item.id)}
              disabled={busy}
              aria-pressed={selected.includes(item.id)}
              style={{
                width: '100%',
                color: 'white',
                cursor: 'pointer',
                borderColor: selected.includes(item.id)
                  ? '#a5b4fc'
                  : '#ffffff15',
                background: selected.includes(item.id)
                  ? '#6366f133'
                  : '#ffffff06'
              }}
            >
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px'
              }}>
                <h3>{item.title}</h3>

                {selected.includes(item.id)
                  ? <CheckCircle color="#a5b4fc" />
                  : <Circle color="#64748b" />}
              </div>

              {item.description && (
                <p>{item.description}</p>
              )}

              {item.ideas && (
                <div className="motto-ideas">
                  <span>PROGRAMMIDEEN</span>
                  <p>{item.ideas}</p>
                </div>
              )}
            </button>
          ))}

          <button
            className="primary-button"
            style={{ width: '100%' }}
            disabled={busy || selected.length === 0}
            onClick={submitVote}
          >
            {busy
              ? 'Wird gespeichert …'
              : 'Stimme verbindlich abgeben'}
          </button>
        </>
      )}
    </div>
  )
}
