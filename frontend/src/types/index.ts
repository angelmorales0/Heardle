export interface Player {
  id: string
  name: string
  score: number
  is_host: boolean
  has_spotify: boolean
  spotify_user_id: string | null
}

export interface Playlist {
  id: string
  name: string
  image: string | null
  track_count: number
}

export interface Track {
  id: string
  name: string
  artist: string
  album: string
  image: string | null
  duration_ms: number
}

export type Phase =
  | 'lobby'
  | 'vote_player'
  | 'vote_playlist'
  | 'playing'
  | 'round_results'
  | 'game_over'

export interface LobbyData {
  code: string
  players: Player[]
  host_id: string
  phase: Phase
  current_round: number
  total_rounds: number
}

export interface RoundState {
  phase: Phase
  current_round: number
  total_rounds: number
  player_votes: Record<string, string>
  playlist_votes: Record<string, string>
  selected_player_id: string | null
  available_playlists: Playlist[]
  options: Track[]
  preview_url: string | null
  guesses: Record<string, string | boolean>
  correct_track: Track | null
  first_correct_player: string | null
  scores: Record<string, number>
}

export interface GameOverData {
  scores: Record<string, { name: string; score: number }>
  winner_id: string | null
  winner_name: string | null
}
