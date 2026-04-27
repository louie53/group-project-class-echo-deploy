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
import { logger } from './utils/logger';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import buildingRoutes from './routes/buildingRoutes';

// Routes
app.get('/api/test', (req: Request, res: Response) => {
  res.json({ message: 'Hello from MERN backend! MongoDB connection is configured.' });
});
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/buildings', buildingRoutes);

// Global Error Handler Middleware
// Must be placed after all routes
app.use(errorHandler);

app.listen(port, () => {
  logger.info('server', `Server is running at http://localhost:${port}`);
});
