import mongoose from 'mongoose';

const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI;
    if (!mongoURI) {
      console.error('[database error]: MONGODB_URI is not defined in .env file');
      process.exit(1);
    }

    const conn = await mongoose.connect(mongoURI);
    console.info(`[database]: MongoDB connected successfully to ${conn.connection.host}`);
  } catch (error) {
    console.error(`[database error]: MongoDB connection failed - ${error}`);
    process.exit(1); // Exit process with failure
  }
};

export default connectDB;
