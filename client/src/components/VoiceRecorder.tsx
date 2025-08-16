import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mic, MicOff, Send, X, Pause, Play } from "lucide-react";

interface VoiceRecorderProps {
  onClose: () => void;
  onSend: (audioBlob: Blob, duration: number) => void;
  isUploading: boolean;
}

export function VoiceRecorder({ onClose, onSend, isUploading }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [duration, setDuration] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>("");
  
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const intervalRef = useRef<NodeJS.Timeout>();
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const recorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      
      mediaRecorder.current = recorder;
      chunks.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks.current, { type: 'audio/webm' });
        setRecordedBlob(blob);
        
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        
        // Stop all tracks to release microphone
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setIsRecording(true);
      setDuration(0);
      
      // Start duration counter
      intervalRef.current = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
      
    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Could not access microphone. Please check permissions.');
    }
  };

  const pauseRecording = () => {
    if (mediaRecorder.current && isRecording && !isPaused) {
      mediaRecorder.current.pause();
      setIsPaused(true);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }
  };

  const resumeRecording = () => {
    if (mediaRecorder.current && isRecording && isPaused) {
      mediaRecorder.current.resume();
      setIsPaused(false);
      intervalRef.current = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    }
  };

  const stopRecording = () => {
    if (mediaRecorder.current && isRecording) {
      mediaRecorder.current.stop();
      setIsRecording(false);
      setIsPaused(false);
      
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }
  };

  const handleSend = () => {
    if (recordedBlob) {
      onSend(recordedBlob, duration);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const resetRecording = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setRecordedBlob(null);
    setAudioUrl("");
    setDuration(0);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-sm mx-4">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-semibold">Voice Message</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
            data-testid="button-close-recorder"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <div className="text-center mb-6">
          <div className="text-3xl font-mono mb-2" data-testid="text-recording-duration">
            {formatDuration(duration)}
          </div>
          
          {isRecording && (
            <div className="text-sm text-red-500 flex items-center justify-center space-x-1">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              <span>{isPaused ? "Paused" : "Recording..."}</span>
            </div>
          )}

          {recordedBlob && audioUrl && (
            <audio
              ref={audioRef}
              src={audioUrl}
              controls
              className="mt-4 w-full"
              data-testid="audio-playback"
            />
          )}
        </div>

        <div className="flex justify-center space-x-4 mb-4">
          {!isRecording && !recordedBlob ? (
            <Button
              onClick={startRecording}
              className="bg-red-500 hover:bg-red-600 text-white rounded-full w-16 h-16"
              data-testid="button-start-recording"
            >
              <Mic className="w-6 h-6" />
            </Button>
          ) : isRecording ? (
            <>
              <Button
                onClick={isPaused ? resumeRecording : pauseRecording}
                variant="outline"
                className="rounded-full w-12 h-12"
                data-testid="button-pause-resume"
              >
                {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
              </Button>
              <Button
                onClick={stopRecording}
                className="bg-gray-500 hover:bg-gray-600 text-white rounded-full w-12 h-12"
                data-testid="button-stop-recording"
              >
                <MicOff className="w-5 h-5" />
              </Button>
            </>
          ) : (
            <>
              <Button
                onClick={resetRecording}
                variant="outline"
                className="rounded-full w-12 h-12"
                data-testid="button-reset-recording"
              >
                <X className="w-5 h-5" />
              </Button>
              <Button
                onClick={handleSend}
                disabled={isUploading}
                className="bg-blue-500 hover:bg-blue-600 text-white rounded-full w-12 h-12"
                data-testid="button-send-voice"
              >
                {isUploading ? (
                  <div className="w-5 h-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </Button>
            </>
          )}
        </div>

        <p className="text-xs text-gray-500 text-center">
          {!isRecording && !recordedBlob
            ? "Tap the microphone to start recording"
            : isRecording
            ? "Tap stop when finished"
            : "Tap send to share your voice message"
          }
        </p>
      </div>
    </div>
  );
}

export default VoiceRecorder;