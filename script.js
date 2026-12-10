// === 1. VARIABLES & STORAGE KEYS ===
const STORAGE_KEYS = {
  complaints: "sdg6_water_complaints",
  filter: "sdg6_active_filter",
  session: "sdg6_session_submissions",
  cookieName: "sdg6_citizen_name"
};

let complaints = [];
let currentFilter = "All";

// Form validation rules
const VALIDATION_RULES = [
  { id: "citizenName", errId: "nameError", regex: /^[A-Za-z\s]{3,50}$/, msg: "Use 3–50 alphabetic characters only." },
  { id: "citizenPhone", errId: "phoneError", regex: /^[6-9]\d{9}$/, msg: "Enter a valid 10-digit mobile number (starts with 6–9)." },
  { id: "citizenEmail", errId: "emailError", regex: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, msg: "Enter a valid email format." },
  { id: "issueCategory", errId: "categoryError", regex: null, msg: "Please choose a category." },
  { id: "issueAddress", errId: "addressError", regex: /^[\p{L}\p{N}\s,.'’\-\/#()]{6,150}$/u, msg: "Enter a valid location (6–150 characters)." },
  { id: "issueDescription", errId: "descError", regex: /^.{15,250}$/, msg: "Description must be 15–250 characters." }
];

// === 2. STARTUP (RUNS WHEN PAGE LOADS) ===
document.addEventListener("DOMContentLoaded", function () {
  checkReturningUser();
  loadData();
  updateStats();
  setupEvents();

  if (document.getElementById("bomDetails")) {
    displayBOM();
  }
  if (document.getElementById("ticketsContainer")) {
    renderTickets();
  }
  if (document.getElementById("locationStatus")) {
    detectLocationAndWeather();
  }
});

// === 3. COOKIES & LOCAL STORAGE ===
function setCookie(name, value, days) {
  const date = new Date();
  date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
  document.cookie = name + "=" + encodeURIComponent(value) + ";expires=" + date.toUTCString() + ";path=/";
}

function getCookie(name) {
  const cookies = document.cookie.split("; ");
  for (let i = 0; i < cookies.length; i++) {
    const parts = cookies[i].split("=");
    if (parts[0] === name) {
      return decodeURIComponent(parts[1]);
    }
  }
  return "";
}

function checkReturningUser() {
  const savedName = getCookie(STORAGE_KEYS.cookieName);
  const banner = document.getElementById("welcomeCookieBanner");
  const nameInput = document.getElementById("citizenName");

  if (banner) {
    if (savedName !== "") {
      banner.textContent = "Welcome back, " + savedName + "! (Recognized via Browser Cookie)";
    } else {
      banner.textContent = "First-time visitor session active.";
    }
  }

  if (savedName !== "" && nameInput) {
    nameInput.value = savedName;
  }
}

function loadData() {
  try {
    const savedComplaints = localStorage.getItem(STORAGE_KEYS.complaints);
    const parsedComplaints = savedComplaints ? JSON.parse(savedComplaints) : [];
    complaints = Array.isArray(parsedComplaints) ? parsedComplaints : [];

    const savedFilter = localStorage.getItem(STORAGE_KEYS.filter);
    if (savedFilter) {
      currentFilter = savedFilter;
    } else {
      currentFilter = "All";
    }
    updateFilterButtons();
  } catch (err) {
    console.error("Failed to read storage:", err);
    complaints = [];
  }

  const sessionStats = document.getElementById("sessionStats");
  if (sessionStats) {
    const count = sessionStorage.getItem(STORAGE_KEYS.session) || 0;
    sessionStats.textContent = "Session Reports: " + count;
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEYS.complaints, JSON.stringify(complaints));
  } catch (err) {
    alert("Failed to save complaint: " + err.message);
  }
}

// === 4. FORM VALIDATION ===
function validateSingleField(rule) {
  const input = document.getElementById(rule.id);
  const errorEl = document.getElementById(rule.errId);
  if (!input) return true;

  const val = input.value.trim();

  // Check if empty
  if (val === "") {
    input.classList.add("input-invalid");
    input.classList.remove("input-valid");
    if (errorEl) errorEl.textContent = "This field cannot be left empty.";
    return false;
  }

  // Check regex pattern if one exists
  if (rule.regex && !rule.regex.test(val)) {
    input.classList.add("input-invalid");
    input.classList.remove("input-valid");
    if (errorEl) errorEl.textContent = rule.msg;
    return false;
  }

  // Input is valid
  input.classList.add("input-valid");
  input.classList.remove("input-invalid");
  if (errorEl) errorEl.textContent = "";
  return true;
}

function validateForm() {
  let isAllValid = true;
  for (let i = 0; i < VALIDATION_RULES.length; i++) {
    const isFieldValid = validateSingleField(VALIDATION_RULES[i]);
    if (!isFieldValid) {
      isAllValid = false;
    }
  }
  return isAllValid;
}

// === 5. EVENT LISTENERS ===
function setupEvents() {
  const form = document.getElementById("complaintForm");
  const descInput = document.getElementById("issueDescription");
  const charCounter = document.getElementById("charCounter");

  if (form) {
    // Live character counter & Ctrl+Enter shortcut
    if (descInput && charCounter) {
      descInput.addEventListener("input", function () {
        const len = descInput.value.trim().length;
        charCounter.textContent = len + " / 250 chars";
        if (len >= 15) {
          charCounter.classList.add("valid-count");
        } else {
          charCounter.classList.remove("valid-count");
        }
      });

      descInput.addEventListener("keydown", function (e) {
        if (e.ctrlKey && e.key === "Enter") {
          form.requestSubmit();
        }
      });
    }

    // Validate each field when user clicks away (blur)
    for (let i = 0; i < VALIDATION_RULES.length; i++) {
      const rule = VALIDATION_RULES[i];
      const input = document.getElementById(rule.id);
      if (input) {
        input.addEventListener("blur", function () {
          validateSingleField(rule);
        });
        input.addEventListener("focus", function () {
          input.classList.remove("input-invalid");
        });
      }
    }

    form.addEventListener("submit", handleFormSubmit);
    form.addEventListener("reset", function () {
      setTimeout(resetFormUI, 0);
    });
  }

  // Filter buttons
  const filterButtons = document.querySelectorAll(".filter-btn");
  for (let i = 0; i < filterButtons.length; i++) {
    filterButtons[i].addEventListener("click", function () {
      currentFilter = this.dataset.filter;
      localStorage.setItem(STORAGE_KEYS.filter, currentFilter);
      updateFilterButtons();
      renderTickets();
    });
  }

  // Location & Network test buttons
  const detectBtn = document.getElementById("detectLocationBtn");
  if (detectBtn) {
    detectBtn.addEventListener("click", detectLocationAndWeather);
  }

  const checkNetBtn = document.getElementById("checkNetworkBtn");
  if (checkNetBtn) {
    checkNetBtn.addEventListener("click", testAjaxConnection);
  }
}

function resetFormUI() {
  for (let i = 0; i < VALIDATION_RULES.length; i++) {
    const rule = VALIDATION_RULES[i];
    const input = document.getElementById(rule.id);
    const err = document.getElementById(rule.errId);

    if (input) input.classList.remove("input-valid", "input-invalid");
    if (err) err.textContent = "";
  }

  const charCounter = document.getElementById("charCounter");
  if (charCounter) {
    charCounter.textContent = "0 / 250 chars";
    charCounter.classList.remove("valid-count");
  }
}

// === 6. TICKET MANAGEMENT ===
function handleFormSubmit(event) {
  event.preventDefault();
  if (!validateForm()) return;

  const randomNum = Math.floor(1000 + Math.random() * 9000);
  const newTicket = {
    id: "SDG6-" + randomNum,
    name: document.getElementById("citizenName").value.trim(),
    phone: document.getElementById("citizenPhone").value.trim(),
    email: document.getElementById("citizenEmail").value.trim(),
    category: document.getElementById("issueCategory").value,
    severity: document.getElementById("issueSeverity").value,
    address: document.getElementById("issueAddress").value.trim(),
    description: document.getElementById("issueDescription").value.trim(),
    date: new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }),
    status: "Pending",
    resolutionNote: ""
  };

  // Add new ticket to the top of the list and save
  complaints.unshift(newTicket);
  saveData();
  setCookie(STORAGE_KEYS.cookieName, newTicket.name, 7);
  checkReturningUser();

  // Update session submission count
  const currentSessionCount = Number(sessionStorage.getItem(STORAGE_KEYS.session) || 0);
  const nextCount = currentSessionCount + 1;
  sessionStorage.setItem(STORAGE_KEYS.session, String(nextCount));

  const sessionStats = document.getElementById("sessionStats");
  if (sessionStats) {
    sessionStats.textContent = "Session Reports: " + nextCount;
  }

  renderTickets();
  updateStats();
  alert("Complaint Submitted Successfully!\nTicket ID: " + newTicket.id);
  resetFormUI();
  document.getElementById("complaintForm").reset();
}

