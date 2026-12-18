
import mongoose from "mongoose";

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected successfully");
  } catch {
    throw new Error("MongoDB connection failed. Check MONGO_URI and database network access.");
  }
};

export default connectDB;
