/*
 * Database Connection Configuration (MongoDB Atlas + Mongoose)
 * ------------------------------------------------------------
 * Reads MONGODB_URI from backend/.env and establishes a connection
 * before the Express server starts accepting requests.
 */

const mongoose = require("mongoose");

async function connectDB() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri || mongoUri.includes("<username>") || mongoUri.includes("<password>")) {
    console.error(
      "\n[DB Error] MONGODB_URI is missing or still uses placeholder text."
    );
    console.error(
      "Create backend/.env from backend/.env.example and add your real MongoDB Atlas connection string.\n"
    );
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(`[DB] MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`[DB Error] Failed to connect to MongoDB: ${error.message}`);
    process.exit(1);
  }
}

module.exports = connectDB;
