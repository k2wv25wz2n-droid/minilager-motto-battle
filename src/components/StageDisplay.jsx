
import { useState, useEffect } from 'react'

import {
  Maximize,
  Minimize,
  Monitor
} from 'lucide-react'

import TournamentDisplay from './TournamentDisplay'
import TournamentBracket from './TournamentBracket'
import SoundControl from './SoundControl'
import GameSounds from './GameSounds'

import './TournamentBracket.css'
import './Stage.css'

export default function StageDisplay({
  game,
  match,
  mottos,
  participants
}) {
  const [fullscreen, setFullscreen] =
    useState(Boolean(document.fullscreenElement))

  const [error, setError] = useState('')

  const stage = game?.stageView || 'auto'

  // VOLLBILDMODUS ÜBERWACHEN

  useEffect(() => {
    function handleFullscreenChange() {
      setFullscreen(
        Boolean(document.fullscreenElement)
      )
    }

    document.addEventListener(
      'fullscreenchange',
      handleFullscreenChange
    )

    return () => {
      document.removeEventListener(
        'fullscreenchange',
        handleFullscreenChange
      )
    }
  }, [])

  async function toggleFullscreen() {
    setError('')

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        if (
          !document.documentElement.requestFullscreen
        ) {
          throw new Error(
            'Vollbild wird nicht unterstützt.'
          )
        }

        await document.documentElement.requestFullscreen()
      }
    } catch (err) {
      setError(
        err.message ||
        'Vollbild konnte nicht aktiviert werden.'
      )
    }
  }

  return (
    <section className="stage-display">

      {/* AUTOMATISCHE SOUND-ENGINE */}

      <GameSounds
        game={game}
        match={match}
      />

      {/* BÜHNENWERKZEUGE */}

      <div className="stage-toolbar">
        <div className="stage-status">
          <span className="stage-status-dot" />

          <Monitor size={15} />

          LIVE-SHOW
        </div>

        <button
          className="stage-fullscreen"
          onClick={toggleFullscreen}
          aria-label="Vollbild umschalten"
        >
          {fullscreen
            ? <Minimize size={18} />
            : <Maximize size={18} />}

          {fullscreen
            ? 'Vollbild beenden'
            : 'Vollbild'}
        </button>
      </div>

      {/* SOUNDSTEUERUNG */}

      <SoundControl />

      {error && (
        <div className="message error-message">
          {error}
        </div>
      )}

      {/* AKTUELLE BÜHNENANSICHT */}

      {stage === 'bracket' && game?.tournament ? (
        <TournamentBracket
          game={game}
          match={match}
          mottos={mottos}
        />
      ) : (
        <TournamentDisplay
          game={game}
          match={match}
          mottos={mottos}
          participants={participants}
        />
      )}
    </section>
  )
}
