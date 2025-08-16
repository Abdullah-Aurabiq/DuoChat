# Chat Application

## Overview

This is a real-time chat application built with React, Express.js, and WebSockets. The application provides a modern messaging interface with features like real-time communication, typing indicators, and user presence status. The frontend uses shadcn/ui components for a polished user experience, while the backend handles message storage and WebSocket connections for instant messaging.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript using Vite as the build tool
- **UI Library**: shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **State Management**: TanStack Query for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Real-time Communication**: Native WebSocket API for instant messaging

The frontend follows a component-based architecture with reusable UI components. The main chat interface handles message display, input, and real-time features like typing indicators and user presence.

### Backend Architecture
- **Framework**: Express.js with TypeScript running on Node.js
- **API Design**: RESTful endpoints for user and message operations
- **Real-time**: WebSocket server integrated with HTTP server for bidirectional communication
- **Data Storage**: In-memory storage with interface design for easy database migration
- **Middleware**: Custom logging middleware for request tracking

The backend uses a modular approach with separate concerns for routing, storage, and WebSocket management. The storage layer is abstracted through interfaces, making it easy to switch from in-memory to persistent storage.

### Data Storage
- **Current**: In-memory storage using JavaScript Maps for development
- **Schema**: Drizzle ORM with PostgreSQL schema definitions ready for production
- **Models**: User and Message entities with proper TypeScript types
- **Migration Ready**: Configured for PostgreSQL with connection strings and migration support

The application includes a complete database schema using Drizzle ORM with users and messages tables, but currently uses in-memory storage for simplicity.

### Authentication & Session Management
- **Current State**: No authentication implemented (uses hardcoded user IDs)
- **Session Storage**: PostgreSQL session store configured but not active
- **Architecture Ready**: Structure in place for adding authentication middleware

The codebase is prepared for authentication with session storage configuration, but currently operates with preset user accounts for development purposes.

## External Dependencies

### Core Technologies
- **@neondatabase/serverless**: PostgreSQL database driver for Neon
- **drizzle-orm & drizzle-kit**: Type-safe ORM and migration tool
- **@tanstack/react-query**: Server state management and caching
- **wouter**: Lightweight React router
- **ws**: WebSocket library for real-time communication

### UI Framework
- **@radix-ui/react-***: Comprehensive set of accessible UI primitives
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Type-safe variant API for component styling
- **shadcn/ui**: Pre-built component library built on Radix UI

### Development Tools
- **vite**: Fast build tool and development server
- **typescript**: Type safety and enhanced developer experience
- **@replit/vite-plugin-***: Replit-specific development plugins
- **esbuild**: Fast JavaScript bundler for production builds

### Form & Validation
- **react-hook-form**: Performant form library with minimal re-renders
- **@hookform/resolvers**: Validation resolvers for react-hook-form
- **zod**: Schema validation (integrated with Drizzle for type safety)

The application is structured to easily scale from development to production with proper database integration, authentication, and deployment configurations already in place.