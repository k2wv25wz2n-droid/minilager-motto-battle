
import { Trophy, Swords } from 'lucide-react'
import { getMotto } from './tournament'

const roundNames = [
  'Vorrunde',
  'Viertelfinale',
  'Halbfinale',
  'Finale'
]

export default function TournamentBracket({
  game,
  mottos,
  match
}) {
  const tournament = game?.tournament

  if (!tournament) return null

  const history = tournament.history || []

  const initialSize =
    2 ** Math.ceil(
      Math.log2(game.qualifiedIds?.length || 2)
    )

  const firstRound =
    initialSize === 16 ? 0 :
    initialSize === 8 ? 1 :
    initialSize === 4 ? 2 : 3

  const rounds = roundNames
    .slice(firstRound)
    .map(name => {
      const completed = history
        .filter(item => item.roundName === name)
        .map(item => ({
          ...item,
          status: 'completed'
        }))

      const isCurrent =
        tournament.roundName === name

      if (isCurrent && !tournament.winnerId) {
        const currentMatches =
          tournament.matches.map((item, index) => {
            const active =
              index === tournament.matchIndex

            const revealed =
              active &&
              game.phase === 'duel_result' &&
              match?.status === 'revealed'

            return {
              ...item,
              winnerId: revealed
                ? match.winnerId
                : item.winnerId,
              status: item.winnerId || (
                revealed && match.winnerId
              )
                ? 'completed'
                : active
                  ? 'active'
                  : 'pending'
            }
          })

        return {
          name,
          matches: currentMatches
        }
      }

      if (completed.length > 0) {
        return {
          name,
          matches: completed
        }
      }

      const expected =
        name === 'Finale' ? 1 :
        name === 'Halbfinale' ? 2 :
        name === 'Viertelfinale' ? 4 :
        Math.max(
          0,
          (game.qualifiedIds?.length || 0) - 8
        )

      return {
        name,
        matches: Array.from(
          { length: expected },
          () => ({
            options: [null, null],
            winnerId: null,
            status: 'pending'
          })
        )
      }
    })

  const firstRoundMatches =
    rounds[0]?.matches || []

  const competingIds = new Set(
    firstRoundMatches.flatMap(
      item => item.options.filter(Boolean)
    )
  )

  const byes =
    initialSize >
    (game.qualifiedIds?.length || 0)
      ? tournament.roundNumber === 1
        ? tournament.byes || []
        : (game.qualifiedIds || []).filter(
            id => !competingIds.has(id)
          )
      : []

  function renderMatch(item, index) {
    return (
      <div
        key={index}
        className={
          `bracket-match ${item.status}`
        }
      >
        <div className="bracket-match-label">
          Duell {index + 1}

          {item.status === 'active' && (
            <span className="bracket-live">
              LIVE
            </span>
          )}
        </div>

        {item.options.map((id, position) => {
          const winner =
            id && id === item.winnerId

          const eliminated =
            id &&
            item.winnerId &&
            id !== item.winnerId

          return (
            <div
              key={position}
              className={[
                'bracket-entry',
                winner ? 'bracket-winner' : '',
                eliminated ? 'bracket-loser' : '',
                !id ? 'bracket-placeholder' : ''
              ].join(' ')}
            >
              <span>
                {id
                  ? getMotto(mottos, id).title
                  : 'Noch offen'}
              </span>

              {winner && <Trophy size={14} />}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <section className="bracket-section">
      <div className="bracket-header">
        <Swords size={28} />

        <div className="eyebrow">
          DER WEG INS FINALE
        </div>

        <h2>TURNIERBAUM</h2>

        <p>
          {history.length} von{' '}
          {Math.max(
            0,
            (game.qualifiedIds?.length || 0) - 1
          )} Duellen abgeschlossen
        </p>
      </div>

      {byes.length > 0 && (
        <div className="bracket-byes">
          <strong>Freilose der ersten Runde</strong>

          <div className="bracket-bye-list">
            {byes.map(id => (
              <span key={id}>
                {getMotto(mottos, id).title}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="bracket-scroll">
        <div className="bracket-grid">
          {rounds.map(round => (
            <div
              className="bracket-round"
              key={round.name}
            >
              <h3>{round.name}</h3>

              <div className="bracket-round-matches">
                {round.matches.map(renderMatch)}
              </div>
            </div>
          ))}

          <div className="bracket-round">
            <h3>Siegermotto</h3>

            <div className="bracket-champion">
              <Trophy size={40} />

              <strong>
                {game.winnerId
                  ? getMotto(
                      mottos,
                      game.winnerId
                    ).title
                  : 'Noch offen'}
              </strong>
            </div>
          </div>
        </div>
      </div>

      <div className="bracket-legend">
        <span className="legend-active">
          ● Aktuelles Duell
        </span>

        <span className="legend-winner">
          ● Weiter
        </span>

        <span className="legend-loser">
          ● Ausgeschieden
        </span>

        <span className="legend-pending">
          ● Offen
        </span>
      </div>
    </section>
  )
}
