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

export default function VotePlaylist({ lobby, roundState, myId }: Props) {
  const [myVote, setMyVote] = useState<string | null>(null)

  if (!lobby || !roundState) return null

  const selectedPlayer = lobby.players.find(p => p.id === roundState.selected_player_id)
  const hasVoted = myId in roundState.playlist_votes

  const vote = (playlistId: string) => {
    if (hasVoted) return
    setMyVote(playlistId)
    socket.emit('vote_playlist', { playlist_id: playlistId })
  }

  const getVoteCount = (playlistId: string) =>
    Object.values(roundState.playlist_votes).filter(v => v === playlistId).length

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="text-sm text-purple-400 font-semibold uppercase tracking-widest mb-1">
            Round {roundState.current_round + 1} of {roundState.total_rounds}
          </div>
          <h2 className="text-3xl font-bold">Vote for a Playlist</h2>
          {selectedPlayer && (
            <p className="text-gray-400 mt-2 text-sm">
              From <span className="text-white font-medium">{selectedPlayer.name}</span>'s Spotify
            </p>
          )}
        </div>

        <Countdown seconds={20} />

        {roundState.available_playlists.length === 0 ? (
          <div className="text-center text-gray-500 mt-8">Loading playlists...</div>
        ) : (
          <div className="space-y-2 mt-6 max-h-[50vh] overflow-y-auto pr-1">
            {roundState.available_playlists.map(playlist => {
              const voteCount = getVoteCount(playlist.id)
              const isMyVote = myVote === playlist.id || roundState.playlist_votes[myId] === playlist.id
              const totalVotes = Object.keys(roundState.playlist_votes).length
              const pct = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0

              return (
                <button
                  key={playlist.id}
                  onClick={() => vote(playlist.id)}
                  disabled={hasVoted}
                  className={`w-full text-left rounded-xl border p-3 transition-all flex items-center gap-3 ${
                    isMyVote
                      ? 'border-purple-500 bg-purple-600/20'
                      : hasVoted
                      ? 'border-white/10 bg-white/5 opacity-60'
                      : 'border-white/10 bg-white/5 hover:border-purple-500/50 hover:bg-white/10'
                  }`}
                >
                  {playlist.image ? (
                    <img src={playlist.image} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-gray-800 flex items-center justify-center shrink-0 text-xl">🎵</div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{playlist.name}</p>
                    <p className="text-xs text-gray-500">{playlist.track_count} tracks</p>
                    {hasVoted && (
                      <div className="mt-1.5">
                        <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-purple-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {voteCount} vote{voteCount !== 1 ? 's' : ''}
                        </p>
                      </div>
                    )}
                  </div>
                  {isMyVote && <span className="text-xs text-purple-400 shrink-0">Voted</span>}
                </button>
              )
            })}
          </div>
        )}

        <p className="text-center text-gray-500 text-sm mt-4">
          {Object.keys(roundState.playlist_votes).length}/{lobby.players.length} players voted
        </p>
      </div>
    </div>
  )
}
