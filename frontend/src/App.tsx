import { useEffect, useState } from 'react'
import { Route, Routes, useNavigate } from 'react-router-dom'
import socket from './lib/socket'
import { GameOverData, LobbyData, RoundState } from './types'
import Home from './pages/Home'
import Lobby from './pages/Lobby'
import VotePlayer from './pages/VotePlayer'
import VotePlaylist from './pages/VotePlaylist'
import Playing from './pages/Playing'
import RoundResults from './pages/RoundResults'
import GameOver from './pages/GameOver'

export default function App() {
  const navigate = useNavigate()
  const [myId, setMyId] = useState('')
  const [lobby, setLobby] = useState<LobbyData | null>(null)
  const [roundState, setRoundState] = useState<RoundState | null>(null)
  const [gameOver, setGameOver] = useState<GameOverData | null>(null)
  const [error, setError] = useState('')
  const [guessResult, setGuessResult] = useState<{ correct: boolean; points: number } | null>(null)

  const showError = (msg: string) => {
    setError(msg)
    setTimeout(() => setError(''), 4000)
  }

  useEffect(() => {
    socket.on('connect', () => setMyId(socket.id ?? ''))

    socket.on('lobby_created', ({ lobby: l }: { lobby: LobbyData }) => {
      setLobby(l)
      navigate(`/lobby/${l.code}`)
    })

    socket.on('lobby_joined', ({ lobby: l }: { lobby: LobbyData }) => {
      setLobby(l)
      navigate(`/lobby/${l.code}`)
    })

    socket.on('lobby_update', (l: LobbyData) => setLobby(l))
    socket.on('round_state', (rs: RoundState) => setRoundState(rs))
    socket.on('error', ({ message }: { message: string }) => showError(message))

    socket.on('guess_result', (r: { correct: boolean; points: number }) => {
      setGuessResult(r)
      setTimeout(() => setGuessResult(null), 3000)
    })

    socket.on('game_over', (data: GameOverData) => {
      setGameOver(data)
      navigate('/game-over')
    })

    return () => {
      socket.off('connect')
      socket.off('lobby_created')
      socket.off('lobby_joined')
      socket.off('lobby_update')
      socket.off('round_state')
      socket.off('error')
      socket.off('guess_result')
      socket.off('game_over')
    }
  }, [navigate])

  // Navigate to the right page when phase changes
  useEffect(() => {
    const phase = roundState?.phase ?? lobby?.phase
    if (!phase || !lobby) return

    const routes: Record<string, string> = {
      lobby: `/lobby/${lobby.code}`,
      vote_player: `/lobby/${lobby.code}/vote-player`,
      vote_playlist: `/lobby/${lobby.code}/vote-playlist`,
      playing: `/lobby/${lobby.code}/playing`,
      round_results: `/lobby/${lobby.code}/results`,
    }
    if (routes[phase]) navigate(routes[phase])
  }, [roundState?.phase, lobby?.phase, lobby?.code, navigate])

  const resetGame = () => {
    setLobby(null)
    setRoundState(null)
    setGameOver(null)
    navigate('/')
  }

  const commonProps = { lobby, roundState, myId, error }

  return (
    <>
      {error && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-red-600 text-white px-6 py-3 rounded-xl shadow-lg text-sm font-medium animate-pulse">
          {error}
        </div>
      )}
      <Routes>
        <Route path="/" element={<Home error={error} />} />
        <Route path="/lobby/:code" element={<Lobby {...commonProps} />} />
        <Route path="/lobby/:code/vote-player" element={<VotePlayer {...commonProps} />} />
        <Route path="/lobby/:code/vote-playlist" element={<VotePlaylist {...commonProps} />} />
        <Route path="/lobby/:code/playing" element={<Playing {...commonProps} guessResult={guessResult} />} />
        <Route path="/lobby/:code/results" element={<RoundResults {...commonProps} />} />
        <Route path="/game-over" element={<GameOver data={gameOver} players={lobby?.players ?? []} myId={myId} onPlayAgain={resetGame} />} />
      </Routes>
    </>
  )
}
