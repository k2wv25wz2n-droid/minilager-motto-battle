
import { useEffect, useState } from 'react'

import {
  Trophy,
  Swords,
  Users,
  Timer,
  CheckCircle2,
  Sparkles,
  Hourglass
} from 'lucide-react'

import confetti from 'canvas-confetti'

import './TournamentDisplay.css'

function getMotto(mottos, id) {
  return mottos.find(item => item.id === id) || {
    title: 'Unbekanntes Motto',
    description: '',
    ideas: ''
  }
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60

  return (
    String(minutes).padStart(2, '0') +
    ':' +
    String(rest).padStart(2, '0')
  )
}

function MottoStageCard({
  motto,
  side,
  score,
  percentage,
  showResult,
  showWinner,
  isWinner,
  isLoser
}) {
  const classes = [
    'show-motto',
    `show-motto-${side}`,
    showWinner && isWinner ? 'show-motto-winner' : '',
    showWinner && isLoser ? 'show-motto-loser' : ''
  ].filter(Boolean).join(' ')

  return (
    <article className={classes}>

      <div className="show-motto-label">
        MOTTO {side === 'a' ? 'A' : 'B'}
      </div>

      <h2>{motto.title}</h2>

      {motto.description && (
        <p className="show-description">
          {motto.description}
        </p>
      )}

      {motto.ideas && (
        <div className="show-ideas">
          <span>PROGRAMMIDEEN</span>
          <p>{motto.ideas}</p>
        </div>
      )}

      {showResult && (
        <div className="show-result">

          <div className="show-percentage">
            {percentage}
            <span>%</span>
          </div>

          <div className="show-result-track">
            <div
              className="show-result-fill"
              style={{
                '--result-width': `${percentage}%`
              }}
            />
          </div>

          <div className="show-vote-label">
            {score} {score === 1 ? 'Stimme' : 'Stimmen'}
          </div>

        </div>
      )}

      {showWinner && isWinner && (
        <div className="show-winner-badge">
          <Trophy size={22} />
          DUELLSIEGER
        </div>
      )}

    </article>
  )
}

