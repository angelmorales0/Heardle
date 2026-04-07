import socket from '../lib/socket'
import { LobbyData, RoundState } from '../types'
import Scoreboard from '../components/Scoreboard'

interface Props {
  lobby: LobbyData | null
  roundState: RoundState | null
  myId: string
  error: string
}

export default function RoundResults({ lobby, roundState, myId }: Props) {
  if (!lobby || !roundState || !roundState.correct_track) return null

  const track = roundState.correct_track
  const isHost = lobby.players.find(p => p.id === myId)?.is_host ?? false
  const isLastRound = roundState.current_round >= roundState.total_rounds
  const firstCorrect = lobby.players.find(p => p.id === roundState.first_correct_player)

  const nextRound = () => socket.emit('next_round', {})

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-6">
          <div className="text-sm text-purple-400 font-semibold uppercase tracking-widest mb-1">
            Round {roundState.current_round} of {roundState.total_rounds}
          </div>
          <h2 className="text-3xl font-bold mb-1">The Answer Was...</h2>
        </div>

        {/* Correct track reveal */}
        <div className="bg-gray-900 rounded-2xl border border-purple-500/40 p-6 mb-6 text-center">
          {track.image && (
            <img src={track.image} alt="" className="w-24 h-24 rounded-xl object-cover mx-auto mb-4" />
          )}
          <h3 className="text-xl font-bold">{track.name}</h3>
          <p className="text-gray-400 mt-1">{track.artist}</p>
          <p className="text-gray-600 text-sm mt-0.5">{track.album}</p>

          {firstCorrect && (
            <div className="mt-4 bg-green-600/20 border border-green-500/30 rounded-xl px-4 py-2 inline-block">
              <p className="text-green-300 text-sm">
                First correct: <span className="font-semibold">{firstCorrect.name}</span> (+5 bonus)
              </p>
            </div>
          )}
        </div>

        {/* Who got it right */}
        <div className="bg-gray-900 rounded-2xl border border-white/10 p-5 mb-6">
          <p className="text-xs text-gray-400 uppercase tracking-wider font-medium mb-3">Results</p>
          <div className="space-y-2">
            {lobby.players.map(player => {
              const guess = roundState.guesses[player.id]
              const didGuess = guess !== undefined
              const guessedCorrectly =
                didGuess && roundState.correct_track
                  ? guess === roundState.correct_track.id
                  : undefined

              return (
                <div key={player.id} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center text-sm font-bold shrink-0">
                    {player.name[0].toUpperCase()}
                  </div>
                  <span className="flex-1 text-sm font-medium">{player.name}</span>
                  {!didGuess ? (
                    <span className="text-xs text-gray-600">No guess</span>
                  ) : guessedCorrectly ? (
                    <span className="text-xs bg-green-600/30 text-green-300 px-2 py-0.5 rounded-full">Correct</span>
                  ) : (
                    <span className="text-xs bg-red-600/30 text-red-300 px-2 py-0.5 rounded-full">Wrong</span>
                  )}
                  <span className="text-sm font-bold text-purple-400 w-16 text-right">
                    {roundState.scores[player.id] ?? 0} pts
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <Scoreboard players={lobby.players} scores={roundState.scores} myId={myId} />

        <div className="mt-6">
          {isHost ? (
            <button
              onClick={nextRound}
              className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-4 rounded-2xl text-lg transition-colors"
            >
              {isLastRound ? 'See Final Results' : 'Next Round'}
            </button>
          ) : (
            <p className="text-center text-gray-500 text-sm">Waiting for host to continue...</p>
          )}
        </div>
      </div>
    </div>
  )
}
