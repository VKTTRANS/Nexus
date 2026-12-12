window.currentUserData = {};
window.globalUserPayslips = [];
window.globalUserWarnings = [];
window.globalUserAccidents = [];
window.globalUserEvals = [];
window.globalEvalDrivers = [];
window.u_evaluatedDriverIds = [];
window.globalYardData = [];
window.myLeaveHistory = [];
window.myCertRequests = [];
window.u_holidayDataMap = [];
window.u_annualHolidays = [];
window.u_baseSaturdayOff = '';
window.u_locationsList = ['คลองหลวง ปทุมธานี', 'กิ่งแก้ว สมุทรปราการ', 'แหลมฉบัง ชลบุรี'];
window.u_needFutureSwapDate = false;
window.u_currentSwapUsedText = '';
window.u_activeCampaign = null;

const U_HOLIDAY_CHOICE_LABELS = {
    READY_WORK: '1. หยุดตามวันหยุด พร้อมรับงาน',
    NOT_READY: '2. หยุดตามวันหยุด ไม่พร้อมรับงาน',
    LEAVE_BEFORE: '3. ลาก่อนวันหยุด (ให้ลงลาเลย)',
    LEAVE_AFTER: '4. ลาหลังวันหยุด (ให้ลงลาเลย)',
    LEAVE_BOTH: '5. ลาก่อนและหลัง'
};

window.u_getCurrentYearWeek = function() {
    const d = new Date();
    const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
    return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
};

window.u_hasAcceptedCompanyRulesThisMonth = function(empId) {
    if (!empId) return false;
    const id = String(empId).trim().toUpperCase();
    // VKT6434 แสดงทุกครั้งที่ Login ใหม่
    if (id === 'VKT6434') {
        const loginKey = `vkt_rules_login_${id}_${window.currentUser?.loginTime || 'session'}`;
        return sessionStorage.getItem(loginKey) === '1';
    }
    // พนักงานทั่วไป แสดงสัปดาห์ละ 1 ครั้ง (รีเซ็ตทุกวันจันทร์)
    return localStorage.getItem(`vkt_company_rules_accepted_${id}_${window.u_getCurrentYearWeek()}`) === '1';
};

window.u_toggleAcceptRulesBtn = function(cb) {
    const btn = document.getElementById('btnAcceptRules');
    if (!btn) return;
    btn.disabled = !cb.checked;
    btn.className = cb.checked ? 'btn btn-warning text-dark rounded-pill px-5 fw-bold' : 'btn btn-secondary rounded-pill px-5 fw-bold';
};

window.u_declineRules = function() {
    document.getElementById('rulesOverlay').style.display = 'none';
    document.body.style.overflow = '';
    window.logout();
};

window.u_acceptCompanyRules = async function() {
    const btn = document.getElementById('btnAcceptRules');
    if (btn) { btn.disabled = true; btn.innerHTML = 'กำลังบันทึก...'; }
    try { await window.callAPI({ action: 'acceptRules', empId: window.currentUserData.id }); } catch (e) {}

    const id = String(window.currentUserData.id || '').trim().toUpperCase();
    if (id === 'VKT6434') {
        const loginKey = `vkt_rules_login_${id}_${window.currentUser?.loginTime || 'session'}`;
        sessionStorage.setItem(loginKey, '1');
    } else {
        localStorage.setItem(`vkt_company_rules_accepted_${id}_${window.u_getCurrentYearWeek()}`, '1');
    }

    document.getElementById('rulesOverlay').style.display = 'none';
    document.body.style.overflow = '';
    document.getElementById('userProfileContent').style.display = 'flex';
    window.currentUserData.rulesAccepted = true;
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="bi bi-check-circle-fill me-1"></i> ยืนยันการยอมรับ'; }

    if (window.u_activeCampaign) {
        const dismissKey = `camp_dismiss_${window.u_activeCampaign.campaign_id}`;
        if ((!window.u_activeCampaign.myResp || window.u_activeCampaign.missingLeave) && !sessionStorage.getItem(dismissKey)) {
            sessionStorage.setItem(dismissKey, '1');
            window.u_openHolidayCampaignPopup(window.u_activeCampaign);
        }
    }
};

window.u_bindTabCleanSwitch = function() {
    document.querySelectorAll('#userTabs button[data-bs-toggle="tab"]').forEach(btn => {
        if (btn.dataset.cleanBound) return;
        btn.dataset.cleanBound = '1';
        btn.addEventListener('click', () => {
            const targetSel = btn.getAttribute('data-bs-target');
            if (!targetSel) return;
            document.querySelectorAll('#userTabsContent > .tab-pane').forEach(pane => {
                if ('#' + pane.id !== targetSel) {
                    pane.classList.remove('show', 'active');
                }
            });
        });
    });
};

window.loadUserData = async function() {
    const loader = document.getElementById('userLoading');
    const content = document.getElementById('userProfileContent');
    if (loader) loader.style.display = 'block';
    if (content) content.style.display = 'none';

    try {
        window.u_bindTabCleanSwitch();

        const data = await window.callAPI({ action: 'getEmployeesByRole', role: 'User', userId: window.currentUser.empId });
        if (loader) loader.style.display = 'none';
        if (!data || !data.length) return;

        const d = data.find(e => e.id === window.currentUser.empId) || data[0];
        window.currentUserData = d;
        document.getElementById('userNameHeader').innerText = d.name;

        const acceptedRules = window.u_hasAcceptedCompanyRulesThisMonth(d.id);
        if (!acceptedRules) {
            document.body.style.overflow = 'hidden';
            document.getElementById('rulesOverlay').style.display = 'block';
        } else {
            document.getElementById('rulesOverlay').style.display = 'none';
            document.body.style.overflow = '';
            content.style.display = 'flex';
        }

        window.u_renderUserProfile(d);
        window.u_renderDocs(d);

        const pos = d.position || '';
        const isDriver = pos.includes('พนักงานขับรถ') && !pos.includes('รถร่วม');
        const isOffice = pos.includes('ประสานงาน') || pos.includes('ธุรการ') || pos.includes('ความปลอดภัย');
        const evalBox = document.getElementById('u_evalTopMenuContainer');
        if (isDriver || isOffice) {
            if (evalBox) evalBox.style.display = 'block';
            const btnOpen = document.getElementById('btnOpenEvalModal');
            if (btnOpen) {
                btnOpen.innerHTML = `<i class="bi bi-star-fill me-1"></i> ${isDriver ? 'ประเมินออฟฟิศ' : 'ประเมินคนขับรถ'} <span id="u_evalStatusBadge" class="badge bg-danger ms-2">ยังไม่ประเมิน</span>`;
            }
            window.u_checkCurrentMonthEvalStatus();
        } else if (evalBox) {
            evalBox.style.display = 'none';
        }

        const [warnRes, accRes, payRes, evalRes, setRes, leaveSetRes, leaveReqRes, campRes, respRes] = await Promise.allSettled([
            window.callAPI({ action: 'getWarningData' }),
            window.callAPI({ action: 'getAccidentData', role: 'User', empId: d.id }),
            window.callAPI({ action: 'getUserPayslips', empId: d.id }),
            window.callAPI({ action: 'getUserEvaluations', empId: d.id }),
            window.callAPI({ action: 'getSettingsData' }),
            window.callAPI({ action: 'getLeaveSettings' }),
            window.callAPI({ action: 'getUserLeaveRequests', empId: d.id }),
            window.callAPI({ action: 'getHolidayCampaigns' }),
            window.callAPI({ action: 'getHolidayPlanResponses', empId: d.id })
        ]);

        if (warnRes.status === 'fulfilled') {
            window.globalUserWarnings = (warnRes.value || []).filter(w => w.empId === d.id);
            document.getElementById('u_warnCountBadge').innerText = window.globalUserWarnings.length;
            const mWarn = document.getElementById('u_warnCountBadge_m');
            if (mWarn) mWarn.innerText = window.globalUserWarnings.length;
            window.u_renderWarningsList();
        }
        if (accRes.status === 'fulfilled') {
            window.globalUserAccidents = accRes.value || [];
            document.getElementById('u_accCountBadge').innerText = window.globalUserAccidents.length;
            const mAcc = document.getElementById('u_accCountBadge_m');
            if (mAcc) mAcc.innerText = window.globalUserAccidents.length;
            window.u_renderAccidentsList();
        }
        if (payRes.status === 'fulfilled') {
            window.globalUserPayslips = payRes.value || [];
            document.getElementById('u_payslipCountBadge').innerText = window.globalUserPayslips.length;
            const mPay = document.getElementById('u_payslipCountBadge_m');
            if (mPay) mPay.innerText = window.globalUserPayslips.length;
            window.u_renderPayslipsList();
        }
        if (evalRes.status === 'fulfilled') {
            window.globalUserEvals = evalRes.value || [];
            // นับจำนวนรอบเดือนที่มีผลประเมินแทนจำนวนรายการดิบ เพื่อให้อ่านเข้าใจง่าย (หรือแสดงจำนวนรายการทั้งหมดหากต้องการ)
            const monthCount = new Set(window.globalUserEvals.map(x => x.monthYear).filter(Boolean)).size;
            const badgeCount = monthCount || window.globalUserEvals.length;
            document.getElementById('u_evalCountBadge').innerText = badgeCount;
            const mEval = document.getElementById('u_evalCountBadge_m');
            if (mEval) mEval.innerText = badgeCount;
            window.u_renderEvalsList();
        }
        if (setRes.status === 'fulfilled') {
            const s = setRes.value;
            const lSel = document.getElementById('u_licType');
            if (lSel) lSel.innerHTML = '<option value="">- เลือก -</option>' + (s.licenseTypes || []).map(t => `<option value="${t}">${t}</option>`).join('');
            const hSel = document.getElementById('u_ssoHosp');
            if (hSel) hSel.innerHTML = '<option value="">- เลือก -</option>' + (s.hospitals || []).map(h => `<option value="${h}">${h}</option>`).join('');
        }
        if (leaveSetRes.status === 'fulfilled') {
            const arr = leaveSetRes.value || [];
            const sat = arr.find(x => x.setting_name === 'baseSaturdayOff');
            if (sat) window.u_baseSaturdayOff = sat.value || '';
            const hol = arr.find(x => x.setting_name === 'holidays');
            if (hol) {
                try {
                    window.u_holidayDataMap = JSON.parse(hol.value || '[]');
                    window.u_annualHolidays = window.u_holidayDataMap.map(h => h.date);
                } catch (e) {}
            }
            const locs = arr.find(x => x.setting_name === 'locations');
            if (locs) {
                try {
                    const parsed = JSON.parse(locs.value || '[]');
                    if (parsed.length) window.u_locationsList = parsed;
                } catch (e) {}
            }
        }
        if (leaveReqRes.status === 'fulfilled') {
            window.myLeaveHistory = leaveReqRes.value || [];
        }

        window.u_initLeaveSystem(d);
        window.u_renderLeaveBalance();
        window.u_renderLeaveHistory();

        const camps = campRes.status === 'fulfilled' ? (campRes.value || []) : [];
        const resps = respRes.status === 'fulfilled' ? (respRes.value || []) : [];
        window.u_checkAndRenderHolidayCampaign(camps, resps, acceptedRules);
    } catch (err) {
        if (loader) loader.innerHTML = `<div class="text-danger">โหลดข้อมูลไม่สำเร็จ: ${err.message}</div>`;
    }
};