export default function TournamentDisplay({
  game,
  match,
  mottos = [],
  participants = []
}) {
  const [now, setNow] = useState(Date.now())

  const [reveal, setReveal] = useState({
    key: null,
    step: 0
  })

  const phase = game?.phase

  const matchId = match?.id

  const resultReady =
    phase === 'duel_result' &&
    match?.status === 'revealed' &&
    matchId === game?.activeMatchId

  const revealKey = resultReady
    ? `${matchId}:${match?.attempt || 1}`
    : null

  const revealStep =
    reveal.key === revealKey
      ? reveal.step
      : 0

  const showResult =
    resultReady && revealStep >= 1

  const showWinner =
    resultReady && revealStep >= 2

  // COUNTDOWN

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now())
    }, 100)

    return () => clearInterval(interval)
  }, [])

  // ERGEBNISENTHÜLLUNG

  useEffect(() => {
    if (!revealKey) return

    const resultTimer = setTimeout(() => {
      setReveal({
        key: revealKey,
        step: 1
      })
    }, 1450)

    const winnerTimer = setTimeout(() => {
      setReveal({
        key: revealKey,
        step: 2
      })
    }, 3000)

    return () => {
      clearTimeout(resultTimer)
      clearTimeout(winnerTimer)
    }
  }, [revealKey])

  // KONFETTI BEIM TURNIERSIEGER

  useEffect(() => {
    if (
      phase !== 'winner' ||
      !game?.winnerId
    ) return

    if (
      window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches
    ) return

    const end = Date.now() + 5500

    let animationFrame

    function celebrate() {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 65,
        origin: { x: 0, y: 0.65 },
        colors: [
          '#fbbf24',
          '#fde68a',
          '#ffffff',
          '#a78bfa'
        ],
        disableForReducedMotion: true
      })

      confetti({
        particleCount: 4,
        angle: 120,
        spread: 65,
        origin: { x: 1, y: 0.65 },
        colors: [
          '#fbbf24',
          '#fde68a',
          '#ffffff',
          '#a78bfa'
        ],
        disableForReducedMotion: true
      })

      if (Date.now() < end) {
        animationFrame =
          requestAnimationFrame(celebrate)
      }
    }

    celebrate()

    return () => {
      cancelAnimationFrame(animationFrame)
      confetti.reset()
    }
  }, [phase, game?.winnerId])

  // TURNIERSIEGER

  if (phase === 'winner') {
    const winner = getMotto(
      mottos,
      game?.winnerId
    )

    return (
      <section className="show-champion">

        <div className="show-champion-glow" />

        <div className="show-champion-content">

          <div className="show-kicker">
            MINILAGER 2027
          </div>

          <div className="show-champion-trophy">
            <Trophy />
          </div>

          <div className="show-champion-label">
            DAS SIEGERMOTTO
          </div>

          <h1>{winner.title}</h1>

          {winner.description && (
            <p className="show-champion-description">
              {winner.description}
            </p>
          )}

          {winner.ideas && (
            <div className="show-champion-ideas">
              <Sparkles size={20} />
              <p>{winner.ideas}</p>
            </div>
          )}

          <div className="show-champion-footer">
            WIR HABEN EIN MOTTO!
          </div>

        </div>

      </section>
    )
  }

  // SPIELDATEN PRÜFEN

  if (
    !match ||
    match.id !== game?.activeMatchId ||
    !match.options ||
    match.options.length !== 2
  ) {
    return (
      <div className="show-loading">
        <Swords size={48} />
        <h2>Das nächste Duell wird vorbereitet</h2>
      </div>
    )
  }

  const mottoA = getMotto(
    mottos,
    match.options[0]
  )

  const mottoB = getMotto(
    mottos,
    match.options[1]
  )

  const scoreA = Number(match.scoreA || 0)
  const scoreB = Number(match.scoreB || 0)

  const total = scoreA + scoreB

  const percentageA = total > 0
    ? Math.round(scoreA / total * 100)
    : 0

  const percentageB = total > 0
    ? 100 - percentageA
    : 0

  const endsAt =
    match.endsAt?.toMillis?.() || 0

  const startedAt =
    match.startedAt?.toMillis?.() || 0

  const remaining = Math.max(
    0,
    Math.ceil((endsAt - now) / 1000)
  )

  const duration = Math.max(
    1,
    endsAt - startedAt
  )

  const timeProgress = Math.max(
    0,
    Math.min(
      100,
      (endsAt - now) / duration * 100
    )
  )

  const urgent = remaining <= 5

  const winnerA =
    match.winnerId === match.options[0]

  const winnerB =
    match.winnerId === match.options[1]

  const voteCount = Number(
    match.voteCount || 0
  )

  const participantCount =
    participants.length

  const voteProgress =
    participantCount > 0
      ? Math.min(
          100,
          voteCount / participantCount * 100
        )
      : 0

  const roundName =
    match.roundName ||
    game?.tournament?.roundName ||
    'Duell'

  return (
    <section
      className="show-stage"
      key={match.id}
    >

      <header className="show-header">

        <div className="show-kicker">
          MINILAGER 2027 · MOTTO BATTLE
        </div>

        <div className="show-round">
          {roundName}
        </div>

        <div className="show-match-number">
          DUELL {match.matchNumber || 1}

          {match.attempt > 1 && (
            <span>
              {' · STICHWAHL ' +
                (match.attempt - 1)}
            </span>
          )}
        </div>

      </header>

      {phase === 'duel_intro' && (
        <div className="show-phase-label">
          <Swords size={20} />
          DAS NÄCHSTE DUELL
        </div>
      )}

      {phase === 'voting' && remaining > 0 && (
        <div className="show-phase-label show-voting-label">
          JETZT ABSTIMMEN
        </div>
      )}

      {phase === 'duel_closed' && (
        <div className="show-phase-label">
          <CheckCircle2 size={20} />
          ABSTIMMUNG BEENDET
        </div>
      )}

      {resultReady && !showResult && (
        <div className="show-phase-label show-suspense">
          <Hourglass size={20} />
          DIE STIMMEN SIND AUSGEZÄHLT
        </div>
      )}

      {showResult && (
        <div className="show-phase-label">
          DAS ERGEBNIS
        </div>
      )}

      <div className="show-duel">

        <MottoStageCard
          motto={mottoA}
          side="a"
          score={scoreA}
          percentage={percentageA}
          showResult={showResult}
          showWinner={showWinner}
          isWinner={winnerA}
          isLoser={winnerB}
        />

        <div className="show-vs">
          VS
        </div>

        <MottoStageCard
          motto={mottoB}
          side="b"
          score={scoreB}
          percentage={percentageB}
          showResult={showResult}
          showWinner={showWinner}
          isWinner={winnerB}
          isLoser={winnerA}
        />

      </div>

      {/* DUELLVORBEREITUNG */}

      {phase === 'duel_intro' && (
        <div className="show-bottom-message">
          <Swords size={24} />
          Macht euch bereit!
        </div>
      )}

      {/* ABSTIMMUNG */}

      {phase === 'voting' && (
        <div className="show-voting">

          <div
            className={
              'show-countdown' +
              (urgent && remaining > 0
                ? ' show-countdown-urgent'
                : '')
            }
          >
            <Timer size={25} />

            {formatTime(remaining)}
          </div>

          <div className="show-time-track">
            <div
              className={
                'show-time-fill' +
                (urgent ? ' show-time-urgent' : '')
              }
              style={{
                width: `${timeProgress}%`
              }}
            />
          </div>

          <div className="show-countdown-caption">
            {remaining > 0
              ? urgent
                ? 'DIE LETZTEN SEKUNDEN!'
                : 'WÄHLE DEIN FAVORISIERTES MOTTO'
              : 'ZEIT ABGELAUFEN'}
          </div>

          <div className="show-participation">

            <Users size={20} />

            <strong>
              {voteCount} / {participantCount}
            </strong>

            <span>Stimmen abgegeben</span>

          </div>

          <div className="show-participation-track">
            <div
              style={{
                width: `${voteProgress}%`
              }}
            />
          </div>

        </div>
      )}

      {/* ABSTIMMUNG GESCHLOSSEN */}

      {phase === 'duel_closed' && (
        <div className="show-bottom-message">

          <Hourglass size={25} />

          <div>
            <strong>Die Entscheidung steht fest.</strong>
            <p>
              Das Ergebnis wird gleich enthüllt.
            </p>
          </div>

        </div>
      )}

      {/* SPANNUNGSAUFBAU */}

      {resultReady && !showResult && (
        <div className="show-reveal-loading">

          <div className="show-reveal-dots">
            <span />
            <span />
            <span />
          </div>

          <div>
            Wer zieht in die nächste Runde ein?
          </div>

        </div>
      )}

      {/* GLEICHSTAND */}

      {showWinner && match.tie && (
        <div className="show-tie-banner">

          <Swords size={28} />

          <div>
            <strong>GLEICHSTAND!</strong>
            <p>Die Stichwahl entscheidet.</p>
          </div>

        </div>
      )}

      {/* DUELLSIEGER */}

      {showWinner &&
        !match.tie &&
        match.winnerId && (
          <div className="show-victory-banner">

            <Trophy size={30} />

            <div>
              <span>GEWINNER DES DUELLS</span>

              <strong>
                {
                  getMotto(
                    mottos,
                    match.winnerId
                  ).title
                }
              </strong>

              <p>
                {scoreA} : {scoreB} Stimmen
              </p>
            </div>

          </div>
        )}

    </section>
  )
}
