
import { useState } from 'react'
import {
  Download,
  RotateCcw,
  Trash2,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  FileText
} from 'lucide-react'

import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

import {
  collection,
  doc,
  getDocsFromServer,
  setDoc,
  writeBatch,
  serverTimestamp
} from 'firebase/firestore'

import { db } from '../firebase'

const TIMEOUT = 30000

const NAVY = [15, 23, 42]
const GOLD = [190, 145, 45]
const GRAY = [100, 116, 139]

function withTimeout(promise, label) {
  let timer

  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(
          new Error(
            `Zeitüberschreitung: ${label}. ` +
            'Bitte prüfe deine Internetverbindung.'
          )
        )
      }, TIMEOUT)
    })
  ]).finally(() => clearTimeout(timer))
}

export default function GameManagement({
  game,
  mottos
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [progress, setProgress] = useState(0)
  const [currentStep, setCurrentStep] = useState('')

  const isResetting = game?.phase === 'resetting'

  async function execute(action) {
    setBusy(true)
    setError('')
    setSuccess('')
    setProgress(0)
    setCurrentStep('')

    try {
      await action()
    } catch (err) {
      console.error(err)

      setError(
        err.message ||
        'Ein unbekannter Fehler ist aufgetreten.'
      )
    } finally {
      setBusy(false)
    }
  }

  function updateProgress(value, label) {
    setProgress(value)
    setCurrentStep(label)
  }

  function getMottoName(id) {
    return mottos.find(
      item => item.id === id
    )?.title || 'Unbekannt'
  }

  function downloadFile(content, filename, type) {
    const blob = new Blob([content], { type })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = filename

    document.body.appendChild(link)
    link.click()
    link.remove()

    setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  // =====================================
  // TXT-MOTTOEXPORT
  // =====================================

  function exportMottos() {
    setError('')
    setSuccess('')

    const content = [
      'MINILAGER 2027 – MOTTO BATTLE',
      '================================',
      '',
      'Export: ' + new Date().toLocaleString('de-DE'),
      'Anzahl Mottos: ' + mottos.length,
      'Siegermotto: ' + (
        game?.winnerId
          ? getMottoName(game.winnerId)
          : 'Noch offen'
      ),
      '',
      ...mottos.map((item, index) => [
        `${index + 1}. ${item.title}`,
        '',
        'Beschreibung:',
        item.description || 'Keine Angabe',
        '',
        'Programmideen:',
        item.ideas || 'Keine Angabe',
        '',
        '--------------------------------',
        ''
      ].join('\n'))
    ].join('\n')

    downloadFile(
      content,
      'Minilager-2027-Mottoideen.txt',
      'text/plain;charset=utf-8'
    )

    setSuccess('Mottoexport erfolgreich erstellt.')
  }

  // =====================================
  // PDF-ERGEBNISEXPORT
  // =====================================

  function exportResults() {
    execute(async () => {
      updateProgress(15, 'Qualifikation laden …')

      const qualificationSnapshot =
        await withTimeout(
          getDocsFromServer(
            collection(db, 'qualifications')
          ),
          'Qualifikation laden'
        )

      updateProgress(30, 'Turnierduelle laden …')

      const matchSnapshot =
        await withTimeout(
          getDocsFromServer(
            collection(db, 'matches')
          ),
          'Turnierduelle laden'
        )

      updateProgress(45, 'Teilnehmerzahl ermitteln …')

      const participantSnapshot =
        await withTimeout(
          getDocsFromServer(
            collection(db, 'participants')
          ),
          'Teilnehmer laden'
        )

      const qualifications =
        qualificationSnapshot.docs
          .map(item => ({
            id: item.id,
            ...item.data()
          }))
          .sort((a, b) =>
            (a.createdAt?.toMillis?.() || 0) -
            (b.createdAt?.toMillis?.() || 0)
          )

      const matches =
        matchSnapshot.docs
          .map(item => ({
            id: item.id,
            ...item.data()
          }))
          .sort((a, b) =>
            (a.createdAt?.toMillis?.() || 0) -
            (b.createdAt?.toMillis?.() || 0)
          )

      const completedMatches = matches.filter(
        item => item.status === 'revealed'
      )

      updateProgress(60, 'PDF gestalten …')

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      })

      const pageWidth = 210
      const pageHeight = 297
      const margin = 18
      const contentWidth = pageWidth - margin * 2

      const winner = mottos.find(
        item => item.id === game?.winnerId
      )

      const exportedAt =
        new Date().toLocaleString('de-DE')

      let y = 30

      pdf.setProperties({
        title: 'Minilager 2027 – Motto Battle',
        subject: 'Ergebnisse der Mottoabstimmung',
        author: 'Gruppenleiter Tennenbronn',
        creator: 'Motto Battle'
      })

      // HILFSFUNKTIONEN

      function ensureSpace(height) {
        if (y + height > 275) {
          pdf.addPage()
          y = 30
        }
      }

      function heading(text) {
        ensureSpace(22)

        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(18)
        pdf.setTextColor(...NAVY)

        pdf.text(text, margin, y)

        y += 5

        pdf.setDrawColor(...GOLD)
        pdf.setLineWidth(0.7)

        pdf.line(
          margin,
          y,
          pageWidth - margin,
          y
        )

        y += 10
      }

      function paragraph(
        text,
        fontSize = 11,
        color = NAVY
      ) {
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(fontSize)
        pdf.setTextColor(...color)

        const lines = pdf.splitTextToSize(
          String(text || ''),
          contentWidth
        )

        const lineHeight = fontSize * 0.45

        lines.forEach(line => {
          ensureSpace(lineHeight + 2)

          pdf.text(line, margin, y)

          y += lineHeight
        })

        y += 4
      }

      function table(headers, rows, extra = {}) {
        ensureSpace(25)

        autoTable(pdf, {
          startY: y,
          head: [headers],
          body: rows,
          theme: 'striped',

          margin: {
            top: 28,
            bottom: 23,
            left: margin,
            right: margin
          },

          styles: {
            font: 'helvetica',
            fontSize: 9,
            cellPadding: 4,
            overflow: 'linebreak',
            textColor: NAVY
          },

          headStyles: {
            fillColor: NAVY,
            textColor: [255, 255, 255],
            fontStyle: 'bold'
          },

          alternateRowStyles: {
            fillColor: [241, 245, 249]
          },

          rowPageBreak: 'avoid',

          ...extra
        })

        y = pdf.lastAutoTable.finalY + 13
      }

      // =================================
      // TITELSEITE
      // =================================

      pdf.setFillColor(...NAVY)
      pdf.rect(0, 0, pageWidth, 100, 'F')

      pdf.setTextColor(...GOLD)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(13)

      pdf.text(
        'MINILAGER 2027',
        pageWidth / 2,
        30,
        { align: 'center' }
      )

      pdf.setTextColor(255, 255, 255)
      pdf.setFontSize(38)

      pdf.text(
        'MOTTO BATTLE',
        pageWidth / 2,
        52,
        { align: 'center' }
      )

      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(13)

      pdf.text(
        'Ergebnisse und Dokumentation',
        pageWidth / 2,
        67,
        { align: 'center' }
      )

      pdf.setDrawColor(...GOLD)
      pdf.setLineWidth(1)

      pdf.line(75, 79, 135, 79)

      pdf.setTextColor(...GRAY)
      pdf.setFontSize(11)

      pdf.text(
        'Leiterwochenende',
        pageWidth / 2,
        115,
        { align: 'center' }
      )

      pdf.text(
        'Gruppenleiter Tennenbronn',
        pageWidth / 2,
        122,
        { align: 'center' }
      )

      pdf.setFillColor(250, 246, 232)

      pdf.roundedRect(
        margin,
        137,
        contentWidth,
        65,
        4,
        4,
        'F'
      )

      pdf.setTextColor(...GOLD)
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(12)

      pdf.text(
        'DAS SIEGERMOTTO',
        pageWidth / 2,
        151,
        { align: 'center' }
      )

      pdf.setTextColor(...NAVY)
      pdf.setFontSize(25)

      const winnerLines = pdf.splitTextToSize(
        winner?.title || 'Noch nicht entschieden',
        contentWidth - 20
      )

      pdf.text(
        winnerLines,
        pageWidth / 2,
        169,
        { align: 'center' }
      )

      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(11)
      pdf.setTextColor(...GRAY)

      pdf.text(
        '31.07. – 06.08.2027',
        pageWidth / 2,
        219,
        { align: 'center' }
      )

      pdf.text(
        'Roti Flüe, Emmetten',
        pageWidth / 2,
        226,
        { align: 'center' }
      )

      pdf.text(
        'Erstellt: ' + exportedAt,
        pageWidth / 2,
        253,
        { align: 'center' }
      )

      // =================================
      // TURNIERÜBERSICHT
      // =================================

      pdf.addPage()
      y = 32

      heading('1. Turnierübersicht')

      table(
        ['Kennzahl', 'Ergebnis'],
        [
          [
            'Registrierte Teilnehmer',
            String(participantSnapshot.size)
          ],
          [
            'Eingereichte Mottoideen',
            String(mottos.length)
          ],
          [
            'Qualifikationsrunden',
            String(qualifications.length)
          ],
          [
            'Enthüllte Duellergebnisse',
            String(completedMatches.length)
          ],
          [
            'Stichwahlen im K.O.-Turnier',
            String(
              completedMatches.filter(
                item => item.attempt > 1
              ).length
            )
          ],
          [
            'Siegermotto',
            winner?.title || 'Noch offen'
          ]
        ]
      )

      if (winner) {
        heading('Das Siegermotto')

        paragraph(winner.title, 16)

        paragraph(
          winner.description ||
          'Keine Beschreibung vorhanden.'
        )

        paragraph(
          'Programmideen: ' +
          (winner.ideas || 'Keine Angabe')
        )
      }

      // =================================
      // QUALIFIKATION
      // =================================

      pdf.addPage()
      y = 32

      heading('2. Qualifikation')

      if (qualifications.length === 0) {
        paragraph(
          'Es war keine Qualifikationsrunde erforderlich ' +
          'oder es wurde noch keine durchgeführt.'
        )
      }

      qualifications.forEach((round, index) => {
        ensureSpace(25)

        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(13)
        pdf.setTextColor(...NAVY)

        pdf.text(
          round.type === 'tiebreak'
            ? `Runde ${index + 1} – Stichwahl`
            : `Runde ${index + 1} – Qualifikation`,
          margin,
          y
        )

        y += 8

        paragraph(
          'Abgegebene Stimmzettel: ' +
          (round.voteCount || 0),
          10,
          GRAY
        )

        const ranking = Array.isArray(round.ranking)
          ? round.ranking
          : []

        if (ranking.length === 0) {
          paragraph(
            'Keine ausgewerteten Ergebnisse vorhanden.'
          )

          return
        }

        const qualifiedIds =
          round.qualifiedIds || []

        const tiedIds =
          round.tiedIds || []

        const rows = ranking.map((item, rank) => {
          const id =
            item.id ||
            item.mottoId ||
            item.optionId ||
            (Array.isArray(item) ? item[0] : null)

          const votes =
            item.votes ??
            item.count ??
            item.score ??
            (Array.isArray(item) ? item[1] : '–')

          let status = 'Ausgeschieden'

          if (qualifiedIds.includes(id)) {
            status = 'Qualifiziert'
          } else if (
            round.needsTiebreak &&
            tiedIds.includes(id)
          ) {
            status = 'Stichwahl'
          }

          return [
            String(rank + 1),
            getMottoName(id),
            String(votes),
            status
          ]
        })

        table(
          ['Platz', 'Motto', 'Stimmen', 'Status'],
          rows
        )
      })

      // =================================
      // K.O.-TURNIER
      // =================================

      pdf.addPage()
      y = 32

      heading('3. K.O.-Turnier')

      if (completedMatches.length === 0) {
        paragraph(
          'Es liegen noch keine enthüllten Duellergebnisse vor.'
        )
      } else {
        const rows = completedMatches.map(match => {
          const options = match.options || []

          return [
            match.roundName || 'Duell',
            String(match.matchNumber || 1) +
              (match.attempt > 1
                ? ` (${match.attempt}. Versuch)`
                : ''),
            getMottoName(options[0]),
            getMottoName(options[1]),
            `${match.scoreA ?? 0} : ${match.scoreB ?? 0}`,
            match.tie
              ? 'Gleichstand'
              : getMottoName(match.winnerId)
          ]
        })

        table(
          [
            'Runde',
            'Duell',
            'Motto A',
            'Motto B',
            'Stimmen',
            'Sieger'
          ],
          rows,
          {
            styles: {
              font: 'helvetica',
              fontSize: 8,
              cellPadding: 3,
              overflow: 'linebreak'
            }
          }
        )
      }

      if (matches.some(item => item.recovery)) {
        paragraph(
          'Hinweis: Die Übersicht enthält auch enthüllte ' +
          'Ergebnisse aus wiederholten oder korrigierten Duellen. ' +
          'Der endgültige Spielstand ist maßgeblich.',
          10,
          GRAY
        )
      }

      // =================================
      // ALLE MOTTOIDEEN
      // =================================

      pdf.addPage()
      y = 32

      heading('4. Alle eingereichten Mottoideen')

      paragraph(
        'Insgesamt wurden ' +
        mottos.length +
        ' Mottoideen eingereicht.'
      )

      mottos.forEach((item, index) => {
        ensureSpace(35)

        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(14)
        pdf.setTextColor(
          ...(item.id === game?.winnerId
            ? GOLD
            : NAVY)
        )

        const titleLines = pdf.splitTextToSize(
          `${index + 1}. ${item.title}`,
          contentWidth
        )

        pdf.text(titleLines, margin, y)

        y += titleLines.length * 6 + 4

        if (item.id === game?.winnerId) {
          paragraph('SIEGERMOTTO', 10, GOLD)
        }

        paragraph(
          'Beschreibung: ' +
          (item.description || 'Keine Angabe')
        )

        paragraph(
          'Programmideen: ' +
          (item.ideas || 'Keine Angabe')
        )

        ensureSpace(10)

        pdf.setDrawColor(220, 225, 232)

        pdf.line(
          margin,
          y,
          pageWidth - margin,
          y
        )

        y += 12
      })

      // =================================
      // KOPF- UND FUSSZEILEN
      // =================================

      updateProgress(90, 'PDF fertigstellen …')

      const pageCount =
        pdf.getNumberOfPages()

      for (let page = 1; page <= pageCount; page++) {
        pdf.setPage(page)

        if (page > 1) {
          pdf.setFillColor(...NAVY)
          pdf.rect(0, 0, pageWidth, 17, 'F')

          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(10)
          pdf.setTextColor(255, 255, 255)

          pdf.text(
            'MINILAGER 2027 | MOTTO BATTLE',
            margin,
            11
          )
        }

        pdf.setDrawColor(220, 225, 232)

        pdf.line(
          margin,
          pageHeight - 17,
          pageWidth - margin,
          pageHeight - 17
        )

        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(9)
        pdf.setTextColor(...GRAY)

        pdf.text(
          'Gruppenleiter Tennenbronn',
          margin,
          pageHeight - 10
        )

        pdf.text(
          `Seite ${page} von ${pageCount}`,
          pageWidth - margin,
          pageHeight - 10,
          { align: 'right' }
        )
      }

      pdf.save(
        'Minilager-2027-Motto-Battle-Ergebnisse.pdf'
      )

      updateProgress(100, 'PDF erstellt')

      setSuccess(
        'Die PDF-Dokumentation wurde erstellt.'
      )
    })
  }

  // =====================================
  // RESET-HILFSFUNKTIONEN
  // =====================================

  async function deleteDocuments(refs) {
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db)

      refs.slice(i, i + 400).forEach(ref => {
        batch.delete(ref)
      })

      await withTimeout(
        batch.commit(),
        'Dokumente löschen'
      )
    }
  }

  async function clearCollection(collectionName) {
    const snapshot = await withTimeout(
      getDocsFromServer(
        collection(db, collectionName)
      ),
      collectionName + ' laden'
    )

    await deleteDocuments(
      snapshot.docs.map(item => item.ref)
    )
  }

  async function clearRounds(collectionName) {
    const snapshot = await withTimeout(
      getDocsFromServer(
        collection(db, collectionName)
      ),
      collectionName + ' laden'
    )

    for (const item of snapshot.docs) {
      const votes = await withTimeout(
        getDocsFromServer(
          collection(item.ref, 'votes')
        ),
        'Abstimmungen laden'
      )

      await deleteDocuments(
        votes.docs.map(vote => vote.ref)
      )
    }

    await deleteDocuments(
      snapshot.docs.map(item => item.ref)
    )
  }

  // =====================================
  // RESET
  // =====================================

  function resetGame(fullReset, resume = false) {
    if (busy) return

    if (!resume) {
      const message = fullReset
        ? 'Alle Mottos, Teilnehmer und Abstimmungen wirklich löschen?'
        : 'Das Turnier zurücksetzen? Alle Mottoideen bleiben erhalten.'

      if (!window.confirm(message)) return

      if (fullReset) {
        const confirmation = window.prompt(
          'Gib LÖSCHEN ein, um den Neustart zu bestätigen.'
        )

        if (confirmation !== 'LÖSCHEN') return
      }
    }

    execute(async () => {
      const gameRef = doc(db, 'game', 'current')

      updateProgress(5, 'Neustart vorbereiten …')

      await withTimeout(
        setDoc(gameRef, {
          phase: 'resetting',
          resetMode: fullReset
            ? 'full'
            : 'tournament',
          activeMatchId: null,
          activeQualificationId: null,
          qualifiedIds: [],
          tournament: null,
          winnerId: null,
          stageView: 'auto',
          updatedAt: serverTimestamp()
        }),
        'Neustart vorbereiten'
      )

      updateProgress(20, 'Turnierduelle löschen …')

      await clearRounds('matches')

      updateProgress(45, 'Qualifikation löschen …')

      await clearRounds('qualifications')

      if (fullReset) {
        updateProgress(65, 'Mottoideen löschen …')

        await clearCollection('mottos')

        updateProgress(80, 'Teilnehmer zurücksetzen …')

        await clearCollection('participants')
      }

      updateProgress(95, 'Neuen Spielstand erstellen …')

      await withTimeout(
        setDoc(gameRef, {
          phase: fullReset ? 'lobby' : 'review',
          resetMode: null,
          activeMatchId: null,
          activeQualificationId: null,
          qualifiedIds: [],
          tournament: null,
          winnerId: null,
          stageView: 'auto',
          updatedAt: serverTimestamp()
        }),
        'Neuen Spielstand speichern'
      )

      updateProgress(100, 'Neustart abgeschlossen')

      setSuccess(
        fullReset
          ? 'Die Motto Battle wurde vollständig zurückgesetzt.'
          : 'Das Turnier wurde zurückgesetzt. Alle Mottos bleiben erhalten.'
      )
    })
  }

  function resumeReset() {
    if (
      !['full', 'tournament'].includes(
        game?.resetMode
      )
    ) {
      setError(
        'Der ursprüngliche Reset-Modus ist unbekannt. ' +
        'Wähle nach Prüfung der Daten einen neuen Reset.'
      )

      return
    }

    resetGame(
      game.resetMode === 'full',
      true
    )
  }

  // =====================================
  // BENUTZEROBERFLÄCHE
  // =====================================

  return (
    <section style={{ marginTop: 40 }}>

      <div className="section-heading">
        <h3>Turnierverwaltung</h3>
        <ShieldAlert size={20} />
      </div>

      {error && (
        <div className="message error-message">
          <AlertTriangle size={18} />
          <div>
            <strong>Vorgang fehlgeschlagen</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {success && (
        <div className="message success-message">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      {busy && (
        <div
          style={{
            padding: 20,
            marginBottom: 20,
            borderRadius: 14,
            background: '#818cf810',
            border: '1px solid #818cf844'
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 12
            }}
          >
            <strong>{currentStep}</strong>
            <span>{progress}%</span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{
              height: 10,
              background: '#ffffff12',
              borderRadius: 20,
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${progress}%`,
                background:
                  'linear-gradient(90deg, #6366f1, #a78bfa)',
                transition: 'width 0.4s ease',
                borderRadius: 20
              }}
            />
          </div>

          <p
            style={{
              fontSize: 12,
              color: '#94a3b8',
              marginTop: 12
            }}
          >
            Bitte dieses Fenster nicht schließen.
          </p>
        </div>
      )}

      {isResetting && !busy && (
        <div
          style={{
            padding: 18,
            marginBottom: 20,
            border: '1px solid #f59e0b66',
            borderRadius: 12,
            background: '#f59e0b12'
          }}
        >
          <strong style={{ color: '#fbbf24' }}>
            Neustart möglicherweise unterbrochen
          </strong>

          <p>
            Prüfe zuerst deine Internetverbindung.
            Lade die Seite anschließend neu und
            setze den begonnenen Reset fort.
          </p>

          <button
            className="admin-action"
            onClick={resumeReset}
          >
            Neustart fortsetzen
            <RotateCcw size={18} />
          </button>
        </div>
      )}

      <div className="section-heading">
        <h3>Export und Dokumentation</h3>
      </div>

      <button
        className="admin-action"
        disabled={busy || isResetting}
        onClick={exportResults}
        style={{
          color: '#fde68a',
          borderColor: '#fbbf2455',
          background: '#fbbf2410'
        }}
      >
        Turnierergebnisse als PDF exportieren
        <FileText size={20} />
      </button>

      <button
        className="admin-action"
        disabled={busy || isResetting}
        onClick={exportMottos}
      >
        Alle Mottoideen als TXT exportieren
        <Download size={18} />
      </button>

      <div className="section-heading">
        <h3>Neustart und Reset</h3>
      </div>

      <button
        className="admin-action"
        disabled={
          busy ||
          (isResetting && Boolean(game?.resetMode))
        }
        onClick={() => resetGame(false)}
        style={{
          borderColor: '#f59e0b55',
          color: '#fbbf24'
        }}
      >
        Turnier zurücksetzen – Mottos behalten
        <RotateCcw size={18} />
      </button>

      <button
        className="admin-action"
        disabled={
          busy ||
          (isResetting && Boolean(game?.resetMode))
        }
        onClick={() => resetGame(true)}
        style={{
          borderColor: '#ef444455',
          color: '#fca5a5',
          background: '#ef444410'
        }}
      >
        Kompletter Neustart
        <Trash2 size={18} />
      </button>

    </section>
  )
}
