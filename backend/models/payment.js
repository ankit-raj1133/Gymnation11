const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  month: { type: String, required: true },
  amount: { type: Number, required: true },

  status: {
    type: String,
    enum: ["pending", "paid"],
    default: "pending"
  },

  method: {
    type: String,
    enum: ["online", "cash"],
    default: "online"
  },

  razorpayOrderId: String,
  razorpayPaymentId: String,
  paidAt: Date
}, { timestamps: true });

paymentSchema.index({ userId: 1, month: 1 }, { unique: true });

module.exports = mongoose.model("Payment", paymentSchema);