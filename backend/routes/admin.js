const express = require("express");
const User = require("../models/user");
const Payment = require("../models/payment");
const Attendance = require("../models/Attendance");
const { protect, adminOnly } = require("../middleware/auth");

const router = express.Router();

router.use(protect, adminOnly);

router.get("/dashboard", async (req, res) => {
  try {
    const [total, active, pending, left, members, payments] =
      await Promise.all([
        User.countDocuments({ role: "member" }),
        User.countDocuments({ role: "member", status: "active" }),
        User.countDocuments({ role: "member", status: "pending" }),
        User.countDocuments({ role: "member", status: "left" }),
        User.find({ role: "member" }).select("-passwordHash").sort({ createdAt: -1 }),
        Payment.find().populate("userId", "name email").sort({ createdAt: -1 })
      ]);

    const collected = payments
      .filter(p => p.status === "paid")
      .reduce((sum, p) => sum + p.amount, 0);

    const due = payments
      .filter(p => p.status === "pending")
      .reduce((sum, p) => sum + p.amount, 0);

    res.json({
      stats: { total, active, pending, left, collected, due },
      members,
      payments
    });
  } catch (error) {
    res.status(500).json({ message: "Admin dashboard error" });
  }
});

// Add next month's fee for an existing member
router.post("/members/:id/dues", async (req, res) => {
  try {
    const { month } = req.body;

    if (!/^\d{4}-\d{2}$/.test(month || "")) {
      return res.status(400).json({ message: "Use month format YYYY-MM" });
    }

    const member = await User.findOne({
      _id: req.params.id,
      role: "member"
    });

    if (!member || member.status === "left") {
      return res.status(404).json({ message: "Active member not found" });
    }

    const payment = await Payment.create({
      userId: member._id,
      month,
      amount: member.monthlyFee,
      status: "pending"
    });

    res.status(201).json({ message: "Monthly fee added", payment });
  } catch (error) {
    res.status(400).json({ message: "Could not add fee. Check if this month already exists." });
  }
});

// Record an offline cash payment
router.post("/payments/:id/cash", async (req, res) => {
  try {
    const payment = await Payment.findOneAndUpdate(
      { _id: req.params.id, status: "pending" },
      { status: "paid", method: "cash", paidAt: new Date() },
      { new: true }
    );

    if (!payment) {
      return res.status(404).json({ message: "Pending payment not found" });
    }

    await User.findByIdAndUpdate(payment.userId, { status: "active" });

    res.json({ message: "Cash payment recorded", payment });
  } catch (error) {
    res.status(500).json({ message: "Could not record payment" });
  }
});

// Mark a member as left or active
router.patch("/members/:id/status", async (req, res) => {
  try {
    const { status } = req.body;

    if (!["active", "left", "pending"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const member = await User.findOneAndUpdate(
      { _id: req.params.id, role: "member" },
      { status },
      { new: true }
    ).select("-passwordHash");

    if (!member) return res.status(404).json({ message: "Member not found" });

    res.json({ message: "Member status updated", member });
  } catch (error) {
    res.status(500).json({ message: "Status update failed" });
  }
});

// Admin marks attendance
router.post("/attendance/:id", async (req, res) => {
  try {
    const member = await User.findOne({
      _id: req.params.id,
      role: "member",
      status: "active"
    });

    if (!member) {
      return res.status(404).json({ message: "Active member not found" });
    }

    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const existing = await Attendance.findOne({
      userId: member._id,
      date: { $gte: start, $lt: end }
    });

    if (existing) {
      return res.status(409).json({ message: "Attendance already marked today" });
    }

    const record = await Attendance.create({
      userId: member._id,
      markedBy: req.user.email
    });

    res.status(201).json({ message: "Attendance marked", record });
  } catch (error) {
    res.status(500).json({ message: "Attendance failed" });
  }
});

module.exports = router;