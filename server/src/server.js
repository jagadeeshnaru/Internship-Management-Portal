import dotenv from "dotenv";
import app from "./app.js";
import connectDB from "./config/db.js";
import seedDB from "./config/seed.js";

dotenv.config();

const PORT = process.env.PORT || 5000;
const DB_RETRY_MS = Number(process.env.DB_RETRY_MS || 5000);

const connectDatabase = async () => {
  try {
    await connectDB();
    await seedDB();
  } catch (error) {
    console.error("Database connection failed:", error.message);
    console.error(`Retrying database connection in ${DB_RETRY_MS / 1000}s...`);
    setTimeout(connectDatabase, DB_RETRY_MS);
  }
};

app.listen(PORT, () => {
  console.log(`MindMerge TalentBridge API running on port ${PORT}`);
});

connectDatabase();
