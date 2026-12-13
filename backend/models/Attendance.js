const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  date: { type: Date, default: Date.now },
  markedBy: String
}, { timestamps: true });

module.exports = mongoose.model("Attendance", attendanceSchema);