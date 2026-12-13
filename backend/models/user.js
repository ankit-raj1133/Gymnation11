const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true },
  phone: String,

  role: {
    type: String,
    enum: ["admin", "member"],
    default: "member"
  },

  plan: {
    type: String,
    enum: ["Basic", "Pro", "Elite"],
    default: "Basic"
  },

  monthlyFee: { type: Number, default: 999 },

  status: {
    type: String,
    enum: ["pending", "active", "left"],
    default: "pending"
  },

  joinDate: { type: Date, default: Date.now },
  expiryDate: Date
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);