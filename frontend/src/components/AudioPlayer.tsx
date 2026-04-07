import { useEffect, useRef, useState } from 'react'

interface Props {
  previewUrl: string | null
  snippetSeconds?: number
}

export default function AudioPlayer({ previewUrl, snippetSeconds = 10 }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [status, setStatus] = useState<'loading' | 'playing' | 'done' | 'error'>('loading')

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !previewUrl) {
      setStatus('error')
      return
    }

    setElapsed(0)
    setStatus('loading')
    audio.src = previewUrl
    audio.load()

    const onCanPlay = async () => {
      try {
        await audio.play()
        setStatus('playing')

        let secs = 0
        intervalRef.current = setInterval(() => {
          secs += 0.1
          setElapsed(secs)
          if (secs >= snippetSeconds) {
            audio.pause()
            audio.currentTime = 0
            setStatus('done')
            if (intervalRef.current) clearInterval(intervalRef.current)
          }
        }, 100)
      } catch {
        setStatus('error')
      }
    }

    const onError = () => setStatus('error')

    audio.addEventListener('canplaythrough', onCanPlay, { once: true })
    audio.addEventListener('error', onError, { once: true })

    return () => {
      audio.pause()
      audio.removeEventListener('canplaythrough', onCanPlay)
      audio.removeEventListener('error', onError)
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [previewUrl, snippetSeconds])

  const progress = Math.min((elapsed / snippetSeconds) * 100, 100)

  return (
    <div className="bg-gray-900 rounded-2xl border border-white/10 p-5">
      <audio ref={audioRef} preload="auto" />

      <div className="flex items-center gap-3 mb-4">
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center text-lg ${
            status === 'playing'
              ? 'bg-green-600/30 animate-pulse'
              : status === 'done'
              ? 'bg-gray-700'
              : status === 'error'
              ? 'bg-red-600/30'
              : 'bg-gray-800'
          }`}
        >
          {status === 'playing' ? '🔊' : status === 'done' ? '🔇' : status === 'error' ? '⚠️' : '⏳'}
        </div>
        <div>
          <p className="text-sm font-semibold">
            {status === 'loading' && 'Loading preview...'}
            {status === 'playing' && 'Playing snippet'}
            {status === 'done' && 'Snippet finished — make your guess!'}
            {status === 'error' && 'No preview available for this track'}
          </p>
          {status === 'playing' && (
            <p className="text-xs text-gray-500">
              {Math.ceil(snippetSeconds - elapsed)}s remaining
            </p>
          )}
        </div>
      </div>

      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
        <div
          className="h-full bg-green-500 rounded-full transition-none"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-gray-600 mt-1">
        <span>0s</span>
        <span>{snippetSeconds}s</span>
      </div>
    </div>
  )
}
