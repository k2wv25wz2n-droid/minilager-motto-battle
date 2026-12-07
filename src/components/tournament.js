
export function shuffle(items) {
  const result = [...items]

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))

    ;[result[i], result[j]] = [
      result[j], result[i]
    ]
  }

  return result
}

export function getRoundName(size) {
  if (size === 2) return 'Finale'
  if (size === 4) return 'Halbfinale'
  if (size === 8) return 'Viertelfinale'
  return 'Vorrunde'
}

export function createTournament(ids) {
  const uniqueIds = [...new Set(ids)]

  if (uniqueIds.length < 2 || uniqueIds.length > 12) {
    throw new Error(
      'Das Turnier benötigt 2 bis 12 Mottos.'
    )
  }

  const shuffled = shuffle(uniqueIds)

  const bracketSize =
    2 ** Math.ceil(Math.log2(shuffled.length))

  const byeCount = bracketSize - shuffled.length

  const byes = shuffled.slice(0, byeCount)
  const competing = shuffled.slice(byeCount)

  const matches = []

  for (let i = 0; i < competing.length; i += 2) {
    matches.push({
      options: [competing[i], competing[i + 1]],
      winnerId: null
    })
  }

  return {
    roundName: getRoundName(bracketSize),
    bracketSize,
    roundNumber: 1,
    matchIndex: 0,
    matches,
    byes,
    history: [],
    winnerId: null
  }
}

export function advanceTournament(
  tournament,
  winnerId
) {
  const current =
    tournament.matches[tournament.matchIndex]

  if (!current.options.includes(winnerId)) {
    throw new Error('Ungültiger Duellsieger.')
  }

  const matches = tournament.matches.map(
    (match, index) =>
      index === tournament.matchIndex
        ? { ...match, winnerId }
        : match
  )

  const history = [
    ...tournament.history,
    {
      roundName: tournament.roundName,
      options: current.options,
      winnerId
    }
  ]

  if (tournament.matchIndex < matches.length - 1) {
    return {
      ...tournament,
      matches,
      history,
      matchIndex: tournament.matchIndex + 1
    }
  }

  const winners = [
    ...tournament.byes,
    ...matches.map(match => match.winnerId)
  ]

  if (winners.length === 1) {
    return {
      ...tournament,
      matches,
      history,
      winnerId: winners[0]
    }
  }

  const nextMatches = []

  for (let i = 0; i < winners.length; i += 2) {
    nextMatches.push({
      options: [winners[i], winners[i + 1]],
      winnerId: null
    })
  }

  return {
    ...tournament,
    roundName: getRoundName(winners.length),
    bracketSize: winners.length,
    roundNumber: tournament.roundNumber + 1,
    matchIndex: 0,
    matches: nextMatches,
    byes: [],
    history
  }
}

export function getMotto(mottos, id) {
  return mottos.find(item => item.id === id) || {
    id,
    title: 'Unbekanntes Motto',
    description: '',
    ideas: ''
  }
}

export function getRemaining(endsAt, now) {
  if (!endsAt) return 0

  return Math.max(
    0,
    Math.ceil((endsAt.toMillis() - now) / 1000)
  )
}
