window.rec_preparedFiles = {};
window.rec_uploadedUrls = {};
window.rec_bgUploadPromise = null;
window.rec_quizList = [];
window.rec_quizAttempts = 0;
window.rec_ytPlayer = null;
window.rec_ytTimer = null;
window.rec_ytFallback = null;
window.allJobApplications = [];

window.rec_ensureYouTubeAPI = function() {
    if (window.YT && window.YT.Player) {
        if (!window.rec_ytPlayer) window.rec_initYTPlayer();
        return;
    }
    if (!document.getElementById('yt_api_script')) {
        const tag = document.createElement('script');
        tag.id = 'yt_api_script';
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
    }
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function() {
        if (typeof prevReady === 'function') prevReady();
        window.rec_initYTPlayer();
    };
};

window.rec_initYTPlayer = function() {
    const el = document.getElementById('rec_ytplayer');
    if (!el || window.rec_ytPlayer) return;
    window.rec_ytPlayer = new YT.Player('rec_ytplayer', {
        videoId: 'b9M5_ZH3rHY',
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, rel: 0, modestbranding: 1, fs: 0, playsinline: 1 },
        events: {
            onStateChange: function(ev) {
                const ov = document.getElementById('rec_playOverlay');
                const ic = document.getElementById('rec_playIcon');
                if (!ov || !ic) return;
                if (ev.data === YT.PlayerState.PLAYING) {
                    ov.style.background = 'rgba(0,0,0,0)';
                    ic.style.opacity = '0';
                } else if (ev.data === YT.PlayerState.PAUSED || ev.data === YT.PlayerState.UNSTARTED) {
                    ov.style.background = 'rgba(0,0,0,0.45)';
                    ic.style.opacity = '0.95';
                    ic.className = 'bi bi-play-circle-fill text-white';
                } else if (ev.data === YT.PlayerState.ENDED) {
                    window.rec_unlockQuizBtn();
                    ov.style.background = 'rgba(0,0,0,0.45)';
                    ic.style.opacity = '0.95';
                    ic.className = 'bi bi-arrow-counterclockwise text-success';
                }
            }
        }
    });
};

window.openRecruitmentView = async function(nfcTag = '') {
    window.switchView('view-recruit');
    window.rec_bindFileCompression();
    const tagEl = document.getElementById('rec_hiddenTagId');
    if (tagEl) tagEl.value = nfcTag || '';

    const sel = document.getElementById('rec_posDrop');
    if (sel && sel.options.length <= 1) {
        try {
            const setRes = await window.callAPI({ action: 'getSettingsData' });
            const posList = (setRes.positions && setRes.positions.length)
                ? setRes.positions
                : ['พนักงานขับรถ เทรลเลอร์', 'พนักงานขับรถ 10 ล้อพ่วง', 'พนักงานขับรถ 12 ล้อพ่วง', 'พนักงานขับรถ 10 ล้อ', 'พนักงานขับรถ 6 ล้อ', 'พนักงานขับรถ 4 ล้อ', 'พนักงานขับ รถโฟร์คลิฟ', 'เด็กรถ', 'ผู้ช่วยช่าง', 'เจ้าหน้าที่ประสานงาน', 'เจ้าหน้าที่ธุรการขนส่ง', 'เจ้าหน้าที่บัญชี', 'เจ้าหน้าที่การเงิน', 'เจ้าหน้าที่บุคคล', 'เจ้าหน้าที่ความปลอดภัย', 'เจ้าหน้าที่ IT'];
            sel.innerHTML = '<option value="">-- เลือกตำแหน่ง --</option>' + posList.map(p => `<option value="${p}">${p}</option>`).join('');
        } catch (e) {}
    }
    window.scrollTo(0, 0);
};

window.rec_backToLogin = function() {
    try { if (window.rec_ytPlayer && window.rec_ytPlayer.pauseVideo) window.rec_ytPlayer.pauseVideo(); } catch (e) {}
    window.switchView('view-login');
};

window.rec_bindFileCompression = function() {
    document.querySelectorAll('.rec-file-input').forEach(inp => {
        if (inp.dataset.bound === '1') return;
        inp.dataset.bound = '1';
        inp.addEventListener('change', async () => {
            const key = inp.dataset.doc;
            const msg = inp.parentElement.querySelector('.rec-file-msg');
            delete window.rec_uploadedUrls[key];
            if (!inp.files || !inp.files[0]) {
                delete window.rec_preparedFiles[key];
                if (msg) msg.innerText = '';
                return;
            }
            if (msg) msg.innerHTML = '<span class="text-warning">กำลังบีบอัดไฟล์รูป...</span>';
            const compressed = await window.compressImage(inp.files[0], 1280, 0.75);
            window.rec_preparedFiles[key] = compressed;
            const kb = Math.max(1, Math.round((compressed.size || 0) / 1024));
            if (msg) msg.innerHTML = `<span class="text-success"><i class="bi bi-check-circle-fill me-1"></i>พร้อมส่ง (${kb} KB)</span>`;
        });
    });
};

window.rec_calcAge = function() {
    const b = document.getElementById('rec_bDate')?.value;
    if (!b) return;
    const birth = new Date(b), now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) age--;
    document.getElementById('rec_ageVal').value = Math.max(0, age);
};

window.rec_validateThaiID = function(id) {
    const clean = String(id || '').replace(/\D/g, '');
    if (clean.length !== 13 || clean[0] === '0') return false;
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += parseInt(clean[i], 10) * (13 - i);
    return (11 - (sum % 11)) % 10 === parseInt(clean[12], 10);
};

window.rec_toggleNextBtn = function() {
    const ok = document.getElementById('rec_confirmConsent')?.checked;
    const btn = document.getElementById('rec_btnNextStep1');
    if (!btn) return;
    btn.disabled = !ok;
    btn.className = ok ? 'btn btn-success text-dark rounded-pill px-5 py-2 fw-bold shadow' : 'btn btn-secondary rounded-pill px-5 py-2 fw-bold';
};

window.rec_runBackgroundUploads = async function(idCard) {
    const keys = Object.keys(window.rec_preparedFiles).filter(k => !window.rec_uploadedUrls[k]);
    const badge = document.getElementById('rec_bgUploadBadge');
    const txt = document.getElementById('rec_bgUploadText');
    if (!keys.length) {
        if (badge) badge.classList.add('d-none');
        return;
    }
    if (badge) badge.classList.remove('d-none');
    let done = 0;
    if (txt) txt.innerText = `กำลังอัปโหลดเอกสารไว้ล่วงหน้า (0/${keys.length})...`;

    await Promise.all(keys.map(async (k) => {
        try {
            const res = await window.callAPI({
                action: 'uploadApplicantDoc',
                idCard,
                docKey: k,
                file: window.rec_preparedFiles[k]
            });
            if (res.success && res.url) window.rec_uploadedUrls[k] = res.url;
        } catch (e) {}
        done++;
        if (txt) txt.innerText = `กำลังอัปโหลดเอกสารไว้ล่วงหน้า (${done}/${keys.length})...`;
    }));

    if (badge) {
        badge.style.background = 'rgba(0,230,118,0.14)';
        badge.style.borderColor = 'rgba(0,230,118,0.4)';
        badge.style.color = '#6ee7b7';
        badge.innerHTML = `<i class="bi bi-check-circle-fill"></i> เตรียมเอกสารครบ ${keys.length} ไฟล์แล้ว (ส่งใบสมัครได้ทันทีหลังสอบเสร็จ)`;
    }
};

