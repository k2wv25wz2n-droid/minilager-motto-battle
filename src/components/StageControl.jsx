
import { useState } from 'react'
import { Monitor, Swords, Network } from 'lucide-react'
import {
  doc,
  updateDoc,
  serverTimestamp
} from 'firebase/firestore'
import { db } from '../firebase'

export default function StageControl({ game }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const stage = game?.stageView || 'auto'

  if (!game?.tournament) return null

  const options = [
    {
      id: 'auto',
      title: 'Automatische Live-Show',
      description: 'Duell, Countdown und Ergebnis',
      icon: Swords
    },
    {
      id: 'bracket',
      title: 'Turnierbaum',
      description: 'Alle Runden im Überblick',
      icon: Network
    }
  ]

  async function changeStage(nextStage) {
    setBusy(true)
    setError('')

    try {
      await updateDoc(
        doc(db, 'game', 'current'),
        {
          stageView: nextStage,
          updatedAt: serverTimestamp()
        }
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="stage-control">
      <div className="section-heading">
        <h3>Bühnensteuerung</h3>
        <Monitor size={20} />
      </div>

      <p>Wähle die aktuelle Beameransicht.</p>

      {error && (
        <div className="message error-message">
          {error}
        </div>
      )}

      <div className="stage-options">
        {options.map(option => {
          const Icon = option.icon
          const active = stage === option.id

          return (
            <button
              key={option.id}
              className={
                `stage-option ${active ? 'selected' : ''}`
              }
              disabled={busy}
              aria-pressed={active}
              onClick={() => changeStage(option.id)}
            >
              <Icon size={25} />

              <div>
                <strong>{option.title}</strong>
                <small>{option.description}</small>
              </div>

              {active && (
                <span className="stage-live">
                  LIVE
                </span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
