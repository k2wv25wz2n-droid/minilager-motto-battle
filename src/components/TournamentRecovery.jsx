
import { useState } from 'react'
import { RotateCcw, Undo2 } from 'lucide-react'
import {
  collection,
  doc,
  getDocFromServer,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { db } from '../firebase'

export default function TournamentRecovery({
  game,
  match
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const tournament = game?.tournament

  if (!tournament) return null

  async function execute(action) {
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      await action()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function prepareRecovery(
    nextTournament,
    expectedGame,
    attempt = 1
  ) {
    const current =
      nextTournament.matches[nextTournament.matchIndex]

    if (!current || current.options.length !== 2) {
      throw new Error(
        'Das Duell konnte nicht wiederhergestellt werden.'
      )
    }

    const gameRef = doc(db, 'game', 'current')
    const matchRef = doc(collection(db, 'matches'))

    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(gameRef)
      const latest = snapshot.data()

      if (
        latest?.phase !== expectedGame.phase ||
        latest?.activeMatchId !== expectedGame.activeMatchId
      ) {
        throw new Error(
          'Der Spielstand wurde zwischenzeitlich verändert.'
        )
      }

      transaction.set(matchRef, {
        options: current.options,
        roundName: nextTournament.roundName,
        roundNumber: nextTournament.roundNumber,
        matchNumber: nextTournament.matchIndex + 1,
        attempt,
        status: 'prepared',
        voteCount: 0,
        recovery: true,
        createdAt: serverTimestamp()
      })

      transaction.update(gameRef, {
        tournament: nextTournament,
        activeMatchId: matchRef.id,
        phase: 'duel_intro',
        winnerId: null,
        updatedAt: serverTimestamp()
      })
    })
  }

  function repeatMatch() {
    if (!match || game.phase === 'winner') return

    if (!window.confirm(
      'Dieses Duell wiederholen? Die bisherigen Stimmen zählen dann nicht mehr.'
    )) return

    execute(async () => {
      const nextTournament = {
        ...tournament,
        winnerId: null,
        matches: tournament.matches.map(
          (item, index) =>
            index === tournament.matchIndex
              ? { ...item, winnerId: null }
              : item
        )
      }

      await prepareRecovery(
        nextTournament,
        game,
        (match.attempt || 1) + 1
      )

      setSuccess(
        'Das Duell wurde neu vorbereitet.'
      )
    })
  }

  function undoMatch() {
    if (!tournament.history?.length) return

    if (!window.confirm(
      'Zum vorherigen Duell zurückkehren? Der nachfolgende Turnierfortschritt wird verworfen.'
    )) return

    execute(async () => {
      const snapshot = await getDocFromServer(
        doc(db, 'game', 'current')
      )

      const latest = snapshot.data()

      if (
        latest?.phase !== game.phase ||
        latest?.activeMatchId !== game.activeMatchId
      ) {
        throw new Error(
          'Der Spielstand wurde zwischenzeitlich verändert.'
        )
      }

      const currentTournament = latest.tournament
      const history = [...currentTournament.history]
      const previous = history.pop()

      if (!previous?.options?.length) {
        throw new Error(
          'Kein vorheriges Duell vorhanden.'
        )
      }

      const sameRound =
        previous.roundName ===
        currentTournament.roundName

      if (!sameRound) {
        throw new Error(
          'Ein Undo über eine Rundengrenze ist noch nicht verfügbar.'
        )
      }

      const previousIndex =
        game.phase === 'winner'
          ? currentTournament.matchIndex
          : currentTournament.matchIndex - 1

      if (previousIndex < 0) {
        throw new Error(
          'Das vorherige Duell konnte nicht zugeordnet werden.'
        )
      }

      const nextTournament = {
        ...currentTournament,
        matchIndex: previousIndex,
        winnerId: null,
        history,
        matches: currentTournament.matches.map(
          (item, index) =>
            index >= previousIndex
              ? { ...item, winnerId: null }
              : item
        )
      }

      await prepareRecovery(
        nextTournament,
        latest
      )

      setSuccess(
        'Das vorherige Duell wurde wiederhergestellt.'
      )
    })
  }

  const lastHistory =
    tournament.history?.[
      tournament.history.length - 1
    ]

  const canUndo =
    Boolean(lastHistory) &&
    lastHistory.roundName === tournament.roundName &&
    (
      game.phase === 'winner' ||
      tournament.matchIndex > 0
    )

  return (
    <section style={{ marginTop: 30 }}>
      <div className="section-heading">
        <h3>Fehlerkorrektur</h3>
        <Undo2 size={20} />
      </div>

      <p>
        Korrigiere ein Duell, ohne das gesamte
        Turnier zurückzusetzen.
      </p>

      {error && (
        <div className="message error-message">
          {error}
        </div>
      )}

      {success && (
        <div className="message success-message">
          {success}
        </div>
      )}

      <button
        className="admin-action"
        disabled={
          busy ||
          !match ||
          game.phase === 'winner'
        }
        onClick={repeatMatch}
      >
        Aktuelles Duell wiederholen
        <RotateCcw size={18} />
      </button>

      <button
        className="admin-action"
        disabled={busy || !canUndo}
        onClick={undoMatch}
      >
        Vorheriges Duell wiederherstellen
        <Undo2 size={18} />
      </button>

      {!canUndo && (
        <p style={{ fontSize: 12 }}>
          Undo ist aktuell nur innerhalb
          derselben Turnierrunde verfügbar.
        </p>
      )}
    </section>
  )
}
