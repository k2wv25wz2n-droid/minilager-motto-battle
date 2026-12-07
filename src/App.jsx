
import { useState, useEffect } from 'react'
import {
  Trophy, Smartphone, Monitor, Settings,
  ArrowRight, Sparkles, ArrowLeft, Swords,
  Users, Trash2, LogOut, Play,
  Square, CheckCircle, Pencil
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth'
import {
  collection, doc, onSnapshot,
  setDoc, addDoc, deleteDoc, updateDoc,
  serverTimestamp
} from 'firebase/firestore'

import { auth, db } from './firebase'

import Qualification from './components/Qualification'
import QualificationAdmin from './components/QualificationAdmin'
import QualificationDisplay from './components/QualificationDisplay'

import TournamentAdmin from './components/TournamentAdmin'
import TournamentParticipant from './components/TournamentParticipant'

import GameManagement from './components/GameManagement'
import TournamentRecovery from './components/TournamentRecovery'

import StageControl from './components/StageControl'
import StageDisplay from './components/StageDisplay'

import './App.css'

const ADMIN_UID = 'cV66HXnvNTh4U7aJT38r9W3Ye6x2'

const roles = [
  {
    id: 'participant',
    icon: Smartphone,
    title: 'Teilnehmen',
    description: 'Mottoideen einreichen und abstimmen.'
  },
  {
    id: 'display',
    icon: Monitor,
    title: 'Live-Show',
    description: 'Die große Bühne für den Beamer.'
  },
  {
    id: 'admin',
    icon: Settings,
    title: 'Moderation',
    description: 'Die Motto Battle steuern.'
  }
]

const qualificationPhases = [
  'qualification',
  'qualification_result',
  'qualified'
]

const tournamentPhases = [
  'duel_intro',
  'voting',
  'duel_closed',
  'duel_result',
  'winner'
]

const phaseNames = {
  lobby: 'Lobby',
  collecting: 'Ideensammlung',
  review: 'Auswertung',
  qualification: 'Qualifikation',
  qualification_result: 'Stichwahl',
  qualified: 'Qualifiziert',
  duel_intro: 'Duell',
  voting: 'Abstimmung',
  duel_closed: 'Auszählung',
  duel_result: 'Ergebnis',
  winner: 'Siegermotto',
  resetting: 'Neustart'
}

function MottoCard({
  item,
  editable = false,
  onEdit,
  onDelete
}) {
  return (
    <article className="motto-card">
      <h3>{item.title}</h3>

      {item.description && (
        <p>{item.description}</p>
      )}

      {item.ideas && (
        <div className="motto-ideas">
          <span>PROGRAMMIDEEN</span>
          <p>{item.ideas}</p>
        </div>
      )}

      {editable && (
        <div className="motto-actions">
          {onEdit && (
            <button
              onClick={() => onEdit(item)}
              className="secondary-button"
            >
              <Pencil size={15} />
              Bearbeiten
            </button>
          )}

          {onDelete && (
            <button
              onClick={() => onDelete(item)}
              className="danger-button"
            >
              <Trash2 size={15} />
              Löschen
            </button>
          )}
        </div>
      )}
    </article>
  )
}

function App() {
  const [view, setView] = useState(() => {
    const role = new URLSearchParams(
      window.location.search
    ).get('view')

    return ['participant', 'display', 'admin'].includes(role)
      ? role
      : 'home'
  })

  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [gameReady, setGameReady] = useState(false)

  const [game, setGame] = useState(null)
  const [round, setRound] = useState(null)
  const [match, setMatch] = useState(null)

  const [mottos, setMottos] = useState([])
  const [participants, setParticipants] = useState([])

  const [participantReady, setParticipantReady] =
    useState(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [motto, setMotto] = useState('')
  const [description, setDescription] = useState('')
  const [ideas, setIdeas] = useState('')
  const [editingId, setEditingId] = useState(null)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  const isAdmin = user?.uid === ADMIN_UID
  const phase = game?.phase || 'lobby'

  const isResetting = phase === 'resetting'

  const isQualification =
    qualificationPhases.includes(phase)

  const isTournament =
    tournamentPhases.includes(phase)

  const locked =
    isQualification ||
    isTournament ||
    isResetting

  const activeRound =
    round?.id === game?.activeQualificationId
      ? round
      : null

  const activeMatch =
    match?.id === game?.activeMatchId
      ? match
      : null

  const joinUrl =
    window.location.origin +
    window.location.pathname +
    '?view=participant'

  const displayUrl =
    window.location.origin +
    window.location.pathname +
    '?view=display'

  const ownMottos = mottos.filter(
    item => item.authorId === user?.uid
  )

  const qualifiedMottos = (game?.qualifiedIds || [])
    .map(id => mottos.find(item => item.id === id))
    .filter(Boolean)

  // AUTHENTIFIZIERUNG

  useEffect(() => {
    return onAuthStateChanged(auth, currentUser => {
      setUser(currentUser)
      setAuthReady(true)
    })
  }, [])

  useEffect(() => {
    if (
      authReady &&
      !user &&
      (view === 'participant' || view === 'display')
    ) {
      signInAnonymously(auth).catch(err => {
        setError(err.message)
      })
    }
  }, [authReady, user, view])

  // FIRESTORE LIVE-SYNCHRONISATION

  useEffect(() => {
    setGameReady(false)

    if (!user) {
      setGame(null)
      setMottos([])
      setParticipants([])
      return
    }

    const unsubGame = onSnapshot(
      doc(db, 'game', 'current'),
      snapshot => {
        setGame(
          snapshot.exists()
            ? snapshot.data()
            : null
        )

        setGameReady(true)
      },
      err => setError(err.message)
    )

    const unsubMottos = onSnapshot(
      collection(db, 'mottos'),
      snapshot => {
        setMottos(snapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        })))
      },
      err => setError(err.message)
    )

    const unsubParticipants = onSnapshot(
      collection(db, 'participants'),
      snapshot => {
        setParticipants(snapshot.docs.map(item => ({
          id: item.id,
          ...item.data()
        })))
      },
      err => setError(err.message)
    )

    return () => {
      unsubGame()
      unsubMottos()
      unsubParticipants()
    }
  }, [user])

  // AKTIVE QUALIFIKATION

  useEffect(() => {
    setRound(null)

    if (!user || !game?.activeQualificationId) {
      return
    }

    return onSnapshot(
      doc(
        db,
        'qualifications',
        game.activeQualificationId
      ),
      snapshot => {
        setRound(
          snapshot.exists()
            ? {
                id: snapshot.id,
                ...snapshot.data()
              }
            : null
        )
      },
      err => setError(err.message)
    )
  }, [user, game?.activeQualificationId])

  // AKTIVES DUELL

  useEffect(() => {
    setMatch(null)

    if (!user || !game?.activeMatchId) {
      return
    }

    return onSnapshot(
      doc(db, 'matches', game.activeMatchId),
      snapshot => {
        setMatch(
          snapshot.exists()
            ? {
                id: snapshot.id,
                ...snapshot.data()
              }
            : null
        )
      },
      err => setError(err.message)
    )
  }, [user, game?.activeMatchId])

  // TEILNEHMERREGISTRIERUNG – nur nach aktivem Beitritt

  useEffect(() => {
    setParticipantReady(false)

    if (!user || isAdmin || !gameReady ||
        view !== 'participant' || isResetting) return

    return onSnapshot(
      doc(db, 'participants', user.uid),
      snapshot => setParticipantReady(snapshot.exists()),
      err => setError(err.message)
    )
  }, [user, isAdmin, view, gameReady, isResetting])

  async function joinGame() {
    if (!user || isAdmin || !gameReady || isResetting || busy) return

    setBusy(true)
    setError('')

    try {
      await setDoc(doc(db, 'participants', user.uid), {
        joinedAt: serverTimestamp(),
        lastSeen: serverTimestamp()
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // FORMULARE BEI RESET LEEREN

  useEffect(() => {
    if (!isResetting) return

    setMotto('')
    setDescription('')
    setIdeas('')
    setEditingId(null)
    setSuccess('')
    setError('')
  }, [isResetting])

  // NAVIGATION

  function navigate(nextView) {
    setError('')
    setSuccess('')
    setMotto('')
    setDescription('')
    setIdeas('')
    setEditingId(null)
    setView(nextView)

    const url = new URL(window.location.href)

    if (nextView === 'home') {
      url.searchParams.delete('view')
    } else {
      url.searchParams.set('view', nextView)
    }

    window.history.replaceState({}, '', url)
  }

  async function login(event) {
    event.preventDefault()
    setBusy(true)
    setError('')

    try {
      const result =
        await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        )

      if (result.user.uid !== ADMIN_UID) {
        await signOut(auth)

        throw new Error(
          'Keine Moderatorberechtigung.'
        )
      }

      setPassword('')
    } catch (err) {
      setError(
        err.code === 'auth/invalid-credential'
          ? 'E-Mail oder Passwort ist falsch.'
          : err.message
      )
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    try {
      navigate('home')
      await signOut(auth)

      setGame(null)
      setRound(null)
      setMatch(null)
      setMottos([])
      setParticipants([])
    } catch (err) {
      setError(err.message)
    }
  }

  // SPIELPHASEN

  async function changePhase(nextPhase) {
    if (!isAdmin || locked) return

    setBusy(true)
    setError('')

    try {
      await setDoc(
        doc(db, 'game', 'current'),
        {
          phase: nextPhase,
          activeMatchId: null,
          activeQualificationId: null,
          qualifiedIds: [],
          tournament: null,
          winnerId: null,
          stageView: 'auto',
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // MOTTOEINREICHUNG

  function clearForm() {
    setMotto('')
    setDescription('')
    setIdeas('')
    setEditingId(null)
  }

  async function submitMotto(event) {
    event.preventDefault()

    const allowed =
      phase === 'collecting' ||
      (
        isAdmin &&
        view === 'admin' &&
        phase === 'review' &&
        editingId
      )

    if (!user || !motto.trim() || !allowed) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const data = {
        title: motto.trim(),
        description: description.trim(),
        ideas: ideas.trim()
      }

      if (editingId) {
        await updateDoc(
          doc(db, 'mottos', editingId),
          data
        )
      } else {
        await addDoc(collection(db, 'mottos'), {
          ...data,
          authorId: user.uid,
          createdAt: serverTimestamp()
        })
      }

      setSuccess(
        editingId
          ? 'Die Idee wurde aktualisiert!'
          : 'Deine Mottoidee wurde eingereicht!'
      )

      clearForm()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function editMotto(item) {
    setEditingId(item.id)
    setMotto(item.title)
    setDescription(item.description || '')
    setIdeas(item.ideas || '')
    setSuccess('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  async function removeMotto(item) {
    if (locked) return

    if (!window.confirm(
      `Motto "${item.title}" wirklich löschen?`
    )) return

    try {
      await deleteDoc(
        doc(db, 'mottos', item.id)
      )

      if (editingId === item.id) {
        clearForm()
      }
    } catch (err) {
      setError(err.message)
    }
  }

  // MOTTOFORMULAR

  function renderMottoForm() {
    return (
      <form onSubmit={submitMotto}>
        <label htmlFor="motto">Motto *</label>

        <input
          id="motto"
          value={motto}
          onChange={e => setMotto(e.target.value)}
          placeholder="z. B. Zeitreise"
          maxLength={60}
          required
        />

        <label htmlFor="description">
          Kurze Beschreibung
        </label>

        <textarea
          id="description"
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Worum geht es bei deinem Motto?"
          maxLength={300}
          rows={3}
        />

        <label htmlFor="ideas">
          Erste Programmideen
        </label>

        <textarea
          id="ideas"
          value={ideas}
          onChange={e => setIdeas(e.target.value)}
          placeholder="Spiele, Aktionen, Highlights ..."
          maxLength={500}
          rows={4}
        />

        <button
          className="primary-button"
          disabled={busy || !motto.trim()}
        >
          {editingId
            ? 'Änderungen speichern'
            : 'Motto einreichen'}

          <ArrowRight size={18} />
        </button>

        {editingId && (
          <button
            type="button"
            className="secondary-button"
            onClick={clearForm}
          >
            Abbrechen
          </button>
        )}
      </form>
    )
  }

  // TEILNEHMERANSICHT

  function renderParticipant() {
    if (isResetting) {
      return (
        <div className="waiting">
          <Users size={36} />
          <h3>Neustart</h3>
          Die Motto Battle wird zurückgesetzt.
          Bitte warte einen Moment.
        </div>
      )
    }

    if (!user || !gameReady) {
      return (
        <div className="waiting">
          Verbindung wird hergestellt …
        </div>
      )
    }

    if (isAdmin) {
      return (
        <div className="waiting">
          <h3>Moderatoraccount aktiv</h3>
          Zum Teilnehmen bitte ein privates Browserfenster
          oder ein anderes Gerät verwenden.
        </div>
      )
    }

    if (!participantReady) {
      return (
        <>
          <h2>Willkommen zur Motto Battle!</h2>
          <p>Bestätige deine Teilnahme, um mitzumachen.</p>
          <button
            className="primary-button"
            disabled={busy}
            onClick={joinGame}
          >
            {busy ? 'Beitritt läuft …' : 'Jetzt teilnehmen'}
            <ArrowRight size={18} />
          </button>
        </>
      )
    }

    if (isTournament) {
      return (
        <TournamentParticipant
          key={activeMatch?.id || 'tournament'}
          user={user}
          game={game}
          match={activeMatch}
          mottos={mottos}
        />
      )
    }

    if (phase === 'qualification') {
      return activeRound ? (
        <Qualification
          key={activeRound.id}
          user={user}
          round={activeRound}
          mottos={mottos}
        />
      ) : (
        <div className="waiting">
          Abstimmung wird geladen …
        </div>
      )
    }

    if (phase === 'qualification_result') {
      return (
        <>
          <h2>Gleichstand!</h2>

          <div className="waiting">
            <Swords size={36} />
            Eine Stichwahl entscheidet über die
            verbleibenden Plätze.
          </div>
        </>
      )
    }

    if (phase === 'qualified') {
      return (
        <>
          <h2>Das Hauptturnier steht!</h2>

          <div className="waiting">
            <Trophy size={40} />
            {qualifiedMottos.length} Mottos
            haben sich qualifiziert.
          </div>

          <div className="section-heading">
            <h3>Qualifizierte Mottos</h3>
            <span>{qualifiedMottos.length}</span>
          </div>

          {qualifiedMottos.map(item => (
            <MottoCard key={item.id} item={item} />
          ))}

          <p>Warte auf den Start des Hauptturniers.</p>
        </>
      )
    }

    if (phase === 'collecting') {
      return (
        <>
          <h2>
            {editingId
              ? 'Idee bearbeiten'
              : 'Deine Mottoidee'}
          </h2>

          <p>
            Wie soll unser Minilager 2027 aussehen?
          </p>

          {success && (
            <div className="message success-message">
              <CheckCircle size={18} />
              {success}
            </div>
          )}

          {renderMottoForm()}

          <div className="section-heading">
            <h3>Deine eingereichten Ideen</h3>
            <span>{ownMottos.length}</span>
          </div>

          {ownMottos.map(item => (
            <MottoCard
              key={item.id}
              item={item}
              editable
              onEdit={editMotto}
              onDelete={removeMotto}
            />
          ))}
        </>
      )
    }

    return (
      <>
        <h2>
          {phase === 'review'
            ? 'Ideensammlung beendet!'
            : 'Du bist dabei!'}
        </h2>

        <p>
          {phase === 'review'
            ? 'Die eingereichten Mottos werden gesichtet.'
            : 'Warte auf den Start der Motto Battle.'}
        </p>

        <div className="waiting">
          <Users size={24} />
          {participants.length} registrierte Teilnehmer
        </div>
      </>
    )
  }

  // BEAMERANSICHT

  function renderDisplay() {
    if (isResetting) {
      return (
        <div className="display-panel">
          <Trophy size={64} />

          <div className="eyebrow">
            MOTTO BATTLE 2027
          </div>

          <h2>NEUSTART</h2>

          <div className="waiting">
            Die nächste Motto Battle
            wird vorbereitet …
          </div>
        </div>
      )
    }

    if (!gameReady) {
      return (
        <div className="waiting">
          Live-Show wird geladen …
        </div>
      )
    }

    if (isTournament) {
      return (
        <StageDisplay
          game={game}
          match={activeMatch}
          mottos={mottos}
          participants={participants}
        />
      )
    }

    if (isQualification) {
      return (
        <QualificationDisplay
          game={game}
          round={activeRound}
          mottos={mottos}
          participants={participants}
        />
      )
    }

    return (
      <div className="display-panel">
        <Trophy size={64} />

        <div className="eyebrow">
          LIVE-SHOW
        </div>

        <h2>MOTTO BATTLE</h2>

        <p>
          {phase === 'collecting'
            ? 'Jetzt sind eure Ideen gefragt!'
            : phase === 'review'
              ? 'Die Ideensammlung ist beendet.'
              : 'Mach mit und finde unser Lagermotto!'}
        </p>

        {phase !== 'review' && (
          <div className="qr-card">
            <QRCodeSVG
              value={joinUrl}
              size={220}
              marginSize={3}
              level="M"
            />

            <strong>Jetzt QR-Code scannen</strong>
          </div>
        )}

        <div className="live-stats">
          <div>
            <Users size={26} />
            <strong>{participants.length}</strong>
            <span>Teilnehmer</span>
          </div>

          <div>
            <Sparkles size={26} />
            <strong>{mottos.length}</strong>
            <span>Mottoideen</span>
          </div>
        </div>

        {phase === 'review' && (
          <div className="display-mottos">
            {mottos.map(item => (
              <MottoCard
                key={item.id}
                item={item}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  // MODERATORANSICHT

  function renderAdmin() {
    if (!authReady) {
      return (
        <div className="waiting">
          Anmeldung wird geprüft …
        </div>
      )
    }

    if (!isAdmin) {
      return (
        <>
          <h2>Moderatorlogin</h2>

          <p>
            Melde dich mit deinem
            Moderatoraccount an.
          </p>

          <form onSubmit={login}>
            <label htmlFor="email">E-Mail</label>

            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="username"
              required
            />

            <label htmlFor="password">
              Passwort
            </label>

            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />

            <button
              className="primary-button"
              disabled={busy}
            >
              Anmelden
              <ArrowRight size={18} />
            </button>
          </form>
        </>
      )
    }

    if (!gameReady) {
      return (
        <div className="waiting">
          Spielstand wird geladen …
        </div>
      )
    }

    return (
      <>
        <div className="admin-heading">
          <h2>Moderation</h2>

          <button
            className="secondary-button"
            onClick={logout}
            disabled={isResetting}
          >
            <LogOut size={16} />
          </button>
        </div>

        <div className="admin-stats">
          <div>
            <strong>{participants.length}</strong>
            <span>Teilnehmer</span>
          </div>

          <div>
            <strong>{mottos.length}</strong>
            <span>Mottoideen</span>
          </div>

          <div>
            <strong className="phase-label">
              {phaseNames[phase] || phase}
            </strong>
            <span>Phase</span>
          </div>
        </div>

        <button
          className="admin-action"
          onClick={() => window.open(
            displayUrl,
            '_blank',
            'noopener,noreferrer'
          )}
        >
          Beameransicht öffnen
          <Monitor size={18} />
        </button>

        {isTournament && game?.tournament && (
          <StageControl game={game} />
        )}

        {isResetting && (
          <div className="waiting">
            <h3>Neustart läuft …</h3>

            <p>
              Falls ein Reset unterbrochen wurde,
              kannst du ihn unten erneut ausführen.
            </p>
          </div>
        )}

        {!locked && (
          <>
            <button
              className="admin-action"
              disabled={
                busy ||
                (phase === 'lobby' && game !== null)
              }
              onClick={() => changePhase('lobby')}
            >
              Lobby öffnen
              <Users size={18} />
            </button>

            <button
              className="admin-action active-action"
              disabled={busy || phase === 'collecting'}
              onClick={() => changePhase('collecting')}
            >
              Ideensammlung starten
              <Play size={18} />
            </button>

            <button
              className="admin-action"
              disabled={busy || phase !== 'collecting'}
              onClick={() => {
                clearForm()
                changePhase('review')
              }}
            >
              Ideensammlung beenden
              <Square size={18} />
            </button>
          </>
        )}

        {(phase === 'review' || isQualification) && (
          <QualificationAdmin
            game={game}
            round={activeRound}
            mottos={mottos}
            participants={participants}
          />
        )}

        {(phase === 'qualified' || isTournament) && (
          <TournamentAdmin
            game={game}
            match={activeMatch}
            mottos={mottos}
            participants={participants}
          />
        )}

        {isTournament && game?.tournament && (
          <TournamentRecovery
            game={game}
            match={activeMatch}
          />
        )}

        {!locked && (
          <>
            {editingId && (
              <div className="admin-edit-panel">
                <h3>Motto bearbeiten</h3>
                {renderMottoForm()}
              </div>
            )}

            {success && (
              <div className="message success-message">
                <CheckCircle size={18} />
                {success}
              </div>
            )}

            <div className="section-heading">
              <h3>Eingereichte Mottos</h3>
              <span>{mottos.length}</span>
            </div>

            {mottos.length === 0 && (
              <p>Noch keine Mottoideen vorhanden.</p>
            )}

            {mottos.map(item => (
              <MottoCard
                key={item.id}
                item={item}
                editable
                onEdit={
                  phase === 'collecting' ||
                  phase === 'review'
                    ? editMotto
                    : undefined
                }
                onDelete={removeMotto}
              />
            ))}
          </>
        )}

        <GameManagement
          game={game}
          mottos={mottos}
        />
      </>
    )
  }

  // HAUPTLAYOUT

  return (
    <main className="app">
      <header className="topbar">
        <div className="brand">
          <Trophy size={20} />
          MINILAGER 2027
        </div>

        <span className="status">
          <span className="status-dot" />
          {user ? 'VERBUNDEN' : 'MOTTO BATTLE'}
        </span>
      </header>

      {view === 'home' ? (
        <section className="home">
          <div className="hero">
            <div className="hero-icon">
              <Swords size={48} />
            </div>

            <div className="eyebrow">
              LEITERWOCHENENDE
            </div>

            <h1>
              MOTTO<br />
              <span>BATTLE</span>
            </h1>

            <p className="subtitle">
              Viele Ideen. Spannende Duelle.
              Ein Siegermotto.
            </p>

            <div className="edition">
              <Sparkles size={16} />
              EMMETTEN · 2027
            </div>
          </div>

          <div className="role-grid">
            {roles.map(({
              id,
              icon: Icon,
              title,
              description
            }) => (
              <button
                className={`role-card ${id}`}
                key={id}
                onClick={() => navigate(id)}
              >
                <div className="role-icon">
                  <Icon size={28} />
                </div>

                <h2>{title}</h2>
                <p>{description}</p>

                <ArrowRight
                  className="role-arrow"
                  size={20}
                />
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="inner-page">
          <button
            className="back-button"
            onClick={() => navigate('home')}
            disabled={isAdmin && isResetting}
          >
            <ArrowLeft size={18} />
            Zurück
          </button>

          {error && (
            <div className="message error-message">
              {error}
            </div>
          )}

          {view === 'participant' && (
            <div className="panel">
              <div className="eyebrow">
                TEILNEHMER
              </div>

              {renderParticipant()}
            </div>
          )}

          {view === 'display' && renderDisplay()}

          {view === 'admin' && (
            <div className="panel admin-panel">
              <div className="eyebrow">
                CONTROL CENTER
              </div>

              {renderAdmin()}
            </div>
          )}
        </section>
      )}

      <footer>
        MINILAGER 2027 · GRUPPENLEITER TENNENBRONN
      </footer>
    </main>
  )
}

export default App
