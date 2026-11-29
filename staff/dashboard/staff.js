// ============================================================
// STAFF DASHBOARD - Complete JavaScript
// ============================================================

const API = "https://connectapi.voddic.com.ng/api/v1";
const token = localStorage.getItem("access_token");
const user = JSON.parse(localStorage.getItem("user") || "{}");
const hotel = JSON.parse(localStorage.getItem("hotel") || "{}");
const staff = JSON.parse(localStorage.getItem("staff") || "{}");

console.log("=== STAFF DASHBOARD DEBUG ===");
console.log("Token exists:", !!token);
console.log("User:", user);

if (!token) {
    console.log("No token found, redirecting to login");
    window.location.href = "/auth/login.html";
}

// ============================================================
// Helper Functions
// ============================================================

function getHeaders() {
    const token = localStorage.getItem("access_token");
    if (!token) {
        console.error("No token available");
        window.location.href = "/auth/login.html";
        return {};
    }
    return {
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json"
    };
}

async function fetchWithAuth(url, options = {}) {
    const headers = getHeaders();
    if (!headers.Authorization) {
        window.location.href = "/auth/login.html";
        return null;
    }
    
    const response = await fetch(url, {
        ...options,
        headers: headers
    });
    
    if (response.status === 401) {
        console.log("Session expired, redirecting to login");
        localStorage.clear();
        window.location.href = "/auth/login.html";
        return null;
    }
    
    return response;
}

function showToast(msg, type) {
    var d = document.createElement("div");
    d.className = "toast " + (type || "info");
    d.textContent = msg;
    document.getElementById("toastContainer").appendChild(d);
    setTimeout(function() { d.remove(); }, 3000);
}

// ============================================================
// PWA Installation
// ============================================================

let deferredPrompt;

window.addEventListener('beforeinstallprompt', function(e) {
    e.preventDefault();
    deferredPrompt = e;
    console.log('📱 PWA installation available');
    
    // Show install banner
    const banner = document.getElementById('pwaInstallBanner');
    if (banner) {
        banner.style.display = 'flex';
        banner.classList.add('show');
    }
    
    // Show install link in sidebar
    const pwaNav = document.getElementById('pwaInstallNav');
    if (pwaNav) {
        pwaNav.style.display = 'flex';
    }
});

// Check if running as PWA
if (window.matchMedia('(display-mode: standalone)').matches) {
    console.log('📱 Running as PWA');
    const banner = document.getElementById('pwaInstallBanner');
    if (banner) {
        banner.style.display = 'none';
    }
    const pwaNav = document.getElementById('pwaInstallNav');
    if (pwaNav) {
        pwaNav.style.display = 'none';
    }
}

// Install button handler
document.addEventListener('DOMContentLoaded', function() {
    const installBtn = document.getElementById('installPwaBtn');
    if (installBtn) {
        installBtn.addEventListener('click', async function() {
            if (deferredPrompt) {
                deferredPrompt.prompt();
                const result = await deferredPrompt.userChoice;
                console.log('User choice:', result.outcome);
                deferredPrompt = null;
                const banner = document.getElementById('pwaInstallBanner');
                if (banner) {
                    banner.style.display = 'none';
                }
                const pwaNav = document.getElementById('pwaInstallNav');
                if (pwaNav) {
                    pwaNav.style.display = 'none';
                }
            }
        });
    }
});

window.installPWA = async function() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        const result = await deferredPrompt.userChoice;
        console.log('User choice:', result.outcome);
        deferredPrompt = null;
        const banner = document.getElementById('pwaInstallBanner');
        if (banner) {
            banner.style.display = 'none';
        }
        const pwaNav = document.getElementById('pwaInstallNav');
        if (pwaNav) {
            pwaNav.style.display = 'none';
        }
        return result.outcome === 'accepted';
    }
    return false;
};