window.u_openCertModal = function() {
    const d = window.currentUserData;
    if (!d || !d.id) return Swal.fire('ผิดพลาด', 'ไม่พบข้อมูลพนักงาน', 'error');
    if (d.status && d.status !== 'Active') {
        return Swal.fire('ไม่สามารถขอเอกสารได้', 'สงวนสิทธิ์เฉพาะพนักงานที่ทำงานปกติ (Active) เท่านั้น', 'warning');
    }
    document.getElementById('certRequestForm')?.reset();
    document.getElementById('u_cert_fullname').value = d.name || '';
    document.getElementById('u_cert_position').value = d.position || 'พนักงาน';
    const other = document.getElementById('u_cert_purpose_other');
    if (other) { other.classList.add('d-none'); other.required = false; other.value = ''; }
    const modalEl = document.getElementById('certRequestModal');
    if (modalEl) (bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl)).show();
    window.u_loadMyCertRequests();
};

window.u_toggleCertPurposeOther = function() {
    const sel = document.getElementById('u_cert_purpose_select');
    const other = document.getElementById('u_cert_purpose_other');
    if (!sel || !other) return;
    const isOther = sel.value === 'อื่นๆ';
    other.classList.toggle('d-none', !isOther);
    other.required = isOther;
    if (isOther) other.focus(); else other.value = '';
};

window.u_submitCertRequest = async function(e) {
    e.preventDefault();
    const d = window.currentUserData;
    const selVal = document.getElementById('u_cert_purpose_select').value;
    const otherVal = document.getElementById('u_cert_purpose_other').value.trim();
    const purpose = selVal === 'อื่นๆ' ? otherVal : selVal;
    if (!purpose) return Swal.fire('แจ้งเตือน', 'กรุณาระบุวัตถุประสงค์', 'warning');

    const btn = document.getElementById('btnUserSubmitCert');
    btn.disabled = true; btn.innerHTML = 'กำลังส่งคำขอ...';
    try {
        const res = await window.callAPI({
            action: 'requestWorkCert',
            payload: { empId: d.id, empName: d.name, position: d.position || 'พนักงาน', startDate: window.formatDate(d.startDate), purpose }
        });
        if (res.success) {
            Swal.fire('ส่งคำขอสำเร็จ', 'คำขอถูกส่งไปยังฝ่ายบุคคลเพื่อพิจารณาแล้ว', 'success');
            document.getElementById('certRequestForm').reset();
            document.getElementById('u_cert_fullname').value = d.name || '';
            document.getElementById('u_cert_position').value = d.position || 'พนักงาน';
            document.getElementById('u_cert_purpose_other').classList.add('d-none');
            window.u_loadMyCertRequests();
        } else Swal.fire('ผิดพลาด', res.message, 'error');
    } finally {
        btn.disabled = false; btn.innerHTML = 'ส่งคำขออนุมัติ';
    }
};

window.u_loadMyCertRequests = async function() {
    const cont = document.getElementById('u_certHistoryList');
    if (!cont || !window.currentUserData?.id) return;
    cont.innerHTML = '<div class="text-center text-muted py-3 small">กำลังโหลด...</div>';
    const list = await window.callAPI({ action: 'getCertRequests', role: 'User', empId: window.currentUserData.id });
    window.myCertRequests = list || [];
    if (!window.myCertRequests.length) {
        cont.innerHTML = '<div class="text-center text-muted py-4 small">ยังไม่มีประวัติการขอหนังสือรับรอง</div>';
        return;
    }
    const now = new Date(); now.setHours(0, 0, 0, 0);
    cont.innerHTML = window.myCertRequests.map((item, idx) => {
        const isExpired = item.expireDateRaw && !isNaN(new Date(item.expireDateRaw)) && now > new Date(item.expireDateRaw);
        let badge = '', action = '', info = '';
        if (item.status === 'Pending') {
            badge = '<span class="badge bg-warning text-dark rounded-pill px-3">รออนุมัติ</span>';
        } else if (item.status === 'Approved') {
            if (isExpired) {
                badge = '<span class="badge bg-secondary rounded-pill px-3">หมดอายุแล้ว</span>';
            } else {
                badge = '<span class="badge bg-success text-dark rounded-pill px-3">อนุมัติแล้ว</span>';
                action = item.pdfUrl && item.pdfUrl.startsWith('http')
                    ? `<a href="${item.pdfUrl}" target="_blank" class="btn btn-sm btn-success text-dark fw-bold rounded-pill px-3">เปิดดู PDF</a>`
                    : `<button type="button" onclick="window.printWorkCertOnFly(window.myCertRequests[${idx}])" class="btn btn-sm btn-success text-dark fw-bold rounded-pill px-3"><i class="bi bi-printer me-1"></i>พิมพ์ PDF</button>`;
            }
            info = `<div class="small text-info mt-1">ออก: ${item.issueDate} | ใช้ได้ถึง: ${item.expireDate}</div>`;
        } else {
            badge = '<span class="badge bg-danger rounded-pill px-3">ไม่อนุมัติ</span>';
            if (item.rejectReason) info = `<div class="small text-danger mt-1">เหตุผล: ${item.rejectReason}</div>`;
        }
        return `<div class="history-item border-start border-4 border-success p-3 mb-2">
            <div class="d-flex justify-content-between align-items-center mb-1">
                <div><span class="font-monospace text-success fw-bold me-2">${item.reqId}</span><small class="text-muted">${item.reqDate}</small></div>
                ${badge}
            </div>
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
                <div><div class="small text-light"><b>วัตถุประสงค์:</b> ${item.purpose}</div>${info}</div>
                <div>${action}</div>
            </div>
        </div>`;
    }).join('');
};

window.u_initLeaveSystem = function(d) {
    const sel = document.getElementById('u_leaveType');
    if (sel) {
        const specs = ['ลาบวช', 'ลาช่วยภรรยาคลอดบุตร', 'ลาคลอด', 'แจ้งมาทำงานวันหยุด', 'สลับวันหยุด'];
        for (let i = sel.options.length - 1; i >= 0; i--) {
            if (specs.includes(sel.options[i].value)) sel.remove(i);
        }
        if (d.gender === 'ชาย') {
            sel.add(new Option('ลาบวช', 'ลาบวช'));
            sel.add(new Option('ลาช่วยภรรยาคลอดบุตร', 'ลาช่วยภรรยาคลอดบุตร'));
        } else if (d.gender === 'หญิง') {
            sel.add(new Option('ลาคลอด', 'ลาคลอด'));
        }
        if (d.canSwapHoliday) {
            sel.add(new Option('แจ้งมาทำงานวันหยุด (เพื่อสะสมสิทธิ์)', 'แจ้งมาทำงานวันหยุด'));
            sel.add(new Option('ใช้สิทธิ์สลับวันหยุด', 'สลับวันหยุด'));
        }
    }
    const locSel = document.getElementById('u_leaveLocation');
    if (locSel) {
        const prev = locSel.value;
        locSel.innerHTML = '<option value="">-- กรุณาเลือกสถานที่ --</option>' + window.u_locationsList.map(l => `<option value="${l}">${l}</option>`).join('');
        if (prev) locSel.value = prev;
    }
};

