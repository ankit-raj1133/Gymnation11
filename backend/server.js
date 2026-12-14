require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const bcrypt = require("bcryptjs");

const connectDB = require("./config/db");
const User = require("./models/user");

const app = express();

app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, "../frontend")));
app.use("/css", express.static(path.join(__dirname, "../frontend/CSS")));
app.use("/Js", express.static(path.join(__dirname, "../frontend/Js")));

app.use("/api/auth", require("./routes/auth"));
app.use("/api/member", require("./routes/member"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/payments", require("./routes/payments"));

app.get("/api/health", (req, res) => {
  res.json({ message: "GYMNATION server is running" });
});

async function startServer() {
  await connectDB();

  // Create the initial admin account from private environment settings
  const email = process.env.ADMIN_EMAIL?.toLowerCase();

  if (!email || !process.env.ADMIN_PASSWORD ||
      !process.env.JWT_SECRET || !process.env.MONGO_URI) {
    throw new Error("Required environment variables are missing");
  }

  const existingAdmin = await User.findOne({ email });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);

    await User.create({
      name: process.env.ADMIN_NAME || "Gymnation Admin",
      email,
      passwordHash,
      role: "admin",
      status: "active"
    });

    console.log("Initial admin account created.");
  }

  const port = process.env.PORT || 5000;

  app.listen(port, () => {
    console.log(`GYMNATION running at http://localhost:${port}`);
  });
}

startServer().catch(error => {
  console.error("Startup error:", error.message);
  process.exit(1);
});