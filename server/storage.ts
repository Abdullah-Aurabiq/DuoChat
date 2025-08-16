import { type User, type InsertUser, type Message, type InsertMessage, type Call, type InsertCall } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserProfilePicture(userId: string, profilePicture: string): Promise<User>;
  getMessages(userId1: string, userId2: string): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  getAllUsers(): Promise<User[]>;
  getCalls(userId: string): Promise<Call[]>;
  createCall(call: InsertCall): Promise<Call>;
  updateCallStatus(callId: string, status: string, endTime?: Date, duration?: string): Promise<Call>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private messages: Map<string, Message>;
  private calls: Map<string, Call>;

  constructor() {
    this.users = new Map();
    this.messages = new Map();
    this.calls = new Map();
    
    // Create two default users for the chat
    const user1: User = {
      id: "user1",
      username: "Ebrahim",
      password: "password",
      profilePicture: null
    };
    const user2: User = {
      id: "user2", 
      username: "Abdullah",
      password: "password",
      profilePicture: null
    };
    
    this.users.set(user1.id, user1);
    this.users.set(user2.id, user2);
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { 
      id,
      username: insertUser.username,
      password: insertUser.password,
      profilePicture: insertUser.profilePicture || null
    };
    this.users.set(id, user);
    return user;
  }

  async updateUserProfilePicture(userId: string, profilePicture: string): Promise<User> {
    const user = this.users.get(userId);
    if (!user) {
      throw new Error("User not found");
    }
    
    const updatedUser: User = {
      ...user,
      profilePicture,
    };
    this.users.set(userId, updatedUser);
    return updatedUser;
  }

  async getMessages(userId1: string, userId2: string): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => 
        (message.senderId === userId1 && message.receiverId === userId2) ||
        (message.senderId === userId2 && message.receiverId === userId1)
      )
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = randomUUID();
    const message: Message = { 
      id,
      content: insertMessage.content,
      senderId: insertMessage.senderId,
      receiverId: insertMessage.receiverId,
      timestamp: new Date(),
      imageUrl: insertMessage.imageUrl || null,
      voiceUrl: insertMessage.voiceUrl || null,
      duration: insertMessage.duration || null,
      messageType: insertMessage.messageType || "text"
    };
    this.messages.set(id, message);
    return message;
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async getCalls(userId: string): Promise<Call[]> {
    return Array.from(this.calls.values()).filter(
      (call) => call.callerId === userId || call.receiverId === userId,
    );
  }

  async createCall(insertCall: InsertCall): Promise<Call> {
    const id = randomUUID();
    const call: Call = {
      id,
      callerId: insertCall.callerId,
      receiverId: insertCall.receiverId,
      callType: insertCall.callType,
      status: insertCall.status,
      startTime: new Date(),
      endTime: null,
      duration: insertCall.duration || null,
    };
    this.calls.set(id, call);
    return call;
  }

  async updateCallStatus(callId: string, status: string, endTime?: Date, duration?: string): Promise<Call> {
    const call = this.calls.get(callId);
    if (!call) {
      throw new Error("Call not found");
    }
    
    const updatedCall: Call = {
      ...call,
      status,
      endTime: endTime || call.endTime,
      duration: duration || call.duration,
    };
    this.calls.set(callId, updatedCall);
    return updatedCall;
  }
}

export const storage = new MemStorage();
