import mongoose from 'mongoose';
import { logger } from '../utils/logger';

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI;
    if (!mongoURI) {
      logger.error('database', 'MONGODB_URI is not defined in .env file');
      process.exit(1);
    }

    const conn = await mongoose.connect(mongoURI);
    logger.info('database', `MongoDB connected successfully to ${conn.connection.host}`);
  } catch (error) {
    logger.error('database', `MongoDB connection failed - ${error}`);
    process.exit(1); // Exit process with failure
  }
};

export default connectDB;
