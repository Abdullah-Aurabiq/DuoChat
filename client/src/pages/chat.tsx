import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { User, Message } from "@shared/schema";
import { Phone, Video, MoreVertical, Smile, Send } from "lucide-react";

const CURRENT_USER_ID = "user1";
const OTHER_USER_ID = "user2";

export default function Chat() {
  const [messageInput, setMessageInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const [otherUserStatus, setOtherUserStatus] = useState("offline");
  const [isConnected, setIsConnected] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch users
  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  // Fetch messages
  const { data: messages = [] } = useQuery<Message[]>({
    queryKey: ["/api/messages", CURRENT_USER_ID, OTHER_USER_ID],
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      const response = await apiRequest("POST", "/api/messages", {
        content,
        senderId: CURRENT_USER_ID,
        receiverId: OTHER_USER_ID,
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

  const currentUser = users?.find(u => u.id === CURRENT_USER_ID);
  const otherUser = users?.find(u => u.id === OTHER_USER_ID);

  // WebSocket connection
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        ws.send(JSON.stringify({
          type: 'auth',
          userId: CURRENT_USER_ID
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'message') {
            queryClient.invalidateQueries({ queryKey: ["/api/messages"] });
          } else if (data.type === 'typing') {
            setOtherUserTyping(data.isTyping);
          } else if (data.type === 'user_status') {
            if (data.userId === OTHER_USER_ID) {
              setOtherUserStatus(data.status);
            }
          }
        } catch (error) {
          console.error('WebSocket message parse error:', error);
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        setOtherUserStatus("offline");
      };

      ws.onerror = () => {
        setIsConnected(false);
        toast({
          title: "Connection Error",
          description: "Failed to connect to chat server",
          variant: "destructive",
        });
      };

    } catch (error) {
      console.error('WebSocket connection error:', error);
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [queryClient, toast]);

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
        recipientId: OTHER_USER_ID,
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
          recipientId: OTHER_USER_ID,
          isTyping: false
        }));
      }
    }, 1000);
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
          recipientId: OTHER_USER_ID,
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

  const formatTime = (timestamp: string | Date) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: 'numeric', 
      minute: '2-digit',
      hour12: true 
    });
  };

  return (
    <div className="flex flex-col h-screen bg-white font-system">
      {/* Header */}
      <header className="bg-white border-b border-border-light px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-3">
          <Avatar className="w-10 h-10">
            <AvatarFallback className="bg-ios-blue text-white text-sm">
              {otherUser?.username.slice(0, 2).toUpperCase() || "SJ"}
            </AvatarFallback>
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
          >
            <Video className="w-5 h-5" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-text-secondary hover:text-black p-2"
            data-testid="button-voice-call"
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
            const isCurrentUser = message.senderId === CURRENT_USER_ID;
            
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
                    <AvatarFallback className="bg-message-gray text-gray-600 text-xs">
                      {otherUser?.username.slice(0, 2).toUpperCase() || "SJ"}
                    </AvatarFallback>
                  </Avatar>
                )}
                
                <div
                  className={`rounded-2xl px-4 py-2 max-w-full ${
                    isCurrentUser
                      ? "bg-ios-blue text-white rounded-br-md"
                      : "bg-message-gray text-black rounded-bl-md"
                  }`}
                >
                  <p className="text-sm" data-testid="text-message-content">
                    {message.content}
                  </p>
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
                <AvatarFallback className="bg-message-gray text-gray-600 text-xs">
                  {otherUser?.username.slice(0, 2).toUpperCase() || "SJ"}
                </AvatarFallback>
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
          <div className="flex-1 relative">
            <Textarea
              value={messageInput}
              onChange={(e) => {
                setMessageInput(e.target.value);
                handleTyping();
              }}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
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
    </div>
  );
}
