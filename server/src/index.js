import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";

const port = Number(process.env.PORT) || 5000;
const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/pathway";

try {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  const server = createApp().listen(port, () => {
    console.log(`Pathway API listening on http://localhost:${port}`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
} catch (error) {
  console.error(`Unable to connect to MongoDB at ${mongoUri}: ${error.message}`);
  process.exitCode = 1;
}
