import { Player } from '../types'

interface Props {
  players: Player[]
  scores: Record<string, number>
  myId: string
}

export default function Scoreboard({ players, scores, myId }: Props) {
  const sorted = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))

  return (
    <div className="bg-gray-900 rounded-2xl border border-white/10 p-4">
      <p className="text-xs text-gray-400 uppercase tracking-wider font-medium mb-3">Scoreboard</p>
      <div className="space-y-1.5">
        {sorted.map((player, index) => (
          <div
            key={player.id}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 ${player.id === myId ? 'bg-purple-600/15' : 'bg-white/5'}`}
          >
            <span className="text-xs text-gray-500 w-4">{index + 1}</span>
            <span className="flex-1 text-sm font-medium truncate">
              {player.name}
              {player.id === myId && <span className="text-xs text-gray-500 ml-1">(you)</span>}
            </span>
            <span className="text-sm font-bold text-purple-400">{scores[player.id] ?? 0}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
