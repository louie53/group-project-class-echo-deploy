// Configured Express app, decoupled from process startup (dotenv, DB connect,
// HTTP listen, Socket.IO binding). Production entry lives in index.ts; tests
// import this directly so supertest can drive routes without opening a port.
import cors from 'cors';
import express, { Express, Request, Response } from 'express';

import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/authRoutes';
import devAuthRoutes from './routes/devAuthRoutes';
import userRoutes from './routes/userRoutes';
import buildingRoutes from './routes/buildingRoutes';
import classroomRoutes from './routes/classroomRoutes';
import profileRoutes from './routes/profileRoutes';
import focusHistoryRoutes from './routes/focusHistoryRoutes';
import focusRoomRoutes from './routes/focusRoomRoutes';
import chatAdminRoutes from './routes/chatAdminRoutes';
import mockupPresenceRoutes from './routes/mockupPresenceRoutes';

const app: Express = express();

app.use(cors());
app.use(express.json());

// Routes
app.get('/api/test', (req: Request, res: Response) => {
  res.json({ message: 'Hello from MERN backend! MongoDB connection is configured.' });
});
app.use('/api/auth', authRoutes);
app.use('/api/dev/auth', devAuthRoutes);
app.use('/api/users', userRoutes);
app.use('/api/buildings', buildingRoutes);
app.use('/api/classrooms', classroomRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/focus-history', focusHistoryRoutes);
app.use('/api/focus-room', focusRoomRoutes);
app.use('/api/admin/chat-summary', chatAdminRoutes);
app.use('/api/mockup/presence', mockupPresenceRoutes);

// Global Error Handler Middleware
// Must be placed after all routes
app.use(errorHandler);

export default app;
