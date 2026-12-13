const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");

const Payment = require("../models/payment");
const User = require("../models/user");
const { protect } = require("../middleware/auth");

const router = express.Router();

const gateway = process.env.RAZORPAY_KEY_ID &&
                process.env.RAZORPAY_KEY_SECRET
  ? new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    })
  : null;

router.get("/config", (req, res) => {
  res.json({ keyId: process.env.RAZORPAY_KEY_ID || null });
});

// Create order using the saved pending invoice amount
router.post("/order", protect, async (req, res) => {
  try {
    if (!gateway) {
      return res.status(503).json({ message: "Payment gateway not configured" });
    }

    const payment = await Payment.findOne({
      _id: req.body.paymentId,
      userId: req.user._id,
      status: "pending"
    });

    if (!payment) {
      return res.status(404).json({ message: "Pending invoice not found" });
    }

    const order = await gateway.orders.create({
      amount: payment.amount * 100,
      currency: "INR",
      receipt: `gym_${payment._id}`
    });

    payment.razorpayOrderId = order.id;
    await payment.save();

    res.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID
    });
  } catch (error) {
    res.status(500).json({ message: "Could not create payment order" });
  }
});

// Verify the checkout signature on the server
router.post("/verify", protect, async (req, res) => {
  try {
    const {
      paymentId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    const payment = await Payment.findOne({
      _id: paymentId,
      userId: req.user._id,
      razorpayOrderId: razorpay_order_id
    });

    if (!payment) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (payment.status === "paid") {
      return res.json({ message: "Payment already recorded" });
    }

    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${payment.razorpayOrderId}|${razorpay_payment_id}`)
      .digest();

    const supplied = Buffer.from(razorpay_signature || "", "hex");

    if (supplied.length !== expected.length ||
        !crypto.timingSafeEqual(expected, supplied)) {
      return res.status(400).json({ message: "Payment signature invalid" });
    }

    payment.status = "paid";
    payment.method = "online";
    payment.razorpayPaymentId = razorpay_payment_id;
    payment.paidAt = new Date();
    await payment.save();

    await User.findByIdAndUpdate(payment.userId, { status: "active" });

    res.json({ message: "Payment verified successfully" });
  } catch (error) {
    res.status(500).json({ message: "Payment verification failed" });
  }
});

module.exports = router;