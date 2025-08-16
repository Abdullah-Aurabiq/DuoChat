import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Volume2 } from "lucide-react";
import { Call, User } from "@shared/schema";

interface CallModalProps {
  call: Call;
  currentUser: User;
  otherUser: User;
  isIncomingCall: boolean;
  onAccept: () => void;
  onReject: () => void;
  onEndCall: () => void;
  onMute: (muted: boolean) => void;
  onVideoToggle: (enabled: boolean) => void;
}

export function CallModal({
  call,
  currentUser,
  otherUser,
  isIncomingCall,
  onAccept,
  onReject,
  onEndCall,
  onMute,
  onVideoToggle
}: CallModalProps) {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(call.callType === "video");
  const [callDuration, setCallDuration] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (call.status === "active") {
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [call.status]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleMute = () => {
    const newMuted = !isMuted;
    setIsMuted(newMuted);
    onMute(newMuted);
  };

  const handleVideoToggle = () => {
    const newEnabled = !isVideoEnabled;
    setIsVideoEnabled(newEnabled);
    onVideoToggle(newEnabled);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-sm mx-4">
        <div className="text-center mb-6">
          <Avatar className="w-24 h-24 mx-auto mb-4">
            {otherUser.profilePictureUrl ? (
              <img 
                src={otherUser.profilePictureUrl} 
                alt={otherUser.username}
                className="w-full h-full object-cover rounded-full"
              />
            ) : (
              <AvatarFallback className="bg-ios-blue text-white text-2xl">
                {otherUser.username.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            )}
          </Avatar>
          
          <h2 className="text-xl font-semibold text-gray-900 mb-1" data-testid="text-caller-name">
            {otherUser.username}
          </h2>
          
          <p className="text-gray-500 text-sm" data-testid="text-call-status">
            {isIncomingCall ? `Incoming ${call.callType} call` : 
             call.status === "active" ? formatDuration(callDuration) : 
             call.status === "connecting" ? "Connecting..." : 
             `${call.callType} call`}
          </p>
        </div>

        {isIncomingCall ? (
          // Incoming call controls
          <div className="flex justify-center space-x-8">
            <Button
              onClick={onReject}
              className="bg-red-500 hover:bg-red-600 text-white rounded-full w-16 h-16"
              data-testid="button-reject-call"
            >
              <PhoneOff className="w-6 h-6" />
            </Button>
            <Button
              onClick={onAccept}
              className="bg-green-500 hover:bg-green-600 text-white rounded-full w-16 h-16"
              data-testid="button-accept-call"
            >
              <Phone className="w-6 h-6" />
            </Button>
          </div>
        ) : (
          // Active call controls
          <div className="flex justify-center space-x-4">
            <Button
              onClick={handleMute}
              variant={isMuted ? "destructive" : "outline"}
              className="rounded-full w-12 h-12"
              data-testid="button-mute-call"
            >
              {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </Button>

            {call.callType === "video" && (
              <Button
                onClick={handleVideoToggle}
                variant={!isVideoEnabled ? "destructive" : "outline"}
                className="rounded-full w-12 h-12"
                data-testid="button-toggle-video"
              >
                {isVideoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </Button>
            )}

            <Button
              onClick={onEndCall}
              className="bg-red-500 hover:bg-red-600 text-white rounded-full w-12 h-12"
              data-testid="button-end-call"
            >
              <PhoneOff className="w-5 h-5" />
            </Button>
          </div>
        )}

        {/* Video call placeholder (when video is enabled) */}
        {call.callType === "video" && isVideoEnabled && !isIncomingCall && (
          <div className="mt-4 bg-gray-900 rounded-lg h-48 flex items-center justify-center">
            <p className="text-white text-sm">Video call interface</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default CallModal;