// ============================================================
// Sidebar Toggle
// ============================================================

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    
    if (!sidebar) return;
    
    const isOpen = sidebar.classList.contains('open');
    if (isOpen) {
        sidebar.classList.remove('open');
        if (overlay) overlay.classList.remove('active');
        document.body.style.overflow = '';
    } else {
        sidebar.classList.add('open');
        if (overlay) overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

// ============================================================
// Variables
// ============================================================

var rooms = [];
var guestData = {};
var boundDevices = {};
var deviceCheckInterval = null;
var deactivatedRooms = {};
var sessionCheckoutTimes = {};
var timerInterval = null;
var expiredRooms = {};

// ============================================================
// DOM Ready
// ============================================================

document.addEventListener("DOMContentLoaded", function() {
    const token = localStorage.getItem("access_token");
    if (!token) {
        window.location.href = "/auth/login.html";
        return;
    }
    
    // Set user info
    document.getElementById("userName").textContent = user.full_name || user.email || "Staff";
    document.getElementById("userAvatar").textContent = (user.first_name || "S")[0].toUpperCase();
    document.getElementById("userRole").textContent = staff.position || staff.department || "Staff";
    document.getElementById("sidebarHotel").textContent = hotel.name || "Hotel";
    document.getElementById("sidebarDept").textContent = staff.department || "Staff";
    
    // Show/hide PWA install link in sidebar
    const isPWA = window.matchMedia('(display-mode: standalone)').matches;
    const pwaNav = document.getElementById('pwaInstallNav');
    if (pwaNav) {
        if (!isPWA && !localStorage.getItem('pwa_skipped')) {
            pwaNav.style.display = 'flex';
        } else {
            pwaNav.style.display = 'none';
        }
    }
    
    // Initialize
    initTabs();
    loadRooms();
    loadEmergencies();
    
    // Intervals
    setInterval(loadEmergencies, 30000);
    timerInterval = setInterval(updateAllTimers, 1000);
    deviceCheckInterval = setInterval(checkDeviceStatus, 5000);
    setInterval(checkExpiredSessions, 10000);
});

// ============================================================
// Tabs
// ============================================================

function initTabs() {
    document.querySelectorAll(".tab-btn[data-tab]").forEach(function(b) {
        b.addEventListener("click", function() { 
            switchTab(this.getAttribute("data-tab")); 
        });
    });
        document.querySelectorAll(".nav-item[data-tab]").forEach(function(item) {
        item.addEventListener("click", function(e) {
            var href = this.getAttribute("href") || "#";
            if (href && href !== "#") return;  // real link → allow browser navigation
            e.preventDefault();
            switchTab(this.getAttribute("data-tab")); 
        });
    });
}

function switchTab(tab) {
    document.querySelectorAll(".tab-btn").forEach(function(b) { b.classList.remove("active"); });
    document.querySelectorAll(".nav-item").forEach(function(n) { n.classList.remove("active"); });
    document.querySelectorAll(".tab-panel").forEach(function(p) { p.classList.remove("active"); });
    
    var btn = document.querySelector('.tab-btn[data-tab="' + tab + '"]');
    if (btn) btn.classList.add("active");
    
    var nav = document.querySelector('.nav-item[data-tab="' + tab + '"]');
    if (nav) nav.classList.add("active");
    
    var panel = document.getElementById("panel-" + tab);
    if (panel) panel.classList.add("active");
}

// ============================================================
// Rooms
// ============================================================

async function loadRooms() {
    console.log("Loading rooms...");
    try {
        const response = await fetchWithAuth(API + "/rooms/");
        if (!response) return;
        
        if (response.ok) {
            var d = await response.json();
            rooms = Array.isArray(d) ? d : (d.results || []);
            console.log("Rooms loaded:", rooms.length);
            await loadSessionDataForActiveRooms();
            populateRoomSelect();
            renderActiveRooms();
        } else {
            console.error("Failed to load rooms:", await response.text());
        }
    } catch (e) {
        console.error("Error loading rooms:", e);
    }
}

async function loadSessionDataForActiveRooms() {
    var activeRooms = rooms.filter(function(r) { return r.status === "ACTIVE_STAY"; });
    console.log("Loading session data for", activeRooms.length, "active rooms");

    for (var i = 0; i < activeRooms.length; i++) {
        var room = activeRooms[i];
        try {
            var response = await fetchWithAuth(API + "/sessions/status/" + room.room_number + "/");
            if (!response) continue;
            
            if (response.ok) {
                var data = await response.json();
                if (data.active && data.session) {
                    if (data.session.checkout_time) {
                        var checkoutDate = new Date(data.session.checkout_time);
                        if (!isNaN(checkoutDate.getTime())) {
                            sessionCheckoutTimes[room.id] = checkoutDate;
                            console.log("Room", room.room_number, "checkout time (Local):", checkoutDate.toLocaleString());
                        }
                    }
                    if (data.session.guest_name) {
                        guestData[room.id] = data.session.guest_name.split(',').map(function(s) { return s.trim(); });
                    }
                    boundDevices[room.id] = data.devices_bound || 0;
                    delete expiredRooms[room.id];
                } else if (!data.active && data.code === 'SESSION_EXPIRED') {
                    console.log("Room", room.room_number, "session is expired on server");
                    delete sessionCheckoutTimes[room.id];
                    delete guestData[room.id];
                    delete boundDevices[room.id];
                    delete deactivatedRooms[room.id];
                    expiredRooms[room.id] = true;
                    setTimeout(loadRooms, 1000);
                }
            }
        } catch (e) {
            console.error("Error loading session for room", room.room_number, ":", e);
        }
    }
}

function populateRoomSelect() {
    var sel = document.getElementById("roomSelect");
    if (!sel) return;
    
    var available = rooms.filter(function(r) { return r.status === "AVAILABLE" || r.status === "CLEANING"; });
    console.log("Available rooms:", available.length);
    
    if (available.length === 0) {
        sel.innerHTML = '<option value="">No rooms available</option>';
        return;
    }
    
    sel.innerHTML = '<option value="">Select room...</option>' + 
        available.map(function(r) {
            return '<option value="' + r.id + '">Room ' + r.room_number + ' (' + (r.room_type || "Standard") + ')</option>';
        }).join("");
}

function updateGuestFields() {
    var roomId = document.getElementById("roomSelect").value;
    var container = document.getElementById("guestFields");
    if (!roomId) { container.innerHTML = ''; return; }
    var room = rooms.find(function(r) { return r.id === roomId; });
    var capacity = room ? 2 : 1;
    var html = '<div style="margin-bottom:10px;"><label style="color:var(--text-dim);font-size:10px;text-transform:uppercase;">Guest Details (' + capacity + ' guest' + (capacity > 1 ? 's' : '') + ') <span style="color:var(--danger);">*Required</span></label></div>';
    for (var i = 1; i <= capacity; i++) {
        var required = i === 1 ? ' (Required)' : ' (Optional)';
        html += '<div class="guest-field"><input type="text" id="guestName' + i + '" placeholder="Guest ' + i + ' name or phone' + required + '" class="guest-input" ' + (i === 1 ? 'required' : '') + '></div>';
    }
    container.innerHTML = html;
}

// ============================================================
// Device Status
// ============================================================

async function checkDeviceStatus() {
    var activeRooms = rooms.filter(function(r) { return r.status === "ACTIVE_STAY"; });
    for (var i = 0; i < activeRooms.length; i++) {
        var room = activeRooms[i];
        try {
            var response = await fetchWithAuth(API + "/sessions/status/" + room.room_number + "/");
            if (!response) continue;
            
            if (response.ok) {
                var data = await response.json();
                if (data.active && data.session) {
                    var devicesBound = data.devices_bound || 0;
                    var roomId = room.id;
                    boundDevices[roomId] = devicesBound;

                    if (data.session.checkout_time) {
                        var checkoutDate = new Date(data.session.checkout_time);
                        if (!isNaN(checkoutDate.getTime())) {
                            sessionCheckoutTimes[roomId] = checkoutDate;
                        }
                    }

                    var roomElement = document.getElementById('room-' + roomId);
                    if (roomElement) {
                        var deviceContainer = roomElement.querySelector('.device-icons');
                        var deviceInfo = roomElement.querySelector('.device-info');

                        if (deviceContainer) {
                            var capacity = data.session.max_devices || 2;
                            var icons = '';
                            for (var j = 0; j < capacity; j++) {
                                var bound = j < devicesBound;
                                icons += '<div class="device-icon ' + (bound ? 'device-bound' : 'device-unbound') + '">&#128241;</div>';
                            }
                            deviceContainer.innerHTML = icons;
                        }

                        if (deviceInfo) {
                            deviceInfo.textContent = devicesBound + ' of ' + (data.session.max_devices || 2) + ' devices bound';
                        }
                    }
                } else if (!data.active && data.code === 'SESSION_EXPIRED') {
                    console.log("Device check: Room", room.room_number, "session expired");
                    var roomId = room.id;
                    delete sessionCheckoutTimes[roomId];
                    delete guestData[roomId];
                    delete boundDevices[roomId];
                    delete deactivatedRooms[roomId];
                    expiredRooms[roomId] = true;
                    setTimeout(loadRooms, 2000);
                }
            }
        } catch (e) {
            console.error("Error checking device status:", e);
        }
    }
}

// ============================================================
// Render Active Rooms
// ============================================================

function renderActiveRooms() {
    var grid = document.getElementById("activeRoomsGrid");
    if (!grid) return;
    
    var activeRooms = rooms.filter(function(r) { 
        return r.status === "ACTIVE_STAY" && !expiredRooms[r.id];
    });

    if (!activeRooms.length) {
        grid.innerHTML = '<p style="color:var(--text-dim);text-align:center;grid-column:1/-1;padding:40px;">No active rooms.</p>';
        return;
    }

    grid.innerHTML = activeRooms.map(function(r) {
        var capacity = 2;
        var deviceIcons = '';
        var boundCount = boundDevices[r.id] || 0;
        for (var i = 0; i < capacity; i++) {
            var bound = i < boundCount;
            deviceIcons += '<div class="device-icon ' + (bound ? 'device-bound' : 'device-unbound') + '">&#128241;</div>';
        }

        var guests = guestData[r.id] || [];
        var guestDisplay = guests.length ? guests.map(function(g, i) {
            return '<div style="font-size:.65rem;color:var(--text-dim);margin-top:2px;">&#128100; Guest ' + (i + 1) + ': ' + g + '</div>';
        }).join('') : '';
        var isDeactivated = deactivatedRooms[r.id] || false;

        return '<div class="room-card active" id="room-' + r.id + '">' +
            '<div class="room-header"><div class="room-number">Room ' + r.room_number + '</div><span class="room-type">' + (r.room_type || "Standard") + '</span></div>' +
            '<div class="room-details"><div><div class="rd-label">Floor</div><div class="rd-value">' + (r.floor || "—") + '</div></div>' +
            '<div><div class="rd-label">Price</div><div class="rd-value">₦' + (r.price || 0) + '</div></div>' +
            '<div><div class="rd-label">Capacity</div><div class="rd-value">' + capacity + ' guests</div></div>' +
            '<div><div class="rd-label">Status</div><div class="rd-value" style="color:' + (isDeactivated ? 'var(--warning)' : 'var(--success)') + ';">' + (isDeactivated ? 'Deactivated' : 'Active') + '</div></div></div>' +
            guestDisplay +
            '<div style="display:flex;gap:8px;align-items:center;margin:8px 0;"><div style="flex:1;text-align:center;font-size:.6rem;color:var(--text-dim);">Time Remaining</div><div style="flex:1;" class="countdown" id="timer-' + r.id + '">--:--:--</div></div>' +
            '<div class="device-icons">' + deviceIcons + '</div>' +
            '<div class="device-info">' + boundCount + ' of ' + capacity + ' devices bound</div>' +
            '<div class="room-actions">' +
            '<button class="btn btn-sm ' + (isDeactivated ? 'btn-success' : 'btn-danger') + '" onclick="toggleRoomActivation(\'' + r.id + '\',\'' + r.room_number + '\')">' + (isDeactivated ? '&#9654; Activate' : '&#10071; Deactivate') + '</button>' +
            '<button class="btn btn-sm btn-outline" onclick="resetRoom(\'' + r.id + '\',\'' + r.room_number + '\')">&#128472; Reset</button>' +
            '</div></div>';
    }).join('');
}

// ============================================================
// Timers
// ============================================================

function updateAllTimers() {
    var activeRooms = rooms.filter(function(r) { 
        return r.status === "ACTIVE_STAY" && !expiredRooms[r.id];
    });
    var now = new Date();

    activeRooms.forEach(function(r) {
        var timerEl = document.getElementById("timer-" + r.id);
        if (!timerEl) return;

        var checkoutTime = sessionCheckoutTimes[r.id];
        if (!checkoutTime) {
            timerEl.textContent = "--:--:--";
            timerEl.className = "countdown";
            return;
        }

        var diff = checkoutTime - now;
        var graceEnd = new Date(checkoutTime.getTime() + 10 * 60 * 1000);

        if (now > graceEnd) {
            timerEl.textContent = "EXPIRED";
            timerEl.className = "countdown danger";
            if (!expiredRooms[r.id]) {
                console.log("Timer: Room", r.room_number, "has expired, triggering cleanup");
                expiredRooms[r.id] = true;
                cleanupExpiredRoom(r.id, r.room_number);
            }
            return;
        }

        if (now > checkoutTime) {
            var graceMinutes = Math.ceil((graceEnd - now) / 60000);
            timerEl.textContent = "GRACE: " + graceMinutes + "m";
            timerEl.className = "countdown danger";
            return;
        }

        if (diff > 0) {
            var hours = Math.floor(diff / 3600000);
            var minutes = Math.floor((diff % 3600000) / 60000);
            var seconds = Math.floor((diff % 60000) / 1000);

            var display = "";
            if (hours > 0) {
                display += String(hours).padStart(2, '0') + ":";
            }
            display += String(minutes).padStart(2, '0') + ":" + String(seconds).padStart(2, '0');

            timerEl.textContent = display;

            if (diff < 3600000) {
                timerEl.className = "countdown warning";
            } else {
                timerEl.className = "countdown";
            }
        }
    });
}

// ============================================================
// Room Actions
// ============================================================

async function cleanupExpiredRoom(roomId, roomNumber) {
    console.log("Cleaning up expired room:", roomNumber);
    try {
        var response = await fetchWithAuth(API + "/sessions/status/" + roomNumber + "/");
        if (!response) return;
        
        if (response.ok) {
            var data = await response.json();
            if (!data.active && data.code === 'SESSION_EXPIRED') {
                console.log("Room", roomNumber, "cleaned up and archived");
                delete sessionCheckoutTimes[roomId];
                delete guestData[roomId];
                delete boundDevices[roomId];
                delete deactivatedRooms[roomId];
                delete expiredRooms[roomId];
                setTimeout(loadRooms, 1000);
            }
        }
    } catch (e) {
        console.error("Error cleaning up expired room:", e);
    }
}

async function checkExpiredSessions() {
    var activeRooms = rooms.filter(function(r) { 
        return r.status === "ACTIVE_STAY" && !expiredRooms[r.id];
    });
    var now = new Date();

    for (var i = 0; i < activeRooms.length; i++) {
        var room = activeRooms[i];
        var checkoutTime = sessionCheckoutTimes[room.id];
        if (checkoutTime) {
            var graceEnd = new Date(checkoutTime.getTime() + 10 * 60 * 1000);
            if (now > graceEnd) {
                console.log("Found expired session for room:", room.room_number);
                expiredRooms[room.id] = true;
                await cleanupExpiredRoom(room.id, room.room_number);
            }
        }
    }
}

async function toggleRoomActivation(roomId, roomNumber) {
    var room = rooms.find(function(r) { return r.id === roomId; });
    if (!room) { showToast("Room not found", "error"); return; }

    var isDeactivated = deactivatedRooms[roomId] || false;

    if (isDeactivated) {
        await reactivateRoom(roomId, roomNumber);
    } else {
        await deactivateRoom(roomId, roomNumber);
    }
}

async function deactivateRoom(roomId, roomNumber) {
    if (!confirm("Deactivate this room? Devices will be disconnected.")) return;

    try {
        var response = await fetchWithAuth(API + "/sessions/deactivate/" + roomNumber + "/", { method: "POST" });
        if (!response) return;
        
        if (response.ok) {
            var d = await response.json();
            showToast(d.message || "Room deactivated", "info");
            deactivatedRooms[roomId] = true;
            boundDevices[roomId] = 0;
            loadRooms();
        } else {
            var err = await response.json();
            showToast(err.error || "Failed", "error");
        }
    } catch (e) {
        showToast("Network error", "error");
    }
}

async function reactivateRoom(roomId, roomNumber) {
    try {
        var response = await fetchWithAuth(API + "/sessions/reactivate/" + roomNumber + "/", { method: "POST" });
        if (!response) return;
        
        if (response.ok) {
            var d = await response.json();
            showToast(d.message || "Room reactivated", "success");
            delete deactivatedRooms[roomId];
            loadRooms();
        } else {
            var err = await response.json();
            if (err.error && err.error.includes("expired")) {
                showToast("Session expired. Please create a new session.", "error");
                await resetRoom(roomId, roomNumber);
            } else {
                showToast(err.error || "Failed", "error");
            }
        }
    } catch (e) {
        showToast("Network error", "error");
    }
}

async function resetRoom(roomId, roomNumber) {
    if (!confirm("RESET this room?")) return;

    try {
        var response = await fetchWithAuth(API + "/sessions/reset/" + roomNumber + "/", { method: "POST" });
        if (!response) return;
        
        if (response.ok) {
            delete sessionCheckoutTimes[roomId];
            delete guestData[roomId];
            delete boundDevices[roomId];
            delete deactivatedRooms[roomId];
            delete expiredRooms[roomId];
            showToast("Room reset successfully", "info");
            loadRooms();
        } else {
            var err = await response.json();
            showToast(err.error || "Failed", "error");
        }
    } catch (e) {
        showToast("Network error", "error");
    }
}

async function activateRoom() {
    console.log("Activating room...");
    var roomId = document.getElementById("roomSelect").value;
    var date = document.getElementById("checkoutDate").value;
    var time = document.getElementById("checkoutTime").value || "12:00";
    if (!roomId || !date) { showToast("Select room and checkout date", "error"); return; }

    var guests = [];
    var guestFields = document.querySelectorAll("#guestFields input");
    var hasAtLeastOne = false;
    guestFields.forEach(function(inp, i) {
        var val = inp.value.trim();
        if (val) {
            guests.push(val);
            hasAtLeastOne = true;
        }
    });

    if (!hasAtLeastOne || guests.length === 0) {
        showToast("Please enter at least the first guest name", "error");
        return;
    }

    guestData[roomId] = guests;

    var checkoutDateTime = new Date(date + "T" + time + ":00");
    console.log("Checkout time set to (Local):", checkoutDateTime.toLocaleString());
    console.log("Checkout time sent to server (UTC):", checkoutDateTime.toISOString());

    sessionCheckoutTimes[roomId] = checkoutDateTime;
    var guestIdentifier = guests.join(", ");

    try {
        var body = {
            room_id: roomId,
            checkout_time: checkoutDateTime.toISOString(),
            guest_identifier: guestIdentifier,
            guest_names: guests,
            guest_phone: guests[0] || "",
            max_devices: guests.length || 1
        };
        console.log("Activate room payload:", body);
        
        var response = await fetchWithAuth(API + "/sessions/create/", {
            method: "POST",
            body: JSON.stringify(body)
        });
        if (!response) return;
        
        console.log("Activate response status:", response.status);

        if (response.ok) {
            var d = await response.json();
            console.log("Activate response:", d);
            showToast("Room activated! Guest session created.", "success");
            guestFields.forEach(function(inp) { inp.value = ""; });
            delete deactivatedRooms[roomId];
            delete expiredRooms[roomId];
            setTimeout(loadRooms, 500);
        } else {
            var d = await response.json();
            console.error("Activate error response:", d);
            showToast(d.error || "Failed", "error");
        }
    } catch (e) {
        console.error("Activate error:", e);
        showToast("Network error", "error");
    }
}

// ============================================================
// Emergencies
// ============================================================

async function loadEmergencies() {
    try {
        var response = await fetchWithAuth(API + "/emergency/");
        if (!response) return;
        
        if (response.ok) {
            var d = await response.json();
            var list = Array.isArray(d) ? d : (d.results || []);
            var active = list.filter(function(e) { return e.status === "ACTIVE"; });
            var badge = document.getElementById("emergBadge");
            var banner = document.getElementById("emergBanner");
            if (active.length > 0) {
                badge.style.display = "inline-block";
                badge.textContent = active.length;
                banner.classList.add("active");
            } else {
                badge.style.display = "none";
                banner.classList.remove("active");
            }
            document.getElementById("emergenciesList").innerHTML = active.length ?
                active.map(function(e) { return '<div style="background:var(--card);border-left:3px solid var(--danger);padding:14px;margin-bottom:8px;border-radius:8px;"><strong style="color:var(--danger);">&#128680; Room ' + e.room_number + '</strong></div>'; }).join("") :
                '<p style="color:var(--text-dim);text-align:center;padding:40px;">No active emergencies</p>';
        }
    } catch (e) {
        console.error("Load emergencies error:", e);
    }
}

// ============================================================
// Logout
// ============================================================

function logout() {
    localStorage.clear();
    window.location.href = "/auth/login.html";
}

// ============================================================
// Export Functions for Global Access
// ============================================================

window.toggleSidebar = toggleSidebar;
window.showToast = showToast;
window.logout = logout;
window.switchTab = switchTab;
window.loadRooms = loadRooms;
window.activateRoom = activateRoom;
window.updateGuestFields = updateGuestFields;
window.toggleRoomActivation = toggleRoomActivation;
window.resetRoom = resetRoom;
window.fetchWithAuth = fetchWithAuth;
window.getHeaders = getHeaders;

console.log("✅ Staff.js loaded successfully");




// staff/sw.js - Add this message handler

self.addEventListener('message', function(event) {
    console.log('Message received in SW:', event.data);
    
    if (event.data && event.data.type === 'check_install') {
        // Check if we have an install prompt available
        // We can't store the prompt in SW, but we can notify the client
        event.ports[0].postMessage({
            type: 'install_check_response',
            available: false // SW can't hold the prompt
        });
    }
});

// ============================================================
// Staff Push Notifications
// ============================================================
async function enableStaffPush() {
    const API = 'https://connectapi.voddic.com.ng/api/v1';
    const log = (n, msg) => console.log('[enableStaffPush] step ' + n + ': ' + msg);
    let step = 0;

    try {
        // ---- step 1: capability ----
        step = 1;
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
            alert('Push not supported on this browser');
            return;
        }
        log(step, 'capability OK');

        // ---- step 2: permission ----
        step = 2;
        let perm = Notification.permission;
        if (perm !== 'granted') perm = await Notification.requestPermission();
        if (perm !== 'granted') {
            alert('Please allow notifications in browser settings');
            return;
        }
        log(step, 'permission = granted');

        // ---- step 3: register SW (with scope) ----
        step = 3;
        let reg;
        try {
            reg = await navigator.serviceWorker.register('/staff/sw.js', { scope: '/staff/' });
            log(step, 'registered scope=/staff/');
        } catch (e) {
            if (e.name === 'InvalidStateError') {
                console.warn('[enableStaffPush] invalid SW state — unregistering all + retry');
                const regs = await navigator.serviceWorker.getRegistrations();
                await Promise.all(regs.map(r => r.unregister()));
                reg = await navigator.serviceWorker.register('/staff/sw.js', { scope: '/staff/' });
                log(step, 're-registered after cleanup');
            } else {
                throw e;
            }
        }

        // ---- step 4: wait for activation (THE FIX) ----
        step = 4;
        await navigator.serviceWorker.ready;
        log(step, 'serviceWorker.ready resolved');

        // ---- step 5: VAPID key ----
        step = 5;
        const pkRes = await fetch(API + '/push/vapid-public-key/');
        if (!pkRes.ok) throw new Error('vapid-public-key HTTP ' + pkRes.status);
        const { public_key } = await pkRes.json();
        const appServerKey = Uint8Array.from(
            atob(public_key.replace(/-/g, '+').replace(/_/g, '/')),
            c => c.charCodeAt(0)
        );
        log(step, 'VAPID fetched');

        // ---- step 6: existing subscription check ----
        step = 6;
        let sub = await reg.pushManager.getSubscription();
        if (sub) {
            const existingKey = sub.options && sub.options.applicationServerKey
                ? new Uint8Array(sub.options.applicationServerKey)
                : null;
            const sameKey = existingKey && existingKey.length === appServerKey.length &&
                existingKey.every((v, i) => v === appServerKey[i]);
            if (!sameKey) {
                log(step, 'existing sub uses different VAPID key — unsubscribing');
                await sub.unsubscribe();
                sub = null;
            } else {
                log(step, 'reusing existing subscription');
            }
        }
        if (!sub) {
            sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appServerKey });
            log(step, 'new subscription created');
        }

        const authKey = btoa(String.fromCharCode(...new Uint8Array(sub.getKey('auth'))));
        const p256dhKey = btoa(String.fromCharCode(...new Uint8Array(sub.getKey('p256dh'))));

        // ---- step 7: refresh token if near expiry ----
        step = 7;
        let token = localStorage.getItem('access_token');
        try {
            const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
            const now = Math.floor(Date.now() / 1000);
            if (p.exp - now < 120) {
                const rt = localStorage.getItem('refresh_token');
                if (rt) {
                    const r = await fetch(API + '/auth/token/refresh/', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ refresh: rt })
                    });
                    if (r.ok) {
                        const j = await r.json();
                        if (j.access) { token = j.access; localStorage.setItem('access_token', j.access); log(step, 'token refreshed'); }
                    } else { log(step, 'token refresh HTTP ' + r.status + ' — proceeding with old'); }
                }
            } else { log(step, 'token still valid, exp in ' + (p.exp - now) + 's'); }
        } catch (e) { console.warn('[enableStaffPush] token decode failed', e); }

        // ---- step 8: POST to backend ----
        step = 8;
        const res = await fetch(API + '/staff/push/subscribe/', {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer ' + token,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                endpoint: sub.endpoint,
                auth_key: authKey,
                p256dh_key: p256dhKey
            })
        });

        if (res.ok) {
            log(step, 'POST subscribe OK');
            alert('✅ Push notifications enabled!');
            const btn = document.getElementById('enableNotifBtn');
            if (btn) { btn.textContent = '🔔 Notifications Enabled'; btn.style.color = '#34d399'; btn.disabled = true; }
        } else {
            const body = await res.text();
            log(step, 'POST subscribe FAILED HTTP ' + res.status);
            alert('Backend rejected subscription (HTTP ' + res.status + '): ' + body.slice(0, 150));
        }
    } catch (e) {
        alert('Error at step ' + step + ': ' + e.message);
        console.error('[enableStaffPush] FAILED at step ' + step, e);
    }
}