window.u_isAltSatOff = function(targetDateObj) {
    if (targetDateObj.getDay() !== 6 || !window.u_baseSaturdayOff) return false;
    const base = new Date(window.u_baseSaturdayOff); base.setHours(0, 0, 0, 0);
    const t = new Date(targetDateObj); t.setHours(0, 0, 0, 0);
    return Math.abs(Math.floor(Math.round((t - base) / 86400000) / 7)) % 2 === 0;
};

window.u_calcRawDays = function(sDate, eDate, unit, type) {
    if (!sDate || !eDate) return 0;
    let d = 0;
    const curr = new Date(sDate), end = new Date(eDate);
    const isEarn = type === 'แจ้งมาทำงานวันหยุด';
    const isAltSat = window.currentUserData && window.currentUserData.isAltSat;
    while (curr <= end) {
        const iso = curr.toISOString().split('T')[0];
        const isHol = curr.getDay() === 0 || (isAltSat && window.u_isAltSatOff(curr)) || window.u_annualHolidays.includes(iso);
        if (isEarn ? isHol : !isHol) d++;
        curr.setDate(curr.getDate() + 1);
    }
    if (d === 1 && unit && unit.startsWith('ครึ่งวัน')) d = 0.5;
    return d;
};

window.u_getAvailableSwapDates = function() {
    const earned = [];
    let usedDays = 0;
    window.myLeaveHistory.forEach(req => {
        if (req.leavetype === 'แจ้งมาทำงานวันหยุด' && req.status === 'Approved') {
            earned.push({ date: req.startdate, days: window.u_calcRawDays(req.startdate, req.enddate, req.leaveunit, req.leavetype) });
        }
        if (req.leavetype === 'สลับวันหยุด' && ['Approved', 'Pending'].includes(req.status)) {
            usedDays += window.u_calcRawDays(req.startdate, req.enddate, req.leaveunit, req.leavetype);
        }
    });
    earned.sort((a, b) => new Date(a.date) - new Date(b.date));
    const rem = [];
    for (const item of earned) {
        if (usedDays >= item.days) usedDays -= item.days;
        else if (usedDays > 0) { rem.push({ date: item.date, days: item.days - usedDays }); usedDays = 0; }
        else rem.push(item);
    }
    return rem;
};

window.u_manageFormLogic = function() {
    const s = document.getElementById('u_leaveStartDate').value;
    const eEl = document.getElementById('u_leaveEndDate');
    const u = document.getElementById('u_leaveUnit').value;
    if (u.startsWith('ครึ่งวัน') && s) { eEl.value = s; eEl.disabled = true; } else eEl.disabled = false;
    const e = eEl.value, type = document.getElementById('u_leaveType').value;
    const totalEl = document.getElementById('u_totalLeaveDays'), swapBox = document.getElementById('u_swapInfoContainer');

    if (!s || !e) { totalEl.innerText = '0'; swapBox.style.display = 'none'; window.u_needFutureSwapDate = false; return; }
    const days = window.u_calcRawDays(s, e, u, type);
    totalEl.innerText = days;

    if (type === 'สลับวันหยุด' && days > 0) {
        swapBox.style.display = 'block';
        const avail = window.u_getAvailableSwapDates();
        let left = days;
        const usedDates = [];
        for (const a of avail) {
            if (left <= 0) break;
            usedDates.push(new Date(a.date).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }));
            left -= a.days;
        }
        let html = usedDates.length ? `✅ ใช้สิทธิ์สะสมของวันที่: <b>${usedDates.join(', ')}</b>` : '';
        if (left > 0) {
            window.u_needFutureSwapDate = true;
            html += `<br><span class="text-danger">⚠️ สิทธิ์สะสมไม่พอ (ขาด ${left} วัน) กรุณาเลือกวันที่จะมาทำแทนด้านล่าง</span>`;
            document.getElementById('u_futureSwapWrapper').style.display = 'block';
        } else {
            window.u_needFutureSwapDate = false;
            document.getElementById('u_futureSwapWrapper').style.display = 'none';
        }
        document.getElementById('u_swapAvailableText').innerHTML = html;
        window.u_currentSwapUsedText = usedDates.join(', ');
    } else {
        swapBox.style.display = 'none';
        window.u_needFutureSwapDate = false;
    }
};

