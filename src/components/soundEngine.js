
let audioContext = null
let masterGain = null
let enabled = false
let volume = 0.45

const activeNodes = new Set()

function getContext() {
  if (!audioContext) {
    const AudioContext =
      window.AudioContext ||
      window.webkitAudioContext

    if (!AudioContext) {
      throw new Error(
        'Web Audio wird nicht unterstützt.'
      )
    }

    audioContext = new AudioContext()

    masterGain = audioContext.createGain()
    masterGain.gain.value = volume
    masterGain.connect(audioContext.destination)
  }

  return audioContext
}

export async function enableSound() {
  const context = getContext()

  if (context.state === 'suspended') {
    await context.resume()
  }

  enabled = context.state === 'running'

  return enabled
}

export function disableSound() {
  enabled = false
  stopAllSounds()
}

export function isSoundEnabled() {
  return enabled &&
    audioContext?.state === 'running'
}

export function setSoundVolume(value) {
  volume = Math.max(0, Math.min(1, value))

  if (masterGain && audioContext) {
    masterGain.gain.setTargetAtTime(
      volume,
      audioContext.currentTime,
      0.03
    )
  }
}

export function getSoundVolume() {
  return volume
}

export function stopAllSounds() {
  activeNodes.forEach(node => {
    try {
      node.stop()
    } catch {
      // Bereits beendet
    }
  })

  activeNodes.clear()
}

// EINZELNER TON

function tone(
  frequency,
  duration = 0.2,
  delay = 0,
  type = 'sine',
  strength = 0.2,
  endFrequency = null
) {
  if (!isSoundEnabled()) return

  const context = audioContext
  const start = context.currentTime + delay
  const end = start + duration

  const oscillator = context.createOscillator()
  const gain = context.createGain()

  oscillator.type = type

  oscillator.frequency.setValueAtTime(
    frequency,
    start
  )

  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(
      endFrequency,
      end
    )
  }

  gain.gain.setValueAtTime(0.001, start)

  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.001, strength),
    start + Math.min(0.02, duration / 3)
  )

  gain.gain.exponentialRampToValueAtTime(
    0.001,
    end
  )

  oscillator.connect(gain)
  gain.connect(masterGain)

  activeNodes.add(oscillator)

  oscillator.onended = () => {
    activeNodes.delete(oscillator)
    oscillator.disconnect()
    gain.disconnect()
  }

  oscillator.start(start)
  oscillator.stop(end + 0.02)
}

// AKKORD

function chord(
  frequencies,
  duration,
  delay = 0,
  strength = 0.12
) {
  frequencies.forEach(frequency => {
    tone(
      frequency,
      duration,
      delay,
      'triangle',
      strength
    )
  })
}

// TIEFER IMPULS

function impact(delay = 0, strength = 0.35) {
  tone(
    100,
    0.4,
    delay,
    'sine',
    strength,
    35
  )
}

// SOUND: NEUES DUELL

function duelIntro() {
  impact(0)

  tone(130.81, 0.5, 0, 'sawtooth', 0.07)
  tone(196, 0.5, 0.15, 'triangle', 0.15)
  tone(261.63, 0.6, 0.3, 'triangle', 0.18)

  chord(
    [130.81, 196, 261.63],
    0.7,
    0.5
  )

  impact(0.5)
}

// SOUND: ABSTIMMUNGSSTART

function votingStart() {
  tone(392, 0.14, 0, 'triangle', 0.25)
  tone(523.25, 0.14, 0.13, 'triangle', 0.25)
  tone(659.25, 0.14, 0.26, 'triangle', 0.25)
  tone(783.99, 0.4, 0.39, 'triangle', 0.3)
}

// SOUND: COUNTDOWN

function countdown(seconds) {
  const urgent = seconds <= 2

  tone(
    urgent ? 880 : 660,
    0.13,
    0,
    'triangle',
    urgent ? 0.32 : 0.22
  )

  impact(0, urgent ? 0.25 : 0.12)
}

// SOUND: ABSTIMMUNGSENDE

function votingEnd() {
  tone(440, 0.25, 0, 'triangle', 0.25)
  tone(220, 0.45, 0.2, 'triangle', 0.3)

  impact(0.2)
}

// SOUND: SPANNUNGSAUFBAU

function suspense() {
  for (let i = 0; i < 12; i++) {
    const delay = i * 0.11

    tone(
      75 + i * 5,
      0.1,
      delay,
      'triangle',
      0.1 + i * 0.01
    )
  }

  tone(
    110,
    1.4,
    0,
    'sine',
    0.13,
    440
  )
}

// SOUND: DUELLSIEGER

function duelWinner() {
  const notes = [
    523.25,
    659.25,
    783.99,
    1046.5
  ]

  notes.forEach((note, index) => {
    tone(
      note,
      0.35,
      index * 0.14,
      'triangle',
      0.23
    )
  })

  chord(
    [523.25, 659.25, 783.99],
    0.8,
    0.56
  )

  impact(0.56)
}

// SOUND: GLEICHSTAND

function tie() {
  tone(392, 0.3, 0, 'triangle', 0.2)
  tone(369.99, 0.3, 0.25, 'triangle', 0.2)
  tone(440, 0.5, 0.5, 'triangle', 0.25)
}

// SOUND: TURNIERSIEGER

function champion() {
  const melody = [
    [392, 0.00, 0.25],
    [523.25, 0.25, 0.25],
    [659.25, 0.50, 0.25],
    [783.99, 0.75, 0.45],
    [659.25, 1.20, 0.25],
    [783.99, 1.45, 0.25],
    [1046.5, 1.70, 1.00]
  ]

  melody.forEach(([note, delay, duration]) => {
    tone(
      note,
      duration,
      delay,
      'triangle',
      0.25
    )

    tone(
      note / 2,
      duration,
      delay,
      'sine',
      0.12
    )
  })

  chord(
    [261.63, 329.63, 392],
    1.2,
    0,
    0.1
  )

  chord(
    [349.23, 440, 523.25],
    0.8,
    1.2,
    0.1
  )

  chord(
    [261.63, 329.63, 392, 523.25],
    2,
    1.7,
    0.14
  )

  impact(0)
  impact(0.75)
  impact(1.7)
}

// ÖFFENTLICHE SOUND-STEUERUNG

export function playSound(name, value) {
  if (!isSoundEnabled()) return

  switch (name) {
    case 'duelIntro':
      duelIntro()
      break

    case 'votingStart':
      votingStart()
      break

    case 'countdown':
      countdown(value || 5)
      break

    case 'votingEnd':
      votingEnd()
      break

    case 'suspense':
      suspense()
      break

    case 'duelWinner':
      duelWinner()
      break

    case 'tie':
      tie()
      break

    case 'champion':
      champion()
      break

    default:
      break
  }
}
