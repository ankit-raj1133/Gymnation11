const express = require("express");
const User = require("../models/user");
const Payment = require("../models/payment");
const Attendance = require("../models/Attendance");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.get("/dashboard", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("-passwordHash");

    const payments = await Payment.find({ userId: user._id })
      .sort({ createdAt: -1 });

    const attendance = await Attendance.find({ userId: user._id })
      .sort({ date: -1 }).limit(30);

    const totalDue = payments
      .filter(p => p.status === "pending")
      .reduce((sum, p) => sum + p.amount, 0);

    res.json({ user, payments, attendance, totalDue });
  } catch (error) {
    res.status(500).json({ message: "Could not load dashboard" });
  }
});

module.exports = router;