window.u_submitLeaveForm = async function() {
    const data = {
        empId: window.currentUserData.id,
        leaveType: document.getElementById('u_leaveType').value,
        leaveUnit: document.getElementById('u_leaveUnit').value,
        startDate: document.getElementById('u_leaveStartDate').value,
        endDate: document.getElementById('u_leaveEndDate').value,
        reason: document.getElementById('u_leaveReason').value.trim(),
        location: document.getElementById('u_leaveLocation').value
    };
    if (!data.location) return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาเลือกสถานที่ปฏิบัติงาน', 'warning');
    if (!data.startDate || !data.reason || document.getElementById('u_totalLeaveDays').innerText === '0') {
        return Swal.fire('ข้อมูลไม่ถูกต้อง', 'กรุณาตรวจสอบวันที่และเหตุผลการลาให้ครบถ้วน', 'warning');
    }
    if (data.leaveType === 'สลับวันหยุด') {
        let prefix = window.u_currentSwapUsedText ? `[ใช้สิทธิ์ของวันที่: ${window.u_currentSwapUsedText}] ` : '';
        if (window.u_needFutureSwapDate) {
            const fd = document.getElementById('u_futureSwapInput').value;
            if (!fd) return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาระบุวันที่จะมาทำแทน', 'warning');
            prefix += `[จะทำแทนวันที่: ${window.formatDate(fd)}] `;
        }
        data.reason = (prefix + '\n' + data.reason).trim();
    }

    Swal.fire({ title: 'กำลังส่งใบลา...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const res = await window.callAPI({ action: 'submitLeaveRequest', data });
    Swal.close();
    if (res.success) {
        const days = window.u_calcRawDays(data.startDate, data.endDate, data.leaveUnit, data.leaveType);
        window.u_showLeavePass({ ...data, days });
        document.getElementById('u_leaveStartDate').value = '';
        document.getElementById('u_leaveEndDate').value = '';
        document.getElementById('u_leaveEndDate').disabled = false;
        document.getElementById('u_leaveReason').value = '';
        document.getElementById('u_totalLeaveDays').innerText = '0';
        window.loadUserData();
    } else Swal.fire('ผิดพลาด', res.message, 'error');
};

window.u_showLeavePass = function(info) {
    const ts = new Date().toLocaleString('th-TH');
    const name = window.currentUserData.name + (window.currentUserData.nickname ? ` (${window.currentUserData.nickname})` : '');
    const html = `
        <div style="background:#fff;color:#333;padding:24px;border:4px solid #10b981;border-radius:18px;text-align:left;font-family:'Prompt';">
            <h4 style="text-align:center;color:#10b981;font-weight:800;margin:0;">VKT LEAVE PASS</h4>
            <hr style="border-top:2px dashed #10b981;">
            <div><b>ผู้ทำรายการ:</b> ${name}</div>
            <div><b>ประเภท:</b> ${info.leaveType} (${info.leaveUnit})</div>
            <div><b>สถานที่:</b> ${info.location}</div>
            <div><b>ระยะเวลา:</b> ${info.startDate} ถึง ${info.endDate}</div>
            <div style="font-size:1.2rem;color:#10b981;font-weight:bold;margin:8px 0;">จำนวน: ${info.days} วัน</div>
            <div style="background:#f8fafc;padding:8px;border-radius:8px;white-space:pre-wrap;font-size:13px;">${info.reason}</div>
            <div style="text-align:right;font-size:11px;color:#888;margin-top:10px;">${ts}</div>
        </div>`;
    Swal.fire({
        html, showCancelButton: true, confirmButtonText: 'บันทึกรูป', cancelButtonText: 'ปิด',
        confirmButtonColor: '#10b981', background: 'transparent', customClass: { popup: 'swal-no-padding' }, padding: 0
    }).then(r => {
        if (!r.isConfirmed) return;
        document.getElementById('capture-content').innerHTML = `
            <div><b>ผู้ทำรายการ:</b> ${name}</div><div><b>ประเภท:</b> ${info.leaveType} (${info.leaveUnit})</div>
            <div><b>สถานที่:</b> ${info.location}</div><div><b>ระยะเวลา:</b> ${info.startDate} ถึง ${info.endDate}</div>
            <div style="color:#10b981;font-size:18px;font-weight:bold;margin:8px 0;">จำนวน: ${info.days} วัน</div>
            <div style="background:#f8fafc;padding:8px;border-radius:8px;white-space:pre-wrap;">${info.reason}</div>`;
        document.getElementById('capture-timestamp').innerText = ts;
        html2canvas(document.getElementById('hidden-capture-frame'), { scale: 2, backgroundColor: '#ffffff' }).then(canvas => {
            Swal.fire({ title: 'บันทึกรูปภาพ', text: 'แตะค้างที่รูปภาพเพื่อบันทึก', imageUrl: canvas.toDataURL('image/png'), confirmButtonText: 'ปิด' });
        });
    });
};

window.u_renderLeaveBalance = function() {
    const cont = document.getElementById('u_balanceContainer');
    if (!cont) return;
    const d = window.currentUserData, curYear = String(new Date().getFullYear());
    let usedVac = 0, usedPerNoDeduct = 0, usedPerDeduct = 0, usedSickNoCert = 0;
    let usedOrd = 0, usedPat = 0, usedMat = 0, earnedSwap = 0, usedSwap = 0;

    window.myLeaveHistory.forEach(req => {
        if (!['Approved', 'Pending'].includes(req.status)) return;
        const days = window.u_calcRawDays(req.startdate, req.enddate, req.leaveunit, req.leavetype);
        const inYear = String(req.startdate || '').startsWith(curYear);
        if (inYear) {
            if (req.leavetype === 'ลาพักร้อน') usedVac += days;
            else if (req.leavetype === 'ลากิจ (ไม่หักเงิน)') usedPerNoDeduct += days;
            else if (req.leavetype === 'ลากิจ (หักเงิน)') usedPerDeduct += days;
            else if (req.leavetype === 'ลาป่วย (ไม่มีใบรับรองแพทย์)') usedSickNoCert += days;
            else if (req.leavetype === 'ลาบวช') usedOrd += days;
            else if (req.leavetype === 'ลาช่วยภรรยาคลอดบุตร') usedPat += days;
            else if (req.leavetype === 'ลาคลอด') usedMat += days;
        }
        if (req.leavetype === 'แจ้งมาทำงานวันหยุด' && req.status === 'Approved') earnedSwap += days;
        if (req.leavetype === 'สลับวันหยุด') usedSwap += days;
    });

    const bal = {
        'ลาพักร้อน': Math.max(0, Number(d.vacationQuota ?? 0) - usedVac),
        'ลากิจ (ไม่หักเงิน)': Math.max(0, Number(d.personalLeaveNoDeductQuota ?? 3) - usedPerNoDeduct),
        'ลากิจ (หักเงิน)': Math.max(0, Number(d.personalLeaveDeductQuota ?? 0) - usedPerDeduct),
        'ลาป่วย (ไม่มีใบรับรองแพทย์)': Math.max(0, Number(d.sickLeaveNoCertQuota ?? 7) - usedSickNoCert),
        'ลาป่วย (มีใบรับรองแพทย์)': 'ตามจริง'
    };

    if (d.gender === 'ชาย') {
        bal['ลาบวช'] = Math.max(0, Number(d.ordinationQuota ?? 15) - usedOrd);
        bal['ลาช่วยภรรยาคลอดบุตร'] = Math.max(0, Number(d.paternityQuota ?? 15) - usedPat);
    } else if (d.gender === 'หญิง') {
        bal['ลาคลอด'] = Math.max(0, Number(d.maternityQuota ?? 120) - usedMat);
    }

    if (d.canSwapHoliday) {
        bal['สลับวันหยุด'] = earnedSwap - usedSwap;
    }

    cont.innerHTML = Object.entries(bal).map(([k, v]) => {
        const isText = typeof v === 'string';
        const valClass = isText ? 'fs-4 text-info' : (v < 0 ? 'fs-2 text-danger' : 'fs-2 text-white');
        return `
        <div class="leave-balance-card p-3 rounded-3 text-center d-flex flex-column justify-content-center" style="background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.25);">
            <div class="fw-bold ${valClass}">${v}</div>
            <div class="small text-light mt-1">${k}</div>
        </div>`;
    }).join('');
};

window.u_renderLeaveHistory = function() {
    const tbody = document.getElementById('u_leaveHistoryTbody');
    if (!tbody) return;
    if (!window.myLeaveHistory.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">ยังไม่มีประวัติการลา</td></tr>';
        return;
    }
    tbody.innerHTML = window.myLeaveHistory.slice(0, 50).map(h => `
        <tr>
            <td class="text-white fw-bold">${h.leavetype}</td>
            <td class="text-muted">${window.formatDate(h.startdate)}</td>
            <td class="text-muted">${window.formatDate(h.enddate)}</td>
            <td><span class="status-pill status-${h.status}">${h.status}</span></td>
            <td class="text-end text-nowrap">
                <button onclick="window.u_openLeaveDetail('${h.requestid}')" class="btn btn-sm btn-outline-info rounded-circle me-1"><i class="bi bi-eye"></i></button>
                ${h.status === 'Pending' ? `<button onclick="window.u_cancelLeaveReq('${h.requestid}')" class="btn btn-sm btn-outline-danger rounded-circle"><i class="bi bi-trash"></i></button>` : ''}
            </td>
        </tr>`).join('');
};

window.u_openLeaveDetail = function(id) {
    const item = window.myLeaveHistory.find(x => x.requestid === id);
    if (!item) return;
    document.getElementById('uhd-id').innerText = item.requestid;
    document.getElementById('uhd-type').innerText = item.leavetype;
    document.getElementById('uhd-location').innerText = item.location || '-';
    document.getElementById('uhd-date').innerText = `${window.formatDate(item.startdate)} ถึง ${window.formatDate(item.enddate)}`;
    document.getElementById('uhd-days').innerText = window.u_calcRawDays(item.startdate, item.enddate, item.leaveunit, item.leavetype) + ' วัน';
    document.getElementById('uhd-status').innerText = item.status;
    document.getElementById('uhd-reason').innerText = item.reason || '-';
    new bootstrap.Modal(document.getElementById('user-history-detail-modal')).show();
};

window.u_cancelLeaveReq = function(id) {
    Swal.fire({ title: `ยกเลิกใบลา ${id}?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'cancelLeaveRequest', requestId: id });
        if (res.success) { Swal.fire('สำเร็จ', 'ยกเลิกแล้ว', 'success'); window.loadUserData(); }
    });
};

window.u_showLeaveRules = function() {
    return Swal.fire({
        icon: 'info',
        iconColor: '#10b981',
        title: '<span class="fw-bold text-white">เงื่อนไขและระเบียบการลา</span>',
        html: `<div class="text-start small text-light" style="line-height: 1.75; font-size: 0.92rem;">
            <p class="mb-2"><b class="text-warning">การลาป่วย :</b> จะต้องแจ้งให้ผู้บังคับบัญชาทราบก่อนเวลา 10.00 น. ของวันที่ลานั้น และ จะต้องเขียนใบลาวันแรกที่กลับเข้ามาทำงาน การลาป่วยตั้งแต่ 3 วันทำงานขึ้นไป ไม่ว่าจะมีวันหยุดคั่นหรือไม่ก็ตามต้องมีใบรับรองของแพทย์</p>
            <p class="mb-3"><b class="text-warning">การลากิจ :</b> จะต้องแจ้งให้ผู้บังคับบัญชาทราบล่วงหน้าก่อนอย่างน้อย 2 วันทำการและต้องได้รับการอนุมัติก่อนจึงจะหยุดงานได้</p>
            <div class="mb-3 ps-2">
                <div>1. การลาจะลาได้ตามระเบียบข้อบังคับของห้างฯ เท่านั้น</div>
                <div>2. โปรดระบุเหตุผลที่ขอลาให้ชัดเจนว่ามีธุรกิจเป็นเรื่องอะไร จำเป็นมากน้อยเพียงใด</div>
                <div>3. การลาหยุดพักผ่อนประจำปีต้องลาล่วงหน้าอย่างน้อย 3 วัน และได้รับอนุมัติแล้วจึงหยุดได้</div>
            </div>
            <div class="p-3 rounded-3" style="background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.45); color: #fca5a5;">
                <b>หมายเหตุ :</b> การลาจะมีผลสมบูรณ์ ต่อเมื่อได้รับการอนุมัติจากผู้บังคับบัญชา หากไม่เขียนนำส่งจะถูกหัก 1,000 บาท/วัน และเมื่อเขียนเสร็จให้นำส่งคืนฝ่ายบุคคล เพื่อใช้เขียนครั้งต่อไป
            </div>
        </div>`,
        confirmButtonText: 'รับทราบและเข้าใจ',
        confirmButtonColor: '#10b981',
        background: '#1e293b',
        color: '#fff',
        width: '560px',
        allowOutsideClick: false
    });
};

window.u_checkAndRenderHolidayCampaign = function(camps, resps, autoPopup = true) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const active = camps.find(c => {
        if (!c.is_active || !c.start_date || !c.end_date) return false;
        const s = new Date(c.start_date), e = new Date(c.end_date);
        return today >= new Date(s.getTime() - 30 * 86400000) && today <= e;
    });
    const banner = document.getElementById('holiday-campaign-banner');
    if (!active || !banner) { window.u_activeCampaign = null; if (banner) banner.style.display = 'none'; return; }

    const myResp = resps.find(r => r.campaign_id === active.campaign_id);
    const sWin = new Date(new Date(active.start_date).getTime() - 10 * 86400000).toISOString().slice(0, 10);
    const eWin = new Date(new Date(active.end_date).getTime() + 10 * 86400000).toISOString().slice(0, 10);
    const hasLeave = window.myLeaveHistory.some(l => ['Approved', 'Pending'].includes(l.status) && l.enddate >= sWin && l.startdate <= eWin);
    const missingLeave = myResp && ['LEAVE_BEFORE', 'LEAVE_AFTER', 'LEAVE_BOTH'].includes(myResp.choice) && !hasLeave;

    window.u_activeCampaign = { ...active, myResp, missingLeave };
    banner.style.display = 'flex';
    const statusEl = document.getElementById('holiday-campaign-status');
    const goBtn = document.getElementById('go-leave-from-banner-btn');
    const chgBtn = document.getElementById('change-holiday-plan-btn');

    if (missingLeave) {
        banner.style.background = 'rgba(239, 68, 68, 0.15)';
        banner.style.borderColor = 'rgba(239, 68, 68, 0.5)';
        statusEl.innerHTML = `<b class="text-danger">⚠️ ${active.campaign_name}:</b> คุณเลือก <b>${U_HOLIDAY_CHOICE_LABELS[myResp.choice]}</b> แต่ยังไม่ได้ลงใบลาจริง`;
        goBtn.style.display = 'inline-block';
        goBtn.onclick = () => {
            window.u_selectMobileTab('tab-btn-leave', '<i class="bi bi-calendar2-week-fill me-2 text-warning"></i> ลางาน');
            setTimeout(() => document.getElementById('u_leaveStartDate')?.focus(), 150);
        };
    } else {
        banner.style.background = 'rgba(16, 185, 129, 0.12)';
        banner.style.borderColor = 'rgba(16, 185, 129, 0.35)';
        goBtn.style.display = 'none';
        statusEl.innerHTML = myResp
            ? `<b>${active.campaign_name}:</b> แผนของคุณคือ <span class="text-success fw-bold">${U_HOLIDAY_CHOICE_LABELS[myResp.choice]}</span> (${myResp.location || '-'})`
            : `<b>${active.campaign_name} (${active.start_date} ถึง ${active.end_date}):</b> <span class="text-warning">ยังไม่ได้เลือกแผนช่วงวันหยุดยาว</span>`;
    }
    chgBtn.innerText = myResp ? 'เปลี่ยนใจ' : 'เลือกแผน';
    chgBtn.onclick = () => window.u_openHolidayCampaignPopup(window.u_activeCampaign);

    if (autoPopup) {
        const dismissKey = `camp_dismiss_${active.campaign_id}`;
        if ((!myResp || missingLeave) && !sessionStorage.getItem(dismissKey)) {
            window.u_openHolidayCampaignPopup(window.u_activeCampaign);
            sessionStorage.setItem(dismissKey, '1');
        }
    }
};

window.u_openHolidayCampaignPopup = async function(camp) {
    const prevChoice = camp.myResp?.choice || '', prevLoc = camp.myResp?.location || '', prevNote = camp.myResp?.note || '';
    const locOpts = '<option value="">-- เลือกลาน --</option>' + window.u_locationsList.map(l => `<option value="${l}" ${l === prevLoc ? 'selected' : ''}>${l}</option>`).join('');
    const radios = Object.entries(U_HOLIDAY_CHOICE_LABELS).map(([k, lbl]) => `
        <label class="d-flex align-items-center gap-2 p-2 mb-2 rounded border border-secondary bg-dark cursor-pointer">
            <input type="radio" name="u_camp_choice" value="${k}" ${k === prevChoice ? 'checked' : ''}>
            <span class="small text-light">${lbl}</span>
        </label>`).join('');

    const res = await Swal.fire({
        title: `แผนวันหยุด: ${camp.campaign_name}`,
        html: `<div class="text-start">
            <div class="small text-info mb-2">ช่วงวันหยุด: ${camp.start_date} ถึง ${camp.end_date}</div>
            <label class="small text-muted mb-1">สถานที่ปฏิบัติงาน (ลาน) *</label>
            <select id="swalCampLoc" class="form-select form-select-sm mb-3">${locOpts}</select>
            ${radios}
            <input id="swalCampNote" class="form-control form-control-sm mt-2" value="${prevNote}" placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)">
        </div>`,
        showCancelButton: true, confirmButtonText: 'ยืนยัน', cancelButtonText: 'ไว้ทีหลัง',
        confirmButtonColor: '#10b981', background: '#1a1a1a', color: '#fff',
        preConfirm: () => {
            const location = document.getElementById('swalCampLoc').value;
            const choice = document.querySelector('input[name="u_camp_choice"]:checked')?.value;
            if (!location) { Swal.showValidationMessage('กรุณาเลือกลาน'); return false; }
            if (!choice) { Swal.showValidationMessage('กรุณาเลือก 1 ตัวเลือก'); return false; }
            return { location, choice, note: document.getElementById('swalCampNote').value.trim() };
        }
    });
    if (!res.isConfirmed) return;
    const apiRes = await window.callAPI({ action: 'submitHolidayPlanChoice', data: { campaignId: camp.campaign_id, empId: window.currentUserData.id, ...res.value } });
    if (apiRes.success) { Swal.fire('สำเร็จ', apiRes.message, 'success'); window.loadUserData(); }
};

window.u_renderUserProfile = function(d) {
    let photoUrl = 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png';
    if (d.docs?.PHOTO?.url) {
        const u = d.docs.PHOTO.url;
        const m = u.includes('drive.google.com') ? u.match(/[-\w]{25,}/) : null;
        photoUrl = m ? `https://drive.google.com/thumbnail?id=${m[0]}&sz=w300-h300` : u;
    }
    const ssoText = (d.ssoHosp && d.ssoHosp !== '-') ? d.ssoHosp : (d.ssoType || '-');
    document.getElementById('userProfileCard').innerHTML = `
        <div class="driver-card text-center overflow-hidden mb-4">
            <div class="driver-card-header">
                <div class="mt-4 mb-3"><img src="${photoUrl}" class="rounded-circle object-fit-cover shadow-lg" style="width:120px;height:120px;border:4px solid var(--logistic-primary);background:#222;"></div>
                <h5 class="fw-bold mb-1 text-white">${d.name}</h5>
                <div class="text-warning small fw-bold mb-2">${d.nickname ? `(${d.nickname})` : ''}</div>
                <span class="badge bg-dark border border-secondary text-light px-3 py-2 rounded-pill">${d.position || '-'}</span>
            </div>
            <div class="p-3 text-start">
                <div class="info-box d-flex justify-content-between"><span class="small text-muted">รหัสพนักงาน</span><span class="font-monospace fw-bold">${d.id}</span></div>
                <div class="info-box d-flex justify-content-between"><span class="small text-muted">เบอร์โทร</span><span class="fw-bold">${d.phone || '-'}</span></div>
                <div class="info-box d-flex justify-content-between"><span class="small text-muted">ทะเบียนรถ</span><span class="text-warning fw-bold">${d.truckPlate || '-'}</span></div>
                <div class="info-box d-flex justify-content-between"><span class="small text-muted">ประกันสังคม</span><span class="text-info fw-bold text-truncate" style="max-width:150px;">${ssoText}</span></div>
                <div class="info-box d-flex justify-content-between"><span class="small text-muted">อายุงาน</span><span class="text-warning fw-bold small">${window.calcTenure(d.startDate)}</span></div>
                <button class="btn btn-outline-warning w-100 rounded-pill mb-3 mt-2 fw-bold" onclick="window.u_openEditModal('${d.id}')"><i class="bi bi-pencil-square me-2"></i>อัปเดตข้อมูลส่วนตัว</button>
                <div class="row g-2">
                    <div class="col-6"><button onclick="window.u_selectMobileTab('tab-btn-leave','<i class=\\'bi bi-calendar2-week-fill me-2 text-warning\\'></i> ลางาน')" class="btn quick-action-btn w-100 py-2"><i class="bi bi-calendar2-week d-block fs-5 text-warning"></i><small>ลางาน</small></button></div>
                    <div class="col-6"><button onclick="window.openAccidentModal()" class="btn quick-action-btn w-100 py-2"><i class="bi bi-cone-striped d-block fs-5 text-danger"></i><small>อุบัติเหตุ</small></button></div>
                    <div class="col-6"><button onclick="window.u_openRepairModal()" class="btn quick-action-btn w-100 py-2"><i class="bi bi-wrench-adjustable d-block fs-5 text-primary"></i><small>แจ้งซ่อม</small></button></div>
                    <div class="col-6"><button onclick="window.u_openYardModal()" class="btn quick-action-btn w-100 py-2"><i class="bi bi-geo-alt d-block fs-5 text-info"></i><small>ลานตู้</small></button></div>
                    <div class="col-12 mt-2"><button onclick="window.u_openCertModal()" class="btn quick-action-btn w-100 py-2" style="border-color: rgba(0,230,118,0.4);"><i class="bi bi-file-earmark-check-fill text-success me-2"></i><small class="fw-bold text-light">ขอหนังสือรับรองการทำงาน</small></button></div>
                </div>
            </div>
        </div>`;
};

window.u_renderPayslipsList = function() {
    const tab = document.getElementById('u_userPayslipListTab');
    if (!window.globalUserPayslips.length) { tab.innerHTML = '<div class="text-center text-muted py-5 small">ยังไม่มีประวัติสลิปเงินเดือน</div>'; return; }
    tab.innerHTML = window.globalUserPayslips.map((p, idx) => `
        <div class="history-item d-flex justify-content-between align-items-center border-start border-4 border-warning">
            <div>
                <div class="text-warning fw-bold">งวดวันที่: ${window.formatDate(p.payDate)}</div>
                <div class="small text-light">รับสุทธิ: <b class="text-white">${window.numberWithCommas(p.netSalary)}</b> บาท</div>
            </div>
            ${p.pdfUrl && p.pdfUrl.startsWith('http')
                ? `<a href="${p.pdfUrl}" target="_blank" class="btn btn-sm btn-warning rounded-pill px-4 fw-bold text-dark">เปิดสลิป</a>`
                : `<button onclick="window.printPayslipOnFly('${p.empId}','${p.payMonth}',window.globalUserPayslips[${idx}])" class="btn btn-sm btn-warning rounded-pill px-4 fw-bold text-dark"><i class="bi bi-printer me-1"></i>พิมพ์สลิป</button>`}
        </div>`).join('');
};

window.u_renderDocs = function(d) {
    const docTypes = [
        { key: 'PHOTO', name: 'รูปถ่ายหน้าตรง' }, { key: 'ID_CARD', name: 'สำเนาบัตรประชาชน' },
        { key: 'LICENSE', name: 'ใบอนุญาตขับขี่' }, { key: 'HOUSE_REG', name: 'สำเนาทะเบียนบ้าน' },
        { key: 'PASSPORT', name: 'หนังสือเดินทาง' }, { key: 'CRIMINAL_RECORD', name: 'ประวัติอาชญากรรม' },
        { key: 'HEALTH_CHECK', name: 'ใบตรวจสุขภาพ' }, { key: 'EDU_CERT', name: 'วุฒิการศึกษา' }
    ];
    let cnt = 0;
    document.getElementById('u_userDocList').innerHTML = docTypes.map((t, i) => {
        const url = d.docs?.[t.key]?.url;
        if (url) cnt++;
        return `<div class="col-md-6"><div class="upload-zone">
            <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="small fw-bold text-light">${t.name}</span>
                ${url ? `<button onclick="window.openPreview('${url}')" class="btn btn-sm btn-outline-success rounded-pill py-0 px-2">ดูไฟล์</button>` : '<span class="small text-muted">ยังไม่มีไฟล์</span>'}
            </div>
            <input type="file" class="form-control form-control-sm" id="u_doc_${i}" onchange="window.u_handleSingleUpload('${t.key}','u_doc_${i}')">
        </div></div>`;
    }).join('');
    document.getElementById('u_docCountBadge').innerText = `${cnt}/${docTypes.length}`;
    const mDoc = document.getElementById('u_docCountBadge_m');
    if (mDoc) mDoc.innerText = `${cnt}/${docTypes.length}`;
};

window.u_handleSingleUpload = async function(docKey, inputId) {
    const inp = document.getElementById(inputId);
    if (!inp?.files?.length) return;
    Swal.fire({ title: 'กำลังย่อรูปและอัปโหลด...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
        const res = await window.callAPI({
            action: 'handleEmployeeSave', mode: 'edit',
            form: {
                empId: window.currentUserData.id, currentUserRole: 'User', password: window.currentUserData.password,
                phone: window.currentUserData.phone, birthDate: window.currentUserData.birthDate, address: window.currentUserData.address,
                nickname: window.currentUserData.nickname, ssoHosp: window.currentUserData.ssoHosp, idExp: window.currentUserData.idExp,
                licExp: window.currentUserData.licExp, idCardNum: window.currentUserData.idCardNum, licNum: window.currentUserData.licNum,
                licType: window.currentUserData.licType, files: { [docKey]: inp.files[0] }
            }
        });
        inp.value = '';
        if (res.success) { Swal.fire('สำเร็จ', 'อัปโหลดเรียบร้อย', 'success'); window.loadUserData(); }
        else Swal.fire('ผิดพลาด', res.message, 'error');
    } catch (e) { Swal.fire('ผิดพลาด', e.message, 'error'); }
};

window.u_renderWarningsList = function() {
    const lim = document.getElementById('u_warnLimit')?.value || '10';
    const list = lim === 'all' ? window.globalUserWarnings : window.globalUserWarnings.slice(0, Number(lim));
    document.getElementById('u_userWarningListTab').innerHTML = list.length ? list.map(w => `
        <div class="history-item border-start border-4 border-danger d-flex justify-content-between align-items-center">
            <div><div class="text-danger fw-bold">${w.docNo} (${window.formatDate(w.issueDate)})</div><div class="small text-light">${w.offense1}</div></div>
            ${w.pdfUrl && w.pdfUrl.startsWith('http') ? `<button onclick="window.openPreview('${w.pdfUrl}')" class="btn btn-sm btn-outline-danger rounded-pill px-3">ดูเอกสาร</button>` : ''}
        </div>`).join('') : '<div class="text-center text-muted py-5 small">ไม่มีประวัติใบเตือน</div>';
};

window.u_renderAccidentsList = function() {
    const lim = document.getElementById('u_accLimit')?.value || '10';
    const list = lim === 'all' ? window.globalUserAccidents : window.globalUserAccidents.slice(0, Number(lim));
    document.getElementById('u_userAccidentListTab').innerHTML = list.length ? list.map(a => `
        <div class="history-item border-start border-4 border-info">
            <div class="d-flex justify-content-between mb-1"><span class="text-info font-monospace fw-bold">${a.docNo}</span><span class="badge bg-dark">${a.status}</span></div>
            <div class="small text-light">${a.accDate} ${a.accTime} | ${a.location} | ${a.cause}</div>
        </div>`).join('') : '<div class="text-center text-muted py-5 small">ไม่มีประวัติอุบัติเหตุ</div>';
};

window.u_formatMonthThai = function(ym) {
    if (!ym || !ym.includes('-')) return ym || '-';
    const [y, m] = ym.split('-');
    const months = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    const mIdx = parseInt(m, 10) - 1;
    const thYear = parseInt(y, 10) + 543;
    return mIdx >= 0 && mIdx < 12 ? `${months[mIdx]} ${thYear}` : ym;
};

window.u_renderEvalsList = function() {
    const tab = document.getElementById('u_userEvalListTab');
    if (!tab) return;
    if (!window.globalUserEvals.length) {
        tab.innerHTML = '<div class="text-center text-muted py-5 small"><i class="bi bi-stars fs-2 d-block mb-2 opacity-50"></i>ยังไม่มีประวัติการประเมิน</div>';
        return;
    }

    const grouped = {};
    let allScoreSum = 0, allScoreCnt = 0;

    window.globalUserEvals.forEach(e => {
        const key = e.monthYear || 'ไม่ระบุเดือน';
        if (!grouped[key]) grouped[key] = { items: [], sum: 0, cnt: 0, naCnt: 0 };
        grouped[key].items.push(e);
        const sc = parseFloat(e.score);
        if (e.status !== 'ไม่ได้ประสานงาน' && !isNaN(sc)) {
            grouped[key].sum += sc;
            grouped[key].cnt++;
            allScoreSum += sc;
            allScoreCnt++;
        } else {
            grouped[key].naCnt++;
        }
    });

    const sortedMonths = Object.keys(grouped).sort().reverse();
    const overallAvg = allScoreCnt ? (allScoreSum / allScoreCnt).toFixed(2) : '-';
    const latestGroup = grouped[sortedMonths[0]];
    const latestAvg = latestGroup && latestGroup.cnt ? (latestGroup.sum / latestGroup.cnt).toFixed(2) : '-';

    const getGradeMeta = (avgNum) => {
        if (isNaN(avgNum)) return { label: 'ไม่มีคะแนน', color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.3)' };
        if (avgNum >= 9) return { label: 'ดีเยี่ยม', color: '#10b981', bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.35)' };
        if (avgNum >= 7.5) return { label: 'ดีมาก', color: '#38bdf8', bg: 'rgba(56,189,248,0.12)', border: 'rgba(56,189,248,0.35)' };
        if (avgNum >= 5) return { label: 'ปานกลาง', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.35)' };
        return { label: 'ควรปรับปรุง', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.35)' };
    };

    const summaryHtml = `
        <div class="row g-2 mb-4">
            <div class="col-4">
                <div class="p-3 rounded-3 text-center h-100" style="background: linear-gradient(145deg, rgba(16,185,129,0.16), rgba(16,185,129,0.04)); border: 1px solid rgba(16,185,129,0.3);">
                    <div class="small text-secondary mb-1">คะแนนเฉลี่ยสะสม</div>
                    <div class="fw-bold fs-3 text-success">${overallAvg}<small class="fs-6 text-muted">/10</small></div>
                </div>
            </div>
            <div class="col-4">
                <div class="p-3 rounded-3 text-center h-100" style="background: linear-gradient(145deg, rgba(245,158,11,0.16), rgba(245,158,11,0.04)); border: 1px solid rgba(245,158,11,0.3);">
                    <div class="small text-secondary mb-1">เดือนล่าสุด</div>
                    <div class="fw-bold fs-3 text-warning">${latestAvg}<small class="fs-6 text-muted">/10</small></div>
                </div>
            </div>
            <div class="col-4">
                <div class="p-3 rounded-3 text-center h-100" style="background: linear-gradient(145deg, rgba(56,189,248,0.16), rgba(56,189,248,0.04)); border: 1px solid rgba(56,189,248,0.3);">
                    <div class="small text-secondary mb-1">รอบที่ประเมิน</div>
                    <div class="fw-bold fs-3 text-info">${sortedMonths.length} <small class="fs-6 text-muted">เดือน</small></div>
                </div>
            </div>
        </div>
    `;

    const cardsHtml = sortedMonths.map(m => {
        const g = grouped[m];
        const avgNum = g.cnt ? (g.sum / g.cnt) : NaN;
        const avgText = g.cnt ? avgNum.toFixed(2) : '-';
        const pct = g.cnt ? Math.min(100, Math.max(0, avgNum * 10)) : 0;
        const meta = getGradeMeta(avgNum);

        // เรียงรายการที่มีคะแนนขึ้นก่อน ตามด้วยไม่ได้ประสานงาน โดยไม่แสดงชื่อผู้ประเมิน
        const sortedItems = [...g.items].sort((a, b) => {
            const aNA = a.status === 'ไม่ได้ประสานงาน' ? 1 : 0;
            const bNA = b.status === 'ไม่ได้ประสานงาน' ? 1 : 0;
            if (aNA !== bNA) return aNA - bNA;
            return (parseFloat(b.score) || 0) - (parseFloat(a.score) || 0);
        });

        const rowsHtml = sortedItems.map((item, idx) => {
            const isNA = item.status === 'ไม่ได้ประสานงาน' || isNaN(parseFloat(item.score));
            const sc = parseFloat(item.score);
            const itemPct = !isNA ? Math.min(100, Math.max(0, sc * 10)) : 0;
            const barColor = sc >= 8 ? '#10b981' : (sc >= 5 ? '#f59e0b' : '#ef4444');
            const cleanComment = (item.comment && item.comment !== '-') ? item.comment.trim() : '';

            return `
                <div class="p-2 px-3 rounded-3 mb-2" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07);">
                    <div class="d-flex justify-content-between align-items-center gap-2">
                        <div class="d-flex align-items-center gap-2">
                            <span class="rounded-circle d-inline-flex align-items-center justify-content-center text-secondary" style="width:26px;height:26px;background:rgba(255,255,255,0.06);font-size:0.8rem;">
                                <i class="bi bi-person-fill-lock"></i>
                            </span>
                            <span class="small text-light fw-semibold">ผู้ประเมินท่านที่ ${idx + 1}</span>
                        </div>
                        ${isNA
                            ? `<span class="badge bg-secondary bg-opacity-25 text-secondary border border-secondary border-opacity-25 rounded-pill px-2 py-1">ไม่ได้ประสานงาน</span>`
                            : `<div class="d-flex align-items-center gap-2" style="min-width: 140px; justify-content: flex-end;">
                                <div class="progress flex-grow-1" style="height: 6px; background: rgba(255,255,255,0.08); max-width: 80px;">
                                    <div class="progress-bar rounded-pill" style="width: ${itemPct}%; background: ${barColor};"></div>
                                </div>
                                <span class="fw-bold small text-white font-monospace" style="min-width:44px; text-align:right;">${sc}/10</span>
                               </div>`
                        }
                    </div>
                    ${cleanComment ? `<div class="mt-2 ps-4 small text-info"><i class="bi bi-chat-quote-fill me-1 opacity-75"></i>"${cleanComment}"</div>` : ''}
                </div>`;
        }).join('');

        return `
            <div class="p-3 p-md-4 mb-3 rounded-4" style="background: rgba(15,23,42,0.55); border: 1px solid ${meta.border}; box-shadow: 0 6px 20px rgba(0,0,0,0.25);">
                <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                    <div>
                        <div class="d-flex align-items-center gap-2">
                            <span class="fw-bold text-white fs-6"><i class="bi bi-calendar3 text-warning me-2"></i>${window.u_formatMonthThai(m)}</span>
                            <span class="badge rounded-pill px-2 py-1" style="background:${meta.bg}; color:${meta.color}; border:1px solid ${meta.border};">${meta.label}</span>
                        </div>
                        <div class="small text-secondary mt-1">
                            ประเมินให้คะแนน ${g.cnt} ท่าน ${g.naCnt ? `• ไม่ได้ประสานงาน ${g.naCnt} ท่าน` : ''}
                        </div>
                    </div>
                    <div class="text-end">
                        <div class="fw-bold fs-4 lh-1" style="color:${meta.color};">${avgText} <small class="fs-6 text-secondary">/ 10</small></div>
                        <small class="text-muted" style="font-size: 0.72rem;">คะแนนเฉลี่ยประจำเดือน</small>
                    </div>
                </div>

                <div class="progress mb-3 rounded-pill" style="height: 8px; background: rgba(255,255,255,0.07);">
                    <div class="progress-bar rounded-pill" role="progressbar" style="width: ${pct}%; background: ${meta.color};"></div>
                </div>

                <div>${rowsHtml}</div>
            </div>
        `;
    }).join('');

    tab.innerHTML = summaryHtml + cardsHtml;
};

window.u_loadContacts = async function() {
    const tab = document.getElementById('u_contactListTab');
    tab.innerHTML = '<div class="text-center py-4 text-muted">กำลังโหลด...</div>';
    const res = await window.callAPI({ action: 'getContactData' });
    tab.innerHTML = res.length ? '<div class="row g-3">' + res.map(c => `
        <div class="col-md-6"><div class="p-3 rounded-3 bg-black bg-opacity-50 border border-secondary border-opacity-25">
            <span class="badge bg-warning text-dark mb-2">${c.group}</span>
            <div class="fw-bold text-white">${c.name} ${c.nickname ? `(${c.nickname})` : ''}</div>
            <div class="small text-secondary mb-2">${c.position}</div>
            <a href="tel:${c.phone}" class="btn btn-sm btn-outline-success w-100 rounded-pill"><i class="bi bi-telephone-fill me-1"></i>${c.phone}</a>
        </div></div>`).join('') + '</div>' : '<div class="text-center py-4 text-muted">ไม่มีข้อมูลผู้ติดต่อ</div>';
};

window.u_openEditModal = function() {
    const d = window.currentUserData;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    set('u_empId', d.id); set('u_role', d.role); set('u_empStatus', d.status); set('u_username', d.username); set('u_startDate', window.safeDate(d.startDate));
    set('u_fullname', d.name); set('u_gender', d.gender); set('u_ssoType', d.ssoType); set('u_nickname', d.nickname); set('u_phone', d.phone);
    set('u_password', d.password); set('u_birthDate', window.safeDate(d.birthDate)); set('u_address', d.address);
    set('u_idCardNum', d.idCardNum); set('u_idExp', window.safeDate(d.idExp)); set('u_licNum', d.licNum); set('u_licExp', window.safeDate(d.licExp));
    set('u_licType', d.licType); set('u_ssoHosp', d.ssoHosp);
    new bootstrap.Modal(document.getElementById('u_empModal')).show();
};

window.u_submitEmpForm = async function(e) {
    e.preventDefault();
    const g = id => document.getElementById(id)?.value || '';
    const res = await window.callAPI({
        action: 'handleEmployeeSave', mode: 'edit',
        form: {
            empId: g('u_empId'), currentUserRole: 'User', password: g('u_password'), phone: g('u_phone'), birthDate: g('u_birthDate'),
            address: g('u_address'), nickname: g('u_nickname'), ssoHosp: g('u_ssoHosp'), idExp: g('u_idExp'), licExp: g('u_licExp'),
            idCardNum: g('u_idCardNum'), licNum: g('u_licNum'), licType: g('u_licType')
        }
    });
    if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); bootstrap.Modal.getInstance(document.getElementById('u_empModal'))?.hide(); window.loadUserData(); }
    else Swal.fire('ผิดพลาด', res.message, 'error');
};

window.u_openEvaluationModal = async function() {
    const d = new Date();
    document.getElementById('u_evalMonth').value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    new bootstrap.Modal(document.getElementById('u_evaluationModal')).show();
    window.globalEvalDrivers = await window.callAPI({ action: 'getEmployeesToEvaluate', position: window.currentUserData.position });
    const posSet = new Set();
    window.globalEvalDrivers.forEach(x => (x.position || '').split(',').forEach(p => { if (p.trim()) posSet.add(p.trim()); }));
    document.getElementById('u_evalPositionFilter').innerHTML = '<option value="all">ทุกตำแหน่ง</option>' + Array.from(posSet).sort().map(p => `<option value="${p}">${p}</option>`).join('');
    window.u_checkCurrentMonthEvalStatus();
};

window.u_checkCurrentMonthEvalStatus = async function() {
    const m = document.getElementById('u_evalMonth')?.value || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const res = await window.callAPI({ action: 'checkEvaluationStatus', payload: { monthYear: m, evaluatorId: window.currentUserData.id } });
    window.u_evaluatedDriverIds = (res.evaluatedDriverIds || []).map(String);
    const pending = window.globalEvalDrivers.filter(x => !window.u_evaluatedDriverIds.includes(String(x.id)));
    const badge = document.getElementById('u_evalStatusBadge');
    if (badge && window.globalEvalDrivers.length) {
        badge.className = pending.length === 0 ? 'badge bg-success ms-2' : 'badge bg-danger ms-2';
        badge.innerText = pending.length === 0 ? 'ครบแล้ว' : `เหลือ ${pending.length} คน`;
    }
    const listEl = document.getElementById('u_evalDriverList');
    if (!listEl) return;
    listEl.innerHTML = pending.length ? pending.map((drv, i) => `
        <div class="eval-driver-card p-3 mb-2" data-position="${drv.position}">
            <div class="d-flex justify-content-between align-items-center mb-2">
                <div><b>${i + 1}. ${drv.name}</b> <small class="text-warning">${drv.nickname !== '-' ? `(${drv.nickname})` : ''}</small><div class="small text-muted">${drv.position}</div></div>
                <div class="form-check form-switch"><input class="form-check-input eval-na-check" type="checkbox" onchange="window.u_toggleEvalNA(this,'${drv.id}')"><label class="small ms-1">ไม่ได้ประสานงาน</label></div>
            </div>
            <div class="d-flex justify-content-between small mb-1"><span>คะแนน (0-10)</span><span class="badge bg-secondary" id="score_val_${drv.id}">เลื่อนให้คะแนน</span></div>
            <input type="range" class="eval-range eval-score-input" min="0" max="10" value="0" data-id="${drv.id}" data-name="${drv.name}" data-touched="false" oninput="this.setAttribute('data-touched','true');this.classList.add('touched');document.getElementById('score_val_${drv.id}').innerText=this.value+' คะแนน';document.getElementById('score_val_${drv.id}').className='badge bg-success';">
            <input type="text" class="form-control form-control-sm eval-comment-input mt-2" placeholder="คอมเมนต์ (ไม่บังคับ)">
        </div>`).join('') : '<div class="text-center text-success py-4 fw-bold">ประเมินครบทุกคนแล้วในเดือนนี้</div>';
};

window.u_filterEvalDrivers = function() {
    const f = document.getElementById('u_evalPositionFilter').value;
    document.querySelectorAll('.eval-driver-card').forEach(r => { r.style.display = (f === 'all' || (r.getAttribute('data-position') || '').includes(f)) ? 'block' : 'none'; });
};

window.u_setAllVisibleToNA = function() {
    document.querySelectorAll('.eval-driver-card').forEach(r => {
        if (r.style.display === 'none') return;
        const cb = r.querySelector('.eval-na-check'), inp = r.querySelector('.eval-score-input');
        if (cb && inp && !cb.checked && inp.getAttribute('data-touched') !== 'true') { cb.checked = true; window.u_toggleEvalNA(cb, inp.getAttribute('data-id')); }
    });
};

window.u_toggleEvalNA = function(cb, id) {
    const row = cb.closest('.eval-driver-card'), inp = row.querySelector('.eval-score-input'), disp = document.getElementById('score_val_' + id);
    inp.disabled = cb.checked; disp.innerText = cb.checked ? 'ไม่ได้ประสานงาน' : 'เลื่อนให้คะแนน'; row.style.opacity = cb.checked ? '0.5' : '1';
};

window.u_saveEvaluations = async function() {
    const m = document.getElementById('u_evalMonth').value, evals = [];
    let untouched = 0;
    document.querySelectorAll('.eval-driver-card').forEach(row => {
        const inp = row.querySelector('.eval-score-input'), cb = row.querySelector('.eval-na-check'), cmt = row.querySelector('.eval-comment-input').value.trim();
        if (cb.checked) evals.push({ driverId: inp.dataset.id, driverName: inp.dataset.name, score: '-', status: 'ไม่ได้ประสานงาน', comment: cmt });
        else if (inp.getAttribute('data-touched') === 'true') evals.push({ driverId: inp.dataset.id, driverName: inp.dataset.name, score: Number(inp.value), status: 'ประเมินแล้ว', comment: cmt });
        else untouched++;
    });
    if (untouched > 0) return Swal.fire('ประเมินไม่ครบ', 'กรุณาให้คะแนนหรือติ๊กไม่ได้ประสานงานให้ครบทุกคน', 'warning');
    if (!evals.length) return;
    const res = await window.callAPI({ action: 'submitEvaluations', payload: { monthYear: m, evaluatorId: window.currentUserData.id, evaluatorName: window.currentUserData.name, evaluations: evals } });
    if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); window.u_checkCurrentMonthEvalStatus(); }
};

