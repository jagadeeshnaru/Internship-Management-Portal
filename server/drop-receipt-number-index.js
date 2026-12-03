import mongoose from "mongoose";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import path from "path";

// Load environment variables from server .env
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, ".env") });

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error("❌ MONGO_URI is not set in .env");
  process.exit(1);
}

async function dropIndex() {
  try {
    console.log("🔌 Connecting to MongoDB...");
    await mongoose.connect(MONGO_URI);
    console.log("✅ Connected.");

    const db = mongoose.connection.db;
    const collection = db.collection("payments");

    // List existing indexes
    const indexes = await collection.indexes();
    console.log("\nExisting indexes:", indexes.map(i => i.name));

    const indexToDrop = "receiptNumber_1";
    const exists = indexes.some(i => i.name === indexToDrop);

    if (exists) {
      await collection.dropIndex(indexToDrop);
      console.log(`\n✅ Successfully dropped index: ${indexToDrop}`);
    } else {
      console.log(`\nℹ️ Index "${indexToDrop}" does not exist. No action needed.`);
    }

    await mongoose.disconnect();
    console.log("🔌 Disconnected. Done!");
  } catch (err) {
    console.error("❌ Error:", err.message);
    process.exit(1);
  }
}

dropIndex();
