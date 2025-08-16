import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertMessageSchema } from "@shared/schema";
import multer from "multer";
import path from "path";
import fs from "fs";
import express from "express";

interface ExtendedWebSocket extends WebSocket {
  userId?: string;
  isAlive?: boolean;
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // Create uploads directory if it doesn't exist
  const uploadsDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  // Create voice uploads directory if it doesn't exist
  const voiceUploadsDir = path.join(uploadsDir, 'voice');
  if (!fs.existsSync(voiceUploadsDir)) {
    fs.mkdirSync(voiceUploadsDir, { recursive: true });
  }

  // Configure multer for image uploads
  const imageStorage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, uniqueSuffix + path.extname(file.originalname));
    }
  });

  const mediaUpload = multer({ 
    storage: imageStorage,
    limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit for videos
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image and video files are allowed'));
      }
    }
  });

  // Configure multer for voice uploads
  const voiceStorage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, voiceUploadsDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, uniqueSuffix + path.extname(file.originalname));
    }
  });

  const voiceUpload = multer({ 
    storage: voiceStorage,
    limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('audio/') || file.mimetype === 'video/webm') {
        cb(null, true);
      } else {
        cb(new Error('Only audio files are allowed'));
      }
    }
  });

  // Create WebSocket server on a different path to avoid conflicts with Vite HMR
  const wss = new WebSocketServer({ 
    server: httpServer, 
    path: '/chat-ws',
    perMessageDeflate: false
  });
  
  // Store active connections
  const connections = new Map<string, ExtendedWebSocket>();

  // Serve uploaded files
  app.use('/uploads', express.static(uploadsDir));
  app.use('/uploads/voice', express.static(voiceUploadsDir));

  // API Routes
  app.get("/api/users", async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      res.status(500).json({ message: "Failed to get users" });
    }
  });

  app.get("/api/messages/:userId1/:userId2", async (req, res) => {
    try {
      const { userId1, userId2 } = req.params;
      const messages = await storage.getMessages(userId1, userId2);
      res.json(messages);
    } catch (error) {
      res.status(500).json({ message: "Failed to get messages" });
    }
  });

  app.post("/api/messages", async (req, res) => {
    try {
      const validatedMessage = insertMessageSchema.parse(req.body);
      const message = await storage.createMessage(validatedMessage);
      
      // Send message to recipient via WebSocket if connected
      const recipientWs = connections.get(validatedMessage.receiverId);
      console.log(`Trying to send message to user ${validatedMessage.receiverId}, connection exists: ${recipientWs ? 'yes' : 'no'}`);
      if (recipientWs && recipientWs.readyState === WebSocket.OPEN) {
        recipientWs.send(JSON.stringify({
          type: 'message',
          data: message
        }));
        console.log(`Message sent via WebSocket to user ${validatedMessage.receiverId}`);
      } else {
        console.log(`Cannot send WebSocket message - recipient not connected or connection closed`);
      }
      
      res.json(message);
    } catch (error) {
      res.status(400).json({ message: "Invalid message data" });
    }
  });

  // Media upload endpoint (images and videos)
  app.post("/api/upload", mediaUpload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const fileUrl = `/uploads/${req.file.filename}`;
      const { senderId, receiverId, caption } = req.body;

      if (!senderId || !receiverId) {
        return res.status(400).json({ message: "senderId and receiverId are required" });
      }

      const isImage = req.file.mimetype.startsWith('image/');
      const isVideo = req.file.mimetype.startsWith('video/');
      
      // Create a message with the media
      const messageData = {
        content: caption || (isImage ? "📷 Image" : "🎬 Video"),
        senderId,
        receiverId,
        imageUrl: isImage ? fileUrl : null,
        videoUrl: isVideo ? fileUrl : null,
        messageType: isImage ? "image" : "video"
      };

      const validatedMessage = insertMessageSchema.parse(messageData);
      const message = await storage.createMessage(validatedMessage);

      // Send message to recipient via WebSocket if connected
      const recipientWs = connections.get(receiverId);
      if (recipientWs && recipientWs.readyState === WebSocket.OPEN) {
        recipientWs.send(JSON.stringify({
          type: 'message',
          data: message
        }));
      }

      res.json(message);
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ message: "Upload failed" });
    }
  });

  // Voice message upload endpoint
  app.post("/api/upload-voice", voiceUpload.single('voice'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No voice file uploaded" });
      }

      const voiceUrl = `/uploads/voice/${req.file.filename}`;
      const { senderId, receiverId, duration } = req.body;

      if (!senderId || !receiverId) {
        return res.status(400).json({ message: "senderId and receiverId are required" });
      }

      // Create a voice message
      const messageData = {
        content: "🎤 Voice message",
        senderId,
        receiverId,
        voiceUrl,
        duration: duration || null,
        messageType: "voice"
      };

      const validatedMessage = insertMessageSchema.parse(messageData);
      const message = await storage.createMessage(validatedMessage);

      // Send message to recipient via WebSocket
      const recipientWs = connections.get(receiverId);
      if (recipientWs && recipientWs.readyState === WebSocket.OPEN) {
        recipientWs.send(JSON.stringify({
          type: 'message',
          data: message
        }));
      }

      res.json(message);
    } catch (error) {
      console.error('Voice upload error:', error);
      res.status(500).json({ message: "Voice upload failed" });
    }
  });

  // Profile picture upload endpoint  
  app.post("/api/upload-profile-picture", mediaUpload.single('profilePicture'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No profile picture uploaded" });
      }

      const profilePictureUrl = `/uploads/${req.file.filename}`;
      const { userId } = req.body;

      if (!userId) {
        return res.status(400).json({ message: "userId is required" });
      }

      const updatedUser = await storage.updateUserProfilePicture(userId, profilePictureUrl);
      
      // Notify all connected users about profile picture update
      connections.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: 'user_profile_updated',
            userId: userId,
            profilePicture: profilePictureUrl
          }));
        }
      });

      res.json({ user: updatedUser });
    } catch (error) {
      console.error('Profile picture upload error:', error);
      res.status(500).json({ message: "Profile picture upload failed" });
    }
  });

  // Call endpoints
  app.post("/api/calls", async (req, res) => {
    try {
      const { callerId, receiverId, callType } = req.body;
      
      if (!callerId || !receiverId || !callType) {
        return res.status(400).json({ message: "callerId, receiverId, and callType are required" });
      }

      const callData = {
        callerId,
        receiverId,
        callType, // "voice" or "video"
        status: "ringing"
      };

      const call = await storage.createCall(callData);

      // Send call notification to recipient via WebSocket
      const recipientWs = connections.get(receiverId);
      if (recipientWs && recipientWs.readyState === WebSocket.OPEN) {
        recipientWs.send(JSON.stringify({
          type: 'incoming_call',
          data: call
        }));
      }

      res.json(call);
    } catch (error) {
      console.error('Create call error:', error);
      res.status(500).json({ message: "Failed to create call" });
    }
  });

  app.put("/api/calls/:callId", async (req, res) => {
    try {
      const { callId } = req.params;
      const { status, duration } = req.body;

      if (!status) {
        return res.status(400).json({ message: "status is required" });
      }

      const endTime = (status === "ended" || status === "rejected") ? new Date() : undefined;
      const call = await storage.updateCallStatus(callId, status, endTime, duration);

      // Notify both users about call status update
      const callerWs = connections.get(call.callerId);
      const receiverWs = connections.get(call.receiverId);

      [callerWs, receiverWs].forEach((ws) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: 'call_status_updated',
            data: call
          }));
        }
      });

      res.json(call);
    } catch (error) {
      console.error('Update call error:', error);
      res.status(500).json({ message: "Failed to update call" });
    }
  });

  app.get("/api/calls/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const calls = await storage.getCalls(userId);
      res.json(calls);
    } catch (error) {
      console.error('Get calls error:', error);
      res.status(500).json({ message: "Failed to get calls" });
    }
  });

  // WebSocket connection handling
  wss.on('connection', (ws: ExtendedWebSocket, req) => {
    console.log('New WebSocket connection established');
    ws.isAlive = true;
    
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        if (message.type === 'auth') {
          ws.userId = message.userId;
          connections.set(message.userId, ws);
          console.log(`User ${message.userId} authenticated via WebSocket`);
          
          // Notify other users that this user is online
          connections.forEach((clientWs, clientId) => {
            if (clientId !== message.userId && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({
                type: 'user_status',
                userId: message.userId,
                status: 'online'
              }));
            }
          });
        } else if (message.type === 'typing') {
          // Forward typing indicator to recipient
          const recipientWs = connections.get(message.recipientId);
          if (recipientWs && recipientWs.readyState === WebSocket.OPEN) {
            recipientWs.send(JSON.stringify({
              type: 'typing',
              userId: ws.userId,
              isTyping: message.isTyping
            }));
          }
        } else if (message.type === 'call_signal') {
          // Forward WebRTC signaling data for video/voice calls
          const recipientWs = connections.get(message.recipientId);
          if (recipientWs && recipientWs.readyState === WebSocket.OPEN) {
            recipientWs.send(JSON.stringify({
              type: 'call_signal',
              senderId: ws.userId,
              signal: message.signal
            }));
          }
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      if (ws.userId) {
        connections.delete(ws.userId);
        
        // Notify other users that this user is offline
        connections.forEach((clientWs, clientId) => {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({
              type: 'user_status',
              userId: ws.userId,
              status: 'offline'
            }));
          }
        });
      }
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  // Heartbeat to detect broken connections
  const interval = setInterval(() => {
    wss.clients.forEach((ws: ExtendedWebSocket) => {
      if (ws.isAlive === false) {
        return ws.terminate();
      }
      
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => {
    clearInterval(interval);
  });

  return httpServer;
}
