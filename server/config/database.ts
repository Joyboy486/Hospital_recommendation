import mongoose from 'mongoose';

let isMongoConnected = false;

export async function connectDatabase(): Promise<boolean> {
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    isMongoConnected = false;
    return false;
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    isMongoConnected = true;
    console.log('[database] Connected to MongoDB.');
    return true;
  } catch (error) {
    isMongoConnected = false;
    console.warn(
      '[database] MongoDB connection unavailable; running with in-memory prototype storage.',
      error instanceof Error ? error.message : String(error),
    );
    return false;
  }
}

export function isDatabaseConnected(): boolean {
  return isMongoConnected && mongoose.connection.readyState === 1;
}
