import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { User, Message, Call } from "@shared/schema";
import { Phone, Video, MoreVertical, Smile, Send, ArrowLeft, Paperclip, Mic, Settings } from "lucide-react";
import { CallModal } from "@/components/CallModal";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { ProfilePictureUpload } from "@/components/ProfilePictureUpload";
import { VoiceMessage } from "@/components/VoiceMessage";
import { AttachmentModal } from "@/components/AttachmentModal";
import { MediaViewer } from "@/components/MediaViewer";
import { useLocation } from "wouter";

export default function Chat() {
  const [messageInput, setMessageInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const [otherUserStatus, setOtherUserStatus] = useState("offline");
  const [isConnected, setIsConnected] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showVoiceRecorder, setShowVoiceRecorder] = useState(false);
  const [showProfileUpload, setShowProfileUpload] = useState(false);
  const [showAttachmentModal, setShowAttachmentModal] = useState(false);
  const [mediaViewer, setMediaViewer] = useState<{
    isOpen: boolean;
    url: string;
    type: "image" | "video";
    caption?: string;
  }>({
    isOpen: false,
    url: "",
    type: "image",
    caption: ""
  });
  const [currentCall, setCurrentCall] = useState<Call | null>(null);
  const [isIncomingCall, setIsIncomingCall] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // Get current user ID from localStorage or redirect to user selection
  const currentUserId = localStorage.getItem("currentUserId");
  
  useEffect(() => {
    if (!currentUserId) {
      setLocation("/");
      return;
    }
  }, [currentUserId, setLocation]);

  if (!currentUserId) {
    return null; // Will redirect
  }

  const otherUserId = currentUserId === "user1" ? "user2" : "user1";

  // Fetch users
  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  // Fetch messages
  const { data: messages = [] } = useQuery<Message[]>({
    queryKey: ["/api/messages", currentUserId, otherUserId],
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      const response = await apiRequest("POST", "/api/messages", {
        content,
        senderId: currentUserId,
        receiverId: otherUserId,
        messageType: "text"
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/messages"] });
      setMessageInput("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    },
  });

  // Upload media mutation (images and videos)
  const uploadMediaMutation = useMutation({
    mutationFn: async ({ file, caption }: { file: File; caption?: string }) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('senderId', currentUserId);
      formData.append('receiverId', otherUserId);
      if (caption) {
        formData.append('caption', caption);
      }

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/messages"] });
      setIsUploading(false);
      toast({
        title: "Success",
        description: "Media uploaded successfully",
      });
    },
    onError: () => {
      setIsUploading(false);
      toast({
        title: "Error",
        description: "Failed to upload media",
        variant: "destructive",
      });
    },
  });

  // Upload voice message mutation
  const uploadVoiceMutation = useMutation({
    mutationFn: async ({ audioBlob, duration }: { audioBlob: Blob; duration: number }) => {
      const formData = new FormData();
      formData.append('voice', audioBlob, 'voice-message.webm');
      formData.append('senderId', currentUserId);
      formData.append('receiverId', otherUserId);
      formData.append('duration', duration.toString());

      const response = await fetch('/api/upload-voice', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Voice upload failed');
      }

      return response.json();
    },
    onSuccess: () => {
      setShowVoiceRecorder(false);
      toast({
        title: "Success",
        description: "Voice message sent",
      });
    },
    onError: (error) => {
      console.error('Voice upload error:', error);
      toast({
        title: "Error",
        description: "Failed to send voice message",
        variant: "destructive",
      });
    },
  });

  // Upload profile picture mutation
  const uploadProfileMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('profilePicture', file);
      formData.append('userId', currentUserId);

      const response = await fetch('/api/upload-profile-picture', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Profile picture upload failed');
      }

      return response.json();
    },
    onSuccess: () => {
      setShowProfileUpload(false);
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Success",
        description: "Profile picture updated",
      });
    },
    onError: (error) => {
      console.error('Profile picture upload error:', error);
      toast({
        title: "Error",
        description: "Failed to update profile picture",
        variant: "destructive",
      });
    },
  });

  // Create call mutation
  const createCallMutation = useMutation({
    mutationFn: async (callType: "voice" | "video") => {
      const response = await fetch('/api/calls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          callerId: currentUserId,
          receiverId: otherUserId,
          callType,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create call');
      }

      return response.json();
    },
    onSuccess: (call) => {
      setCurrentCall(call);
      setIsIncomingCall(false);
    },
    onError: (error) => {
      console.error('Create call error:', error);
      toast({
        title: "Error",
        description: "Failed to start call",
        variant: "destructive",
      });
    },
  });

  // Update call status mutation
  const updateCallMutation = useMutation({
    mutationFn: async ({ callId, status, duration }: { callId: string; status: string; duration?: string }) => {
      const response = await fetch(`/api/calls/${callId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status, duration }),
      });

      if (!response.ok) {
        throw new Error('Failed to update call');
      }

      return response.json();
    },
    onSuccess: () => {
      setCurrentCall(null);
      setIsIncomingCall(false);
    },
    onError: (error) => {
      console.error('Update call error:', error);
    },
  });

  const currentUser = users?.find(u => u.id === currentUserId);
  const otherUser = users?.find(u => u.id === otherUserId);

  // WebSocket connection
  useEffect(() => {
    if (!currentUserId) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/chat-ws`;
    
    console.log('Attempting to connect to WebSocket:', wsUrl);
    
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('WebSocket connected successfully');
        setIsConnected(true);
        ws.send(JSON.stringify({
          type: 'auth',
          userId: currentUserId
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('Received WebSocket message:', data);
          
          if (data.type === 'message') {
            queryClient.invalidateQueries({ queryKey: ["/api/messages"] });
          } else if (data.type === 'typing') {
            setOtherUserTyping(data.isTyping);
          } else if (data.type === 'user_status') {
            if (data.userId === otherUserId) {
              setOtherUserStatus(data.status);
            }
          } else if (data.type === 'incoming_call') {
            setCurrentCall(data.data);
            setIsIncomingCall(true);
            toast({
              title: "Incoming Call",
              description: `${otherUser?.username} is calling you`,
            });
          } else if (data.type === 'call_status_updated') {
            if (data.data.status === 'ended' || data.data.status === 'rejected') {
              setCurrentCall(null);
              setIsIncomingCall(false);
            } else {
              setCurrentCall(data.data);
            }
          } else if (data.type === 'user_profile_updated') {
            if (data.userId === otherUserId || data.userId === currentUserId) {
              queryClient.invalidateQueries({ queryKey: ["/api/users"] });
            }
          }
        } catch (error) {
          console.error('WebSocket message parse error:', error);
        }
      };

      ws.onclose = (event) => {
        console.log('WebSocket connection closed:', event.code, event.reason);
        setIsConnected(false);
        setOtherUserStatus("offline");
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        setIsConnected(false);
      };

    } catch (error) {
      console.error('WebSocket connection error:', error);
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [currentUserId, queryClient, toast, otherUserId]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, otherUserTyping]);

  // Handle typing indicator
  const handleTyping = () => {
    if (!isTyping && wsRef.current?.readyState === WebSocket.OPEN) {
      setIsTyping(true);
      wsRef.current.send(JSON.stringify({
        type: 'typing',
        recipientId: otherUserId,
        isTyping: true
      }));
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      if (isTyping && wsRef.current?.readyState === WebSocket.OPEN) {
        setIsTyping(false);
        wsRef.current.send(JSON.stringify({
          type: 'typing',
          recipientId: otherUserId,
          isTyping: false
        }));
      }
    }, 1000);
  };

  const handleSendMedia = (file: File, caption?: string) => {
    setIsUploading(true);
    uploadMediaMutation.mutate({ file, caption });
  };

  const handleImageClick = (imageUrl: string, caption?: string) => {
    setMediaViewer({
      isOpen: true,
      url: imageUrl,
      type: "image",
      caption: caption
    });
  };

  const handleVideoClick = (videoUrl: string, caption?: string) => {
    setMediaViewer({
      isOpen: true,
      url: videoUrl,
      type: "video",
      caption: caption
    });
  };

  const handleCloseMediaViewer = () => {
    setMediaViewer({
      isOpen: false,
      url: "",
      type: "image",
      caption: ""
    });
  };

  const handleSendMessage = () => {
    const content = messageInput.trim();
    if (content && !sendMessageMutation.isPending) {
      sendMessageMutation.mutate(content);
      
      // Stop typing indicator
      if (isTyping && wsRef.current?.readyState === WebSocket.OPEN) {
        setIsTyping(false);
        wsRef.current.send(JSON.stringify({
          type: 'typing',
          recipientId: otherUserId,
          isTyping: false
        }));
      }
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          setShowAttachmentModal(true);
          // We'll handle the pasted file in the AttachmentModal's paste handler
        }
        break;
      }
    }
  };

  const formatTime = (timestamp: string | Date) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  // Call handlers
  const handleVoiceCall = () => {
    createCallMutation.mutate("voice");
  };

  const handleVideoCall = () => {
    createCallMutation.mutate("video");
  };

  const handleAcceptCall = () => {
    if (currentCall) {
      updateCallMutation.mutate({ 
        callId: currentCall.id, 
        status: "active" 
      });
    }
  };

  const handleRejectCall = () => {
    if (currentCall) {
      updateCallMutation.mutate({ 
        callId: currentCall.id, 
        status: "rejected" 
      });
    }
  };

  const handleEndCall = () => {
    if (currentCall) {
      updateCallMutation.mutate({ 
        callId: currentCall.id, 
        status: "ended" 
      });
    }
  };

  const handleMute = (muted: boolean) => {
    console.log('Mute toggled:', muted);
  };

  const handleVideoToggle = (enabled: boolean) => {
    console.log('Video toggled:', enabled);
  };

  // Voice message and profile handlers
  const handleSendVoiceMessage = (audioBlob: Blob, duration: number) => {
    uploadVoiceMutation.mutate({ audioBlob, duration });
  };

  const handleProfilePictureUpload = (file: File) => {
    uploadProfileMutation.mutate(file);
  };

  return (
    <div className="flex flex-col h-screen bg-white font-system">
      {/* Header */}
      <header className="bg-white border-b border-border-light px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              localStorage.removeItem("currentUserId");
              setLocation("/");
            }}
            className="text-text-secondary hover:text-black p-2 mr-2"
            data-testid="button-back-to-user-select"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <Avatar 
            className="w-10 h-10 cursor-pointer"
            onClick={() => setShowProfileUpload(true)}
          >
            {otherUser?.profilePictureUrl ? (
              <img 
                src={otherUser.profilePictureUrl} 
                alt={otherUser.username}
                className="w-full h-full object-cover"
              />
            ) : (
              <AvatarFallback className="bg-ios-blue text-white text-sm">
                {otherUser?.username.slice(0, 2).toUpperCase() || "SJ"}
              </AvatarFallback>
            )}
          </Avatar>
          <div>
            <h1 className="font-medium text-black" data-testid="text-other-user-name">
              {otherUser?.username || "Sarah Johnson"}
            </h1>
            <p className="text-xs text-text-secondary" data-testid="text-user-status">
              {otherUserStatus === "online" ? "Online" : "Offline"}
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-text-secondary hover:text-black p-2"
            data-testid="button-video-call"
            onClick={handleVideoCall}
            disabled={createCallMutation.isPending || !!currentCall}
          >
            <Video className="w-5 h-5" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-text-secondary hover:text-black p-2"
            data-testid="button-voice-call"
            onClick={handleVoiceCall}
            disabled={createCallMutation.isPending || !!currentCall}
          >
            <Phone className="w-5 h-5" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-text-secondary hover:text-black p-2"
            data-testid="button-options"
          >
            <MoreVertical className="w-5 h-5" />
          </Button>
        </div>
      </header>

      {/* Connection Status */}
      {!isConnected && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg text-sm z-50">
          <span className="mr-2">⚠️</span>
          Connection lost. Trying to reconnect...
        </div>
      )}

      {/* Messages Container */}
      <main className="flex-1 overflow-y-auto px-4 py-2 bg-gray-50 messages-scroll">
        <div className="space-y-2">
          {messages.map((message) => {
            const isCurrentUser = message.senderId === currentUserId;
            
            return (
              <div
                key={message.id}
                className={`flex items-end space-x-2 ${
                  isCurrentUser ? "justify-end ml-auto max-w-xs" : "max-w-xs"
                }`}
                data-testid={`message-${message.id}`}
              >
                {!isCurrentUser && (
                  <Avatar className="w-8 h-8 flex-shrink-0">
                    {otherUser?.profilePictureUrl ? (
                      <img 
                        src={otherUser.profilePictureUrl} 
                        alt={otherUser.username}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <AvatarFallback className="bg-message-gray text-gray-600 text-xs">
                        {otherUser?.username.slice(0, 2).toUpperCase() || "SJ"}
                      </AvatarFallback>
                    )}
                  </Avatar>
                )}
                
                <div
                  className={`rounded-2xl px-4 py-2 max-w-full ${
                    isCurrentUser
                      ? "bg-ios-blue text-white rounded-br-md"
                      : "bg-message-gray text-black rounded-bl-md"
                  }`}
                >
                  {message.messageType === "image" && message.imageUrl ? (
                    <div className="space-y-2">
                      <img 
                        src={message.imageUrl} 
                        alt="Uploaded image"
                        className="max-w-full max-h-64 rounded-lg object-cover cursor-pointer hover:opacity-90 transition-opacity"
                        data-testid="img-message-image"
                        onClick={() => handleImageClick(message.imageUrl!, message.content)}
                      />
                      {message.content !== "📷 Image" && (
                        <p className="text-sm opacity-75" data-testid="text-message-content">
                          {message.content}
                        </p>
                      )}
                    </div>
                  ) : message.messageType === "video" && message.videoUrl ? (
                    <div className="space-y-2">
                      <video 
                        src={message.videoUrl}
                        className="max-w-full max-h-64 rounded-lg object-cover cursor-pointer"
                        controls
                        data-testid="video-message"
                        onClick={() => handleVideoClick(message.videoUrl!, message.content)}
                      />
                      {message.content !== "🎬 Video" && (
                        <p className="text-sm opacity-75" data-testid="text-message-content">
                          {message.content}
                        </p>
                      )}
                    </div>
                  ) : message.messageType === "voice" && message.voiceUrl ? (
                    <VoiceMessage
                      voiceUrl={message.voiceUrl}
                      duration={message.duration || "0"}
                      isCurrentUser={isCurrentUser}
                    />
                  ) : (
                    <p className="text-sm" data-testid="text-message-content">
                      {message.content}
                    </p>
                  )}
                  <p 
                    className={`text-xs mt-1 ${
                      isCurrentUser ? "text-blue-200" : "text-text-secondary"
                    }`}
                    data-testid="text-message-time"
                  >
                    {formatTime(message.timestamp)}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Typing Indicator */}
          {otherUserTyping && (
            <div className="flex items-end space-x-2 max-w-xs" data-testid="typing-indicator">
              <Avatar className="w-8 h-8 flex-shrink-0">
                {otherUser?.profilePictureUrl ? (
                  <img 
                    src={otherUser.profilePictureUrl} 
                    alt={otherUser.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <AvatarFallback className="bg-message-gray text-gray-600 text-xs">
                    {otherUser?.username.slice(0, 2).toUpperCase() || "SJ"}
                  </AvatarFallback>
                )}
              </Avatar>
              <div className="bg-message-gray rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-text-secondary rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-text-secondary rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-text-secondary rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Message Input */}
      <footer className="bg-white border-t border-border-light px-4 py-3">
        <div className="flex items-end space-x-3">
          {/* Attachment button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAttachmentModal(true)}
            disabled={isUploading || uploadMediaMutation.isPending}
            className="text-text-secondary hover:text-black p-3 rounded-full hover:bg-gray-100 transition-colors"
            data-testid="button-attachment"
          >
            {isUploading ? (
              <div className="w-5 h-5 animate-spin rounded-full border-2 border-text-secondary border-t-transparent" />
            ) : (
              <Paperclip className="w-5 h-5" />
            )}
          </Button>
          
          {/* Voice recording button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowVoiceRecorder(true)}
            className="text-text-secondary hover:text-black p-3 rounded-full hover:bg-gray-100 transition-colors"
            data-testid="button-voice-recording"
          >
            <Mic className="w-5 h-5" />
          </Button>
          
          <div className="flex-1 relative">
            <Textarea
              value={messageInput}
              onChange={(e) => {
                setMessageInput(e.target.value);
                handleTyping();
              }}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder="Type a message or paste an image..."
              className="resize-none rounded-2xl bg-gray-100 border-0 px-4 py-3 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-ios-blue focus:bg-white transition-all max-h-32 min-h-[48px]"
              rows={1}
              data-testid="input-message"
            />
            
            <Button
              variant="ghost"
              size="sm"
              className="absolute right-3 bottom-3 text-text-secondary hover:text-black p-1"
              data-testid="button-emoji"
            >
              <Smile className="w-4 h-4" />
            </Button>
          </div>
          
          <Button
            onClick={handleSendMessage}
            disabled={!messageInput.trim() || sendMessageMutation.isPending}
            className="bg-ios-blue hover:bg-blue-600 text-white rounded-full w-12 h-12 flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-ios-blue disabled:opacity-50 disabled:cursor-not-allowed"
            data-testid="button-send"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </footer>

      {/* Call Modal */}
      {currentCall && (
        <CallModal
          call={currentCall}
          currentUser={currentUser!}
          otherUser={otherUser!}
          isIncomingCall={isIncomingCall}
          onAccept={handleAcceptCall}
          onReject={handleRejectCall}
          onEndCall={handleEndCall}
          onMute={handleMute}
          onVideoToggle={handleVideoToggle}
        />
      )}

      {/* Voice Recorder Modal */}
      {showVoiceRecorder && (
        <VoiceRecorder
          onClose={() => setShowVoiceRecorder(false)}
          onSend={handleSendVoiceMessage}
          isUploading={uploadVoiceMutation.isPending}
        />
      )}

      {/* Profile Picture Upload Modal */}
      {showProfileUpload && (
        <ProfilePictureUpload
          onClose={() => setShowProfileUpload(false)}
          onUpload={handleProfilePictureUpload}
          isUploading={uploadProfileMutation.isPending}
          currentUser={currentUser}
        />
      )}

      {/* Attachment Modal */}
      <AttachmentModal
        isOpen={showAttachmentModal}
        onClose={() => setShowAttachmentModal(false)}
        onSendMedia={handleSendMedia}
      />

      {/* Media Viewer */}
      <MediaViewer
        isOpen={mediaViewer.isOpen}
        onClose={handleCloseMediaViewer}
        mediaUrl={mediaViewer.url}
        mediaType={mediaViewer.type}
        caption={mediaViewer.caption}
      />
    </div>
  );
}
