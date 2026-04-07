import { Player, GameOverData } from '../types'

interface Props {
  data: GameOverData | null
  players: Player[]
  myId: string
  onPlayAgain: () => void
}

export default function GameOver({ data, myId, onPlayAgain }: Props) {
  if (!data) return null

  const sorted = Object.entries(data.scores).sort((a, b) => b[1].score - a[1].score)
  const medals = ['🥇', '🥈', '🥉']

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">🏆</div>
          <h1 className="text-4xl font-bold">Game Over!</h1>
          {data.winner_name && (
            <p className="text-xl text-purple-400 font-semibold mt-2">
              {data.winner_name} wins!
            </p>
          )}
        </div>

        <div className="bg-gray-900 rounded-2xl border border-white/10 p-6 mb-6">
          <p className="text-xs text-gray-400 uppercase tracking-wider font-medium mb-4">Final Scores</p>
          <div className="space-y-3">
            {sorted.map(([playerId, info], index) => (
              <div
                key={playerId}
                className={`flex items-center gap-4 rounded-xl p-4 ${
                  index === 0
                    ? 'bg-yellow-500/10 border border-yellow-500/30'
                    : playerId === myId
                    ? 'bg-purple-600/10 border border-purple-500/30'
                    : 'bg-white/5'
                }`}
              >
                <span className="text-2xl w-8 text-center">{medals[index] ?? `${index + 1}`}</span>
                <span className="flex-1 font-semibold">
                  {info.name}
                  {playerId === myId && <span className="text-xs text-gray-500 ml-2">(you)</span>}
                </span>
                <span className="text-lg font-bold text-purple-400">{info.score} pts</span>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={onPlayAgain}
          className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-4 rounded-2xl text-lg transition-colors"
        >
          Back to Home
        </button>
      </div>
    </div>
  )
}