window.u_openYardModal = async function() {
    new bootstrap.Modal(document.getElementById('u_yardModal')).show();
    document.getElementById('u_yardList').innerHTML = '<div class="text-center py-4 text-muted">กำลังโหลด...</div>';
    window.globalYardData = await window.callAPI({ action: 'getYardData' });
    const zones = [...new Set(window.globalYardData.map(y => y.zone).filter(Boolean))].sort();
    document.getElementById('u_yardZoneSelect').innerHTML = '<option value="all">แสดงทุกโซน</option>' + zones.map(z => `<option value="${z}">${z}</option>`).join('');
    window.u_filterYards();
};

window.u_filterYards = function() {
    const q = (document.getElementById('u_yardSearchInput')?.value || '').toLowerCase(), z = document.getElementById('u_yardZoneSelect')?.value || 'all';
    const list = window.globalYardData.filter(y => (z === 'all' || y.zone === z) && (y.name + y.location).toLowerCase().includes(q));
    document.getElementById('u_yardList').innerHTML = list.map(y => `
        <div class="col-md-6"><div class="card bg-black border-secondary p-3 h-100">
            <h6 class="text-info fw-bold">${y.name}</h6>
            <div class="small text-secondary mb-2">${y.location} | ${y.contact || '-'}</div>
            <a href="${y.map}" target="_blank" class="btn btn-outline-info btn-sm rounded-pill mt-auto">เปิดแผนที่</a>
        </div></div>`).join('') || '<div class="text-center text-muted py-4">ไม่พบข้อมูล</div>';
};

