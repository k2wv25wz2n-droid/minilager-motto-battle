
import { useEffect, useState } from 'react'
import {
  Swords, Play, Square, Eye,
  ArrowRight, Trophy, Shuffle
} from 'lucide-react'
import {
  collection, doc, onSnapshot,
  getDocsFromServer, getDocFromServer,
  updateDoc, writeBatch,
  serverTimestamp, Timestamp
} from 'firebase/firestore'
import { db } from '../firebase'
import {
  createTournament,
  advanceTournament,
  getMotto,
  getRemaining
} from './tournament'

export default function TournamentAdmin({
  game,
  match,
  mottos,
  participants
}) {
  const [duration, setDuration] = useState(30)
  const [votes, setVotes] = useState([])
  const [votesReady, setVotesReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())

  const tournament = game?.tournament

  useEffect(() => {
    const timer = setInterval(
      () => setNow(Date.now()),
      250
    )

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    setVotes([])
    setVotesReady(false)

    if (!match?.id) return

    return onSnapshot(
      collection(db, 'matches', match.id, 'votes'),
      snapshot => {
        setVotes(snapshot.docs.map(item => item.data()))
        setVotesReady(true)
      },
      err => setError(err.message)
    )
  }, [match?.id])

  useEffect(() => {
    if (
      !match?.id ||
      !votesReady ||
      match.status !== 'open'
    ) return

    updateDoc(doc(db, 'matches', match.id), {
      voteCount: votes.length
    }).catch(err => setError(err.message))
  }, [match?.id, match?.status, votes.length, votesReady])

  async function execute(action) {
    setBusy(true)
    setError('')

    try {
      await action()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function prepareMatch(
    nextTournament,
    attempt = 1
  ) {
    const matchRef = doc(collection(db, 'matches'))

    const current =
      nextTournament.matches[nextTournament.matchIndex]

    const batch = writeBatch(db)

    batch.set(matchRef, {
      options: current.options,
      roundName: nextTournament.roundName,
      roundNumber: nextTournament.roundNumber,
      matchNumber: nextTournament.matchIndex + 1,
      attempt,
      status: 'prepared',
      voteCount: 0,
      createdAt: serverTimestamp()
    })

    batch.update(doc(db, 'game', 'current'), {
      tournament: nextTournament,
      activeMatchId: matchRef.id,
      phase: 'duel_intro',
      updatedAt: serverTimestamp()
    })

    await batch.commit()
  }

  function startTournament() {
    execute(async () => {
      const ids = game.qualifiedIds || []

      if (!ids.every(id =>
        mottos.some(item => item.id === id)
      )) {
        throw new Error(
          'Mindestens ein qualifiziertes Motto fehlt.'
        )
      }

      const nextTournament = createTournament(ids)

      await prepareMatch(nextTournament)
    })
  }

  function startVoting() {
    execute(async () => {
      if (
        !Number.isInteger(duration) ||
        duration < 5 ||
        duration > 180
      ) {
        throw new Error(
          'Bitte 5 bis 180 Sekunden einstellen.'
        )
      }

      const batch = writeBatch(db)

      batch.update(doc(db, 'matches', match.id), {
        status: 'open',
        endsAt: Timestamp.fromMillis(
          Date.now() + duration * 1000
        ),
        startedAt: serverTimestamp()
      })

      batch.update(doc(db, 'game', 'current'), {
        phase: 'voting',
        updatedAt: serverTimestamp()
      })

      await batch.commit()
    })
  }

  function closeVoting() {
    execute(async () => {
      const batch = writeBatch(db)

      batch.update(doc(db, 'matches', match.id), {
        status: 'closed',
        closedAt: serverTimestamp()
      })

      batch.update(doc(db, 'game', 'current'), {
        phase: 'duel_closed',
        updatedAt: serverTimestamp()
      })

      await batch.commit()
    })
  }

  function revealResult() {
    execute(async () => {
      const matchRef = doc(db, 'matches', match.id)

      const latest = await getDocFromServer(matchRef)

      if (latest.data()?.status !== 'closed') {
        throw new Error(
          'Die Abstimmung muss zuerst beendet werden.'
        )
      }

      const snapshot = await getDocsFromServer(
        collection(matchRef, 'votes')
      )

      const [a, b] = match.options

      let scoreA = 0
      let scoreB = 0

      snapshot.docs.forEach(item => {
        const choice = item.data().choice

        if (choice === a) scoreA++
        if (choice === b) scoreB++
      })

      const tie = scoreA === scoreB

      const winnerId = tie
        ? null
        : scoreA > scoreB ? a : b

      const batch = writeBatch(db)

      batch.update(matchRef, {
        status: 'revealed',
        scoreA,
        scoreB,
        voteCount: scoreA + scoreB,
        tie,
        winnerId,
        revealedAt: serverTimestamp()
      })

      batch.update(doc(db, 'game', 'current'), {
        phase: 'duel_result',
        updatedAt: serverTimestamp()
      })

      await batch.commit()
    })
  }

  function startTiebreak() {
    execute(async () => {
      await prepareMatch(
        tournament,
        (match.attempt || 1) + 1
      )
    })
  }

  function nextMatch() {
    execute(async () => {
      const nextTournament = advanceTournament(
        tournament,
        match.winnerId
      )

      if (nextTournament.winnerId) {
        await updateDoc(doc(db, 'game', 'current'), {
          tournament: nextTournament,
          phase: 'winner',
          winnerId: nextTournament.winnerId,
          updatedAt: serverTimestamp()
        })
      } else {
        await prepareMatch(nextTournament)
      }
    })
  }

  const remaining = getRemaining(match?.endsAt, now)

  return (
    <section>
      <div className="section-heading">
        <h3>Hauptturnier</h3>
        <Swords size={20} />
      </div>

      {error && (
        <div className="message error-message">
          {error}
        </div>
      )}

      {game.phase === 'qualified' && (
        <button
          className="admin-action active-action"
          disabled={busy}
          onClick={startTournament}
        >
          Turnierbaum auslosen
          <Shuffle size={18} />
        </button>
      )}

      {tournament && (
        <>
          <div className="waiting">
            <strong>{tournament.roundName}</strong>
            Duell {tournament.matchIndex + 1}
            {' / '}
            {tournament.matches.length}
          </div>

          {tournament.byes.length > 0 && (
            <div className="motto-card">
              <strong>Freilose</strong>

              {tournament.byes.map(id => (
                <p key={id}>
                  {getMotto(mottos, id).title}
                </p>
              ))}
            </div>
          )}
        </>
      )}

      {match && game.phase !== 'winner' && (
        <>
          <div className="display-mottos">
            {match.options.map(id => (
              <div className="motto-card" key={id}>
                <h3>{getMotto(mottos, id).title}</h3>
                <p>{getMotto(mottos, id).description}</p>
              </div>
            ))}
          </div>

          {match.attempt > 1 && (
            <p>Stichwahl Nr. {match.attempt - 1}</p>
          )}
        </>
      )}

      {game.phase === 'duel_intro' &&
        match?.status === 'prepared' && (
        <>
          <label>Abstimmungsdauer in Sekunden</label>

          <input
            type="number"
            min="5"
            max="180"
            value={duration}
            onChange={event =>
              setDuration(Number(event.target.value))
            }
          />

          <button
            className="admin-action active-action"
            disabled={busy}
            onClick={startVoting}
          >
            Abstimmung starten
            <Play size={18} />
          </button>
        </>
      )}

      {game.phase === 'voting' &&
        match?.status === 'open' && (
        <>
          <div className="qualification-timer">
            {remaining}s
          </div>

          <div className="waiting">
            <strong>
              {votes.length}/{participants.length}
            </strong>
            Stimmen abgegeben
          </div>

          <button
            className="admin-action"
            disabled={busy}
            onClick={closeVoting}
          >
            Abstimmung beenden
            <Square size={18} />
          </button>
        </>
      )}

      {game.phase === 'duel_closed' &&
        match?.status === 'closed' && (
        <button
          className="admin-action active-action"
          disabled={busy}
          onClick={revealResult}
        >
          Ergebnis enthüllen
          <Eye size={18} />
        </button>
      )}

      {game.phase === 'duel_result' &&
        match?.status === 'revealed' && (
        <>
          <div className="waiting">
            <strong>
              {match.scoreA} : {match.scoreB}
            </strong>

            {match.tie
              ? 'Gleichstand!'
              : getMotto(mottos, match.winnerId).title +
                ' gewinnt!'}
          </div>

          <button
            className="admin-action active-action"
            disabled={busy}
            onClick={
              match.tie ? startTiebreak : nextMatch
            }
          >
            {match.tie
              ? 'Stichwahl starten'
              : tournament.bracketSize === 2
                ? 'Siegermotto präsentieren'
                : 'Nächstes Duell'}
            <ArrowRight size={18} />
          </button>
        </>
      )}

      {game.phase === 'winner' && (
        <div className="waiting">
          <Trophy size={48} />
          <h2>
            {getMotto(mottos, game.winnerId).title}
          </h2>
          Unser Siegermotto!
        </div>
      )}

      {tournament?.history.length > 0 && (
        <>
          <div className="section-heading">
            <h3>Bisherige Duelle</h3>
            <span>{tournament.history.length}</span>
          </div>

          {tournament.history.map((item, index) => (
            <div className="motto-card" key={index}>
              <small>{item.roundName}</small>

              {item.options.map(id => (
                <p key={id}>
                  {id === item.winnerId ? '✓ ' : '– '}
                  {getMotto(mottos, id).title}
                </p>
              ))}
            </div>
          ))}
        </>
      )}
    </section>
  )
}
