import http from 'http';

import cors from 'cors';
import dotenv from 'dotenv';
import express, { Express, Request, Response } from 'express';

dotenv.config();

const app: Express = express();
const port = process.env.PORT || 5001;

app.use(cors());
app.use(express.json());

import connectDB from './config/db';

// Connect to MongoDB
connectDB();

import { errorHandler } from './middleware/errorHandler';
import { initSocketIO } from './sockets';
import { logger } from './utils/logger';
import authRoutes from './routes/authRoutes';
import devAuthRoutes from './routes/devAuthRoutes';
import userRoutes from './routes/userRoutes';
import buildingRoutes from './routes/buildingRoutes';
import classroomRoutes from './routes/classroomRoutes';
import profileRoutes from './routes/profileRoutes';
import focusHistoryRoutes from './routes/focusHistoryRoutes';
import chatAdminRoutes from './routes/chatAdminRoutes';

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
app.use('/api/admin/chat-summary', chatAdminRoutes);

// Global Error Handler Middleware
// Must be placed after all routes
app.use(errorHandler);

const httpServer = http.createServer(app);
const io = initSocketIO(httpServer);
// Make the Socket.IO instance reachable from Express handlers via req.app.get('io').
// Lets profile-update controllers broadcast room events without a separate singleton module.
app.set('io', io);

httpServer.listen(port, () => {
  logger.info('server', `Server is running at http://localhost:${port}`);
});
