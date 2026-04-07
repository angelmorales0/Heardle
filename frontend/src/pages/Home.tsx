import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import socket from '../lib/socket'

interface Props {
  error: string
}

export default function Home({ error }: Props) {
  const [tab, setTab] = useState<'create' | 'join'>('create')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [spotifyError, setSpotifyError] = useState('')
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const err = searchParams.get('spotify_error')
    if (err) setSpotifyError(`Spotify connection failed: ${err.replace(/_/g, ' ')}`)
  }, [searchParams])

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    socket.emit('create_lobby', { name: name.trim() })
  }

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !code.trim()) return
    socket.emit('join_lobby', { name: name.trim(), code: code.trim().toUpperCase() })
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="text-6xl mb-4">🎵</div>
          <h1 className="text-4xl font-bold text-white tracking-tight">Heardle Party</h1>
          <p className="text-gray-400 mt-2 text-sm">Guess the song — beat your friends</p>
        </div>

        {(error || spotifyError) && (
          <div className="bg-red-900/30 border border-red-500/40 text-red-300 rounded-xl p-3 mb-6 text-sm text-center">
            {error || spotifyError}
          </div>
        )}

        <div className="bg-gray-900 rounded-2xl border border-white/10 overflow-hidden">
          <div className="flex">
            <button
              onClick={() => setTab('create')}
              className={`flex-1 py-4 text-sm font-semibold transition-colors ${tab === 'create' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'}`}
            >
              Create Lobby
            </button>
            <button
              onClick={() => setTab('join')}
              className={`flex-1 py-4 text-sm font-semibold transition-colors ${tab === 'join' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'}`}
            >
              Join Lobby
            </button>
          </div>

          <div className="p-6">
            {tab === 'create' ? (
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5 font-medium uppercase tracking-wider">Your Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Enter your name"
                    maxLength={20}
                    className="w-full bg-gray-800 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors"
                >
                  Create Lobby
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoin} className="space-y-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5 font-medium uppercase tracking-wider">Your Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Enter your name"
                    maxLength={20}
                    className="w-full bg-gray-800 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5 font-medium uppercase tracking-wider">Lobby Code</label>
                  <input
                    type="text"
                    value={code}
                    onChange={e => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. ABCD"
                    maxLength={4}
                    className="w-full bg-gray-800 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors font-mono tracking-widest text-center text-xl"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!name.trim() || code.length !== 4}
                  className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors"
                >
                  Join Lobby
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
