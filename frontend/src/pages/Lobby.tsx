import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import socket from '../lib/socket'
import { LobbyData, RoundState } from '../types'
interface Props {
  lobby: LobbyData | null
  roundState: RoundState | null
  myId: string
  error: string
}

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:8000'

export default function Lobby({ lobby, myId }: Props) {
  const [copied, setCopied] = useState(false)
  const [searchParams] = useSearchParams()
  const spotifySuccess = searchParams.get('spotify_success') === '1'

  if (!lobby) return null

  const myPlayer = lobby.players.find(p => p.id === myId)
  const isHost = myPlayer?.is_host ?? false
  const spotifyPlayerCount = lobby.players.filter(p => p.has_spotify).length

  const copyCode = () => {
    navigator.clipboard.writeText(lobby.code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const connectSpotify = () => {
    const url = `${BACKEND_URL}/api/auth/spotify/login?lobby_code=${lobby.code}&socket_id=${myId}`
    window.location.href = url
  }

  const startGame = () => socket.emit('start_game', {})

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="text-4xl mb-2">🎵</div>
          <h1 className="text-2xl font-bold">Heardle Party</h1>
          <p className="text-gray-400 text-sm mt-1">Waiting for players...</p>
        </div>

        {spotifySuccess && (
          <div className="bg-green-900/30 border border-green-500/40 text-green-300 rounded-xl p-3 mb-4 text-sm text-center">
            Spotify connected successfully!
          </div>
        )}

        {/* Lobby code */}
        <div className="bg-gray-900 rounded-2xl border border-white/10 p-6 mb-4">
          <p className="text-xs text-gray-400 uppercase tracking-wider font-medium mb-2">Lobby Code</p>
          <div className="flex items-center gap-3">
            <span className="font-mono text-4xl font-bold tracking-widest text-purple-400">{lobby.code}</span>
            <button
              onClick={copyCode}
              className="ml-auto text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg transition-colors"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">Share this code with friends</p>
        </div>

        {/* Players */}
        <div className="bg-gray-900 rounded-2xl border border-white/10 p-6 mb-4">
          <p className="text-xs text-gray-400 uppercase tracking-wider font-medium mb-4">
            Players ({lobby.players.length}/8)
          </p>
          <div className="space-y-2">
            {lobby.players.map(player => (
              <div key={player.id} className="flex items-center gap-3 bg-white/5 rounded-xl px-4 py-3">
                <div className="w-8 h-8 rounded-full bg-purple-600/50 flex items-center justify-center text-sm font-bold">
                  {player.name[0].toUpperCase()}
                </div>
                <span className="font-medium flex-1">{player.name}</span>
                {player.is_host && (
                  <span className="text-xs bg-purple-600/30 text-purple-300 px-2 py-0.5 rounded-full">Host</span>
                )}
                {player.has_spotify ? (
                  <span className="text-xs bg-green-600/30 text-green-300 px-2 py-0.5 rounded-full">Spotify</span>
                ) : player.id === myId ? (
                  <button
                    onClick={connectSpotify}
                    className="text-xs bg-green-600 hover:bg-green-500 text-white px-3 py-1 rounded-full transition-colors"
                  >
                    Connect Spotify
                  </button>
                ) : (
                  <span className="text-xs text-gray-600">No Spotify</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-gray-500 text-center mb-4">
          {spotifyPlayerCount === 0
            ? 'At least one player must connect Spotify to play'
            : `${spotifyPlayerCount} player${spotifyPlayerCount > 1 ? 's' : ''} connected Spotify`}
        </div>

        {isHost && (
          <button
            onClick={startGame}
            disabled={lobby.players.length < 2 || spotifyPlayerCount === 0}
            className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold py-4 rounded-2xl text-lg transition-colors"
          >
            Start Game
          </button>
        )}
        {!isHost && (
          <p className="text-center text-gray-500 text-sm">Waiting for host to start...</p>
        )}
      </div>
    </div>
  )
}