window.u_openRepairModal = async function() {
    document.getElementById('u_userRepairForm').reset();
    document.getElementById('u_repDate').valueAsDate = new Date();
    new bootstrap.Modal(document.getElementById('u_userRepairModal')).show();
    const sel = document.getElementById('u_repPlate');
    if (sel.options.length <= 1) {
        try {
            const r = await fetch(window.FLEET_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'getFleetAnalytics' }) });
            const d = await r.json();
            sel.innerHTML = '<option value="" disabled selected>-- เลือกทะเบียนรถ --</option>' + (d.data?.summary || []).map(v => `<option value="${v.plate}">${v.plate}</option>`).join('');
        } catch (e) { sel.innerHTML = '<option value="">โหลดทะเบียนไม่สำเร็จ</option>'; }
    }
};

window.u_toggleCustomInput = function(sel) {
    const inp = sel.nextElementSibling, need = ['other', 'สลับยาง', 'เปลี่ยนยาง', 'อัดจารบี'].includes(sel.value);
    inp.classList.toggle('d-none', !need); inp.required = need;
};

window.u_addRepairRow = function() {
    const c = document.getElementById('u_userRepairItemsContainer'), clone = c.querySelector('.u-repair-row').cloneNode(true);
    clone.querySelector('.rep-select').value = '';
    const inp = clone.querySelector('.rep-custom'); inp.value = ''; inp.classList.add('d-none'); inp.required = false;
    c.appendChild(clone);
};

