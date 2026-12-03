import Razorpay from "razorpay";
import dotenv from "dotenv";

dotenv.config();

let cachedInstance = null;

/** Lazily constructs the Razorpay client from environment credentials. */
export const getRazorpayInstance = () => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

  if (!keyId || !keySecret) {
    const error = new Error("Razorpay credentials are not configured on the server.");
    error.statusCode = 503;
    throw error;
  }

  if (!cachedInstance) {
    cachedInstance = new Razorpay({
      key_id: keyId,
      key_secret: keySecret
    });
  }

  return cachedInstance;
};

export default getRazorpayInstance;
