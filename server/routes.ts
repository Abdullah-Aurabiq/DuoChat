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

  // Configure multer for file uploads
  const storage_multer = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, uniqueSuffix + path.extname(file.originalname));
    }
  });

  const upload = multer({ 
    storage: storage_multer,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed'));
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
  app.use('/uploads', (req, res, next) => {
    // Add headers for image files
    res.setHeader('Content-Type', 'image/*');
    next();
  });
  app.use('/uploads', express.static(uploadsDir));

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

  // Image upload endpoint
  app.post("/api/upload", upload.single('image'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const imageUrl = `/uploads/${req.file.filename}`;
      const { senderId, receiverId } = req.body;

      if (!senderId || !receiverId) {
        return res.status(400).json({ message: "senderId and receiverId are required" });
      }

      // Create a message with the image
      const messageData = {
        content: "📷 Image",
        senderId,
        receiverId,
        imageUrl,
        messageType: "image"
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
