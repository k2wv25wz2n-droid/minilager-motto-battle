
import { useEffect, useState } from 'react'
import { Play, Square, Trophy } from 'lucide-react'
import {
  collection,
  doc,
  onSnapshot,
  getDocsFromServer,
  updateDoc,
  writeBatch,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore'
import { db } from '../firebase'

export default function QualificationAdmin({
  game,
  round,
  mottos,
  participants
}) {
  const [duration, setDuration] = useState(60)
  const [votes, setVotes] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setVotes([])

    if (!round?.id) return

    return onSnapshot(
      collection(
        db,
        'qualifications',
        round.id,
        'votes'
      ),
      snapshot => {
        setVotes(snapshot.docs.map(item => item.data()))
      },
      err => setError(err.message)
    )
  }, [round?.id])

  useEffect(() => {
    if (!round?.id || round.status !== 'open') return

    updateDoc(
      doc(db, 'qualifications', round.id),
      { voteCount: votes.length }
    ).catch(err => setError(err.message))
  }, [round?.id, round?.status, votes.length])

  async function startRound({
    options,
    qualifiedIds = [],
    slots = 12,
    type = 'qualification'
  }) {
    const roundRef = doc(collection(db, 'qualifications'))

    const batch = writeBatch(db)

    batch.set(roundRef, {
      type,
      options,
      qualifiedIds,
      slots,
      maxChoices: Math.min(3, slots, options.length),
      status: 'open',
      voteCount: 0,
      createdAt: serverTimestamp(),
      endsAt: Timestamp.fromMillis(
        Date.now() + duration * 1000
      )
    })

    batch.set(
      doc(db, 'game', 'current'),
      {
        phase: 'qualification',
        activeQualificationId: roundRef.id,
        qualifiedIds,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    )

    await batch.commit()
  }

  async function startQualification() {
    setBusy(true)
    setError('')

    try {
      if (mottos.length < 2) {
        throw new Error(
          'Mindestens zwei Mottos werden benötigt.'
        )
      }

      if (mottos.length <= 12) {
        const batch = writeBatch(db)

        batch.set(
          doc(db, 'game', 'current'),
          {
            phase: 'qualified',
            qualifiedIds: mottos.map(item => item.id),
            activeQualificationId: null,
            updatedAt: serverTimestamp()
          },
          { merge: true }
        )

        await batch.commit()
      } else {
        await startRound({
          options: mottos.map(item => item.id)
        })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function finishQualification() {
    if (!round?.id) return

    setBusy(true)
    setError('')

    try {
      const roundRef = doc(
        db,
        'qualifications',
        round.id
      )

      await updateDoc(roundRef, {
        status: 'closed',
        closedAt: serverTimestamp()
      })

      const snapshot = await getDocsFromServer(
        collection(roundRef, 'votes')
      )

      const ballots = snapshot.docs.map(
        item => item.data()
      )

      const scores = Object.fromEntries(
        round.options.map(id => [id, 0])
      )

      ballots.forEach(ballot => {
        ballot.choices.forEach(id => {
          if (Object.hasOwn(scores, id)) {
            scores[id] += 1
          }
        })
      })

      const ranking = Object.entries(scores)
        .map(([id, score]) => ({ id, score }))
        .sort((a, b) => b.score - a.score)

      const cutoff =
        ranking[round.slots - 1]?.score ?? 0

      const safe = ranking
        .filter(item => item.score > cutoff)
        .map(item => item.id)

      const tied = ranking
        .filter(item => item.score === cutoff)
        .map(item => item.id)

      const qualified = [
        ...round.qualifiedIds,
        ...safe
      ]

      const remainingSlots = round.slots - safe.length

      const needsTiebreak =
        tied.length > remainingSlots

      const batch = writeBatch(db)

      batch.update(roundRef, {
        status: 'evaluated',
        ranking,
        voteCount: ballots.length,
        needsTiebreak,
        tiedIds: tied,
        remainingSlots,
        qualifiedIds: needsTiebreak
          ? qualified
          : [...qualified, ...tied]
      })

      batch.set(
        doc(db, 'game', 'current'),
        {
          phase: needsTiebreak
            ? 'qualification_result'
            : 'qualified',
          qualifiedIds: needsTiebreak
            ? qualified
            : [...qualified, ...tied],
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )

      await batch.commit()

    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function startTiebreak() {
    setBusy(true)
    setError('')

    try {
      await startRound({
        options: round.tiedIds,
        qualifiedIds: round.qualifiedIds,
        slots: round.remainingSlots,
        type: 'tiebreak'
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <div className="section-heading">
        <h3>Qualifikation</h3>
        <span>{mottos.length} Mottos</span>
      </div>

      {error && (
        <div className="message error-message">
          {error}
        </div>
      )}

      {game?.phase === 'review' && (
        <>
          <p>
            {mottos.length > 12
              ? 'Eine Qualifikation ist erforderlich.'
              : 'Die Qualifikation kann übersprungen werden.'}
          </p>

          {mottos.length > 12 && (
            <>
              <label>Abstimmungsdauer in Sekunden</label>
              <input
                type="number"
                min="10"
                max="300"
                value={duration}
                onChange={event => {
                  setDuration(Number(event.target.value))
                }}
              />
            </>
          )}

          <button
            className="admin-action active-action"
            disabled={
              busy ||
              mottos.length < 2 ||
              (mottos.length > 12 &&
                (duration < 10 || duration > 300))
            }
            onClick={startQualification}
          >
            {mottos.length > 12
              ? 'Qualifikation starten'
              : 'Direkt zum Hauptturnier'}
            <Play size={18} />
          </button>
        </>
      )}

      {game?.phase === 'qualification' && round && (
        <>
          <div className="waiting">
            <strong>
              {votes.length} / {participants.length}
            </strong>
            Stimmzettel abgegeben
          </div>

          <button
            className="admin-action"
            disabled={busy}
            onClick={finishQualification}
          >
            Abstimmung beenden und auswerten
            <Square size={18} />
          </button>
        </>
      )}

      {game?.phase === 'qualification_result' &&
        round?.needsTiebreak && (
          <>
            <div className="waiting">
              <strong>Gleichstand!</strong>
              {round.tiedIds.length} Mottos kämpfen um
              {' '}{round.remainingSlots} freie Plätze.
            </div>

            <button
              className="admin-action active-action"
              disabled={busy}
              onClick={startTiebreak}
            >
              Stichwahl starten
              <Play size={18} />
            </button>
          </>
      )}

      {game?.phase === 'qualified' && (
        <div className="waiting">
          <Trophy size={36} />
          <strong>
            {game.qualifiedIds.length} Mottos qualifiziert!
          </strong>
        </div>
      )}

      {round?.status === 'evaluated' && (
        <div>
          <h3>Abstimmungsergebnis</h3>

          {round.ranking.map((item, index) => (
            <div
              className="motto-card"
              key={item.id}
            >
              <strong>
                {index + 1}. {
                  mottos.find(
                    motto => motto.id === item.id
                  )?.title || item.id
                }
              </strong>
              <p>{item.score} Stimmen</p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
