const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.warn(
      '[DB] MONGO_URI is not set. Set it in backend/.env to enable persistence.'
    );
    return false;
  }

  try {
    await mongoose.connect(uri);
    console.log(`[DB] MongoDB connected: ${mongoose.connection.host}`);
    return true;
  } catch (error) {
    console.error(`[DB] Connection failed: ${error.message}`);
    return false;
  }
};

module.exports = connectDB;
