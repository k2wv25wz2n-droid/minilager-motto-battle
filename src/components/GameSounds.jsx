
import { useEffect, useRef } from 'react'

import {
  playSound,
  stopAllSounds,
  isSoundEnabled
} from './soundEngine'

export default function GameSounds({
  game,
  match
}) {
  const previousEvent = useRef(null)
  const playedCountdown = useRef(new Set())
  const playedEnd = useRef(null)
  const revealTimer = useRef(null)

  const phase = game?.phase
  const matchId = match?.id
  const activeMatchId = game?.activeMatchId

  const endsAt =
    match?.endsAt?.toMillis?.() || null

  // AUTOMATISCHE SOUNDS BEI PHASENWECHSEL

  useEffect(() => {
    if (!phase) return

    if (
      phase !== 'winner' &&
      (!matchId || matchId !== activeMatchId)
    ) return

    if (
      phase === 'duel_result' &&
      match?.status !== 'revealed'
    ) return

    const eventKey = [
      phase,
      activeMatchId,
      game?.winnerId || ''
    ].join(':')

    if (previousEvent.current === eventKey) {
      return
    }

    const firstRender =
      previousEvent.current === null

    previousEvent.current = eventKey

    clearTimeout(revealTimer.current)
    stopAllSounds()

    // Beim erstmaligen Öffnen keine
    // alten Ereignisse erneut abspielen.

    if (firstRender) return

    if (!isSoundEnabled()) return

    switch (phase) {
      case 'duel_intro':
        playedCountdown.current.clear()
        playedEnd.current = null

        playSound('duelIntro')
        break

      case 'voting':
        playedCountdown.current.clear()
        playedEnd.current = null

        playSound('votingStart')
        break

      case 'duel_closed':
        if (playedEnd.current !== matchId) {
          playedEnd.current = matchId
          playSound('votingEnd')
        }
        break

      case 'duel_result':
        playSound('suspense')

        revealTimer.current = setTimeout(() => {
          playSound(
            match?.tie
              ? 'tie'
              : 'duelWinner'
          )
        }, 1450)

        break

      case 'winner':
        playSound('champion')
        break

      default:
        break
    }
  }, [
    phase,
    matchId,
    activeMatchId,
    match?.status,
    match?.tie,
    game?.winnerId
  ])

  // COUNTDOWN

  useEffect(() => {
    if (
      phase !== 'voting' ||
      !matchId ||
      matchId !== activeMatchId ||
      !endsAt
    ) return

    function tick() {
      const remaining = Math.max(
        0,
        Math.ceil(
          (endsAt - Date.now()) / 1000
        )
      )

      if (!isSoundEnabled()) return

      if (
        remaining >= 1 &&
        remaining <= 5
      ) {
        const key =
          `${matchId}:${remaining}`

        if (
          !playedCountdown.current.has(key)
        ) {
          playedCountdown.current.add(key)

          playSound(
            'countdown',
            remaining
          )
        }
      }

      if (
        remaining === 0 &&
        playedEnd.current !== matchId
      ) {
        playedEnd.current = matchId

        playSound('votingEnd')
      }
    }

    tick()

    const interval = setInterval(
      tick,
      100
    )

    return () => clearInterval(interval)
  }, [
    phase,
    matchId,
    activeMatchId,
    endsAt
  ])

  // SOUNDS BEIM VERLASSEN DER BÜHNE STOPPEN

  useEffect(() => {
    return () => {
      clearTimeout(revealTimer.current)
      stopAllSounds()
    }
  }, [])

  return null
}
