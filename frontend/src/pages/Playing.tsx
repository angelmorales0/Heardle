import socket from '../lib/socket'
import { LobbyData, RoundState } from '../types'
import AudioPlayer from '../components/AudioPlayer'
import Scoreboard from '../components/Scoreboard'

interface Props {
  lobby: LobbyData | null
  roundState: RoundState | null
  myId: string
  error: string
  guessResult: { correct: boolean; points: number } | null
}

export default function Playing({ lobby, roundState, myId, guessResult }: Props) {
  if (!lobby || !roundState) return null

  const hasGuessed = myId in roundState.guesses
  const guessedCount = Object.keys(roundState.guesses).length

  const submitGuess = (trackId: string) => {
    if (hasGuessed) return
    socket.emit('submit_guess', { track_id: trackId })
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-6">
          <div className="text-sm text-purple-400 font-semibold uppercase tracking-widest mb-1">
            Round {roundState.current_round} of {roundState.total_rounds}
          </div>
          <h2 className="text-2xl font-bold">Guess the Song</h2>
          <p className="text-gray-400 text-sm mt-1">Listen carefully...</p>
        </div>

        {/* Guess result toast */}
        {guessResult && (
          <div
            className={`mb-4 rounded-xl p-3 text-center font-semibold text-sm ${
              guessResult.correct
                ? 'bg-green-600/30 border border-green-500/40 text-green-300'
                : 'bg-red-600/30 border border-red-500/40 text-red-300'
            }`}
          >
            {guessResult.correct
              ? `Correct! +${guessResult.points} points`
              : 'Wrong — better luck next round'}
          </div>
        )}

        {/* Audio player */}
        <div className="mb-6">
          <AudioPlayer previewUrl={roundState.preview_url} />
        </div>

        {/* Options */}
        <div className="grid grid-cols-1 gap-3 mb-6">
          {roundState.options.map(track => (
            <button
              key={track.id}
              onClick={() => submitGuess(track.id)}
              disabled={hasGuessed}
              className={`w-full text-left rounded-2xl border p-4 transition-all flex items-center gap-4 ${
                hasGuessed
                  ? 'border-white/10 bg-white/5 opacity-60 cursor-default'
                  : 'border-white/10 bg-white/5 hover:border-purple-500/60 hover:bg-purple-600/10 active:scale-[0.98]'
              }`}
            >
              {track.image ? (
                <img src={track.image} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-gray-800 flex items-center justify-center shrink-0 text-2xl">🎵</div>
              )}
              <div className="min-w-0">
                <p className="font-semibold truncate">{track.name}</p>
                <p className="text-sm text-gray-400 truncate">{track.artist}</p>
                <p className="text-xs text-gray-600 truncate">{track.album}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Who has guessed */}
        <div className="bg-gray-900 rounded-xl border border-white/10 p-4">
          <p className="text-xs text-gray-400 uppercase tracking-wider font-medium mb-3">
            Guesses ({guessedCount}/{lobby.players.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {lobby.players.map(player => (
              <div
                key={player.id}
                className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full ${
                  roundState.guesses[player.id]
                    ? 'bg-green-600/30 text-green-300'
                    : 'bg-white/5 text-gray-500'
                }`}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${roundState.guesses[player.id] ? 'bg-green-400' : 'bg-gray-600'}`} />
                {player.name}
              </div>
            ))}
          </div>
        </div>

        {/* Scoreboard */}
        <div className="mt-4">
          <Scoreboard players={lobby.players} scores={roundState.scores} myId={myId} />
        </div>
      </div>
    </div>
  )
}