window.u_removeRepairRow = function(btn) { if (document.querySelectorAll('.u-repair-row').length > 1) btn.parentElement.remove(); };

window.u_submitRepair = async function(e) {
    e.preventDefault();
    const items = [];
    document.querySelectorAll('.u-repair-row').forEach(r => {
        const s = r.querySelector('.rep-select').value, c = r.querySelector('.rep-custom').value.trim();
        if (s) items.push({ name: s === 'other' ? c : (c ? `${s} - ${c}` : s), cost: 0 });
    });
    const payload = {
        action: 'manageRepair', subAction: 'add', date: document.getElementById('u_repDate').value,
        plate: document.getElementById('u_repPlate').value, mile: document.getElementById('u_repMile').value || 0,
        mechanic: '', note: `${document.getElementById('u_repNote').value} (แจ้งโดย: ${window.currentUserData.name})`, itemsJSON: JSON.stringify(items)
    };
    const r = await fetch(window.FLEET_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
    const d = await r.json();
    if (d.status === 'success') { Swal.fire('สำเร็จ', 'ส่งใบแจ้งซ่อมเข้าคิวช่างเรียบร้อย', 'success'); bootstrap.Modal.getInstance(document.getElementById('u_userRepairModal'))?.hide(); }
    else Swal.fire('ผิดพลาด', d.message, 'error');
};

window.u_selectMobileTab = function(targetId, title) {
    const tEl = document.getElementById('mobileTabTitle');
    if (tEl && title) tEl.innerHTML = title;

    const btn = document.getElementById(targetId);
    if (btn) {
        const targetSel = btn.getAttribute('data-bs-target');
        document.querySelectorAll('#userTabsContent > .tab-pane').forEach(pane => {
            if ('#' + pane.id !== targetSel) pane.classList.remove('show', 'active');
        });
        document.querySelectorAll('#userTabs .nav-link').forEach(b => {
            if (b !== btn) b.classList.remove('active');
        });
        (bootstrap.Tab.getInstance(btn) || new bootstrap.Tab(btn)).show();
    }

    if (targetId === 'tab-btn-contacts') window.u_loadContacts();
};