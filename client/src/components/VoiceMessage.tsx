import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Play, Pause } from "lucide-react";

interface VoiceMessageProps {
  voiceUrl: string;
  duration: string;
  isCurrentUser: boolean;
}

export function VoiceMessage({ voiceUrl, duration, isCurrentUser }: VoiceMessageProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setTotalDuration(audio.duration);
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [voiceUrl]);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play();
      setIsPlaying(true);
    }
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;

  return (
    <div 
      className={`flex items-center space-x-3 min-w-48 ${
        isCurrentUser ? 'text-white' : 'text-gray-900'
      }`}
      data-testid="voice-message-player"
    >
      <audio ref={audioRef} src={voiceUrl} preload="metadata" />
      
      <Button
        onClick={togglePlayback}
        size="sm"
        variant="ghost"
        className={`rounded-full w-8 h-8 p-0 ${
          isCurrentUser 
            ? 'text-white hover:bg-white/20' 
            : 'text-gray-700 hover:bg-gray-200'
        }`}
        data-testid="button-play-voice"
      >
        {isPlaying ? (
          <Pause className="w-4 h-4" />
        ) : (
          <Play className="w-4 h-4 ml-0.5" />
        )}
      </Button>

      <div className="flex-1">
        <div 
          className={`w-full h-1 rounded-full ${
            isCurrentUser ? 'bg-white/30' : 'bg-gray-300'
          }`}
        >
          <div
            className={`h-full rounded-full transition-all duration-100 ${
              isCurrentUser ? 'bg-white' : 'bg-blue-500'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
        
        <div className="flex justify-between items-center mt-1">
          <span 
            className={`text-xs ${
              isCurrentUser ? 'text-blue-200' : 'text-gray-500'
            }`}
            data-testid="text-voice-time"
          >
            {formatTime(currentTime)}
          </span>
          <span 
            className={`text-xs ${
              isCurrentUser ? 'text-blue-200' : 'text-gray-500'
            }`}
            data-testid="text-voice-duration"
          >
            {formatTime(totalDuration)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default VoiceMessage;