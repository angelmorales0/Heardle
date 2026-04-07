import { useState } from 'react'
import socket from '../lib/socket'
import { LobbyData, RoundState } from '../types'
import Countdown from '../components/Countdown'

interface Props {
  lobby: LobbyData | null
  roundState: RoundState | null
  myId: string
  error: string
}

export default function VotePlayer({ lobby, roundState, myId }: Props) {
  const [myVote, setMyVote] = useState<string | null>(null)

  if (!lobby || !roundState) return null

  const spotifyPlayers = lobby.players.filter(p => p.has_spotify)
  const hasVoted = myId in roundState.player_votes

  const vote = (playerId: string) => {
    if (hasVoted) return
    setMyVote(playerId)
    socket.emit('vote_player', { player_id: playerId })
  }

  const getVoteCount = (playerId: string) =>
    Object.values(roundState.player_votes).filter(v => v === playerId).length

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="text-sm text-purple-400 font-semibold uppercase tracking-widest mb-1">
            Round {roundState.current_round + 1} of {roundState.total_rounds}
          </div>
          <h2 className="text-3xl font-bold">Vote for a Player</h2>
          <p className="text-gray-400 mt-2 text-sm">Whose playlist should we use?</p>
        </div>

        <Countdown seconds={20} />

        <div className="space-y-3 mt-6">
          {spotifyPlayers.map(player => {
            const voteCount = getVoteCount(player.id)
            const isMyVote = myVote === player.id || roundState.player_votes[myId] === player.id
            const totalVotes = Object.keys(roundState.player_votes).length
            const pct = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0

            return (
              <button
                key={player.id}
                onClick={() => vote(player.id)}
                disabled={hasVoted}
                className={`w-full text-left rounded-2xl border p-4 transition-all ${
                  isMyVote
                    ? 'border-purple-500 bg-purple-600/20'
                    : hasVoted
                    ? 'border-white/10 bg-white/5 opacity-60'
                    : 'border-white/10 bg-white/5 hover:border-purple-500/50 hover:bg-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-purple-600/50 flex items-center justify-center text-lg font-bold shrink-0">
                    {player.name[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{player.name}</span>
                      {player.id === myId && <span className="text-xs text-gray-500">(you)</span>}
                      {isMyVote && <span className="text-xs text-purple-400 ml-auto">Your vote</span>}
                    </div>
                    {hasVoted && (
                      <div className="mt-2">
                        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-purple-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-xs text-gray-400 mt-1">
                          {voteCount} vote{voteCount !== 1 ? 's' : ''} ({pct}%)
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        {!hasVoted && (
          <p className="text-center text-gray-500 text-sm mt-6">
            {Object.keys(roundState.player_votes).length}/{lobby.players.length} players voted
          </p>
        )}
        {hasVoted && (
          <p className="text-center text-gray-400 text-sm mt-6">
            Waiting for others... ({Object.keys(roundState.player_votes).length}/{lobby.players.length})
          </p>
        )}
      </div>
    </div>
  )
}
