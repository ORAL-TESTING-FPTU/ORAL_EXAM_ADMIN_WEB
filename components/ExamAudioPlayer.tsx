'use client';

import { useRef, useState } from 'react';
import { LuPause, LuPlay } from 'react-icons/lu';

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
}

export default function ExamAudioPlayer({ src, label }: { src: string; label: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(false);

  function updateDuration(audio: HTMLAudioElement) {
    if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
  }

  async function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        setError(false);
      } catch {
        setError(true);
      }
    } else {
      audio.pause();
    }
  }

  function seek(value: string) {
    const time = Number(value);
    if (!Number.isFinite(time) || !audioRef.current) return;
    audioRef.current.currentTime = time;
    setCurrentTime(time);
  }

  return (
    <div className="exam-audio-player">
      <audio
        ref={audioRef}
        className="exam-audio-element"
        src={src}
        preload="metadata"
        aria-hidden="true"
        onLoadedMetadata={(event) => updateDuration(event.currentTarget)}
        onDurationChange={(event) => updateDuration(event.currentTarget)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onPlay={() => { setPlaying(true); setError(false); }}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setCurrentTime(0); }}
        onError={() => { setPlaying(false); setError(true); }}
      />
      <button
        className="exam-audio-play"
        type="button"
        onClick={() => void togglePlayback()}
        aria-label={playing ? `Tạm dừng ${label}` : `Phát ${label}`}
      >
        {playing ? <LuPause aria-hidden="true" /> : <LuPlay aria-hidden="true" />}
      </button>
      <div className="exam-audio-content">
        <div className="exam-audio-heading">
          <strong>{label}</strong>
          <span className="exam-audio-time">{formatTime(currentTime)} / {formatTime(duration)}</span>
        </div>
        <input
          className="exam-audio-seek"
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(currentTime, duration || 0)}
          onChange={(event) => seek(event.currentTarget.value)}
          disabled={!duration || error}
          aria-label={`Vị trí phát ${label}`}
          aria-valuetext={`${formatTime(currentTime)} trên ${formatTime(duration)}`}
        />
        {error ? <p className="exam-audio-error" role="status">Không phát được tệp âm thanh.</p> : null}
      </div>
    </div>
  );
}
