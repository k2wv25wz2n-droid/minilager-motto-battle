
import { useEffect, useState } from 'react'
import { Trophy, Users, Timer } from 'lucide-react'

export default function QualificationDisplay({
  game,
  round,
  mottos,
  participants
}) {
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const timer = setInterval(
      () => setNow(Date.now()),
      250
    )

    return () => clearInterval(timer)
  }, [])

  const remaining = Math.max(
    0,
    Math.ceil(
      ((round?.endsAt?.toMillis() || 0) - now) / 1000
    )
  )

  const qualified = (game?.qualifiedIds || [])
    .map(id => mottos.find(item => item.id === id))
    .filter(Boolean)

  return (
    <div className="display-panel">
      <Trophy size={64} />

      <div className="eyebrow">
        MOTTO BATTLE 2027
      </div>

      <h2>
        {game.phase === 'qualified'
          ? 'QUALIFIZIERT!'
          : game.phase === 'qualification_result'
            ? 'GLEICHSTAND!'
            : round?.type === 'tiebreak'
              ? 'STICHWAHL'
              : 'QUALIFIKATION'}
      </h2>

      {game.phase === 'qualification' && round && (
        <>
          <p>
            Wählt bis zu {round.maxChoices} Favoriten!
          </p>

          <div className="live-stats">
            <div>
              <Timer size={28} />
              <strong>
                {Math.floor(remaining / 60)
                  .toString().padStart(2, '0')}
                :
                {(remaining % 60)
                  .toString().padStart(2, '0')}
              </strong>
              <span>Verbleibende Zeit</span>
            </div>

            <div>
              <Users size={28} />
              <strong>
                {round.voteCount || 0}/
                {participants.length}
              </strong>
              <span>Stimmzettel</span>
            </div>
          </div>

          <div className="display-mottos">
            {round.options.map(id => {
              const item = mottos.find(
                motto => motto.id === id
              )

              if (!item) return null

              return (
                <div className="motto-card" key={id}>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  {item.ideas && (
                    <div className="motto-ideas">
                      <span>PROGRAMMIDEEN</span>
                      <p>{item.ideas}</p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}

      {game.phase === 'qualification_result' && (
        <div className="waiting">
          Eine Stichwahl entscheidet über die
          verbleibenden Plätze.
        </div>
      )}

      {game.phase === 'qualified' && (
        <>
          <p>
            Diese {qualified.length} Mottos ziehen
            ins Hauptturnier ein.
          </p>

          <div className="display-mottos">
            {qualified.map(item => (
              <div className="motto-card" key={item.id}>
                <h3>✓ {item.title}</h3>
                <p>{item.description}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
