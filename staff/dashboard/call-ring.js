// ============================================================
// Call Ring Poller — self-contained
// Loaded on every staff page so the ring modal appears
// no matter which page the staff is currently on.
// ============================================================
(function initCallRingPoller() {
    if (window.__callRingInit) return;
    window.__callRingInit = true;

    const API = 'https://connectapi.voddic.com.ng/api/v1';
    const POLL_MS = 3000;
    const RING_TIMEOUT_S = 90;

    let currentCall = null;
    let modal = null;
    let pollTimer = null;
    let ringStart = null;
    let countdownTimer = null;
    let answering = false;

    // ---- JWT refresh helper ----
    function _jwtExp(t){ try { return JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).exp || 0; } catch(e){ return 0; } }
    async function _freshToken(){
        let tok = localStorage.getItem('access_token');
        if (!tok) return null;
        const now = Math.floor(Date.now()/1000);
        if (_jwtExp(tok) - now > 120) return tok;
        const rt = localStorage.getItem('refresh_token');
        if (!rt) return tok;
        try {
            const r = await fetch(API + '/auth/token/refresh/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh: rt })
            });
            if (r.ok) {
                const j = await r.json();
                if (j.access) { localStorage.setItem('access_token', j.access); return j.access; }
            }
        } catch(e) {}
        return tok;
    }

    async function apiFetch(path, opts={}){
        const tok = await _freshToken();
        if (!tok) return null;
        opts.headers = Object.assign({}, opts.headers || {}, { 'Authorization': 'Bearer ' + tok });
        try { return await fetch(API + path, opts); }
        catch(e) { console.warn('[call-ring] fetch error:', e); return null; }
    }

    // ---- Modal DOM ----
    function buildModal(){
        if (modal) return modal;
        const div = document.createElement('div');
        div.id = 'callRingModal';
        div.style.cssText = `
            position:fixed;inset:0;background:rgba(6,6,20,.92);backdrop-filter:blur(20px);
            z-index:99999;display:none;flex-direction:column;align-items:center;justify-content:center;
            font-family:'Plus Jakarta Sans',sans-serif;color:#eaeaf0;padding:24px;text-align:center;
        `;
        div.innerHTML = `
            <div style="font-size:2.8rem;margin-bottom:8px;">📞</div>
            <div style="font-size:.75rem;letter-spacing:.15em;text-transform:uppercase;color:#8a8aa8;margin-bottom:6px;">Incoming Call</div>
            <div id="ringCallerRoom" style="font-size:2rem;font-weight:800;color:#e4af3e;margin-bottom:4px;">Room ?</div>
            <div id="ringCallerName" style="font-size:.9rem;color:#c0c0d8;margin-bottom:2px;">Guest</div>
            <div id="ringDept" style="font-size:.75rem;color:#8a8aa8;margin-bottom:20px;">Reception</div>
            <div style="width:60%;max-width:280px;height:4px;background:rgba(255,255,255,.1);border-radius:2px;overflow:hidden;margin-bottom:24px;">
                <div id="ringProgress" style="height:100%;background:#e4af3e;width:100%;transition:width .5s linear;"></div>
            </div>
            <div style="display:flex;gap:32px;">
                <button id="ringDeclineBtn" style="width:72px;height:72px;border-radius:50%;background:#444;border:none;color:#fff;font-size:1.8rem;cursor:pointer;">❌</button>
                <button id="ringAnswerBtn" style="width:72px;height:72px;border-radius:50%;background:#2fa06a;border:none;color:#fff;font-size:1.8rem;cursor:pointer;box-shadow:0 0 24px rgba(47,160,106,.5);">✅</button>
            </div>
            <div style="margin-top:28px;font-size:.7rem;color:#55556e;">Tap ✅ to answer · Tap ❌ to dismiss</div>
        `;
        document.body.appendChild(div);
        div.querySelector('#ringAnswerBtn').addEventListener('click', onAnswer);
        div.querySelector('#ringDeclineBtn').addEventListener('click', onDecline);
        modal = div;
        return div;
    }

    function showRing(call){
        buildModal();
        modal.querySelector('#ringCallerRoom').textContent = call.caller_room ? 'Room ' + call.caller_room : 'Guest';
        modal.querySelector('#ringCallerName').textContent = call.caller_name || 'Guest';
        modal.querySelector('#ringDept').textContent = (call.department || 'Reception') + ' is calling';
        modal.style.display = 'flex';
        const a = modal.querySelector('#ringAnswerBtn'), d = modal.querySelector('#ringDeclineBtn');
        a.disabled = false; d.disabled = false; a.style.opacity = '1'; d.style.opacity = '1'; a.textContent = '✅';
        ringStart = Date.now();
        startCountdown();
    }

    function hideRing(){
        if (modal) modal.style.display = 'none';
        ringStart = null;
        if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
        currentCall = null;
        answering = false;
    }

    function startCountdown(){
        if (countdownTimer) clearInterval(countdownTimer);
        const bar = modal.querySelector('#ringProgress');
        countdownTimer = setInterval(function(){
            if (!ringStart) { clearInterval(countdownTimer); return; }
            const elapsed = (Date.now() - ringStart) / 1000;
            const remaining = Math.max(0, RING_TIMEOUT_S - elapsed);
            bar.style.width = (remaining / RING_TIMEOUT_S * 100) + '%';
            if (remaining <= 0) {
                clearInterval(countdownTimer); countdownTimer = null;
                hideRing();
                toast('📵 Call missed', 'error');
            }
        }, 500);
    }

    async function onAnswer(){
        if (!currentCall || answering) return;
        answering = true;
        const a = modal.querySelector('#ringAnswerBtn'), d = modal.querySelector('#ringDeclineBtn');
        a.disabled = true; d.disabled = true; a.textContent = '…';
        const res = await apiFetch('/calls/answer/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ call_id: currentCall.call_id, action: 'answer' })
        });
        if (!res) { answering = false; a.disabled = false; d.disabled = false; a.textContent = '✅'; return; }
        if (res.status === 200) {
            const callId = currentCall.call_id;
            const room = currentCall.caller_room || '';
            const dept = currentCall.department || '';
            const caller = currentCall.caller_name || 'Guest';
            hideRing();
            window.location.href = '/staff/dashboard/call-interface.html?call_id=' + encodeURIComponent(callId)
                + '&room=' + encodeURIComponent(room)
                + '&dept=' + encodeURIComponent(dept)
                + '&caller=' + encodeURIComponent(caller);
            return;
        }
        let msg = 'Call no longer available';
        try { const j = await res.json(); msg = j.error || msg; } catch(e){}
        hideRing();
        toast('📵 ' + msg, 'error');
    }

    async function onDecline(){
        if (!currentCall) return;
        const callId = currentCall.call_id;
        hideRing();
        apiFetch('/calls/answer/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ call_id: callId, action: 'decline' })
        }).catch(function(){});
    }

    function toast(msg, kind){
        let c = document.getElementById('callRingToastContainer');
        if (!c) {
            c = document.createElement('div');
            c.id = 'callRingToastContainer';
            c.style.cssText = 'position:fixed;top:16px;right:16px;z-index:100000;display:flex;flex-direction:column;gap:6px;';
            document.body.appendChild(c);
        }
        const t = document.createElement('div');
        const color = kind === 'error' ? '#e54545' : '#34d399';
        t.style.cssText = 'padding:10px 16px;border-radius:6px;font-size:.78rem;font-weight:600;color:#f0f0f8;background:#1e1e38;border-left:3px solid ' + color + ';max-width:280px;';
        t.textContent = msg;
        c.appendChild(t);
        setTimeout(function(){ t.remove(); }, 5000);
    }

    async function poll(){
        const res = await apiFetch('/calls/status/');
        if (!res || res.status !== 200) { pollTimer = setTimeout(poll, POLL_MS); return; }
        let data = null;
        try { data = await res.json(); } catch(e) { pollTimer = setTimeout(poll, POLL_MS); return; }

        const status = data.status || 'idle';
        const call = data.call;

        if (status === 'ringing' && call) {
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
            if (currentCall && currentCall.call_id === call.id && !answering) {
                hideRing();
                toast('☎️ Call taken by another staff', 'info');
            }
        } else if (status === 'idle' || status === 'missed' || status === 'ended') {
            if (currentCall) {
                hideRing();
                if (status === 'missed') toast('📵 Call missed', 'error');
            }
        }

        pollTimer = setTimeout(poll, POLL_MS);
    }

    // Kick off after DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', poll);
    } else {
        poll();
    }

    window.addEventListener('beforeunload', function(){
        if (pollTimer) clearTimeout(pollTimer);
        if (countdownTimer) clearInterval(countdownTimer);
    });
})();
