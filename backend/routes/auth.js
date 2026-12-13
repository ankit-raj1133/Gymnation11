const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/user");
const Payment = require("../models/payment");

const router = express.Router();

const plans = {
  Basic: 999,
  Pro: 1499,
  Elite: 2499
};

function makeToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, phone, plan } = req.body;

    if (!name || !email || !password || !phone || !plans[plan]) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });

    if (existing) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      phone,
      passwordHash,
      plan,
      monthlyFee: plans[plan],
      status: "pending"
    });

    const month = new Date().toISOString().slice(0, 7);

    const payment = await Payment.create({
      userId: user._id,
      month,
      amount: plans[plan]
    });

    res.status(201).json({
      message: "Account created. Complete payment to activate membership.",
      token: makeToken(user),
      user: { id: user._id, name: user.name, role: user.role },
      paymentId: payment._id
    });
  } catch (error) {
    res.status(500).json({ message: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email?.toLowerCase() });

    if (!user || !(await bcrypt.compare(password || "", user.passwordHash))) {
      return res.status(401).json({ message: "Incorrect email or password" });
    }

    res.json({
      message: "Login successful",
      token: makeToken(user),
      user: { id: user._id, name: user.name, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed" });
  }
});

module.exports = router;