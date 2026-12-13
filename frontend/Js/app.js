
const token = localStorage.getItem("gymToken");

if (!token) {
  window.location.href = "login.html";
}

const headers = {
  "Content-Type": "application/json",
  Authorization: "Bearer " + token
};

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function money(value) {
  return "₹" + Number(value || 0).toLocaleString("en-IN");
}

function logout() {
  localStorage.removeItem("gymToken");
  window.location.href = "login.html";
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) }
  });

  const data = await response.json();

  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

async function loadDashboard() {
  try {
    let data;
    let isAdmin = false;

    try {
      data = await api("/api/admin/dashboard");
      isAdmin = true;
    } catch (error) {
      if (error.message === "Invalid or expired login") {
        logout();
        return;
      }
      data = await api("/api/member/dashboard");
    }

    if (isAdmin) {
      document.getElementById("welcome").textContent = "ADMIN";
      showAdmin(data);
    } else {
      document.getElementById("welcome").textContent =
        "Hello, " + data.user.name;
      showMember(data);
    }

  } catch (error) {
    document.getElementById("content").textContent = error.message;
  }
}

function showAdmin(data) {
  const s = data.stats;

  document.getElementById("content").innerHTML = `
    <h2>Admin Dashboard</h2>
    <p class="muted">GYMNATION Management Panel</p>

    <div class="cards">
      ${card("Total Members", s.total)}
      ${card("Active Members", s.active)}
      ${card("Pending Members", s.pending)}
      ${card("Left Gym", s.left)}
      ${card("Total Collected", money(s.collected))}
      ${card("Total Pending Fees", money(s.due))}
    </div>

    <div class="panel">
      <h2>Member Management</h2>
      <table>
        <thead><tr>
          <th>Name</th><th>Email</th><th>Phone</th>
          <th>Plan</th><th>Fee</th><th>Status</th><th>Actions</th>
        </tr></thead>
        <tbody>
        ${data.members.map(m => `
          <tr>
            <td>${escapeHTML(m.name)}</td>
            <td>${escapeHTML(m.email)}</td>
            <td>${escapeHTML(m.phone)}</td>
            <td>${escapeHTML(m.plan)}</td>
            <td>${money(m.monthlyFee)}</td>
            <td>${escapeHTML(m.status)}</td>
            <td>
              <button class="action-btn"
                onclick="addDue('${m._id}')">Add Fee</button>
              <button class="secondary-btn"
                onclick="markAttendance('${m._id}')">Attendance</button>
              <button class="secondary-btn"
                onclick="changeStatus('${m._id}')">Status</button>
            </td>
          </tr>
        `).join("")}
        </tbody>
      </table>
    </div>

    <div class="panel">
      <h2>Payment Records</h2>
      <table>
        <thead><tr>
          <th>Member</th><th>Month</th><th>Amount</th>
          <th>Status</th><th>Method</th><th>Action</th>
        </tr></thead>
        <tbody>
        ${data.payments.map(p => `
          <tr>
            <td>${escapeHTML(p.userId?.name || "Unknown")}</td>
            <td>${escapeHTML(p.month)}</td>
            <td>${money(p.amount)}</td>
            <td>${escapeHTML(p.status)}</td>
            <td>${escapeHTML(p.method)}</td>
            <td>${p.status === "pending" ?
              `<button class="action-btn"
                onclick="markCash('${p._id}')">Mark Cash Paid</button>` : "—"}
            </td>
          </tr>
        `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function card(title, value) {
  return `<div class="stat-card">
    <p>${escapeHTML(title)}</p>
    <h2>${escapeHTML(value)}</h2>
  </div>`;
}

async function addDue(id) {
  const month = prompt("Enter fee month (YYYY-MM), e.g. 2027-01");
  if (!month) return;

  try {
    const data = await api(`/api/admin/members/${id}/dues`, {
      method: "POST",
      body: JSON.stringify({ month })
    });
    alert(data.message);
    loadDashboard();
  } catch (e) {
    alert(e.message);
  }
}

async function markCash(id) {
  if (!confirm("Confirm that cash has actually been received?")) return;

  try {
    await api(`/api/admin/payments/${id}/cash`, { method: "POST" });
    alert("Cash payment recorded");
    loadDashboard();
  } catch (e) {
    alert(e.message);
  }
}

async function markAttendance(id) {
  try {
    const data = await api(`/api/admin/attendance/${id}`, {
      method: "POST"
    });
    alert(data.message);
  } catch (e) {
    alert(e.message);
  }
}

async function changeStatus(id) {
  const status = prompt("Enter status: active, pending or left");
  if (!["active", "pending", "left"].includes(status)) return;

  try {
    await api(`/api/admin/members/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    alert("Member status updated");
    loadDashboard();
  } catch (e) {
    alert(e.message);
  }
}

function showMember(data) {
  const u = data.user;

  const remaining = u.expiryDate
    ? Math.max(0, Math.ceil(
        (new Date(u.expiryDate) - new Date()) / 86400000
      ))
    : 0;

  document.getElementById("content").innerHTML = `
    <h2>Member Dashboard</h2>
    <p class="muted">Your personal fitness account</p>

    <div class="cards">
      ${card("Membership Plan", u.plan)}
      ${card("Monthly Fee", money(u.monthlyFee))}
      ${card("Membership Status", u.status)}
      ${card("Days Remaining", remaining)}
      ${card("Total Pending", money(data.totalDue))}
    </div>

    <div class="panel">
      <h2>My Membership</h2>
      <p>Member: ${escapeHTML(u.name)}</p>
      <p>Join Date: ${u.joinDate ? new Date(u.joinDate).toLocaleDateString() : "—"}</p>
      <p>Expiry Date: ${u.expiryDate ? new Date(u.expiryDate).toLocaleDateString() : "Not activated"}</p>
    </div>

    <div class="panel">
      <h2>My Fees & Payments</h2>
      <table>
        <thead><tr>
          <th>Month</th><th>Amount</th><th>Status</th><th>Action</th>
        </tr></thead>
        <tbody>
        ${data.payments.map(p => `
          <tr>
            <td>${escapeHTML(p.month)}</td>
            <td>${money(p.amount)}</td>
            <td>${escapeHTML(p.status)}</td>
            <td>${p.status === "pending" ?
              `<button class="action-btn"
                onclick="payNow('${p._id}')">Pay Now</button>` : "Paid"}
            </td>
          </tr>
        `).join("")}
        </tbody>
      </table>
    </div>

    <div class="panel">
      <h2>My Attendance</h2>
      <p>Total recorded visits: ${data.attendance.length} (latest 30 records)</p>
      ${data.attendance.map(a =>
        `<p>${new Date(a.date).toLocaleString()}</p>`
      ).join("")}
    </div>
  `;
}

async function payNow(paymentId) {
  try {
    const order = await api("/api/payments/order", {
      method: "POST",
      body: JSON.stringify({ paymentId })
    });

    if (!window.Razorpay) {
      throw new Error("Payment checkout could not load");
    }

    const checkout = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "GYMNATION",
      description: "Gym Membership Fee",
      order_id: order.orderId,

      handler: async function(response) {
        try {
          const result = await api("/api/payments/verify", {
            method: "POST",
            body: JSON.stringify({
              paymentId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            })
          });

          alert(result.message);
          loadDashboard();
        } catch (error) {
          alert("Payment verification pending: " + error.message);
        }
      },

      theme: { color: "#c5ff00" }
    });

    checkout.open();

  } catch (error) {
    alert(error.message);
  }
}

loadDashboard();