function updateStats() {
  const total = complaints.length;
  let resolved = 0;

  for (let i = 0; i < complaints.length; i++) {
    if (complaints[i].status === "Resolved") {
      resolved++;
    }
  }
  const pending = total - resolved;

  if (document.getElementById("statTotal")) document.getElementById("statTotal").textContent = total;
  if (document.getElementById("statPending")) document.getElementById("statPending").textContent = pending;
  if (document.getElementById("statResolved")) document.getElementById("statResolved").textContent = resolved;
}

function updateFilterButtons() {
  const buttons = document.querySelectorAll(".filter-btn");
  for (let i = 0; i < buttons.length; i++) {
    if (buttons[i].dataset.filter === currentFilter) {
      buttons[i].classList.add("active");
    } else {
      buttons[i].classList.remove("active");
    }
  }
}

function renderTickets() {
  const container = document.getElementById("ticketsContainer");
  const badge = document.getElementById("ticketCountBadge");
  if (!container || !badge) return;

  const visible = complaints.filter(function (ticket) {
    return currentFilter === "All" || ticket.status === currentFilter;
  });
  badge.textContent = visible.length + " Showing (" + complaints.length + " Total)";
  container.innerHTML = "";

  if (visible.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const title = document.createElement("p");
    const strong = document.createElement("strong");
    const filterName = currentFilter === "All" ? "" : currentFilter.toLowerCase() + " ";
    strong.textContent = "No " + filterName + "complaint tickets found.";
    title.appendChild(strong);
    const message = document.createElement("p");
    message.textContent = "Submit a water leak, contamination, or drainage report using the form.";
    empty.appendChild(title);
    empty.appendChild(message);
    container.appendChild(empty);
    return;
  }

  for (let i = 0; i < visible.length; i++) {
    const ticket = visible[i];
    const isResolved = ticket.status === "Resolved";
    const card = document.createElement("article");
    card.className = isResolved ? "ticket-card resolved" : "ticket-card";

    const top = document.createElement("div");
    top.className = "ticket-top";
    const id = document.createElement("span");
    id.className = "ticket-id";
    id.textContent = "#" + ticket.id + " • Severity: " + ticket.severity;
    const status = document.createElement("span");
    status.className = "status-badge " + (isResolved ? "status-resolved" : "status-pending");
    status.textContent = ticket.status;
    top.appendChild(id);
    top.appendChild(status);
    card.appendChild(top);

    const title = document.createElement("h3");
    title.className = "ticket-title";
    title.textContent = ticket.category;
    card.appendChild(title);

    const locationLine = document.createElement("p");
    locationLine.className = "ticket-meta";
    const locationLabel = document.createElement("strong");
    locationLabel.textContent = "Location:";
    locationLine.appendChild(locationLabel);
    locationLine.appendChild(document.createTextNode(" " + ticket.address));
    card.appendChild(locationLine);

    const description = document.createElement("p");
    description.className = "ticket-desc";
    description.textContent = ticket.description;
    card.appendChild(description);

    if (ticket.resolutionNote) {
      const note = document.createElement("p");
      note.className = "resolution-note";
      const noteLabel = document.createElement("strong");
      noteLabel.textContent = "Resolution Remark:";
      note.appendChild(noteLabel);
      note.appendChild(document.createTextNode(" " + ticket.resolutionNote));
      card.appendChild(note);
    }

    const footer = document.createElement("div");
    footer.className = "ticket-footer";
    const reporter = document.createElement("span");
    reporter.appendChild(document.createTextNode("Reported by "));
    const reporterName = document.createElement("strong");
    reporterName.textContent = ticket.name;
    reporter.appendChild(reporterName);
    reporter.appendChild(document.createTextNode(" • " + ticket.date));
    footer.appendChild(reporter);

    const actions = document.createElement("div");
    actions.className = "ticket-actions";
    if (!isResolved) {
      const resolveButton = document.createElement("button");
      resolveButton.type = "button";
      resolveButton.className = "btn-resolve";
      resolveButton.textContent = "Mark as Resolved";
      resolveButton.addEventListener("click", function () {
        markResolved(ticket.id);
      });
      actions.appendChild(resolveButton);
    }
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "btn-delete";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", function () {
      deleteTicket(ticket.id);
    });
    actions.appendChild(deleteButton);
    footer.appendChild(actions);
    card.appendChild(footer);
    container.appendChild(card);
  }
}
function markResolved(ticketId) {
for (let i = 0; i < complaints.length; i++) {
if (complaints[i].id === ticketId) {
const remark = prompt("Enter a short resolution note (optional):", "Pipeline inspected and repaired.");
if (remark === null) return;
complaints[i].status = "Resolved";
complaints[i].resolutionNote = remark.trim() || "Marked as resolved.";
saveData();
renderTickets();
updateStats();
break;
}
}
}
function deleteTicket(ticketId) {
if (!confirm("Are you sure you want to delete complaint #" + ticketId + "?")) return;
const updatedList = [];
for (let i = 0; i < complaints.length; i++) {
if (complaints[i].id !== ticketId) {
updatedList.push(complaints[i]);
}
}
complaints = updatedList;
saveData();
renderTickets();
updateStats();
}
// === 7. BROWSER INFO, LOCATION & WEATHER ===
function displayBOM() {
const box = document.getElementById("bomDetails");
const labels = ["Browser Online Status", "Platform / OS", "Screen Resolution", "Page Protocol"];
const values = [
  navigator.onLine ? "Online (Connected)" : "Offline",
  navigator.platform || "Web Browser",
  screen.width + " x " + screen.height + " px",
  location.protocol.replace(":", "").toUpperCase()
];
box.innerHTML = "";
for (let i = 0; i < labels.length; i++) {
  const item = document.createElement("div");
  item.className = "bom-box";
  const label = document.createElement("span");
  label.className = "weather-label";
  label.textContent = labels[i];
  const value = document.createElement("strong");
  value.textContent = values[i];
  item.appendChild(label);
  item.appendChild(value);
  box.appendChild(item);
}
}
async function detectLocationAndWeather() {
const status = document.getElementById("locationStatus");
if (!status) return;
if (!navigator.geolocation) {
status.textContent = "Geolocation is not supported. Please enter the address manually.";
return;
}
status.textContent = "Requesting location permission...";
navigator.geolocation.getCurrentPosition(
async function (pos) {
const lat = pos.coords.latitude.toFixed(4);
const lon = pos.coords.longitude.toFixed(4);
status.textContent = "GPS acquired. Finding address and weather...";
try {
// Convert the GPS coordinates into a readable address.
const geoUrl = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
  encodeURIComponent(lat) + "&lon=" + encodeURIComponent(lon);
const geoRes = await fetch(geoUrl, { headers: { Accept: "application/json" } });
if (!geoRes.ok) throw new Error("Address lookup failed (HTTP " + geoRes.status + ")");
const geoData = await geoRes.json();
const area = geoData.address || {};
const cityName = area.suburb || area.city || area.town || area.village || "Detected Area";
const cityEl = document.getElementById("detectedCity");
if (cityEl) cityEl.textContent = cityName;
const addrInput = document.getElementById("issueAddress");
let addressFilled = false;
if (addrInput && addrInput.value.trim() === "") {
const fullAddress = geoData.display_name || (lat + ", " + lon);
addrInput.value = fullAddress.slice(0, 140);
validateSingleField(VALIDATION_RULES[4]); // Index 4 is issueAddress
addressFilled = true;
}

const rainEl = document.getElementById("rainfallValue");
const tempEl = document.getElementById("tempValue");
const riskEl = document.getElementById("riskLevel");
if (!rainEl || !tempEl || !riskEl) {
status.textContent = addressFilled
? "Location detected and incident address filled in."
: "Location detected successfully.";
return;
}

// Get current rainfall and temperature for the detected coordinates.
const weatherUrl = "https://api.open-meteo.com/v1/forecast?latitude=" +
encodeURIComponent(lat) + "&longitude=" + encodeURIComponent(lon) +
"&current=temperature_2m,precipitation,rain";
const weatherRes = await fetch(weatherUrl);
if (!weatherRes.ok) throw new Error("Weather lookup failed (HTTP " + weatherRes.status + ")");
const weatherData = await weatherRes.json();
const current = weatherData.current || {};
let rainMm = current.rain;
if (rainMm === undefined || rainMm === null) rainMm = current.precipitation;
if (rainMm === undefined || rainMm === null) rainMm = 0;
const tempC = current.temperature_2m;
rainEl.textContent = rainMm + " mm";
tempEl.textContent = tempC === undefined || tempC === null ? "-- °C" : tempC + " °C";
if (rainMm > 5) {
riskEl.textContent = "High (Heavy Current Rain)";
riskEl.style.color = "#dc2626";
} else if (rainMm > 0) {
riskEl.textContent = "Moderate (Current Rain)";
riskEl.style.color = "#d97706";
} else {
riskEl.textContent = "Low (No Current Rain)";
riskEl.style.color = "#16a34a";
}
status.textContent = "Location and local weather updated.";
} catch (err) {
console.error("Location/weather request failed:", err);
status.textContent = "Could not fetch address or weather. Enter address manually.";
setLocationFallback();
}
},
function (error) {
console.warn("Geolocation error:", error.message);
status.textContent = "Location permission denied. Please enter the address manually.";
setLocationFallback();
},
{ enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
);
}

function setLocationFallback() {
const city = document.getElementById("detectedCity");
const rain = document.getElementById("rainfallValue");
const temp = document.getElementById("tempValue");
const risk = document.getElementById("riskLevel");
if (city) city.textContent = "Manual Entry";
if (rain) rain.textContent = "N/A";
if (temp) temp.textContent = "N/A";
if (risk) risk.textContent = "N/A";
}

async function testAjaxConnection() {
const start = Date.now();
try {
const res = await fetch(
"https://api.open-meteo.com/v1/forecast?latitude=19&longitude=73&current=temperature_2m"
);
if (!res.ok) throw new Error("Weather API returned HTTP " + res.status);
const data = await res.json();
const timeTaken = Date.now() - start;
alert("Connection successful!\nTimezone: " + (data.timezone || "N/A") + "\nStatus: " + res.status + "\nTime: " + timeTaken + " ms");
} catch (err) {
console.error("Weather API test failed:", err);
alert("Network error: " + err.message);
}
}