// ================= CALL RING POLLER (Design C) =================
// Global incoming-call ring UI. Runs on every staff page that loads staff.js.
(function initCallRingPoller() {
    if (window.__callRingInit) return;
    window.__callRingInit = true;

    const POLL_MS = 3000;
    const RING_TIMEOUT_S = 90;

    let currentCall = null;         // {call_id, caller_name, caller_room, department}
    let modal = null;               // DOM reference
    let pollTimer = null;
    let ringStart = null;
    let countdownTimer = null;
    let answering = false;

    // ---- API helper (uses global fetchWithAuth) ----
    async function ringFetch(url, opts) {
        if (typeof fetchWithAuth !== 'function') {
            console.warn('[call-ring] fetchWithAuth not available');
            return null;
        }
        try { return await fetchWithAuth(url, opts); }
        catch (e) { console.warn('[call-ring] fetch error:', e); return null; }
    }

    // ---- Build modal DOM once ----
    function buildModal() {
        if (modal) return modal;
        const div = document.createElement('div');
        div.id = 'callRingModal';
        div.style.cssText = `
            position:fixed;inset:0;background:rgba(6,6,20,.92);backdrop-filter:blur(20px);
            z-index:99999;display:none;flex-direction:column;align-items:center;justify-content:center;
            font-family:'Plus Jakarta Sans',sans-serif;color:#eaeaf0;padding:24px;text-align:center;
        `;
        div.innerHTML = `
            <div style="font-size:2.8rem;margin-bottom:8px;animation:pulse 1s infinite;">📞</div>
            <div style="font-size:.75rem;letter-spacing:.15em;text-transform:uppercase;color:#8a8aa8;margin-bottom:6px;">Incoming Call</div>
            <div id="ringCallerRoom" style="font-size:2rem;font-weight:800;color:#e4af3e;margin-bottom:4px;">Room 101</div>
            <div id="ringCallerName" style="font-size:.9rem;color:#c0c0d8;margin-bottom:2px;">Guest</div>
            <div id="ringDept" style="font-size:.75rem;color:#8a8aa8;margin-bottom:20px;">Reception</div>

            <div style="width:60%;max-width:280px;height:4px;background:rgba(255,255,255,.1);border-radius:2px;overflow:hidden;margin-bottom:24px;">
                <div id="ringProgress" style="height:100%;background:#e4af3e;width:100%;transition:width .5s linear;"></div>
            </div>

            <div style="display:flex;gap:32px;">
                <button id="ringDeclineBtn" style="
                    width:72px;height:72px;border-radius:50%;background:#444;border:none;color:#fff;
                    font-size:1.8rem;cursor:pointer;display:flex;align-items:center;justify-content:center;
                ">❌</button>
                <button id="ringAnswerBtn" style="
                    width:72px;height:72px;border-radius:50%;background:#2fa06a;border:none;color:#fff;
                    font-size:1.8rem;cursor:pointer;display:flex;align-items:center;justify-content:center;
                    box-shadow:0 0 24px rgba(47,160,106,.5);animation:pulse 1.2s infinite;
                ">✅</button>
            </div>

            <div style="margin-top:28px;font-size:.7rem;color:#55556e;">Tap ✅ to answer · Tap ❌ to dismiss</div>

            <style>
                @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.8;transform:scale(1.05)} }
            </style>
        `;
        document.body.appendChild(div);

        div.querySelector('#ringAnswerBtn').addEventListener('click', onAnswer);
        div.querySelector('#ringDeclineBtn').addEventListener('click', onDecline);

        modal = div;
        return div;
    }

    // ---- Show modal for a ringing call ----
    function showRing(call) {
        buildModal();
        const m = modal;
        m.querySelector('#ringCallerRoom').textContent = call.caller_room ? 'Room ' + call.caller_room : 'Guest';
        m.querySelector('#ringCallerName').textContent = call.caller_name || 'Guest';
        m.querySelector('#ringDept').textContent = (call.department || 'Reception') + ' is calling';
        m.style.display = 'flex';
        m.querySelector('#ringAnswerBtn').disabled = false;
        m.querySelector('#ringDeclineBtn').disabled = false;
        m.querySelector('#ringAnswerBtn').style.opacity = '1';
        m.querySelector('#ringDeclineBtn').style.opacity = '1';

        ringStart = Date.now();
        startCountdown();
    }

    function hideRing() {
        if (modal) modal.style.display = 'none';
        ringStart = null;
        if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
        currentCall = null;
        answering = false;
    }

    function startCountdown() {
        if (countdownTimer) clearInterval(countdownTimer);
        const bar = modal.querySelector('#ringProgress');
        countdownTimer = setInterval(() => {
            if (!ringStart) { clearInterval(countdownTimer); return; }
            const elapsed = (Date.now() - ringStart) / 1000;
            const remaining = Math.max(0, RING_TIMEOUT_S - elapsed);
            bar.style.width = (remaining / RING_TIMEOUT_S * 100) + '%';
            if (remaining <= 0) {
                clearInterval(countdownTimer);
                countdownTimer = null;
                hideRing();
                showCallToast('📵 Call missed — no one answered', 'error');
            }
        }, 500);
    }

    // ---- Button handlers ----
    async function onAnswer() {
        if (!currentCall || answering) return;
        answering = true;
        const btn = modal.querySelector('#ringAnswerBtn');
        const dbtn = modal.querySelector('#ringDeclineBtn');
        btn.disabled = true;
        dbtn.disabled = true;
        btn.textContent = '…';

        const res = await ringFetch(API + '/calls/answer/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ call_id: currentCall.call_id, action: 'answer' })
        });

        if (!res) { answering = false; btn.disabled = false; dbtn.disabled = false; btn.textContent = '✅'; return; }

        if (res.status === 200) {
            // Success — go to interface
            const callId = currentCall.call_id;
            hideRing();
            window.location.href = '/staff/dashboard/call-interface.html?call_id=' + encodeURIComponent(callId)
                + '&room=' + encodeURIComponent(currentCall.caller_room || '')
                + '&dept=' + encodeURIComponent(currentCall.department || '')
                + '&caller=' + encodeURIComponent(currentCall.caller_name || 'Guest');
            return;
        }

        // 409 or other error — someone else answered
        let msg = 'Call no longer available';
        try { const j = await res.json(); msg = j.error || msg; } catch(e) {}
        hideRing();
        showCallToast('📵 ' + msg, 'error');
    }

    async function onDecline() {
        if (!currentCall) return;
        const callId = currentCall.call_id;
        hideRing();
        await ringFetch(API + '/calls/answer/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ call_id: callId, action: 'decline' })
        }).catch(() => {});
    }

    // ---- Toast ----
    function showCallToast(msg, kind) {
        const c = document.getElementById('callRingToastContainer');
        let container = c;
        if (!container) {
            container = document.createElement('div');
            container.id = 'callRingToastContainer';
            container.style.cssText = 'position:fixed;top:16px;right:16px;z-index:100000;display:flex;flex-direction:column;gap:6px;';
            document.body.appendChild(container);
        }
        const t = document.createElement('div');
        const color = kind === 'error' ? '#e54545' : kind === 'success' ? '#34d399' : '#60a5fa';
        t.style.cssText = `padding:10px 16px;border-radius:6px;font-size:.78rem;font-weight:600;color:#f0f0f8;background:#1e1e38;border-left:3px solid ${color};max-width:280px;`;
        t.textContent = msg;
        container.appendChild(t);
        setTimeout(() => { t.remove(); }, 5000);
    }

    // ---- Poller ----
    async function poll() {
        const res = await ringFetch(API + '/calls/status/');
        if (!res || res.status !== 200) { pollTimer = setTimeout(poll, POLL_MS); return; }
        let data = null;
        try { data = await res.json(); } catch(e) { pollTimer = setTimeout(poll, POLL_MS); return; }

        const status = data.status || 'idle';
        const call = data.call;

        if (status === 'ringing' && call) {
            // New ring if ID differs from current
            if (!currentCall || currentCall.call_id !== call.id) {
                currentCall = {
                    call_id: call.id,
                    caller_name: call.caller_name,
                    caller_room: call.caller_room,
                    department: call.department
                };
                showRing(currentCall);
            }
        } else if (status === 'connected' && call) {
            // If we were ringing and it's now connected (someone else answered)
            if (currentCall && currentCall.call_id === call.id && !answering) {
                hideRing();
                showCallToast('☎️ Call taken by another staff', 'info');
            }
        } else if (status === 'idle' || status === 'missed' || status === 'ended') {
            if (currentCall) {
                hideRing();
                if (status === 'missed') showCallToast('📵 Call missed — no one answered', 'error');
            }
        }

        pollTimer = setTimeout(poll, POLL_MS);
    }

    // Kick off
    if (typeof API === 'undefined') {
        console.warn('[call-ring] API not defined — retrying in 1s');
        setTimeout(() => { if (typeof API !== 'undefined') poll(); }, 1000);
    } else {
        poll();
    }

    // Cleanup on navigation
    window.addEventListener('beforeunload', () => {
        if (pollTimer) clearTimeout(pollTimer);
        if (countdownTimer) clearInterval(countdownTimer);
    });
})();
// =============== END CALL RING POLLER ===============