window.rec_toStep2 = async function() {
    const form = document.getElementById('recAppForm');
    const cleanId = String(document.getElementById('rec_appId')?.value || '').replace(/\D/g, '');
    document.getElementById('rec_appId').value = cleanId;

    if (!window.rec_validateThaiID(cleanId)) {
        return Swal.fire('เลขบัตรไม่ถูกต้อง', 'กรุณาตรวจสอบเลขบัตรประชาชน 13 หลักอีกครั้ง', 'error');
    }
    if (!form.checkValidity()) return form.reportValidity();

    Swal.fire({ title: 'กำลังตรวจสอบข้อมูล...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
        const pos = document.getElementById('rec_posDrop').value;
        const [chk, quizzes] = await Promise.all([
            window.callAPI({ action: 'checkApplicantIdCard', idCard: cleanId }),
            window.callAPI({ action: 'getRecruitmentQuizzes', position: pos })
        ]);
        Swal.close();
        if (chk.status === 'fail') return Swal.fire('สมัครซ้ำไม่ได้', chk.message, 'warning');

        window.rec_renderQuiz(quizzes || []);
        document.getElementById('rec_step1').classList.add('d-none');
        document.getElementById('rec_step2').classList.remove('d-none');
        document.getElementById('rec_si2').classList.replace('text-muted', 'text-success');
        document.querySelector('#rec_si2 .badge').className = 'badge rounded-pill bg-success text-dark px-2 py-1';

        window.rec_ensureYouTubeAPI();
        window.rec_startVideoTimer();
        window.rec_bgUploadPromise = window.rec_runBackgroundUploads(cleanId);
        window.scrollTo(0, 0);
    } catch (err) {
        Swal.close();
        Swal.fire('ผิดพลาด', err.message, 'error');
    }
};

window.rec_startVideoTimer = function() {
    const btn = document.getElementById('rec_btnQuiz');
    btn.disabled = true;
    btn.className = 'btn btn-secondary rounded-pill px-5 py-2 fw-bold';
    btn.innerHTML = 'กรุณาแตะเล่นวิดีโอให้จบ...';

    if (window.rec_ytTimer) clearInterval(window.rec_ytTimer);
    if (window.rec_ytFallback) clearTimeout(window.rec_ytFallback);
    window.rec_ytFallback = setTimeout(window.rec_unlockQuizBtn, 155000);

    window.rec_ytTimer = setInterval(() => {
        try {
            if (window.rec_ytPlayer && window.rec_ytPlayer.getPlayerState && window.rec_ytPlayer.getPlayerState() === YT.PlayerState.PLAYING) {
                const cur = window.rec_ytPlayer.getCurrentTime() || 0;
                const dur = window.rec_ytPlayer.getDuration() || 149;
                const left = Math.ceil(dur - cur);
                if (left <= 0 || cur >= dur - 1) window.rec_unlockQuizBtn();
                else btn.innerHTML = `กำลังอบรม... (เหลือ ${left} วินาที)`;
            }
        } catch (e) {}
    }, 1000);
};

window.rec_unlockQuizBtn = function() {
    if (window.rec_ytTimer) clearInterval(window.rec_ytTimer);
    if (window.rec_ytFallback) clearTimeout(window.rec_ytFallback);
    const btn = document.getElementById('rec_btnQuiz');
    if (btn) {
        btn.disabled = false;
        btn.className = 'btn btn-success text-dark rounded-pill px-5 py-2 fw-bold shadow';
        btn.innerHTML = 'เริ่มทำแบบทดสอบ <i class="bi bi-pencil-square ms-1"></i>';
    }
};

window.rec_toggleYTPlay = function() {
    try {
        if (window.rec_ytPlayer && window.rec_ytPlayer.getPlayerState) {
            window.rec_ytPlayer.getPlayerState() === YT.PlayerState.PLAYING
                ? window.rec_ytPlayer.pauseVideo()
                : window.rec_ytPlayer.playVideo();
        }
    } catch (e) {}
};

window.rec_toStep3 = function() {
    try { if (window.rec_ytPlayer && window.rec_ytPlayer.pauseVideo) window.rec_ytPlayer.pauseVideo(); } catch (e) {}
    document.getElementById('rec_step2').classList.add('d-none');
    document.getElementById('rec_step3').classList.remove('d-none');
    document.getElementById('rec_si3').classList.replace('text-muted', 'text-success');
    document.querySelector('#rec_si3 .badge').className = 'badge rounded-pill bg-success text-dark px-2 py-1';
    window.scrollTo(0, 0);
};

window.rec_renderQuiz = function(list) {
    window.rec_quizList = list || [];
    const cont = document.getElementById('rec_quizContainer');
    if (!window.rec_quizList.length) {
        cont.innerHTML = '<div class="alert alert-dark border-success text-success text-center">ตำแหน่งนี้ไม่มีแบบทดสอบเพิ่มเติม สามารถกดส่งใบสมัครได้เลยครับ</div>';
        return;
    }
    cont.innerHTML = window.rec_quizList.map((q, i) => `
        <div class="p-3 mb-3 rounded-3" style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.1);">
            <div class="fw-bold text-white mb-2 small">${i + 1}. ${q.question}</div>
            <div class="d-flex flex-column gap-2">
                ${q.options.map((opt, oi) => `
                    <div>
                        <input type="radio" class="btn-check" name="rec_q${i}" id="rec_q${i}_${oi}" value="${oi + 1}">
                        <label class="btn btn-outline-light text-start w-100 small py-2 px-3 rounded-3" for="rec_q${i}_${oi}">${opt}</label>
                    </div>`).join('')}
            </div>
        </div>`).join('');
};

window.rec_submitFinal = async function() {
    let score = 0, complete = true;
    const quizDetails = [];

    window.rec_quizList.forEach((q, i) => {
        const sel = document.querySelector(`input[name="rec_q${i}"]:checked`);
        if (!sel) {
            complete = false;
        } else {
            const chosenIdx = parseInt(sel.value, 10);
            const corrIdx = parseInt(q.correct, 10);
            const isCorrect = chosenIdx === corrIdx;
            if (isCorrect) score++;
            quizDetails.push({
                no: i + 1,
                question: q.question,
                selectedIdx: chosenIdx,
                selectedText: q.options[chosenIdx - 1] || '-',
                correctIdx: corrIdx,
                correctText: q.options[corrIdx - 1] || '-',
                isCorrect: isCorrect
            });
        }
    });

    if (window.rec_quizList.length > 0 && !complete) {
        return Swal.fire('ยังทำข้อสอบไม่ครบ', 'กรุณาเลือกคำตอบให้ครบทุกข้อก่อนกดส่งใบสมัคร', 'warning');
    }

    const totalQ = window.rec_quizList.length;
    const pct = totalQ > 0 ? (score / totalQ) * 100 : 100;
    window.rec_quizAttempts++;
    document.getElementById('rec_scoreValue').value = totalQ > 0
        ? `${score}/${totalQ} (${pct.toFixed(0)}%) [สอบครั้งที่ ${window.rec_quizAttempts}]`
        : 'ผ่านปฐมนิเทศ (100%)';

    if (totalQ > 0 && pct < 70 && window.rec_quizAttempts < 3) {
        await Swal.fire({
            icon: 'warning',
            title: 'คะแนนยังไม่ถึงเกณฑ์ 70%',
            html: `คุณทำได้ <b>${pct.toFixed(0)}%</b> (${score}/${totalQ} ข้อ)<br>เหลือโอกาสทำใหม่อีก <b>${3 - window.rec_quizAttempts}</b> ครั้ง`,
            confirmButtonText: 'ลองทำใหม่',
            confirmButtonColor: '#ffc107'
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
    }

    Swal.fire({ title: 'กำลังบันทึกใบสมัคร...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
        const cleanId = String(document.getElementById('rec_appId').value || '').replace(/\D/g, '');
        if (window.rec_bgUploadPromise) await window.rec_bgUploadPromise;
        await window.rec_runBackgroundUploads(cleanId);

        const fd = new FormData(document.getElementById('recAppForm'));
        const formObj = {};
        fd.forEach((v, k) => { if (!(v instanceof File)) formObj[k] = v; });

        const res = await window.callAPI({
            action: 'submitJobApplication',
            form: formObj,
            urls: window.rec_uploadedUrls,
            quizDetails: quizDetails
        });
        Swal.close();

        if (res.success) {
            document.getElementById('rec_stepper').classList.add('d-none');
            document.getElementById('rec_step3').classList.add('d-none');
            document.getElementById('rec_doneAppNo').innerText = res.appNo;
            document.getElementById('rec_successStep').classList.remove('d-none');
            window.scrollTo(0, 0);
        } else {
            Swal.fire('ไม่สามารถส่งใบสมัครได้', res.message, 'error');
        }
    } catch (err) {
        Swal.close();
        Swal.fire('ผิดพลาด', err.message, 'error');
    }
};

window.rec_resetForm = function() {
    document.getElementById('recAppForm')?.reset();
    document.querySelectorAll('.rec-file-msg').forEach(el => { el.innerText = ''; });
    window.rec_preparedFiles = {};
    window.rec_uploadedUrls = {};
    window.rec_quizAttempts = 0;
    document.getElementById('rec_stepper')?.classList.remove('d-none');
    document.getElementById('rec_step1')?.classList.remove('d-none');
    document.getElementById('rec_step2')?.classList.add('d-none');
    document.getElementById('rec_step3')?.classList.add('d-none');
    document.getElementById('rec_successStep')?.classList.add('d-none');
    window.rec_toggleNextBtn();
};

window.openRecruitStatusModal = function() {
    document.getElementById('rec_chkId').value = '';
    document.getElementById('rec_statusResult').classList.add('d-none');
    window.showModalSafe('recruitStatusModal');
};

window.rec_doCheckStatus = async function() {
    const id = String(document.getElementById('rec_chkId').value || '').replace(/\D/g, '');
    if (id.length !== 13) return Swal.fire('แจ้งเตือน', 'กรุณากรอกเลขบัตรประชาชน 13 หลัก', 'warning');
    const btn = document.getElementById('rec_btnCheckStatus');
    btn.disabled = true; btn.innerText = 'กำลังตรวจสอบ...';
    try {
        const res = await window.callAPI({ action: 'checkJobApplicationStatus', idCard: id });
        btn.disabled = false; btn.innerHTML = '<i class="bi bi-search me-1"></i>ค้นหาผลสมัครงาน';
        if (!res.found) return Swal.fire('ไม่พบข้อมูล', 'ไม่พบประวัติการสมัครงานของเลขบัตรประชาชนนี้', 'info');

        document.getElementById('rec_statusResult').classList.remove('d-none');
        document.getElementById('rec_rAppNo').innerText = res.appNo || '-';
        document.getElementById('rec_rName').innerText = res.name || '-';
        document.getElementById('rec_rPos').innerText = res.pos || '-';
        document.getElementById('rec_rStart').innerText = res.startWork || '-';
        document.getElementById('rec_rEmpId').innerText = (res.empId && res.empId !== '-') ? res.empId : 'รอฝ่ายบุคคลออกรหัส';

        const b = document.getElementById('rec_rBadge');
        if (res.status === 'Approved') { b.innerText = 'อนุมัติรับเข้าทำงาน'; b.className = 'badge bg-success text-dark rounded-pill px-3'; }
        else if (res.status === 'Rejected') { b.innerText = 'ไม่ผ่านการพิจารณา'; b.className = 'badge bg-danger rounded-pill px-3'; }
        else { b.innerText = 'รอฝ่ายบุคคลพิจารณา'; b.className = 'badge bg-warning text-dark rounded-pill px-3'; }
    } catch (err) {
        btn.disabled = false; btn.innerHTML = '<i class="bi bi-search me-1"></i>ค้นหาผลสมัครงาน';
        Swal.fire('ผิดพลาด', err.message, 'error');
    }
};

window.injectAdminRecruitmentTab = function() {
    const nav = document.querySelector('#view-admin .nav-tabs-custom');
    const adminRoot = document.getElementById('view-admin');
    if (!nav || !adminRoot || document.getElementById('btnTabRecruit')) return;

    const btn = document.createElement('button');
    btn.className = 'tab-btn position-relative';
    btn.id = 'btnTabRecruit';
    btn.onclick = () => window.switchAdminTab('recruit');
    btn.innerHTML = `<i class="bi bi-person-plus-fill me-1" style="color:#34d399;"></i>สมัครงาน <span id="badgeRecruitPending" class="badge bg-danger text-white rounded-pill ms-1 d-none" style="font-size:0.65rem;">0</span>`;
    nav.appendChild(btn);

    const sec = document.createElement('div');
    sec.id = 'section-admin-recruit';
    sec.className = 'd-none';
    sec.innerHTML = `
        <div class="row g-2 mb-3">
            <div class="col-md-4"><div class="stat-card" style="border-left:3px solid #ffc107;"><div class="small text-secondary">รอพิจารณา (Pending)</div><h3 class="fw-bold text-warning mb-0" id="statRecPending">0</h3></div></div>
            <div class="col-md-4"><div class="stat-card" style="border-left:3px solid #00E676;"><div class="small text-secondary">รับเข้าทำงานแล้ว (Approved)</div><h3 class="fw-bold text-success mb-0" id="statRecApproved">0</h3></div></div>
            <div class="col-md-4"><div class="stat-card" style="border-left:3px solid #38bdf8;"><div class="small text-secondary">ใบสมัครทั้งหมด</div><h3 class="fw-bold text-info mb-0" id="statRecTotal">0</h3></div></div>
        </div>
        <div class="d-flex flex-wrap gap-2 mb-2 p-2 rounded-3 border border-secondary border-opacity-25 bg-black bg-opacity-25 align-items-center">
            <input type="text" id="searchRecruitInput" class="form-control form-control-sm bg-dark text-white border-secondary rounded-pill" style="width:230px;" placeholder="ค้นหาชื่อ, เลขบัตร, ตำแหน่ง..." onkeyup="window.renderAdminRecruitTable()">
            <select id="filterRecruitStatus" class="form-select form-select-sm bg-dark text-light border-secondary rounded-pill w-auto" onchange="window.renderAdminRecruitTable()">
                <option value="all">ทุกสถานะ</option>
                <option value="Pending">รอพิจารณา (Pending)</option>
                <option value="Approved">อนุมัติแล้ว (Approved)</option>
                <option value="Rejected">ไม่ผ่าน (Rejected)</option>
            </select>
            <button type="button" class="btn btn-sm btn-success text-dark fw-bold rounded-pill px-3 ms-auto" onclick="window.printSafetyDoc8Report()">
                <i class="bi bi-file-earmark-medical-fill me-1"></i>เอกสารข้อ 8 (รายงานอบรมพนักงานใหม่)
            </button>
        </div>
        <div class="glass-container-table">
            <div class="table-responsive">
                <table class="table table-hover table-custom mb-0 align-middle">
                    <thead>
                        <tr>
                            <th class="ps-4">เลขที่ / วันที่สมัคร</th>
                            <th>ชื่อ-นามสกุล</th>
                            <th>ตำแหน่งที่สมัคร</th>
                            <th>เบอร์โทร</th>
                            <th>ผลสอบปฐมนิเทศ</th>
                            <th class="text-center">สถานะ</th>
                            <th class="text-end pe-4">จัดการ / ใบสมัคร PDF</th>
                        </tr>
                    </thead>
                    <tbody id="adminRecruitTableBody"></tbody>
                </table>
            </div>
        </div>`;
    adminRoot.appendChild(sec);

    const origSwitch = window.switchAdminTab;
    window.switchAdminTab = function(tab) {
        document.getElementById('btnTabRecruit')?.classList.remove('active');
        document.getElementById('section-admin-recruit')?.classList.add('d-none');
        if (tab === 'recruit') {
            ['btnTabEmp','btnTabLeave','btnTabAcc','btnTabWarn','btnTabPayroll','btnTabEval','btnTabContact','btnTabCert'].forEach(id => document.getElementById(id)?.classList.remove('active'));
            ['section-admin-emp','section-admin-leave','section-admin-acc','section-admin-warn','section-admin-payroll','section-admin-eval','section-admin-contact','section-admin-cert'].forEach(id => document.getElementById(id)?.classList.add('d-none'));
            document.getElementById('btnTabRecruit')?.classList.add('active');
            document.getElementById('section-admin-recruit')?.classList.remove('d-none');
            window.loadAdminRecruitData();
            return;
        }
        origSwitch(tab);
    };

    const origLoadAdmin = window.loadAdminData;
    window.loadAdminData = async function() {
        await origLoadAdmin();
        window.loadAdminRecruitData();
    };
};

window.loadAdminRecruitData = async function() {
    window.injectAdminRecruitmentTab();
    window.allJobApplications = await window.callAPI({ action: 'getAllJobApplications' });
    window.renderAdminRecruitTable();
};

window.renderAdminRecruitTable = function() {
    const list = window.allJobApplications || [];
    const pend = list.filter(x => x.status === 'Pending').length;
    const appr = list.filter(x => x.status === 'Approved').length;

    if (document.getElementById('statRecPending')) document.getElementById('statRecPending').innerText = pend;
    if (document.getElementById('statRecApproved')) document.getElementById('statRecApproved').innerText = appr;
    if (document.getElementById('statRecTotal')) document.getElementById('statRecTotal').innerText = list.length;

    const badge = document.getElementById('badgeRecruitPending');
    if (badge) { badge.innerText = pend; badge.classList.toggle('d-none', pend === 0); }

    const q = (document.getElementById('searchRecruitInput')?.value || '').toLowerCase();
    const st = document.getElementById('filterRecruitStatus')?.value || 'all';
    const tbody = document.getElementById('adminRecruitTableBody');
    if (!tbody) return;

    const filtered = list.filter(a => {
        if (st !== 'all' && a.status !== st) return false;
        return !q || [a.app_no, a.fullname, a.nickname, a.id_card, a.position, a.phone, a.emp_id].join(' ').toLowerCase().includes(q);
    });

    tbody.innerHTML = filtered.map(a => {
        const stBadge = a.status === 'Approved'
            ? `<span class="badge bg-success text-dark rounded-pill px-3">อนุมัติ (${a.emp_id || '-'})</span>`
            : (a.status === 'Rejected'
                ? '<span class="badge bg-danger rounded-pill px-3">ไม่ผ่าน</span>'
                : '<span class="badge bg-warning text-dark rounded-pill px-3">รอพิจารณา</span>');

        const approveBtns = a.status === 'Pending' && window.currentUser.role !== 'Viewer'
            ? `<button class="btn btn-sm btn-success text-dark fw-bold rounded-pill px-3 me-1" onclick="window.adminApproveApplicantDialog('${a.app_no}')"><i class="bi bi-check-lg me-1"></i>รับเข้างาน</button>
               <button class="btn btn-sm btn-outline-danger rounded-pill px-2 me-1" onclick="window.adminRejectApplicant('${a.app_no}')" title="ไม่ผ่าน"><i class="bi bi-x-lg"></i></button>`
            : '';

        return `<tr>
            <td class="ps-4"><span class="font-monospace text-info fw-bold">${a.app_no}</span><br><small class="text-muted">${window.formatDate(a.created_at)}</small></td>
            <td><b class="text-white">${a.prefix || ''}${a.fullname}</b> ${a.nickname ? `<small class="text-warning">(${a.nickname})</small>` : ''}<br><small class="text-muted font-monospace">${window.formatThaiIdMask(a.id_card)}</small></td>
            <td class="small text-light">${a.position || '-'}<br><small class="text-secondary">เรียก: ${a.salary_expect || '-'}</small></td>
            <td class="font-monospace small text-success">${a.phone || '-'}</td>
            <td class="small text-info">${a.quiz_score || '-'}</td>
            <td class="text-center">${stBadge}</td>
            <td class="text-end pe-4 text-nowrap">
                ${approveBtns}
                <button class="btn btn-sm btn-outline-warning rounded-pill px-3 me-1" onclick="window.printJobApplicationPDF('${a.app_no}')" title="พิมพ์ใบสมัครงาน + ผลสอบ PDF"><i class="bi bi-printer-fill me-1"></i>ใบสมัคร + ผลสอบ</button>
                <button class="btn btn-sm btn-dark border-secondary text-danger rounded-circle" onclick="window.adminDeleteApplicant('${a.app_no}')" title="ลบ"><i class="bi bi-trash"></i></button>
            </td>
        </tr>`;
    }).join('') || '<tr><td colspan="7" class="text-center py-5 text-muted">ไม่พบรายการผู้สมัครงาน</td></tr>';
};

window.adminApproveApplicantDialog = async function(appNo) {
    const app = (window.allJobApplications || []).find(x => x.app_no === appNo);
    if (!app) return;
    const nextRes = await window.callAPI({ action: 'getNextEmployeeId' });
    const suggestId = nextRes.empId || 'VKT69001';
    const defaultStart = app.start_work || new Date().toISOString().slice(0, 10);
    const defaultPass = String(app.phone || '').replace(/\D/g, '') || suggestId;

    const { isConfirmed, value } = await Swal.fire({
        title: 'อนุมัติรับเข้าเป็นพนักงาน',
        background: '#141414', color: '#fff',
        html: `<div class="text-start small">
            <div class="mb-2 text-warning fw-bold">${app.prefix || ''}${app.fullname} (${app.position || '-'})</div>
            <label class="text-muted mb-1">รหัสพนักงานใหม่ (Username) *</label>
            <input id="sw_empId" class="form-control form-control-sm mb-2 font-monospace text-success fw-bold" value="${suggestId}">
            <label class="text-muted mb-1">รหัสผ่านเริ่มต้น (เบอร์โทร) *</label>
            <input id="sw_pass" class="form-control form-control-sm mb-2 font-monospace" value="${defaultPass}">
            <label class="text-muted mb-1">วันที่เริ่มงานจริง *</label>
            <input type="date" id="sw_start" class="form-control form-control-sm mb-2" value="${defaultStart}">
            <div class="row g-2">
                <div class="col-6">
                    <label class="text-muted mb-1">กลุ่มงาน</label>
                    <select id="sw_grp" class="form-select form-select-sm">
                        <option value="พขร." ${String(app.position).includes('ขับรถ') ? 'selected' : ''}>พขร.</option>
                        <option value="เด็กรถ,โฟร์คลิฟ" ${String(app.position).includes('เด็กรถ') || String(app.position).includes('โฟร์คลิฟ') ? 'selected' : ''}>เด็กรถ,โฟร์คลิฟ</option>
                        <option value="ออฟฟิศ" ${!String(app.position).includes('ขับรถ') && !String(app.position).includes('เด็กรถ') ? 'selected' : ''}>ออฟฟิศ</option>
                    </select>
                </div>
                <div class="col-6">
                    <label class="text-muted mb-1">สังกัด</label>
                    <select id="sw_type" class="form-select form-select-sm">
                        <option value="VKT">VKT</option>
                        <option value="รถร่วม" ${String(app.position).includes('รถร่วม') ? 'selected' : ''}>รถร่วม</option>
                    </select>
                </div>
            </div>
        </div>`,
        showCancelButton: true,
        confirmButtonText: 'ยืนยันอนุมัติเข้าทำงาน',
        cancelButtonText: 'ยกเลิก',
        confirmButtonColor: '#00E676',
        preConfirm: () => ({
            appNo,
            empId: document.getElementById('sw_empId').value.trim(),
            password: document.getElementById('sw_pass').value.trim(),
            startDate: document.getElementById('sw_start').value,
            empGroup: document.getElementById('sw_grp').value,
            employmentType: document.getElementById('sw_type').value,
            position: app.position
        })
    });

    if (!isConfirmed) return;
    Swal.fire({ title: 'กำลังสร้างรหัสพนักงานและโอนเอกสาร...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const res = await window.callAPI({ action: 'approveJobApplicantToEmployee', payload: value });
    if (res.success) {
        await Swal.fire('อนุมัติสำเร็จ!', `รหัสพนักงาน: ${res.empId}\nรหัสผ่าน: ${res.password}\n(พนักงานสามารถ Login เข้าระบบ VKT Nexus ได้ทันที)`, 'success');
        window.loadAdminData();
    } else {
        Swal.fire('ผิดพลาด', res.message, 'error');
    }
};

window.adminRejectApplicant = function(appNo) {
    Swal.fire({ title: 'ไม่ผ่านการพิจารณา?', input: 'text', inputPlaceholder: 'ระบุเหตุผล (ถ้ามี)...', icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'rejectJobApplication', appNo, reason: r.value || 'ไม่ผ่านการพิจารณา' });
        if (res.success) window.loadAdminRecruitData();
    });
};

window.adminDeleteApplicant = function(appNo) {
    Swal.fire({ title: `ลบใบสมัคร ${appNo}?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'deleteJobApplication', appNo });
        if (res.success) window.loadAdminRecruitData();
    });
};

window.printJobApplicationPDF = async function(appNo) {
    const a = (window.allJobApplications || []).find(x => x.app_no === appNo);
    if (!a) return;
    const ex = a.extra_data || {};
    const fl = a.files_data || {};

    let quizItems = Array.isArray(ex.quizDetails) && ex.quizDetails.length ? ex.quizDetails : null;
    let positionQuizzes = [];
    if (!quizItems) {
        try {
            positionQuizzes = await window.callAPI({ action: 'getRecruitmentQuizzes', position: a.position || '' });
        } catch (e) {}
    }

    let photoSrc = '';
    if (fl.PHOTO && fl.PHOTO !== '-') {
        const m = String(fl.PHOTO).includes('drive.google.com') ? String(fl.PHOTO).match(/[-\w]{25,}/) : null;
        photoSrc = m ? `https://drive.google.com/thumbnail?id=${m[0]}&sz=w400-h400` : fl.PHOTO;
    }

    const docLinks = Object.entries({
        'รูปถ่าย': fl.PHOTO, 'บัตร ปชช. (หน้า)': fl.ID_CARD, 'บัตร ปชช. (หลัง)': fl.ID_BACK,
        'ใบขับขี่': fl.LICENSE, 'ทะเบียนบ้าน': fl.HOUSE_REG, 'วุฒิการศึกษา': fl.EDU_CERT,
        'ใบรับรองแพทย์': fl.HEALTH_CHECK, 'ประวัติอาชญากรรม': fl.CRIMINAL_RECORD,
        'อื่นๆ 1': fl.OTHER_1, 'อื่นๆ 2': fl.OTHER_2
    }).filter(([, u]) => u && u !== '-' && String(u).startsWith('http'))
      .map(([lbl, u]) => `<a href="${u}" target="_blank" class="att-pill">${lbl}</a>`).join('');

    const rawScoreStr = String(a.quiz_score || '-');
    const scoreMatch = rawScoreStr.match(/(\d+)\s*\/\s*(\d+)/);
    const pctMatch = rawScoreStr.match(/\((\d+)%\)/);
    const attMatch = rawScoreStr.match(/สอบครั้งที่\s*(\d+)/);
    const gotScore = scoreMatch ? parseInt(scoreMatch[1], 10) : null;
    const maxScore = scoreMatch ? parseInt(scoreMatch[2], 10) : (quizItems ? quizItems.length : positionQuizzes.length);
    const pctNum = pctMatch ? parseInt(pctMatch[1], 10) : (gotScore !== null && maxScore ? Math.round((gotScore / maxScore) * 100) : 100);
    const attemptNo = attMatch ? attMatch[1] : '1';
    const isPassQuiz = pctNum >= 70;

    const statusTh = a.status === 'Approved' ? `อนุมัติรับเข้าทำงาน (${a.emp_id || '-'})` : (a.status === 'Rejected' ? 'ไม่ผ่านการพิจารณา' : 'รอพิจารณา (Pending)');
    const statusColor = a.status === 'Approved' ? '#059669' : (a.status === 'Rejected' ? '#dc2626' : '#d97706');
    const v = val => (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim() !== '-') ? String(val).trim() : '-';
    const choiceLabels = ['ก.', 'ข.', 'ค.', 'ง.'];

    let quizTableRowsHtml = '';
    let legacyNoticeHtml = '';

    if (quizItems && quizItems.length) {
        quizTableRowsHtml = quizItems.map(q => {
            const selPrefix = q.selectedIdx ? (choiceLabels[q.selectedIdx - 1] || '') + ' ' : '';
            const corPrefix = q.correctIdx ? (choiceLabels[q.correctIdx - 1] || '') + ' ' : '';
            const rowBg = q.isCorrect ? '' : 'background:#fef2f2;';
            return `
            <tr style="${rowBg}">
                <td style="text-align:center;font-weight:700;">${q.no}</td>
                <td>${q.question}</td>
                <td style="color:${q.isCorrect ? '#0f172a' : '#dc2626'};font-weight:${q.isCorrect ? '400' : '600'};">${selPrefix}${q.selectedText}</td>
                <td style="color:#065f46;">${corPrefix}${q.correctText}</td>
                <td style="text-align:center;font-weight:700;color:${q.isCorrect ? '#059669' : '#dc2626'};white-space:nowrap;">
                    ${q.isCorrect ? '✓ ถูก' : '✗ ผิด'}
                </td>
            </tr>`;
        }).join('');
    } else if (positionQuizzes && positionQuizzes.length) {
        legacyNoticeHtml = `<div style="background:#fffbeb;border:1px solid #fde68a;color:#92400e;padding:4px 8px;border-radius:4px;font-size:10px;margin-bottom:5px;">
            <b>หมายเหตุ:</b> ใบสมัครนี้โอนย้ายมาจากระบบเดิมซึ่งบันทึกไว้เฉพาะคะแนนรวม (<b>${rawScoreStr}</b>) ไม่ได้เก็บตัวเลือกที่กาแยกข้อ — ตารางด้านล่างแสดงชุดข้อสอบและเฉลยมาตรฐานของตำแหน่งนี้
        </div>`;
        quizTableRowsHtml = positionQuizzes.map((q, idx) => {
            const cIdx = parseInt(q.correct, 10) - 1;
            const corrTxt = (q.options && q.options[cIdx]) ? `${choiceLabels[cIdx] || ''} ${q.options[cIdx]}` : '-';
            return `
            <tr>
                <td style="text-align:center;font-weight:700;">${idx + 1}</td>
                <td>${q.question}</td>
                <td style="color:#065f46;">${corrTxt}</td>
                <td style="text-align:center;color:#64748b;white-space:nowrap;">ข้อมูลจากระบบเดิม</td>
            </tr>`;
        }).join('');
    } else {
        quizTableRowsHtml = `<tr><td colspan="4" style="text-align:center;padding:12px;color:#64748b;">ผ่านการอบรมปฐมนิเทศออนไลน์ตามเกณฑ์บริษัท</td></tr>`;
    }

    const quizHeaderCols = (quizItems && quizItems.length)
        ? `<th width="28">ข้อ</th><th>โจทย์คำถาม</th><th width="24%">คำตอบที่ผู้สมัครเลือก</th><th width="24%">เฉลยที่ถูกต้อง</th><th width="52">ผล</th>`
        : `<th width="28">ข้อ</th><th>โจทย์คำถามที่ใช้ทดสอบ</th><th width="34%">เฉลยมาตรฐาน</th><th width="85">สถานะข้อมูล</th>`;

    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>ใบสมัครงาน_${a.fullname}</title>
    <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        @page { size: A4 portrait; margin: 7mm 10mm; }
        * { box-sizing: border-box; }
        body { font-family: 'Sarabun', sans-serif; font-size: 11.5px; color: #1e293b; background: #e2e8f0; margin: 0; padding: 14px 0; line-height: 1.38; }
        .toolbar { max-width: 210mm; margin: 0 auto 12px; background: #fff; padding: 10px 16px; border-radius: 10px; box-shadow: 0 4px 15px rgba(0,0,0,0.08); display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
        .att-pill { display: inline-block; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 3px 10px; border-radius: 50px; text-decoration: none; font-size: 11.5px; font-weight: 600; margin: 2px 3px 2px 0; }
        .att-pill:hover { background: #10b981; color: #fff; }
        .btn-print { background: linear-gradient(135deg, #059669, #10b981); color: #fff; border: none; padding: 8px 20px; border-radius: 8px; font-family: 'Sarabun', sans-serif; font-weight: 700; font-size: 13px; cursor: pointer; }
        .sheet { width: 210mm; margin: 0 auto 16px; background: #fff; padding: 9mm 11mm; box-shadow: 0 8px 28px rgba(0,0,0,0.12); border-radius: 4px; position: relative; }
        .page-break { page-break-before: always; break-before: page; }
        .doc-header { display: flex; justify-content: space-between; align-items: stretch; gap: 12px; border-bottom: 2.5px solid #064e3b; padding-bottom: 7px; margin-bottom: 7px; }
        .brand-zone { flex: 1; }
        .comp-th { font-size: 16px; font-weight: 700; color: #064e3b; }
        .comp-en { font-size: 11px; font-weight: 700; color: #059669; letter-spacing: 0.5px; }
        .comp-addr { font-size: 10.5px; color: #475569; margin-top: 1px; }
        .doc-badge-title { display: inline-block; margin-top: 5px; background: #064e3b; color: #fff; padding: 3px 12px; border-radius: 4px; font-size: 12.5px; font-weight: 700; }
        .photo-frame { width: 29mm; height: 37mm; border: 1.5px solid #94a3b8; border-radius: 6px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #f8fafc; flex-shrink: 0; font-size: 10.5px; color: #94a3b8; text-align: center; }
        .photo-frame img { width: 100%; height: 100%; object-fit: cover; }
        .highlight-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 6px 10px; margin-bottom: 7px; }
        .hl-item .hl-lbl { font-size: 9.5px; color: #64748b; font-weight: 600; }
        .hl-item .hl-val { font-size: 12px; font-weight: 700; color: #064e3b; }
        .sec-title { background: linear-gradient(90deg, #064e3b, #047857); color: #fff; font-weight: 700; font-size: 11.3px; padding: 3px 10px; border-radius: 4px 4px 0 0; margin-top: 7px; display: flex; justify-content: space-between; align-items: center; }
        table.info-tbl { width: 100%; border-collapse: collapse; }
        table.info-tbl td, table.info-tbl th { border: 1px solid #cbd5e1; padding: 3.5px 7px; vertical-align: middle; font-size: 11.2px; }
        table.info-tbl th { background: #f1f5f9; color: #0f172a; font-weight: 700; text-align: center; }
        table.quiz-tbl { width: 100%; border-collapse: collapse; }
        table.quiz-tbl th, table.quiz-tbl td { border: 1px solid #cbd5e1; padding: 2.2px 5px; font-size: 9.6px; line-height: 1.25; vertical-align: middle; }
        table.quiz-tbl th { background: #f1f5f9; color: #0f172a; font-weight: 700; text-align: center; padding: 3px 5px; }
        .lbl { color: #64748b; font-weight: 600; font-size: 10.5px; margin-right: 4px; }
        .val { color: #0f172a; font-weight: 600; }
        .chk-grid { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #cbd5e1; border-top: none; }
        .chk-cell { padding: 3px 8px; border-bottom: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 10.8px; }
        .chk-cell:nth-child(2n) { border-right: none; }
        .consent-box { margin-top: 6px; padding: 5px 9px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 5px; font-size: 10.2px; color: #334155; text-align: justify; }
        .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 10px; page-break-inside: avoid; }
        .sign-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 14px 12px; text-align: center; background: #fff; display: flex; flex-direction: column; justify-content: space-between; min-height: 112px; }
        .sign-space { height: 42px; display: flex; align-items: flex-end; justify-content: center; gap: 6px; font-size: 11px; color: #475569; margin-bottom: 4px; }
        .sign-line { border-bottom: 1px dotted #475569; width: 68%; display: inline-block; height: 1px; }
        .score-banner { display: grid; grid-template-columns: 1.3fr 1fr 1fr 1.2fr; gap: 8px; margin: 5px 0; }
        .score-card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 8px; background: #f8fafc; text-align: center; }
        .score-card.pass { background: #ecfdf5; border-color: #6ee7b7; }
        .score-card.fail { background: #fef2f2; border-color: #fca5a5; }
        @media print {
            body { background: #fff; padding: 0; }
            .no-print { display: none !important; }
            .sheet { width: 100%; margin: 0; padding: 0; box-shadow: none; border-radius: 0; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
    </style></head><body>

        <div class="toolbar no-print">
            <div>
                <b style="font-size:12.5px;margin-right:6px;">ไฟล์แนบผู้สมัคร:</b>
                ${docLinks || '<span style="color:#94a3b8;font-size:12px;">ไม่มีไฟล์แนบ</span>'}
            </div>
            <button class="btn-print" onclick="window.print()">🖨️ พิมพ์ใบสมัคร + ผลสอบ (2 แผ่นพอดี)</button>
        </div>

        <div class="sheet">
            <div class="doc-header">
                <div class="brand-zone">
                    <div class="comp-th">ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต</div>
                    <div class="comp-en">VKT & TRANSPORT LIMITED PARTNERSHIP</div>
                    <div class="comp-addr">5/12 หมู่ 15 ต.คลองสอง อ.คลองหลวง จ.ปทุมธานี 12120 | โทรศัพท์: 02-102-1303, 081-906-2079</div>
                    <div class="doc-badge-title">ใบสมัครงาน / APPLICATION FOR EMPLOYMENT</div>
                    <span style="margin-left:8px;font-size:11px;color:#475569;">เลขที่: <b>${a.app_no}</b> | วันที่สมัคร: <b>${window.formatDate(a.created_at)}</b></span>
                </div>
                <div class="photo-frame">${photoSrc ? `<img src="${photoSrc}">` : 'รูปถ่าย<br>1 นิ้ว'}</div>
            </div>

            <div class="highlight-bar">
                <div class="hl-item"><div class="hl-lbl">ตำแหน่งที่สมัคร</div><div class="hl-val">${v(a.position)}</div></div>
                <div class="hl-item"><div class="hl-lbl">เงินเดือนที่ต้องการ</div><div class="hl-val">${v(a.salary_expect)} บาท</div></div>
                <div class="hl-item"><div class="hl-lbl">วันที่พร้อมเริ่มงาน</div><div class="hl-val">${window.formatDate(a.start_work)}</div></div>
                <div class="hl-item"><div class="hl-lbl">รหัสพนักงาน / สถานะ</div><div class="hl-val" style="color:${statusColor};">${a.emp_id ? a.emp_id : a.status}</div></div>
            </div>

            <div class="sec-title"><span>ส่วนที่ 1 : ประวัติส่วนตัวและข้อมูลการติดต่อ (Personal Information)</span></div>
            <table class="info-tbl">
                <tr>
                    <td width="42%"><span class="lbl">ชื่อ-นามสกุล:</span><span class="val">${a.prefix || ''}${v(a.fullname)}</span></td>
                    <td width="22%"><span class="lbl">ชื่อเล่น:</span><span class="val">${v(a.nickname)}</span></td>
                    <td width="18%"><span class="lbl">เพศ:</span><span class="val">${v(a.gender)}</span></td>
                    <td width="18%"><span class="lbl">อายุ:</span><span class="val">${v(a.age)} ปี</span></td>
                </tr>
                <tr>
                    <td><span class="lbl">เลขบัตรประชาชน:</span><span class="val">${window.formatThaiIdMask(a.id_card) || v(a.id_card)}</span></td>
                    <td><span class="lbl">บัตรหมดอายุ:</span><span class="val">${window.formatDate(a.id_exp)}</span></td>
                    <td colspan="2"><span class="lbl">วันเดือนปีเกิด:</span><span class="val">${window.formatDate(a.birthdate)}</span></td>
                </tr>
                <tr>
                    <td><span class="lbl">เบอร์โทรศัพท์:</span><span class="val">${v(a.phone)}</span></td>
                    <td><span class="lbl">Line ID:</span><span class="val">${v(a.line_id)}</span></td>
                    <td><span class="lbl">สัญชาติ/ศาสนา:</span><span class="val">${v(ex.nationality || 'ไทย')} / ${v(ex.religion)}</span></td>
                    <td><span class="lbl">สูง/หนัก:</span><span class="val">${v(ex.height)}/${v(ex.weight)}</span></td>
                </tr>
                <tr>
                    <td><span class="lbl">วุฒิการศึกษาสูงสุด:</span><span class="val">${v(a.edu_level)}</span></td>
                    <td colspan="2"><span class="lbl">สถานศึกษา:</span><span class="val">${v(a.school_name)}</span></td>
                    <td><span class="lbl">ภาวะทางทหาร:</span><span class="val">${v(ex.military)}</span></td>
                </tr>
                <tr>
                    <td colspan="4"><span class="lbl">ที่อยู่ปัจจุบัน:</span><span class="val">${v(a.address_full)}</span> ${a.email ? `<span class="lbl" style="margin-left:12px;">อีเมล:</span><span class="val">${a.email}</span>` : ''}</td>
                </tr>
            </table>

            <div class="sec-title"><span>ส่วนที่ 2 : ข้อมูลครอบครัว ใบอนุญาตขับขี่ และบุคคลติดต่อฉุกเฉิน (Family & License)</span></div>
            <table class="info-tbl">
                <tr>
                    <td width="28%"><span class="lbl">สถานภาพ:</span><span class="val">${v(ex.maritalStatus)}</span></td>
                    <td width="42%"><span class="lbl">ชื่อคู่สมรส:</span><span class="val">${v(ex.spouseName)}</span></td>
                    <td width="30%"><span class="lbl">บุตร:</span><span class="val">ชาย ${ex.sonCount || 0} คน / หญิง ${ex.daughterCount || 0} คน</span></td>
                </tr>
                <tr>
                    <td colspan="2"><span class="lbl">บิดา:</span><span class="val">${v(ex.fatherName)} (อายุ ${v(ex.fatherAge)} ปี)</span></td>
                    <td><span class="lbl">มารดา:</span><span class="val">${v(ex.motherName)} (อายุ ${v(ex.motherAge)} ปี)</span></td>
                </tr>
                <tr style="background:#fffbeb;">
                    <td><span class="lbl">ประเภทใบขับขี่:</span><span class="val">${v(a.driver_type)}</span></td>
                    <td><span class="lbl">เลขที่ใบอนุญาตขับขี่:</span><span class="val">${v(a.driver_no)}</span></td>
                    <td><span class="lbl">วันหมดอายุใบขับขี่:</span><span class="val">${window.formatDate(a.driver_exp)}</span></td>
                </tr>
                <tr>
                    <td colspan="2"><span class="lbl">ผู้ติดต่อฉุกเฉิน:</span><span class="val">${v(ex.emergencyName)} (${v(ex.relationship)}) — โทร: ${v(ex.emergencyPhone)}</span></td>
                    <td><span class="lbl">บุคคลอ้างอิง:</span><span class="val">${v(ex.refName)} (${v(ex.refPhone)})</span></td>
                </tr>
            </table>

            <div class="sec-title"><span>ส่วนที่ 3 : ประวัติการทำงานล่าสุด (Employment History)</span></div>
            <table class="info-tbl">
                <tr>
                    <td width="40%"><span class="lbl">สถานประกอบการล่าสุด:</span><span class="val">${v(ex.oldCompany)}</span></td>
                    <td width="30%"><span class="lbl">ตำแหน่ง:</span><span class="val">${v(ex.oldPosition)}</span></td>
                    <td width="30%"><span class="lbl">สาเหตุที่ลาออก:</span><span class="val">${v(ex.leaveReason)}</span></td>
                </tr>
                <tr>
                    <td colspan="3"><span class="lbl">ลักษณะงานที่รับผิดชอบ / ประสบการณ์:</span><span class="val">${v(ex.workHistory)}</span></td>
                </tr>
            </table>

            <div class="sec-title"><span>ส่วนที่ 4 : ข้อมูลสุขภาพและประวัติทั่วไป (Health & Background Declaration)</span></div>
            <div class="chk-grid">
                <div class="chk-cell"><span>1. มีบุคคลค้ำประกันการทำงานให้บริษัท</span><b>${v(ex.guarantor)}</b></div>
                <div class="chk-cell"><span>2. สามารถเดินทางไปปฏิบัติงานต่างจังหวัดได้</span><b>${v(ex.canMove)}</b></div>
                <div class="chk-cell"><span>3. มีโรคประจำตัวที่เป็นอุปสรรคต่อการขับรถ/ทำงาน</span><b>${v(ex.defect)}</b></div>
                <div class="chk-cell"><span>4. เคยป่วยหนักหรือประสบอุบัติเหตุร้ายแรง</span><b>${v(ex.hospitalized)}</b></div>
                <div class="chk-cell"><span>5. เคยต้องโทษคดีอาญาหรือถูกสั่งล้มละลาย</span><b>${v(ex.bankruptcy)}</b></div>
                <div class="chk-cell"><span>6. เคยถูกไล่ออกจากงานเนื่องจากกระทำผิดวินัย</span><b>${v(ex.fired)}</b></div>
                <div class="chk-cell"><span>7. เคยเกี่ยวข้องหรือเสพสารเสพติดให้โทษ</span><b>${v(ex.drugs)}</b></div>
                <div class="chk-cell"><span>8. สุขภาพร่างกายโดยรวมปัจจุบัน</span><b>${v(ex.health)}</b></div>
            </div>

            <div class="consent-box">
                <b>คำรับรองของผู้สมัครงาน (${v(a.consent)}):</b> ข้าพเจ้าขอรับรองว่าข้อความและเอกสารประกอบการสมัครงานทั้งหมดเป็นความจริงทุกประการ หากภายหลังปรากฏว่าข้อความใดไม่เป็นความจริง ข้าพเจ้ายินยอมให้ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต เลิกจ้างได้ทันทีโดยไม่จำเป็นต้องบอกกล่าวล่วงหน้าและไม่เรียกร้องค่าชดเชยใดๆ ทั้งสิ้น (ผลสอบปฐมนิเทศออนไลน์: <b>${rawScoreStr}</b> — รายละเอียดตามเอกสารแนบท้ายแผ่นที่ 2)
            </div>

            <div class="sign-grid">
                <div class="sign-box">
                    <div style="font-weight:700;font-size:11px;color:#0f172a;">ส่วนของผู้สมัครงาน (Applicant)</div>
                    <div class="sign-space"><span>ลงชื่อ</span><span class="sign-line"></span></div>
                    <div>
                        <div style="font-weight:600;font-size:11px;">( ${a.prefix || ''}${v(a.fullname)} )</div>
                        <div style="font-size:10px;color:#64748b;">วันที่ ${window.formatDate(a.created_at)}</div>
                    </div>
                </div>
                <div class="sign-box" style="background:#f8fafc;">
                    <div>
                        <div style="font-weight:700;font-size:11px;color:#064e3b;">สำหรับเจ้าหน้าที่ฝ่ายบุคคล / ผู้อนุมัติ (HR Only)</div>
                        <div style="font-size:10.5px;margin-top:2px;">ผลการพิจารณา: <b style="color:${statusColor};">${statusTh}</b></div>
                    </div>
                    <div class="sign-space" style="height:36px;"><span>ลงชื่อ</span><span class="sign-line"></span></div>
                    <div style="font-size:10.5px;color:#475569;">( .......................................................... )</div>
                </div>
            </div>
        </div>

        <div class="sheet page-break">
            <div class="doc-header" style="align-items:center;padding-bottom:5px;margin-bottom:5px;">
                <div class="brand-zone">
                    <div class="comp-th" style="font-size:14.5px;">ใบรายงานผลการอบรมและทดสอบปฐมนิเทศความปลอดภัย (ภาคผนวกแนบท้ายใบสมัคร)</div>
                    <div class="comp-en" style="font-size:10px;">SAFETY ORIENTATION & E-LEARNING EXAMINATION REPORT — VKT & TRANSPORT LP.</div>
                </div>
                <div style="text-align:right;font-size:10.5px;">
                    <div>เลขที่ใบสมัคร: <b>${a.app_no}</b></div>
                    <div>วันที่ทดสอบ: <b>${window.formatDate(a.created_at)}</b></div>
                </div>
            </div>

            <table class="info-tbl" style="margin-bottom:5px;">
                <tr>
                    <td width="38%" style="padding:3px 7px;"><span class="lbl">ผู้เข้าสอบ:</span><span class="val">${a.prefix || ''}${v(a.fullname)} (${v(a.nickname)})</span></td>
                    <td width="36%" style="padding:3px 7px;"><span class="lbl">ตำแหน่ง:</span><span class="val">${v(a.position)}</span></td>
                    <td width="26%" style="padding:3px 7px;"><span class="lbl">รหัสพนักงาน:</span><span class="val">${v(a.emp_id)}</span></td>
                </tr>
            </table>

            <div class="score-banner">
                <div class="score-card">
                    <div style="font-size:9.5px;color:#64748b;">คะแนนที่ทำได้</div>
                    <div style="font-size:14px;font-weight:700;color:#0f172a;">${gotScore !== null ? `${gotScore} / ${maxScore} ข้อ` : rawScoreStr}</div>
                </div>
                <div class="score-card">
                    <div style="font-size:9.5px;color:#64748b;">คิดเป็นร้อยละ</div>
                    <div style="font-size:14px;font-weight:700;color:#0284c7;">${pctNum}%</div>
                </div>
                <div class="score-card">
                    <div style="font-size:9.5px;color:#64748b;">ครั้งที่สอบ</div>
                    <div style="font-size:14px;font-weight:700;color:#475569;">ครั้งที่ ${attemptNo}</div>
                </div>
                <div class="score-card ${isPassQuiz ? 'pass' : 'fail'}">
                    <div style="font-size:9.5px;color:#64748b;">ผลการประเมิน (เกณฑ์ 70%)</div>
                    <div style="font-size:13.5px;font-weight:700;color:${isPassQuiz ? '#059669' : '#dc2626'};">${isPassQuiz ? '✓ ผ่านเกณฑ์' : '✗ อบรมซ้ำ / OJT'}</div>
                </div>
            </div>

            ${legacyNoticeHtml}

            <div class="sec-title" style="margin-top:4px;padding:3px 8px;font-size:10.5px;">
                <span>ตารางแสดงผลการตอบคำถามรายข้อ (${v(a.position)})</span>
                <span style="font-weight:400;font-size:10px;">รวม ${quizItems ? quizItems.length : positionQuizzes.length} ข้อ</span>
            </div>
            <table class="quiz-tbl">
                <thead><tr>${quizHeaderCols}</tr></thead>
                <tbody>${quizTableRowsHtml}</tbody>
            </table>

            <div class="sign-grid" style="margin-top:10px;gap:16px;">
                <div class="sign-box" style="min-height:105px;padding:8px 14px 10px;">
                    <div style="font-weight:700;font-size:10.8px;">ผู้เข้ารับการอบรม / ผู้สมัครงาน</div>
                    <div class="sign-space" style="height:42px;"><span>ลงชื่อ</span><span class="sign-line"></span></div>
                    <div>
                        <div style="font-weight:600;font-size:10.8px;">( ${a.prefix || ''}${v(a.fullname)} )</div>
                        <div style="font-size:9.8px;color:#64748b;">ผู้รับการอบรมและทำแบบทดสอบ</div>
                    </div>
                </div>
                <div class="sign-box" style="min-height:105px;padding:8px 14px 10px;">
                    <div style="font-weight:700;font-size:10.8px;">เจ้าหน้าที่ความปลอดภัย (จป.) / ผู้จัดอบรม</div>
                    <div class="sign-space" style="height:42px;"><span>ลงชื่อ</span><span class="sign-line"></span></div>
                    <div>
                        <div style="font-size:10.8px;">( .......................................................... )</div>
                        <div style="font-size:9.8px;color:#64748b;">ผู้ตรวจสอบและรับรองผลการอบรม</div>
                    </div>
                </div>
            </div>
        </div>
    </body></html>`);
    w.document.close();
};

window.printSafetyDoc8Report = function() {
    const rows = (window.allJobApplications || []).filter(a => a.fullname && a.quiz_score && a.status !== 'Rejected').slice().reverse();
    const trs = rows.map((a, idx) => {
        const m = String(a.quiz_score || '').match(/\((\d+)%\)/);
        const pct = m ? parseInt(m[1], 10) : 100;
        const resTxt = pct >= 70 ? 'ผ่านเกณฑ์' : 'อบรมซ้ำ/OJT';
        return `<tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td style="text-align:center;">${window.formatDate(a.created_at)}</td>
            <td style="text-align:center;font-family:monospace;">${a.emp_id || '-'}</td>
            <td>${a.prefix || ''}${a.fullname}</td>
            <td>${a.position || '-'}</td>
            <td style="text-align:center;">${window.formatDate(a.start_work || a.created_at)}</td>
            <td style="text-align:center;">${a.quiz_score}</td>
            <td style="text-align:center;font-weight:bold;">${resTxt}</td>
            <td></td>
        </tr>`;
    }).join('') || '<tr><td colspan="9" style="text-align:center;padding:15px;">ยังไม่มีข้อมูลการอบรมพนักงานใหม่</td></tr>';

    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>รายงานอบรมความปลอดภัย_ข้อ8</title>
    <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap" rel="stylesheet">
    <style>
        @page { size: A4 landscape; margin: 10mm; }
        body { font-family: 'Sarabun', sans-serif; font-size: 12px; color: #000; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { border: 1px solid #333; padding: 6px 8px; }
        th { background: #d9ead3; text-align: center; }
        @media print { .no-print { display: none; } }
    </style></head><body>
        <div class="no-print" style="text-align:right;margin-bottom:10px;"><button onclick="window.print()" style="padding:7px 18px;font-weight:bold;cursor:pointer;">พิมพ์รายงาน ข้อ 8 (แนวนอน)</button></div>
        <div style="text-align:center;font-weight:bold;font-size:15px;">ทะเบียนประวัติและหลักฐานการฝึกอบรมความปลอดภัย อาชีวอนามัย และสภาพแวดล้อมในการทำงาน (พนักงานเข้าทำงานใหม่ - ข้อ 8)</div>
        <div style="text-align:center;font-size:12px;margin-top:3px;">สถานประกอบกิจการ: หจก. วีเคที แอนด์ ทรานสปอร์ต (VKT & Transport) | รูปแบบการอบรม: ปฐมนิเทศออนไลน์ (E-Learning) + ฝึกสอนงานภาคปฏิบัติ (OJT) รวมไม่น้อยกว่า 6 ชั่วโมง</div>
        <table>
            <thead>
                <tr>
                    <th width="45">ลำดับ</th><th width="90">วันที่อบรม</th><th width="85">รหัสพนักงาน</th>
                    <th>ชื่อ - นามสกุล</th><th>ตำแหน่ง</th><th width="90">วันที่เริ่มงาน</th>
                    <th width="165">ผลคะแนนสอบ (เกณฑ์ 70%)</th><th width="90">ผลประเมิน</th><th width="150">ลายมือชื่อพนักงาน</th>
                </tr>
            </thead>
            <tbody>${trs}</tbody>
        </table>
        <div style="margin-top:30px;text-align:right;padding-right:50px;">
            ลงชื่อ ....................................................... ผู้จัดอบรม / นายจ้าง / จป.บริหาร<br>
            ( ....................................................... )
        </div>
    </body></html>`);
    w.document.close();
};

setTimeout(() => { if (document.getElementById('view-admin')) window.injectAdminRecruitmentTab(); }, 800);