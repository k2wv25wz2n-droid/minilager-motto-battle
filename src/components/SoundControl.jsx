
import { useState } from 'react'
import {
  Volume2,
  VolumeX,
  Music2
} from 'lucide-react'

import {
  enableSound,
  disableSound,
  isSoundEnabled,
  setSoundVolume,
  getSoundVolume,
  stopAllSounds,
  playSound
} from './soundEngine'

export default function SoundControl() {
  const [enabled, setEnabled] =
    useState(isSoundEnabled)

  const [volume, setVolume] =
    useState(getSoundVolume)

  const [expanded, setExpanded] =
    useState(false)

  const [error, setError] = useState('')

  async function toggleSound() {
    setError('')

    try {
      if (enabled) {
        disableSound()
        setEnabled(false)
      } else {
        const ready = await enableSound()

        setEnabled(ready)

        if (ready) {
          playSound('votingStart')
        } else {
          setError(
            'Audio konnte nicht aktiviert werden.'
          )
        }
      }
    } catch (err) {
      setError(err.message)
    }
  }

  function changeVolume(event) {
    const value = Number(event.target.value)

    setVolume(value)
    setSoundVolume(value)
  }

  function testSound(name) {
    stopAllSounds()
    playSound(name)
  }

  const sounds = [
    ['duelIntro', 'Duellstart'],
    ['votingStart', 'Abstimmungsstart'],
    ['countdown', 'Countdown'],
    ['votingEnd', 'Abstimmungsende'],
    ['suspense', 'Spannungsaufbau'],
    ['duelWinner', 'Duellsieger'],
    ['tie', 'Gleichstand'],
    ['champion', 'Siegerfanfare']
  ]

  return (
    <div style={{ marginBottom: 15 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12
        }}
      >
        <button
          className="stage-fullscreen"
          onClick={toggleSound}
          aria-pressed={enabled}
          style={{
            color: enabled
              ? '#6ee7b7'
              : '#94a3b8'
          }}
        >
          {enabled
            ? <Volume2 size={18} />
            : <VolumeX size={18} />}

          {enabled
            ? 'Sound aktiv'
            : 'Sound aktivieren'}
        </button>

        {enabled && (
          <>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={changeVolume}
              aria-label="Lautstärke"
              style={{
                width: 100,
                accentColor: '#818cf8'
              }}
            />

            <span style={{ fontSize: 12 }}>
              {Math.round(volume * 100)}%
            </span>

            <button
              className="stage-fullscreen"
              onClick={() => setExpanded(!expanded)}
            >
              <Music2 size={16} />
              Soundtest
            </button>
          </>
        )}
      </div>

      {error && (
        <div className="message error-message">
          {error}
        </div>
      )}

      {enabled && expanded && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            padding: 15,
            marginTop: 12,
            border: '1px solid #ffffff15',
            borderRadius: 12,
            background: '#ffffff05'
          }}
        >
          {sounds.map(([id, title]) => (
            <button
              key={id}
              className="stage-fullscreen"
              onClick={() => testSound(id)}
            >
              {title}
            </button>
          ))}

          <button
            className="stage-fullscreen"
            onClick={stopAllSounds}
          >
            Stoppen
          </button>
        </div>
      )}
    </div>
  )
}
