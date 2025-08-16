import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  profilePicture: text("profile_picture"),
});

export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  content: text("content").notNull(),
  senderId: varchar("sender_id").notNull(),
  receiverId: varchar("receiver_id").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  imageUrl: text("image_url"),
  videoUrl: text("video_url"),
  voiceUrl: text("voice_url"),
  duration: text("duration"), // for voice/video messages
  messageType: varchar("message_type").default("text").notNull(), // "text", "image", "voice", "video", "call", "video_call"
});

export const calls = pgTable("calls", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  callerId: varchar("caller_id").notNull(),
  receiverId: varchar("receiver_id").notNull(),
  callType: text("call_type").notNull(), // "voice", "video"
  status: text("status").notNull(), // "ringing", "active", "ended", "missed", "rejected"
  startTime: timestamp("start_time").defaultNow().notNull(),
  endTime: timestamp("end_time"),
  duration: text("duration"),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  profilePicture: true,
});

export const insertMessageSchema = createInsertSchema(messages).pick({
  content: true,
  senderId: true,
  receiverId: true,
  imageUrl: true,
  videoUrl: true,
  voiceUrl: true,
  duration: true,
  messageType: true,
});

export const insertCallSchema = createInsertSchema(calls).pick({
  callerId: true,
  receiverId: true,
  callType: true,
  status: true,
  duration: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertCall = z.infer<typeof insertCallSchema>;
export type Call = typeof calls.$inferSelect;
