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
window.myTripLogs = [];
window.openContainersList = [];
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
    if (id === 'VKT6434') {
        const loginKey = `vkt_rules_login_${id}_${window.currentUser?.loginTime || 'session'}`;
        return sessionStorage.getItem(loginKey) === '1';
    }
    return localStorage.getItem(`vkt_company_rules_accepted_${id}_${window.u_getCurrentYearWeek()}`) === '1';
};

window.u_toggleAcceptRulesBtn = function(cb) {
    const btn = document.getElementById('btnAcceptRules');
    if (!btn) return;
    btn.disabled = !cb.checked;
    btn.className = cb.checked ? 'btn btn-sm btn-warning text-dark rounded-pill px-4 py-2 fw-bold' : 'btn btn-sm btn-secondary rounded-pill px-4 py-2 fw-bold';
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

window.loadUserData = async function() {
    const loader = document.getElementById('userLoading');
    const content = document.getElementById('userProfileContent');
    if (loader) loader.style.display = 'block';
    if (content) content.style.display = 'none';

    try {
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

        const now = new Date();
        const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const tripMonthEl = document.getElementById('u_tripMonth');
        if (tripMonthEl && !tripMonthEl.value) tripMonthEl.value = curYM;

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
            window.callAPI({ action: 'getUserPayslips', empId: d.id, onlySent: true }),
            window.callAPI({ action: 'getUserEvaluations', empId: d.id }),
            window.callAPI({ action: 'getSettingsData' }),
            window.callAPI({ action: 'getLeaveSettings' }),
            window.callAPI({ action: 'getUserLeaveRequests', empId: d.id }),
            window.callAPI({ action: 'getHolidayCampaigns' }),
            window.callAPI({ action: 'getHolidayPlanResponses', empId: d.id })
        ]);

        if (warnRes.status === 'fulfilled') {
            window.globalUserWarnings = (warnRes.value || []).filter(w => w.empId === d.id);
            const warnBadge = document.getElementById('u_warnCountBadge');
            if (warnBadge) warnBadge.innerText = window.globalUserWarnings.length;
            window.u_renderWarningsList();
        }
        if (accRes.status === 'fulfilled') {
            window.globalUserAccidents = accRes.value || [];
            const accBadge = document.getElementById('u_accCountBadge');
            if (accBadge) accBadge.innerText = window.globalUserAccidents.length;
            window.u_renderAccidentsList();
        }
        if (payRes.status === 'fulfilled') {
            window.globalUserPayslips = payRes.value || [];
            const payBadge = document.getElementById('u_payslipCountBadge');
            if (payBadge) payBadge.innerText = window.globalUserPayslips.length;
            window.u_renderPayslipsList();
        }
        if (evalRes.status === 'fulfilled') {
            window.globalUserEvals = evalRes.value || [];
            const monthCount = new Set(window.globalUserEvals.map(x => x.monthYear).filter(Boolean)).size;
            const badgeCount = monthCount || window.globalUserEvals.length;
            const evalBadge = document.getElementById('u_evalCountBadge');
            if (evalBadge) evalBadge.innerText = badgeCount;
            window.u_renderEvalsList();
        }
        if (setRes.status === 'fulfilled') {
            const s = setRes.value;
            window.u_systemPositions = s.positions || [];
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
        window.u_loadTripLogs();

        const camps = campRes.status === 'fulfilled' ? (campRes.value || []) : [];
        const resps = respRes.status === 'fulfilled' ? (respRes.value || []) : [];
        window.u_checkAndRenderHolidayCampaign(camps, resps, acceptedRules);
    } catch (err) {
        if (loader) loader.innerHTML = `<div class="text-danger">โหลดข้อมูลไม่สำเร็จ: ${err.message}</div>`;
    }
};

window.u_calcDwellTimeText = function(isoStr) {
    if (!isoStr) return 'เพิ่งดรอป';
    const ts = new Date(isoStr).getTime();
    if (isNaN(ts)) return '-';
    const diffMs = Math.max(0, Date.now() - ts);
    const totalHours = Math.floor(diffMs / 3600000);
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    if (days > 0) return `ค้างลาน ${days} วัน ${hours} ชม.`;
    if (hours > 0) return `ค้างลาน ${hours} ชม.`;
    const mins = Math.max(1, Math.floor(diffMs / 60000));
    return `ค้างลาน ${mins} นาที`;
};

window.u_populateOpenContainerSelects = function() {
    const sel1 = document.getElementById('u_selectOpenContainer1');
    const sel2 = document.getElementById('u_selectOpenContainer2');
    const list = window.openContainersList || [];
    const opts = list.map(c => `<option value="${c.container_no}">${c.container_no} (${c.container_size || '-'}) — ${c.current_location || 'ไม่ระบุลาน'} | ${c.job_detail || '-'}</option>`).join('');
    if (sel1) {
        const prev = sel1.value;
        sel1.innerHTML = '<option value="">-- เลือกเบอร์ตู้จากรายการค้างลาน --</option>' + opts;
        if (prev && list.some(c => c.container_no === prev)) sel1.value = prev;
    }
    if (sel2) {
        const prev2 = sel2.value;
        sel2.innerHTML = '<option value="">-- ไม่เลือก (วิ่ง 1 ใบ) --</option>' + opts;
        if (prev2 && list.some(c => c.container_no === prev2)) sel2.value = prev2;
    }
};

window.u_onSelectOpenContainer = function() {
    const c1 = document.getElementById('u_selectOpenContainer1')?.value || '';
    const c2 = document.getElementById('u_selectOpenContainer2')?.value || '';
    const item = (window.openContainersList || []).find(x => x.container_no === c1);
    if (item) {
        const sizeSel = document.getElementById('u_tripContainerSize');
        if (sizeSel && item.container_size) sizeSel.value = item.container_size;
        const routeEl = document.getElementById('u_tripRoute');
        if (routeEl && !routeEl.value.trim()) routeEl.value = item.job_detail || '';
        const noteEl = document.getElementById('u_tripNote');
        if (noteEl && !noteEl.value.trim() && item.current_location) {
            noteEl.value = `รับตู้จาก ${item.current_location}`;
        }
    }
    const sel2 = document.getElementById('u_selectOpenContainer2');
    if (sel2 && c1 && c2 === c1) {
        sel2.value = '';
    }
};

window.u_toggleContainerSizeFields = function() {
    const size = document.getElementById('u_tripContainerSize')?.value || '';
    const isShort = size.includes('ตู้สั้น');
    const wrap2 = document.getElementById('u_tripContainerNo2Wrapper');
    if (wrap2) wrap2.style.display = isShort ? 'block' : 'none';
    if (!isShort) {
        const c2 = document.getElementById('u_tripContainerNo2');
        if (c2) c2.value = '';
    }
};

window.u_updateContainerFormFlow = function() {
    const isCont = (document.getElementById('u_tripJobType')?.value || '') === 'งานตู้คอนเทนเนอร์';
    const contBox = document.getElementById('u_tripContainerFields');
    if (contBox) contBox.style.display = isCont ? 'block' : 'none';
    if (!isCont) return;

    const editId = document.getElementById('u_tripEditId')?.value || '';
    const hasPickup = !!document.getElementById('u_scopePickup')?.checked;
    const hasReturn = !!document.getElementById('u_scopeReturn')?.checked;

    const useExistingSelect = !editId && !hasPickup;
    const existingBox = document.getElementById('u_existingContainerSelects');
    const newBox = document.getElementById('u_newContainerInputs');
    const dropWrap = document.getElementById('u_tripDropLocWrapper');
    const retWrap = document.getElementById('u_tripReturnLocWrapper');

    if (existingBox) existingBox.style.display = useExistingSelect ? 'block' : 'none';
    if (newBox) newBox.style.display = useExistingSelect ? 'none' : 'block';
    if (dropWrap) dropWrap.style.display = !hasReturn ? 'block' : 'none';
    if (retWrap) retWrap.style.display = hasReturn ? 'block' : 'none';

    if (useExistingSelect) {
        window.u_populateOpenContainerSelects();
    } else {
        window.u_toggleContainerSizeFields();
    }
};

window.u_resetTripForm = function() {
    const form = document.getElementById('u_tripForm');
    if (form) form.reset();
    document.getElementById('u_tripEditId').value = '';
    document.getElementById('u_tripExistingProof').value = '';
    document.getElementById('u_tripDate').value = new Date().toISOString().slice(0, 10);
    document.getElementById('u_tripPlate').value = window.currentUserData?.truckPlate || '';
    document.getElementById('u_tripFormTitle').innerText = 'เพิ่มเที่ยววิ่งใหม่';
    ['u_scopePickup', 'u_scopeDeliver', 'u_scopeReturn'].forEach(id => {
        const cb = document.getElementById(id);
        if (cb) cb.checked = true;
    });
    window.u_populateOpenContainerSelects();
    window.u_updateContainerFormFlow();
};

window.u_openTripModal = function() {
    window.u_resetTripForm();
    const modalEl = document.getElementById('u_tripModal');
    if (modalEl) (bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl)).show();
};

window.u_returnContainerFromList = function(trackId) {
    const item = (window.openContainersList || []).find(x => Number(x.id) === Number(trackId));
    if (!item) return;
    window.u_resetTripForm();
    document.getElementById('u_tripFormTitle').innerText = `วิ่งงานต่อ / คืนตู้ ${item.container_no}`;
    document.getElementById('u_tripJobType').value = 'งานตู้คอนเทนเนอร์';
    document.getElementById('u_scopePickup').checked = false;
    document.getElementById('u_scopeDeliver').checked = false;
    document.getElementById('u_scopeReturn').checked = true;
    window.u_updateContainerFormFlow();
    const sel1 = document.getElementById('u_selectOpenContainer1');
    if (sel1) sel1.value = item.container_no || '';
    document.getElementById('u_tripRoute').value = item.job_detail || '';
    document.getElementById('u_tripNote').value = item.current_location ? `รับตู้จาก ${item.current_location}` : '';
    window.u_onSelectOpenContainer();
    const modalEl = document.getElementById('u_tripModal');
    if (modalEl) (bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl)).show();
};

window.u_loadTripLogs = async function() {
    if (!window.currentUserData?.id) return;
    const now = new Date();
    const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthEl = document.getElementById('u_tripMonth');
    const payMonth = (monthEl && monthEl.value) ? monthEl.value : curYM;
    if (monthEl && !monthEl.value) monthEl.value = payMonth;

    const listEl = document.getElementById('u_tripListContainer');
    const openEl = document.getElementById('u_openContainersList');
    if (listEl) listEl.innerHTML = '<div class="text-center py-4 text-muted small"><div class="spinner-border spinner-border-sm text-success mb-2"></div><br>กำลังโหลดประวัติเที่ยววิ่ง...</div>';
    if (openEl) openEl.innerHTML = '<div class="text-center py-4 text-muted small"><div class="spinner-border spinner-border-sm text-warning mb-2"></div><br>กำลังโหลดรายการตู้ค้างลาน...</div>';

    const [logsRes, openRes] = await Promise.allSettled([
        window.callAPI({ action: 'getTripLogs', empId: window.currentUserData.id, payMonth }),
        window.callAPI({ action: 'getOpenContainers' })
    ]);

    window.myTripLogs = logsRes.status === 'fulfilled' && Array.isArray(logsRes.value) ? logsRes.value : [];
    window.openContainersList = openRes.status === 'fulfilled' && Array.isArray(openRes.value) ? openRes.value : [];
    window.u_populateOpenContainerSelects();

    const totalCount = window.myTripLogs.length;
    const totalFee = window.myTripLogs.reduce((s, r) => s + Number(r.trip_fee || 0), 0);

    const badgeDesktop = document.getElementById('u_tripCountBadge');
    const histBadge = document.getElementById('u_tripHistoryCountBadge');
    const openBadge = document.getElementById('u_openContainerCountBadge');
    if (badgeDesktop) badgeDesktop.innerText = totalCount;
    if (histBadge) histBadge.innerText = totalCount;
    if (openBadge) openBadge.innerText = window.openContainersList.length;

    const cntEl = document.getElementById('u_tripTotalCount');
    const feeEl = document.getElementById('u_tripTotalFee');
    if (cntEl) cntEl.innerText = totalCount;
    if (feeEl) feeEl.innerText = window.numberWithCommas(totalFee);

    const hasApproved = window.myTripLogs.some(r => r.status === 'Approved');
    const hasSubmitted = window.myTripLogs.some(r => r.status === 'Submitted');
    const hasRejected = window.myTripLogs.some(r => r.status === 'Rejected');
    const rejectedItem = window.myTripLogs.find(r => r.status === 'Rejected' && r.admin_note);

    const statusBadge = document.getElementById('u_tripMonthStatusBadge');
    const noteBanner = document.getElementById('u_tripAdminNoteBanner');
    const addBtn = document.getElementById('btnOpenAddTripModal');
    const submitBtn = document.getElementById('btnSubmitMonthlyTrips');

    const isLocked = hasApproved || hasSubmitted;

    if (statusBadge) {
        if (hasApproved) {
            statusBadge.className = 'badge bg-success rounded-pill px-3';
            statusBadge.innerText = 'อนุมัติแล้ว';
        } else if (hasSubmitted) {
            statusBadge.className = 'badge bg-info rounded-pill px-3';
            statusBadge.innerText = 'ส่งตรวจแล้ว';
        } else if (hasRejected) {
            statusBadge.className = 'badge bg-danger rounded-pill px-3';
            statusBadge.innerText = 'ตีกลับแก้ไข';
        } else {
            statusBadge.className = 'badge bg-secondary rounded-pill px-3';
            statusBadge.innerText = 'กำลังบันทึก';
        }
    }

    if (noteBanner) {
        if (hasRejected && rejectedItem) {
            noteBanner.classList.remove('d-none');
            noteBanner.innerHTML = `<i class="bi bi-exclamation-triangle-fill me-2"></i><b>ออฟฟิศตีกลับให้แก้ไข:</b> ${rejectedItem.admin_note}`;
        } else {
            noteBanner.classList.add('d-none');
            noteBanner.innerHTML = '';
        }
    }

    if (addBtn) addBtn.style.display = isLocked ? 'none' : 'inline-block';
    if (submitBtn) submitBtn.style.display = (!isLocked && totalCount > 0) ? 'inline-block' : 'none';

    if (openEl) {
        if (!window.openContainersList.length) {
            openEl.innerHTML = '<div class="text-center py-4 text-muted small rounded-3" style="background:rgba(255,255,255,0.65); border:1px solid rgba(15,23,42,0.08);">ไม่มีตู้ค้างลาน (คืนตู้ครบแล้ว)</div>';
        } else {
            openEl.innerHTML = window.openContainersList.map(c => {
                const dwellText = window.u_calcDwellTimeText(c.updated_at || c.created_at);
                const diffDays = Math.floor((Date.now() - new Date(c.updated_at || c.created_at).getTime()) / 86400000);
                const dwellCls = diffDays >= 2 ? 'bg-danger' : 'bg-warning text-dark';
                return `
                <div class="history-item p-3 border-start border-4 border-warning">
                    <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                        <div>
                            <span class="fw-bold text-white font-monospace me-2">${c.container_no}</span>
                            <span class="badge bg-info">${c.container_size || '-'}</span>
                        </div>
                        <span class="badge ${dwellCls} rounded-pill px-2">${dwellText}</span>
                    </div>
                    <div class="small text-light fw-semibold mb-1"><i class="bi bi-briefcase me-1 text-success"></i>${c.job_detail || '-'}</div>
                    <div class="small text-warning mb-2"><i class="bi bi-geo-alt-fill me-1"></i>ดรอปอยู่ที่: <b>${c.current_location || 'ไม่ระบุลาน'}</b> <span class="text-secondary">(${c.last_driver_name || '-'})</span></div>
                    ${!isLocked ? `<div class="text-end">
                        <button type="button" class="btn btn-sm btn-success rounded-pill px-3 fw-bold" style="color:#fff;" onclick="window.u_returnContainerFromList(${c.id})">
                            <i class="bi bi-arrow-return-left me-1"></i>นำตู้นี้ไปวิ่งต่อ / คืนตู้
                        </button>
                    </div>` : ''}
                </div>`;
            }).join('');
        }
    }

    if (!listEl) return;
    if (!totalCount) {
        listEl.innerHTML = '<div class="text-center py-4 text-muted small rounded-3" style="background:rgba(255,255,255,0.65); border:1px solid rgba(15,23,42,0.08);">ยังไม่มีประวัติเที่ยววิ่งในเดือนนี้</div>';
        return;
    }

    listEl.innerHTML = window.myTripLogs.map(t => {
        const isCont = t.job_type === 'งานตู้คอนเทนเนอร์' || t.job_type === 'Container';
        const typeBadge = isCont
            ? `<span class="badge bg-info me-1">${t.container_size || 'งานตู้'}</span><span class="badge bg-warning text-dark me-1">${t.work_scope || '-'}</span>`
            : `<span class="badge bg-primary me-1">งานส่งตรง</span>`;
        const cNoHtml = t.container_no ? `<div class="small font-monospace text-info fw-bold mt-1"><i class="bi bi-box-seam me-1"></i>เบอร์ตู้: ${t.container_no}</div>` : '';
        const locHtml = t.return_location
            ? `<div class="small text-success"><i class="bi bi-check-circle-fill me-1"></i>คืนตู้ที่: ${t.return_location}</div>`
            : (t.drop_location ? `<div class="small text-warning"><i class="bi bi-geo-alt-fill me-1"></i>ดรอปตู้ที่: ${t.drop_location}</div>` : '');
        const proofBtn = t.proof_url
            ? `<button type="button" onclick="window.openPreview('${t.proof_url}')" class="btn btn-sm btn-outline-info rounded-pill py-0 px-2" style="font-size:0.74rem;"><i class="bi bi-image me-1"></i>ดูใบงาน</button>`
            : '';
        const actionBtns = !isLocked
            ? `<button type="button" onclick="window.u_editTripLog(${t.id})" class="btn btn-sm btn-outline-warning rounded-pill px-3 me-1"><i class="bi bi-pencil me-1"></i>แก้ไข</button>
               <button type="button" onclick="window.u_deleteTripLog(${t.id})" class="btn btn-sm btn-outline-danger rounded-circle" title="ลบ"><i class="bi bi-trash"></i></button>`
            : '';
        return `
        <div class="history-item p-3 border-start border-4 ${isCont ? 'border-success' : 'border-info'}">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                <div>
                    <span class="fw-bold text-white small me-2"><i class="bi bi-calendar3 text-warning me-1"></i>${window.formatDate(t.trip_date)}</span>
                    ${t.truck_plate ? `<span class="small text-secondary font-monospace"><i class="bi bi-truck me-1"></i>${t.truck_plate}</span>` : ''}
                </div>
                <div class="fw-bold text-success fs-6 text-nowrap">${window.numberWithCommas(t.trip_fee)} ฿</div>
            </div>
            <div class="mb-1">${typeBadge}</div>
            ${cNoHtml}
            <div class="small text-light fw-semibold mt-1">${t.route_detail || '-'}</div>
            ${locHtml}
            ${t.note ? `<div class="small text-secondary mt-1">หมายเหตุ: ${t.note}</div>` : ''}
            <div class="d-flex justify-content-between align-items-center mt-2 pt-2 border-top border-secondary border-opacity-25">
                <div>${proofBtn}</div>
                <div>${actionBtns}</div>
            </div>
        </div>`;
    }).join('');
};

window.u_editTripLog = function(id) {
    const t = window.myTripLogs.find(x => Number(x.id) === Number(id));
    if (!t) return;
    window.u_resetTripForm();
    document.getElementById('u_tripEditId').value = t.id;
    document.getElementById('u_tripExistingProof').value = t.proof_url || '';
    document.getElementById('u_tripDate').value = window.safeDate(t.trip_date);
    document.getElementById('u_tripPlate').value = t.truck_plate || '';
    const isCont = t.job_type === 'งานตู้คอนเทนเนอร์' || t.job_type === 'Container';
    document.getElementById('u_tripJobType').value = isCont ? 'งานตู้คอนเทนเนอร์' : 'งานส่งตรง (ไม่ใช้ตู้)';
    if (isCont) {
        const sizeSel = document.getElementById('u_tripContainerSize');
        if (sizeSel && Array.from(sizeSel.options).some(o => o.value === t.container_size)) {
            sizeSel.value = t.container_size;
        }
        const cParts = String(t.container_no || '').split(',').map(s => s.trim()).filter(Boolean);
        document.getElementById('u_tripContainerNo1').value = cParts[0] || '';
        document.getElementById('u_tripContainerNo2').value = cParts[1] || '';
        const scope = String(t.work_scope || '');
        document.getElementById('u_scopePickup').checked = scope.includes('รับตู้');
        document.getElementById('u_scopeDeliver').checked = scope.includes('เข้าเปิด');
        document.getElementById('u_scopeReturn').checked = scope.includes('คืนตู้');
        document.getElementById('u_tripDropLocation').value = t.drop_location || '';
        document.getElementById('u_tripReturnLocation').value = t.return_location || '';
    }
    document.getElementById('u_tripRoute').value = t.route_detail || '';
    document.getElementById('u_tripFee').value = t.trip_fee || 0;
    document.getElementById('u_tripNote').value = t.note || '';
    document.getElementById('u_tripFormTitle').innerText = 'แก้ไขรายการเที่ยววิ่ง';
    window.u_updateContainerFormFlow();
    const modalEl = document.getElementById('u_tripModal');
    if (modalEl) (bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl)).show();
};

window.u_saveTripLog = async function(e) {
    e.preventDefault();
    const editId = document.getElementById('u_tripEditId').value || null;
    const jobType = document.getElementById('u_tripJobType').value;
    const isCont = jobType === 'งานตู้คอนเทนเนอร์';
    let workScope = 'งานส่งตรง';
    let containerSize = '-';
    let containerNo1 = '';
    let containerNo2 = '';
    let dropLocation = '';
    let returnLocation = '';

    if (isCont) {
        const hasPickup = !!document.getElementById('u_scopePickup').checked;
        const hasDeliver = !!document.getElementById('u_scopeDeliver').checked;
        const hasReturn = !!document.getElementById('u_scopeReturn').checked;
        const scopes = [];
        if (hasPickup) scopes.push('รับตู้');
        if (hasDeliver) scopes.push('เข้าเปิด/บรรจุ/ส่ง');
        if (hasReturn) scopes.push('คืนตู้');
        if (!scopes.length) {
            return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาติ๊กเลือกขั้นตอนที่วิ่งอย่างน้อย 1 ข้อ', 'warning');
        }
        workScope = scopes.join(' + ');

        if (!editId && !hasPickup) {
            containerNo1 = (document.getElementById('u_selectOpenContainer1')?.value || '').trim().toUpperCase();
            containerNo2 = (document.getElementById('u_selectOpenContainer2')?.value || '').trim().toUpperCase();
            if (!containerNo1) {
                return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาเลือกเบอร์ตู้จากรายการค้างลานอย่างน้อย 1 ใบ', 'warning');
            }
            const refItem = (window.openContainersList || []).find(x => x.container_no === containerNo1);
            containerSize = refItem?.container_size || document.getElementById('u_tripContainerSize').value;
        } else {
            containerSize = document.getElementById('u_tripContainerSize').value;
            containerNo1 = document.getElementById('u_tripContainerNo1').value.trim().toUpperCase();
            containerNo2 = document.getElementById('u_tripContainerNo2').value.trim().toUpperCase();
            if (!containerNo1) {
                return Swal.fire('ข้อมูลไม่ครบ', 'กรุณากรอกเบอร์ตู้ใบที่ 1', 'warning');
            }
        }

        if (hasReturn) {
            returnLocation = document.getElementById('u_tripReturnLocation').value.trim();
            if (!returnLocation) {
                return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาระบุลานที่คืนตู้', 'warning');
            }
        } else {
            dropLocation = document.getElementById('u_tripDropLocation').value.trim();
            if (!dropLocation) {
                return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาระบุลานที่ดรอปตู้ไว้ (เนื่องจากยังไม่ได้คืนตู้)', 'warning');
            }
        }
    }

    const tripDate = document.getElementById('u_tripDate').value;
    const routeDetail = document.getElementById('u_tripRoute').value.trim();
    const tripFee = Number(document.getElementById('u_tripFee').value || 0);
    if (!tripDate || !routeDetail) {
        return Swal.fire('ข้อมูลไม่ครบ', 'กรุณากรอกวันที่และรายละเอียดงาน', 'warning');
    }

    const btn = document.getElementById('btnSaveTripLog');
    btn.disabled = true;
    btn.innerHTML = 'กำลังบันทึก...';
    try {
        const res = await window.callAPI({
            action: 'saveTripLog',
            data: {
                id: editId,
                empId: window.currentUserData.id,
                empName: window.currentUserData.name,
                payMonth: tripDate.slice(0, 7),
                tripDate,
                truckPlate: document.getElementById('u_tripPlate').value.trim(),
                jobType,
                containerSize,
                containerNo1,
                containerNo2,
                workScope,
                dropLocation,
                returnLocation,
                routeDetail,
                tripFee,
                note: document.getElementById('u_tripNote').value.trim(),
                proofUrl: document.getElementById('u_tripExistingProof').value || '',
                proofFile: document.getElementById('u_tripProof')?.files[0] || null
            }
        });
        if (res.success) {
            bootstrap.Modal.getInstance(document.getElementById('u_tripModal'))?.hide();
            const monthEl = document.getElementById('u_tripMonth');
            if (monthEl) monthEl.value = tripDate.slice(0, 7);
            await window.u_loadTripLogs();
            Swal.fire({ icon: 'success', title: res.message, timer: 1300, showConfirmButton: false });
        } else {
            Swal.fire('ไม่สามารถบันทึกได้', res.message, 'warning');
        }
    } catch (err) {
        Swal.fire('ผิดพลาด', err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-save me-1"></i>บันทึกเที่ยววิ่ง';
    }
};

window.u_deleteTripLog = function(id) {
    Swal.fire({ title: 'ลบรายการเที่ยววิ่งนี้?', icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33', confirmButtonText: 'ลบรายการ', cancelButtonText: 'ยกเลิก' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'deleteTripLog', id });
        if (res.success) {
            await window.u_loadTripLogs();
        } else {
            Swal.fire('ผิดพลาด', res.message, 'error');
        }
    });
};

window.u_submitMonthlyTrips = function() {
    const payMonth = document.getElementById('u_tripMonth')?.value;
    if (!payMonth || !window.myTripLogs.length) return;
    const totalFee = window.myTripLogs.reduce((s, r) => s + Number(r.trip_fee || 0), 0);
    Swal.fire({
        title: `ยืนยันส่งสรุปเดือน ${window.u_formatMonthThai(payMonth)}?`,
        html: `<div class="small">จำนวนทั้งหมด <b>${window.myTripLogs.length} เที่ยว</b><br>ยอดค่าเที่ยวรวม <b class="text-success">${window.numberWithCommas(totalFee)} บาท</b><br><br><span class="text-danger">เมื่อกดส่งแล้วจะไม่สามารถแก้ไขได้จนกว่าออฟฟิศจะตรวจสอบ</span></div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#059669',
        confirmButtonText: 'ยืนยันส่งตรวจ',
        cancelButtonText: 'ยกเลิก'
    }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'submitMonthlyTrips', empId: window.currentUserData.id, payMonth });
        if (res.success) {
            Swal.fire('สำเร็จ', res.message, 'success');
            window.u_loadTripLogs();
        } else {
            Swal.fire('ผิดพลาด', res.message, 'error');
        }
    });
};

window.u_openCertModal = function() {
    const d = window.currentUserData;
    if (!d || !d.id) return Swal.fire('ผิดพลาด', 'ไม่พบข้อมูลพนักงาน', 'error');
    if (d.status && d.status !== 'Active') {
        return Swal.fire('ไม่สามารถขอเอกสารได้', 'สงวนสิทธิ์เฉพาะพนักงานที่ทำงานปกติ (Active) เท่านั้น', 'warning');
    }

    const dl = document.getElementById('u_cert_position_list');
    if (dl) {
        const myPosList = String(d.position || '').split(',').map(p => p.trim()).filter(Boolean);
        const allPos = [...new Set([...myPosList, ...(window.u_systemPositions || [])])];
        dl.innerHTML = allPos.map(p => `<option value="${p}">`).join('');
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
    const position = document.getElementById('u_cert_position').value.trim();
    const selVal = document.getElementById('u_cert_purpose_select').value;
    const otherVal = document.getElementById('u_cert_purpose_other').value.trim();
    const purpose = selVal === 'อื่นๆ' ? otherVal : selVal;
    if (!position) return Swal.fire('แจ้งเตือน', 'กรุณาระบุตำแหน่ง', 'warning');
    if (!purpose) return Swal.fire('แจ้งเตือน', 'กรุณาระบุวัตถุประสงค์', 'warning');

    const btn = document.getElementById('btnUserSubmitCert');
    btn.disabled = true; btn.innerHTML = 'กำลังส่งคำขอ...';
    try {
        const res = await window.callAPI({
            action: 'requestWorkCert',
            payload: { empId: d.id, empName: d.name, position, startDate: window.formatDate(d.startDate), purpose }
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

window.u_parseLocalDate = function(dateStr) {
    if (!dateStr) return null;
    const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    d.setHours(0, 0, 0, 0);
    return d;
};

window.u_toISODateLocal = function(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

window.u_isAltSatOff = function(targetDateObj) {
    if (targetDateObj.getDay() !== 6 || !window.u_baseSaturdayOff) return false;
    const base = window.u_parseLocalDate(window.u_baseSaturdayOff);
    if (!base) return false;
    const t = new Date(targetDateObj.getFullYear(), targetDateObj.getMonth(), targetDateObj.getDate());
    const diffDays = Math.round((t.getTime() - base.getTime()) / 86400000);
    const diffWeeks = Math.floor(diffDays / 7);
    return (Math.abs(diffWeeks) % 2 === 0);
};

window.u_calcRawDays = function(sDate, eDate, unit, type) {
    const curr = window.u_parseLocalDate(sDate);
    const end = window.u_parseLocalDate(eDate);
    if (!curr || !end || curr > end) return 0;

    let d = 0;
    const isEarn = type === 'แจ้งมาทำงานวันหยุด';
    const isAltSat = !!(window.currentUserData && window.currentUserData.isAltSat);

    while (curr <= end) {
        const iso = window.u_toISODateLocal(curr);
        const isHol = curr.getDay() === 0 || (isAltSat && window.u_isAltSatOff(curr)) || window.u_annualHolidays.includes(iso);
        if (isEarn ? isHol : !isHol) d++;
        curr.setDate(curr.getDate() + 1);
    }
    if (d === 1 && unit && String(unit).startsWith('ครึ่งวัน')) d = 0.5;
    return d;
};

window.u_getLeaveAuditData = function(sDate, eDate, unit, type) {
    const curr = window.u_parseLocalDate(sDate);
    const end = window.u_parseLocalDate(eDate);
    if (!curr || !end || curr > end) {
        return { workingDates: [], holidaysFound: [], leaveDays: 0, calendarDays: 0, isEarnMode: type === 'แจ้งมาทำงานวันหยุด' };
    }

    const workingDates = [];
    const holidaysFound = [];
    let calendarDays = 0;
    const isEarnMode = (type === 'แจ้งมาทำงานวันหยุด');
    const isAltSat = !!(window.currentUserData && window.currentUserData.isAltSat);

    while (curr <= end) {
        calendarDays++;
        const iso = window.u_toISODateLocal(curr);
        const thShort = curr.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
        const holObj = (window.u_holidayDataMap || []).find(h => h.date === iso);
        const isSun = curr.getDay() === 0;
        const isSat = isAltSat && window.u_isAltSatOff(curr);

        if (isEarnMode) {
            if (isSun || isSat || holObj) {
                const hName = isSun ? 'วันอาทิตย์' : (isSat ? 'วันเสาร์หยุด' : holObj.name);
                workingDates.push(`${thShort} (${hName})`);
            }
        } else {
            if (isSun) holidaysFound.push(`${thShort} (วันอาทิตย์)`);
            else if (isSat) holidaysFound.push(`${thShort} (วันเสาร์หยุด)`);
            else if (holObj) holidaysFound.push(`${thShort} (${holObj.name})`);
            else workingDates.push(thShort);
        }
        curr.setDate(curr.getDate() + 1);
    }

    let leaveDays = workingDates.length;
    if (leaveDays === 1 && unit && String(unit).startsWith('ครึ่งวัน')) {
        leaveDays = 0.5;
        calendarDays -= 0.5;
    }

    return { workingDates, holidaysFound, leaveDays, calendarDays, isEarnMode };
};

window.u_getQuotaStatusByYear = function(targetYear) {
    const d = window.currentUserData || {};
    const yrStr = String(targetYear || new Date().getFullYear());

    const used = {
        'ลาพักร้อน': 0,
        'ลากิจ (ไม่หักเงิน)': 0,
        'ลากิจ (หักเงิน)': 0,
        'ลาป่วย (ไม่มีใบรับรองแพทย์)': 0,
        'ลาป่วย (มีใบรับรองแพทย์)': 0,
        'ลาบวช': 0,
        'ลาช่วยภรรยาคลอดบุตร': 0,
        'ลาคลอด': 0
    };

    let earnedSwap = 0, usedSwap = 0;

    (window.myLeaveHistory || []).forEach(req => {
        if (!['Approved', 'Pending'].includes(req.status)) return;
        const days = window.u_calcRawDays(req.startdate, req.enddate, req.leaveunit, req.leavetype);
        let lType = String(req.leavetype || '').trim();
        if (lType === 'ลากิจ') lType = 'ลากิจ (ไม่หักเงิน)';

        if (String(req.startdate || '').startsWith(yrStr) && Object.prototype.hasOwnProperty.call(used, lType)) {
            used[lType] += days;
        }
        if (lType === 'แจ้งมาทำงานวันหยุด' && req.status === 'Approved') earnedSwap += days;
        if (lType === 'สลับวันหยุด') usedSwap += days;
    });

    const maxQuota = {
        'ลาพักร้อน': Number(d.vacationQuota ?? 0),
        'ลากิจ (ไม่หักเงิน)': Number(d.personalLeaveNoDeductQuota ?? 3),
        'ลากิจ (หักเงิน)': Number(d.personalLeaveDeductQuota ?? 0),
        'ลาป่วย (ไม่มีใบรับรองแพทย์)': Number(d.sickLeaveNoCertQuota ?? 7),
        'ลาบวช': Number(d.ordinationQuota ?? 15),
        'ลาช่วยภรรยาคลอดบุตร': Number(d.paternityQuota ?? 15),
        'ลาคลอด': Number(d.maternityQuota ?? 120)
    };

    const remaining = {
        'ลาพักร้อน': Math.max(0, maxQuota['ลาพักร้อน'] - used['ลาพักร้อน']),
        'ลากิจ (ไม่หักเงิน)': Math.max(0, maxQuota['ลากิจ (ไม่หักเงิน)'] - used['ลากิจ (ไม่หักเงิน)']),
        'ลากิจ (หักเงิน)': Math.max(0, maxQuota['ลากิจ (หักเงิน)'] - used['ลากิจ (หักเงิน)']),
        'ลาป่วย (ไม่มีใบรับรองแพทย์)': Math.max(0, maxQuota['ลาป่วย (ไม่มีใบรับรองแพทย์)'] - used['ลาป่วย (ไม่มีใบรับรองแพทย์)']),
        'ลาป่วย (มีใบรับรองแพทย์)': 'ตามจริง',
        'ลาบวช': Math.max(0, maxQuota['ลาบวช'] - used['ลาบวช']),
        'ลาช่วยภรรยาคลอดบุตร': Math.max(0, maxQuota['ลาช่วยภรรยาคลอดบุตร'] - used['ลาช่วยภรรยาคลอดบุตร']),
        'ลาคลอด': Math.max(0, maxQuota['ลาคลอด'] - used['ลาคลอด']),
        'สลับวันหยุด': earnedSwap - usedSwap
    };

    return { maxQuota, used, remaining, earnedSwap, usedSwap };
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
    const totalBox = totalEl?.parentElement;

    if (!s || !e) {
        totalEl.innerText = '0';
        if (totalBox) totalBox.style.background = '#10b981';
        swapBox.style.display = 'none';
        window.u_needFutureSwapDate = false;
        return;
    }

    const sObj = window.u_parseLocalDate(s);
    const eObj = window.u_parseLocalDate(e);

    if (!sObj || !eObj || sObj > eObj || sObj.getFullYear() !== eObj.getFullYear()) {
        totalEl.innerText = '0';
        if (totalBox) totalBox.style.background = '#ef4444';
        swapBox.style.display = 'none';
        window.u_needFutureSwapDate = false;
        return;
    }

    const days = window.u_calcRawDays(s, e, u, type);
    totalEl.innerText = days;

    const quotaTypes = ['ลาพักร้อน', 'ลากิจ (ไม่หักเงิน)', 'ลากิจ (หักเงิน)', 'ลาป่วย (ไม่มีใบรับรองแพทย์)', 'ลาบวช', 'ลาคลอด', 'ลาช่วยภรรยาคลอดบุตร'];
    if (totalBox) {
        if (quotaTypes.includes(type)) {
            const qStat = window.u_getQuotaStatusByYear(sObj.getFullYear());
            const rem = Number(qStat.remaining[type] ?? 0);
            totalBox.style.background = (days > rem || days <= 0) ? '#ef4444' : '#10b981';
        } else {
            totalBox.style.background = days <= 0 ? '#ef4444' : '#10b981';
        }
    }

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

    if (!data.location) {
        return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาเลือกสถานที่ปฏิบัติงาน (ลาน)', 'warning');
    }
    if (!data.startDate || !data.endDate) {
        return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาเลือกวันที่เริ่มและวันที่สิ้นสุดการลา', 'warning');
    }
    if (!data.reason) {
        return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาระบุเหตุผล/รายละเอียดการลา', 'warning');
    }

    const sDateObj = window.u_parseLocalDate(data.startDate);
    const eDateObj = window.u_parseLocalDate(data.endDate);

    if (!sDateObj || !eDateObj || sDateObj > eDateObj) {
        return Swal.fire('วันที่ไม่ถูกต้อง', 'วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มลา', 'warning');
    }

    if (sDateObj.getFullYear() !== eDateObj.getFullYear()) {
        return Swal.fire(
            'ไม่สามารถลาข้ามปีในใบเดียวได้',
            '⚠️ กรุณาแยกยื่นใบลาเป็น 2 ใบตามปีปฏิทิน (สิ้นสุด 31 ธ.ค. 1 ใบ และเริ่ม ม.ค. ปีถัดไปอีก 1 ใบ) เพื่อให้ระบบตัดโควต้ารายปีได้อย่างถูกต้องครับ',
            'warning'
        );
    }

    const isEarnMode = (data.leaveType === 'แจ้งมาทำงานวันหยุด');
    const calcDays = window.u_calcRawDays(data.startDate, data.endDate, data.leaveUnit, data.leaveType);

    if (calcDays <= 0) {
        return Swal.fire(
            'วันที่เลือกไม่ตรงเงื่อนไข',
            isEarnMode ? '⚠️ วันที่เลือกไม่ใช่วันหยุดของคุณ' : '⚠️ วันที่เลือกตรงกับวันหยุดอยู่แล้ว (0 วันทำงาน)',
            'warning'
        );
    }

    const overlapReq = (window.myLeaveHistory || []).find(r => {
        if (!['Approved', 'Pending'].includes(r.status)) return false;
        const rStart = String(r.startdate || '').slice(0, 10);
        const rEnd = String(r.enddate || '').slice(0, 10);
        if (!rStart || !rEnd) return false;
        const isOverlap = (data.startDate <= rEnd && data.endDate >= rStart);
        if (!isOverlap) return false;
        if (data.startDate === data.endDate && rStart === rEnd &&
            ((data.leaveUnit === 'ครึ่งวันเช้า' && r.leaveunit === 'ครึ่งวันบ่าย') ||
             (data.leaveUnit === 'ครึ่งวันบ่าย' && r.leaveunit === 'ครึ่งวันเช้า'))) {
            return false;
        }
        return true;
    });

    if (overlapReq) {
        return Swal.fire(
            'พบใบลาซ้ำซ้อนในช่วงวันนี้',
            `คุณมีรายการ "${overlapReq.leavetype}" (${window.formatDate(overlapReq.startdate)} - ${window.formatDate(overlapReq.enddate)}) สถานะ ${overlapReq.status} อยู่แล้ว`,
            'warning'
        );
    }

    const quotaCheckedTypes = [
        'ลาพักร้อน',
        'ลากิจ (ไม่หักเงิน)',
        'ลากิจ (หักเงิน)',
        'ลาป่วย (ไม่มีใบรับรองแพทย์)',
        'ลาบวช',
        'ลาคลอด',
        'ลาช่วยภรรยาคลอดบุตร'
    ];

    if (quotaCheckedTypes.includes(data.leaveType)) {
        const reqYear = sDateObj.getFullYear();
        const qStat = window.u_getQuotaStatusByYear(reqYear);
        const quotaMax = Number(qStat.maxQuota[data.leaveType] ?? 0);
        const currentUsed = Number(qStat.used[data.leaveType] ?? 0);
        const remaining = Math.max(0, quotaMax - currentUsed);

        if ((currentUsed + calcDays) > quotaMax) {
            return Swal.fire(
                'โควต้าวันลาไม่เพียงพอ',
                `ประเภท "${data.leaveType}" (ปี ${reqYear})\nคงเหลือ ${remaining} วัน แต่คุณเลือก ${calcDays} วัน`,
                'error'
            );
        }
    }

    if (data.leaveType === 'สลับวันหยุด') {
        let prefix = window.u_currentSwapUsedText ? `[ใช้สิทธิ์ของวันที่: ${window.u_currentSwapUsedText}] ` : '';
        if (window.u_needFutureSwapDate) {
            const fd = document.getElementById('u_futureSwapInput').value;
            if (!fd) return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาระบุวันที่จะมาทำแทน (เนื่องจากสิทธิ์สะสมไม่พอ)', 'warning');
            prefix += `[จะทำแทนวันที่: ${window.formatDate(fd)}] `;
        }
        data.reason = (prefix + '\n' + data.reason).trim();
    }

    Swal.fire({ title: 'กำลังส่งใบลา...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const res = await window.callAPI({ action: 'submitLeaveRequest', data });
    Swal.close();
    if (res.success) {
        const audit = window.u_getLeaveAuditData(data.startDate, data.endDate, data.leaveUnit, data.leaveType);
        window.u_showLeavePass({
            ...data,
            days: calcDays,
            requestId: res.requestid,
            status: 'Pending',
            audit
        });
        document.getElementById('u_leaveStartDate').value = '';
        document.getElementById('u_leaveEndDate').value = '';
        document.getElementById('u_leaveEndDate').disabled = false;
        document.getElementById('u_leaveReason').value = '';
        document.getElementById('u_totalLeaveDays').innerText = '0';
        const totalBox = document.getElementById('u_totalLeaveDays')?.parentElement;
        if (totalBox) totalBox.style.background = '#10b981';
        window.loadUserData();
    } else {
        Swal.fire('ผิดพลาด', res.message, 'error');
    }
};

window.u_generateLeavePassCanvas = async function(info, ts) {
    const name = window.currentUserData.name + (window.currentUserData.nickname ? ` (${window.currentUserData.nickname})` : '');
    const audit = info.audit || window.u_getLeaveAuditData(info.startDate, info.endDate, info.leaveUnit || 'เต็มวัน', info.leaveType);
    const labelDays = audit.isEarnMode ? 'วันที่เข้าทำงาน (สะสมสิทธิ์):' : 'วันที่หักโควต้า:';
    const mainAction = audit.isEarnMode ? 'วันทำงานจริง:' : 'จำนวนวันลา:';

    const statusBadge = info.status
        ? `<div style="margin-bottom:6px;"><b>สถานะ:</b> <span style="color:${info.status === 'Approved' ? '#10b981' : (info.status === 'Pending' ? '#f59e0b' : '#ef4444')}; font-weight:bold;">${info.status}</span></div>`
        : '';
    const reqIdRow = info.requestId
        ? `<div style="margin-bottom:6px;"><b>เลขที่ใบลา:</b> <span style="font-family:monospace;">${info.requestId}</span></div>`
        : '';
    const workingRow = audit.workingDates?.length
        ? `<div style="font-size:12px;color:#64748b;margin-bottom:8px;"><b>${labelDays}</b> ${audit.workingDates.join(', ')}</div>`
        : '';
    const holidayRow = audit.holidaysFound?.length
        ? `<div style="background:#fff1f2;border:1px solid #fecdd3;padding:8px 10px;border-radius:8px;margin-bottom:8px;color:#e11d48;font-size:12px;">
            <div><b>วันหยุดคั่นระหว่างลา (รวม ${audit.calendarDays} วัน):</b></div>
            <div>${audit.holidaysFound.join(', ')}</div>
           </div>`
        : '';

    document.getElementById('capture-content').innerHTML = `
        ${reqIdRow}
        <div style="margin-bottom:6px;"><b>ผู้ทำรายการ:</b> ${name}</div>
        <div style="margin-bottom:6px;"><b>ประเภท:</b> ${info.leaveType} (${info.leaveUnit || 'เต็มวัน'})</div>
        <div style="margin-bottom:6px;"><b>สถานที่:</b> ${info.location || '-'}</div>
        <div style="margin-bottom:6px;"><b>ระยะเวลา:</b> ${window.formatDate(info.startDate)} ถึง ${window.formatDate(info.endDate)}</div>
        ${statusBadge}
        <div style="color:#10b981;font-size:20px;font-weight:bold;margin:10px 0 6px;">${mainAction} ${info.days} วัน</div>
        ${workingRow}
        ${holidayRow}
        <div style="background:#f1f5f9;padding:10px;border-radius:8px;border:1px solid #cbd5e1;white-space:pre-wrap;font-size:13px;color:#1e293b;"><b>เหตุผล:</b>\n${info.reason || '-'}</div>`;
    document.getElementById('capture-timestamp').innerText = `ออกเมื่อ: ${ts}`;

    const frame = document.getElementById('hidden-capture-frame');
    return await html2canvas(frame, {
        scale: 3,
        useCORS: true,
        backgroundColor: '#ffffff'
    });
};

window.u_exportLeavePassImage = async function(info, mode = 'download') {
    const ts = new Date().toLocaleString('th-TH');
    Swal.fire({ title: 'กำลังสร้างรูปใบลา...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    try {
        const canvas = await window.u_generateLeavePassCanvas(info, ts);
        const dataUrl = canvas.toDataURL('image/png');
        const empId = window.currentUserData?.id || 'VKT';
        const fileName = `VKT_Leave_${empId}_${info.startDate || 'pass'}.png`;

        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        const file = blob ? new File([blob], fileName, { type: 'image/png' }) : null;

        if (mode === 'share' && file && navigator.canShare && navigator.canShare({ files: [file] })) {
            Swal.close();
            await navigator.share({
                files: [file],
                title: 'VKT LEAVE PASS',
                text: `ใบลา ${window.currentUserData.name} (${info.leaveType})`
            });
            return;
        }

        const blobUrl = blob ? URL.createObjectURL(blob) : dataUrl;
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        if (blob) setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);

        Swal.fire({
            icon: 'success',
            title: 'บันทึกรูปสำเร็จ!',
            html: `<div class="small text-secondary mb-2">ดาวน์โหลดไฟล์ <b>${fileName}</b> ลงเครื่องแล้ว<br><span class="text-warning">(หากเปิดผ่านแอป LINE แล้วไฟล์ไม่ขึ้น ให้แตะค้างที่รูปด้านล่างเพื่อบันทึก)</span></div>`,
            imageUrl: dataUrl,
            imageWidth: 300,
            confirmButtonText: 'ตกลง',
            confirmButtonColor: '#059669',
            background: '#ffffff',
            color: '#0f172a'
        });
    } catch (err) {
        if (err && err.name === 'AbortError') {
            Swal.close();
            return;
        }
        Swal.fire('ผิดพลาด', 'ไม่สามารถสร้างรูปภาพได้: ' + err.message, 'error');
    }
};

window.u_showLeavePass = function(info) {
    const ts = new Date().toLocaleString('th-TH');
    const name = window.currentUserData.name + (window.currentUserData.nickname ? ` (${window.currentUserData.nickname})` : '');
    const canMobileShare = !!(navigator.canShare && window.File);
    const audit = info.audit || window.u_getLeaveAuditData(info.startDate, info.endDate, info.leaveUnit || 'เต็มวัน', info.leaveType);
    const labelDays = audit.isEarnMode ? 'วันที่เข้าทำงาน (สะสมสิทธิ์):' : 'วันที่หักโควต้า:';
    const mainAction = audit.isEarnMode ? 'วันทำงานจริง:' : 'จำนวน:';

    const workingHtml = audit.workingDates?.length
        ? `<div style="font-size:12px;color:#64748b;margin-bottom:8px;"><b>${labelDays}</b> ${audit.workingDates.join(', ')}</div>`
        : '';
    const holidayHtml = audit.holidaysFound?.length
        ? `<div style="background:#fff1f2;border:1px solid #fecdd3;padding:8px 10px;border-radius:8px;margin-bottom:8px;color:#e11d48;font-size:12px;">
            <div style="display:flex;justify-content:space-between;font-weight:bold;"><span>วันหยุดคั่นระหว่างลา:</span><span>รวม ${audit.calendarDays} วัน</span></div>
            <div style="margin-top:3px;">${audit.holidaysFound.join(', ')}</div>
           </div>`
        : '';

    const html = `
        <div style="background:#fff;color:#333;padding:22px;border:4px solid #10b981;border-radius:18px;text-align:left;font-family:'Prompt',sans-serif;box-shadow:0 10px 30px rgba(0,0,0,0.18);">
            <h4 style="text-align:center;color:#10b981;font-weight:800;margin:0;">VKT LEAVE PASS</h4>
            <div style="text-align:center;font-size:11px;color:#64748b;">หจก. วีเคที แอนด์ ทรานสปอร์ต</div>
            <hr style="border-top:2px dashed #10b981;margin:12px 0;">
            ${info.requestId ? `<div class="mb-1"><b>เลขที่ใบลา:</b> <span style="font-family:monospace;">${info.requestId}</span></div>` : ''}
            <div class="mb-1"><b>ผู้ทำรายการ:</b> ${name}</div>
            <div class="mb-1"><b>ประเภท:</b> ${info.leaveType} (${info.leaveUnit || 'เต็มวัน'})</div>
            <div class="mb-1"><b>สถานที่:</b> ${info.location || '-'}</div>
            <div class="mb-1"><b>ระยะเวลา:</b> ${window.formatDate(info.startDate)} ถึง ${window.formatDate(info.endDate)}</div>
            <div style="font-size:1.25rem;color:#10b981;font-weight:bold;margin:10px 0 6px;">${mainAction} ${info.days} วัน</div>
            ${workingHtml}
            ${holidayHtml}
            <div style="background:#f8fafc;padding:10px;border-radius:8px;border:1px solid #e2e8f0;white-space:pre-wrap;font-size:13px;">${info.reason || '-'}</div>
            <div style="text-align:right;font-size:11px;color:#888;margin-top:10px;">${ts}</div>
        </div>`;

    Swal.fire({
        html,
        showCancelButton: true,
        showDenyButton: canMobileShare,
        confirmButtonText: '<i class="bi bi-download me-1"></i> บันทึกรูปลงเครื่อง',
        denyButtonText: '<i class="bi bi-share-fill me-1"></i> แชร์ส่ง LINE / เซฟรูป',
        cancelButtonText: 'ปิด',
        confirmButtonColor: '#059669',
        denyButtonColor: '#0ea5e9',
        cancelButtonColor: '#64748b',
        background: 'transparent',
        customClass: { popup: 'swal-no-padding' },
        padding: 0
    }).then(r => {
        if (r.isConfirmed) {
            window.u_exportLeavePassImage({ ...info, audit }, 'download');
        } else if (r.isDenied) {
            window.u_exportLeavePassImage({ ...info, audit }, 'share');
        }
    });
};

window.u_reDownloadLeavePass = function(requestId) {
    const item = window.myLeaveHistory.find(x => x.requestid === requestId);
    if (!item) return;
    const days = window.u_calcRawDays(item.startdate, item.enddate, item.leaveunit, item.leavetype);
    const audit = window.u_getLeaveAuditData(item.startdate, item.enddate, item.leaveunit || 'เต็มวัน', item.leavetype);
    window.u_showLeavePass({
        requestId: item.requestid,
        leaveType: item.leavetype,
        leaveUnit: item.leaveunit || 'เต็มวัน',
        location: item.location || '-',
        startDate: item.startdate,
        endDate: item.enddate,
        reason: item.reason || '-',
        status: item.status,
        days,
        audit
    });
};

window.u_populateBalanceYearSelect = function() {
    const sel = document.getElementById('u_balanceYearSelect');
    if (!sel) return;
    const curY = new Date().getFullYear();
    const yearsSet = new Set([String(curY), String(curY + 1)]);
    (window.myLeaveHistory || []).forEach(h => {
        const y = String(h.startdate || '').slice(0, 4);
        if (/^\d{4}$/.test(y)) yearsSet.add(y);
    });
    const prevY = sel.dataset.init ? sel.value : String(curY);
    const sortedYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
    sel.innerHTML = sortedYears.map(y => `<option value="${y}">ปี ${y} (พ.ศ. ${Number(y) + 543})</option>`).join('');
    sel.value = yearsSet.has(prevY) ? prevY : String(curY);
    sel.dataset.init = '1';
};

window.u_onBalanceYearChange = function() {
    const yVal = document.getElementById('u_balanceYearSelect')?.value || String(new Date().getFullYear());
    window.u_renderLeaveBalance(yVal);
    const histYearSel = document.getElementById('u_leaveHistYear');
    if (histYearSel && Array.from(histYearSel.options).some(o => o.value === yVal)) {
        histYearSel.value = yVal;
        window.u_renderLeaveHistory(true);
    }
};

window.u_renderLeaveBalance = function(targetYear = null) {
    const cont = document.getElementById('u_balanceContainer');
    if (!cont) return;
    window.u_populateBalanceYearSelect();

    const sel = document.getElementById('u_balanceYearSelect');
    const yr = targetYear || sel?.value || String(new Date().getFullYear());
    if (sel && Array.from(sel.options).some(o => o.value === String(yr))) {
        sel.value = String(yr);
    }

    const d = window.currentUserData || {};
    const qStat = window.u_getQuotaStatusByYear(Number(yr));
    const rem = qStat.remaining;

    const bal = {
        'ลาพักร้อน': rem['ลาพักร้อน'],
        'ลากิจ (ไม่หักเงิน)': rem['ลากิจ (ไม่หักเงิน)'],
        'ลากิจ (หักเงิน)': rem['ลากิจ (หักเงิน)'],
        'ลาป่วย (ไม่มีใบรับรองแพทย์)': rem['ลาป่วย (ไม่มีใบรับรองแพทย์)'],
        'ลาป่วย (มีใบรับรองแพทย์)': 'ตามจริง'
    };

    if (d.gender === 'ชาย') {
        bal['ลาบวช'] = rem['ลาบวช'];
        bal['ลาช่วยภรรยาคลอดบุตร'] = rem['ลาช่วยภรรยาคลอดบุตร'];
    } else if (d.gender === 'หญิง') {
        bal['ลาคลอด'] = rem['ลาคลอด'];
    }

    if (d.canSwapHoliday) {
        bal['สลับวันหยุด'] = rem['สลับวันหยุด'];
    }

    cont.innerHTML = Object.entries(bal).map(([k, v]) => {
        const isText = typeof v === 'string';
        const valClass = isText ? 'fs-4 text-info' : (v < 0 ? 'fs-2 text-danger' : 'fs-2 text-white');
        return `
        <div class="leave-balance-card p-3 rounded-3 text-center d-flex flex-column justify-content-center" style="background: rgba(5, 150, 105, 0.08); border: 1px solid rgba(5, 150, 105, 0.22);">
            <div class="fw-bold ${valClass}">${v}</div>
            <div class="small text-light mt-1">${k}</div>
        </div>`;
    }).join('');
};

window.u_populateLeaveHistoryFilters = function() {
    const curY = String(new Date().getFullYear());
    const yearsSet = new Set([curY]);
    const typesSet = new Set();

    (window.myLeaveHistory || []).forEach(h => {
        const y = String(h.startdate || '').slice(0, 4);
        if (/^\d{4}$/.test(y)) yearsSet.add(y);
        if (h.leavetype) typesSet.add(h.leavetype);
    });

    const ySel = document.getElementById('u_leaveHistYear');
    if (ySel) {
        const prevY = ySel.dataset.init ? ySel.value : curY;
        const sortedYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));
        ySel.innerHTML = '<option value="all">ทุกปี</option>' +
            sortedYears.map(y => `<option value="${y}">ปี ${y} (พ.ศ. ${Number(y) + 543})</option>`).join('');
        ySel.value = (prevY === 'all' || yearsSet.has(prevY)) ? prevY : curY;
        ySel.dataset.init = '1';
    }

    const tSel = document.getElementById('u_leaveHistType');
    if (tSel) {
        const prevT = tSel.value || 'all';
        const sortedTypes = Array.from(typesSet).sort((a, b) => a.localeCompare(b, 'th'));
        tSel.innerHTML = '<option value="all">ทุกประเภท</option>' +
            sortedTypes.map(t => `<option value="${t}">${t}</option>`).join('');
        tSel.value = (prevT === 'all' || typesSet.has(prevT)) ? prevT : 'all';
    }
};

window.u_renderLeaveHistory = function(skipSyncBalance = false) {
    window.u_populateLeaveHistoryFilters();

    const tbody = document.getElementById('u_leaveHistoryTbody');
    const mobileList = document.getElementById('u_leaveHistoryMobileList');
    const countBadge = document.getElementById('u_leaveHistCountBadge');

    const yF = document.getElementById('u_leaveHistYear')?.value || 'all';
    const sF = document.getElementById('u_leaveHistStatus')?.value || 'all';
    const tF = document.getElementById('u_leaveHistType')?.value || 'all';

    if (!skipSyncBalance && yF !== 'all') {
        window.u_renderLeaveBalance(yF);
    }

    const items = (window.myLeaveHistory || []).filter(h => {
        if (yF !== 'all' && !String(h.startdate || '').startsWith(yF)) return false;
        if (sF !== 'all' && h.status !== sF) return false;
        if (tF !== 'all' && h.leavetype !== tF) return false;
        return true;
    });

    if (countBadge) countBadge.innerText = items.length;

    if (!items.length) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">ไม่พบประวัติการลาตามเงื่อนไขที่เลือก</td></tr>';
        if (mobileList) mobileList.innerHTML = '<div class="text-center py-4 text-muted small rounded-3" style="background:rgba(255,255,255,0.65); border:1px solid rgba(15,23,42,0.08);">ไม่พบประวัติการลาตามเงื่อนไขที่เลือก</div>';
        return;
    }

    if (tbody) {
        tbody.innerHTML = items.map(h => {
            const sDate = window.formatDate(h.startdate);
            const eDate = window.formatDate(h.enddate);
            const days = window.u_calcRawDays(h.startdate, h.enddate, h.leaveunit, h.leavetype);
            return `
            <tr>
                <td class="text-white fw-bold">${h.leavetype} <small class="text-secondary fw-normal">(${days} วัน)</small></td>
                <td class="text-muted">${sDate}</td>
                <td class="text-muted">${eDate}</td>
                <td><span class="status-pill status-${h.status}">${h.status}</span></td>
                <td class="text-end text-nowrap">
                    <button onclick="window.u_openLeaveDetail('${h.requestid}')" class="btn btn-sm btn-outline-info rounded-circle me-1" title="ดูรายละเอียด"><i class="bi bi-eye"></i></button>
                    <button onclick="window.u_reDownloadLeavePass('${h.requestid}')" class="btn btn-sm btn-outline-success rounded-circle me-1" title="บันทึกรูปใบลา"><i class="bi bi-image"></i></button>
                    ${h.status === 'Pending' ? `<button onclick="window.u_cancelLeaveReq('${h.requestid}')" class="btn btn-sm btn-outline-danger rounded-circle" title="ยกเลิกใบลา"><i class="bi bi-trash"></i></button>` : ''}
                </td>
            </tr>`;
        }).join('');
    }

    if (mobileList) {
        mobileList.innerHTML = items.map(h => {
            const sDate = window.formatDate(h.startdate);
            const eDate = window.formatDate(h.enddate);
            const dateRange = sDate === eDate ? sDate : `${sDate} - ${eDate}`;
            const days = window.u_calcRawDays(h.startdate, h.enddate, h.leaveunit, h.leavetype);
            const unitTxt = h.leaveunit || 'เต็มวัน';
            const locTxt = h.location ? ` • ${h.location}` : '';
            const reasonClean = String(h.reason || '-').replace(/\s+/g, ' ').trim();
            const isPending = h.status === 'Pending';

            return `
            <div class="rounded-3 overflow-hidden" style="background: rgba(255,255,255,0.78); border: 1px solid rgba(15,23,42,0.1); box-shadow: 0 2px 8px rgba(15,23,42,0.04);">
                <div class="p-2 px-3 d-flex justify-content-between align-items-center gap-2" style="background: rgba(241,245,249,0.7); border-bottom: 1px dashed rgba(15,23,42,0.1);">
                    <div class="text-truncate">
                        <span class="text-white fw-bold" style="font-size: 0.85rem;">${h.leavetype}</span>
                        <span class="text-info fw-semibold ms-1" style="font-size: 0.78rem;">(${days} วัน)</span>
                    </div>
                    <span class="status-pill status-${h.status} flex-shrink-0" style="font-size: 0.68rem; padding: 2px 8px;">${h.status}</span>
                </div>
                <div class="p-2 px-3">
                    <div class="text-light mb-1" style="font-size: 0.78rem;">
                        <i class="bi bi-calendar3 text-warning me-1"></i>${dateRange}
                        <span class="text-secondary">(${unitTxt}${locTxt})</span>
                    </div>
                    <div class="text-secondary text-truncate mb-2" style="font-size: 0.75rem;">
                        <i class="bi bi-chat-left-text me-1"></i>${reasonClean}
                    </div>
                    <div class="d-flex gap-2">
                        <button type="button" onclick="window.u_openLeaveDetail('${h.requestid}')" class="btn btn-sm btn-outline-info rounded-pill flex-fill py-1" style="font-size: 0.75rem;">
                            <i class="bi bi-eye me-1"></i>ข้อมูล
                        </button>
                        <button type="button" onclick="window.u_reDownloadLeavePass('${h.requestid}')" class="btn btn-sm btn-outline-success rounded-pill flex-fill py-1" style="font-size: 0.75rem;">
                            <i class="bi bi-image me-1"></i>รูปใบลา
                        </button>
                        ${isPending ? `
                        <button type="button" onclick="window.u_cancelLeaveReq('${h.requestid}')" class="btn btn-sm btn-outline-danger rounded-pill flex-fill py-1" style="font-size: 0.75rem;">
                            <i class="bi bi-trash me-1"></i>ยกเลิก
                        </button>` : ''}
                    </div>
                </div>
            </div>`;
        }).join('');
    }
};

window.u_openLeaveDetail = function(id) {
    const item = window.myLeaveHistory.find(x => x.requestid === id);
    if (!item) return;
    const audit = window.u_getLeaveAuditData(item.startdate, item.enddate, item.leaveunit || 'เต็มวัน', item.leavetype);
    document.getElementById('uhd-id').innerText = item.requestid;
    document.getElementById('uhd-type').innerText = `${item.leavetype} (${item.leaveunit || 'เต็มวัน'})`;
    document.getElementById('uhd-location').innerText = item.location || '-';
    document.getElementById('uhd-date').innerText = `${window.formatDate(item.startdate)} ถึง ${window.formatDate(item.enddate)}`;
    document.getElementById('uhd-days').innerText = audit.holidaysFound.length
        ? `${audit.leaveDays} วัน (รวมวันหยุดคั่น ${audit.calendarDays} วัน: ${audit.holidaysFound.join(', ')})`
        : `${audit.leaveDays} วัน`;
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
        iconColor: '#059669',
        title: '<span class="fw-bold text-dark fs-5">เงื่อนไขและระเบียบการลา</span>',
        html: `<div class="text-start small text-dark" style="line-height: 1.7; font-size: 0.86rem;">
            <p class="mb-2"><b class="text-warning">การลาป่วย :</b> จะต้องแจ้งให้ผู้บังคับบัญชาทราบก่อนเวลา 10.00 น. ของวันที่ลานั้น และ จะต้องเขียนใบลาวันแรกที่กลับเข้ามาทำงาน การลาป่วยตั้งแต่ 3 วันทำงานขึ้นไป ไม่ว่าจะมีวันหยุดคั่นหรือไม่ก็ตามต้องมีใบรับรองของแพทย์</p>
            <p class="mb-3"><b class="text-warning">การลากิจ :</b> จะต้องแจ้งให้ผู้บังคับบัญชาทราบล่วงหน้าก่อนอย่างน้อย 2 วันทำการและต้องได้รับการอนุมัติก่อนจึงจะหยุดงานได้</p>
            <div class="mb-3 ps-2">
                <div>1. การลาจะลาได้ตามระเบียบข้อบังคับของห้างฯ เท่านั้น</div>
                <div>2. โปรดระบุเหตุผลที่ขอลาให้ชัดเจนว่ามีธุรกิจเป็นเรื่องอะไร จำเป็นมากน้อยเพียงใด</div>
                <div>3. การลาหยุดพักผ่อนประจำปีต้องลาล่วงหน้าอย่างน้อย 3 วัน และได้รับอนุมัติแล้วจึงหยุดได้</div>
            </div>
            <div class="p-3 rounded-3" style="background: rgba(254, 242, 242, 0.9); border: 1px solid rgba(220, 38, 38, 0.35); color: #b91c1c;">
                <b>หมายเหตุ :</b> การลาจะมีผลสมบูรณ์ ต่อเมื่อได้รับการอนุมัติจากผู้บังคับบัญชา หากไม่เขียนนำส่งจะถูกหัก 1,000 บาท/วัน และเมื่อเขียนเสร็จให้นำส่งคืนฝ่ายบุคคล เพื่อใช้เขียนครั้งต่อไป
            </div>
        </div>`,
        confirmButtonText: 'รับทราบและเข้าใจ',
        confirmButtonColor: '#059669',
        background: '#ffffff',
        color: '#0f172a',
        width: '540px',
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
    const hasLeave = window.myLeaveHistory.some(l => ['Approved', 'Pending'].includes(l.status) && l.leavetype !== 'แจ้งมาทำงานวันหยุด' && l.enddate >= sWin && l.startdate <= eWin);
    const missingLeave = myResp && ['LEAVE_BEFORE', 'LEAVE_AFTER', 'LEAVE_BOTH'].includes(myResp.choice) && !hasLeave;

    window.u_activeCampaign = { ...active, myResp, missingLeave };
    banner.style.display = 'flex';
    const statusEl = document.getElementById('holiday-campaign-status');
    const goBtn = document.getElementById('go-leave-from-banner-btn');
    const chgBtn = document.getElementById('change-holiday-plan-btn');

    if (missingLeave) {
        banner.style.background = 'rgba(254, 242, 242, 0.85)';
        banner.style.borderColor = 'rgba(220, 38, 38, 0.35)';
        statusEl.innerHTML = `<b class="text-danger">⚠️ ${active.campaign_name}:</b> คุณเลือก <b>${U_HOLIDAY_CHOICE_LABELS[myResp.choice]}</b> แต่ยังไม่ได้ลงใบลาจริง`;
        goBtn.style.display = 'inline-block';
        goBtn.onclick = () => {
            window.u_openMenuSection('leave', 'ระบบลางานออนไลน์');
            setTimeout(() => document.getElementById('u_leaveStartDate')?.focus(), 250);
        };
    } else {
        banner.style.background = 'rgba(5, 150, 105, 0.1)';
        banner.style.borderColor = 'rgba(5, 150, 105, 0.3)';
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
        <label class="d-flex align-items-center gap-2 p-2 mb-2 rounded border cursor-pointer" style="background: rgba(248,250,252,0.9); border-color: rgba(15,23,42,0.12) !important;">
            <input type="radio" name="u_camp_choice" value="${k}" ${k === prevChoice ? 'checked' : ''}>
            <span class="small text-dark">${lbl}</span>
        </label>`).join('');

    const res = await Swal.fire({
        title: `<span class="fs-5 text-dark">แผนวันหยุด: ${camp.campaign_name}</span>`,
        html: `<div class="text-start">
            <div class="small text-info mb-2">ช่วงวันหยุด: ${camp.start_date} ถึง ${camp.end_date}</div>
            <label class="small text-muted mb-1">สถานที่ปฏิบัติงาน (ลาน) *</label>
            <select id="swalCampLoc" class="form-select form-select-sm mb-3">${locOpts}</select>
            ${radios}
            <input id="swalCampNote" class="form-control form-control-sm mt-2" value="${prevNote}" placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)">
        </div>`,
        showCancelButton: true, confirmButtonText: 'ยืนยัน', cancelButtonText: 'ไว้ทีหลัง',
        confirmButtonColor: '#059669', background: '#ffffff', color: '#0f172a',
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
    if (apiRes.success) {
        if (['LEAVE_BEFORE', 'LEAVE_AFTER', 'LEAVE_BOTH'].includes(res.value.choice)) {
            await Swal.fire('บันทึกแผนเรียบร้อย', 'กรุณายื่นใบลาจริงที่ฟอร์มด้านล่าง (หากลาคาบเกี่ยวข้ามปีปฏิทิน กรุณาแยกยื่นเป็น 2 ใบตามปีครับ)', 'info');
            window.u_openMenuSection('leave', 'ระบบลางานออนไลน์');
        } else {
            Swal.fire('สำเร็จ', apiRes.message, 'success');
        }
        window.loadUserData();
    }
};

window.u_renderUserProfile = function(d) {
    const defaultAvatar = 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png';
    let photoUrl = defaultAvatar;
    let fallbackUrl = defaultAvatar;

    if (d.docs?.PHOTO?.url) {
        const u = String(d.docs.PHOTO.url).trim();
        const m = u.includes('drive.google.com') ? u.match(/[-\w]{25,}/) : null;
        if (m) {
            photoUrl = `https://lh3.googleusercontent.com/d/${m[0]}`;
            fallbackUrl = `https://drive.google.com/thumbnail?id=${m[0]}&sz=w300-h300`;
        } else if (u.startsWith('http')) {
            photoUrl = u;
        }
    }

    const imgFallbackAttr = `referrerpolicy="no-referrer" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${fallbackUrl}';}else{this.onerror=null;this.src='${defaultAvatar}';}"`;
    const ssoText = (d.ssoHosp && d.ssoHosp !== '-') ? d.ssoHosp : (d.ssoType || '-');

    const getExpMeta = (rawDate) => {
        const safe = window.safeDate(rawDate);
        if (!safe) return { dateTxt: 'ยังไม่ระบุ', badgeCls: 'bg-secondary', statusTxt: 'รออัปเดต' };
        const exp = window.u_parseLocalDate(safe);
        if (!exp) return { dateTxt: 'ยังไม่ระบุ', badgeCls: 'bg-secondary', statusTxt: 'รออัปเดต' };
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((exp.getTime() - today.getTime()) / 86400000);
        const dateTxt = window.formatDate(safe);
        if (diffDays < 0) return { dateTxt, badgeCls: 'bg-danger', statusTxt: 'หมดอายุแล้ว' };
        if (diffDays <= 60) return { dateTxt, badgeCls: 'bg-warning text-dark', statusTxt: `เหลือ ${diffDays} วัน` };
        return { dateTxt, badgeCls: 'bg-success', statusTxt: 'ปกติ' };
    };

    const licMeta = getExpMeta(d.licExp);
    const idMeta = getExpMeta(d.idExp);

    document.getElementById('userProfileCard').innerHTML = `
        <div class="driver-card p-3 d-lg-none mb-2">
            <div class="d-flex align-items-center gap-3">
                <img src="${photoUrl}" ${imgFallbackAttr} class="rounded-circle object-fit-cover shadow flex-shrink-0" style="width:56px;height:56px;border:2px solid var(--logistic-primary);background:#f1f5f9;">
                <div class="flex-grow-1 text-start" style="min-width:0;">
                    <div class="fw-bold text-white text-truncate" style="font-size:15px;">${d.name} ${d.nickname ? `<span class="text-warning fw-normal">(${d.nickname})</span>` : ''}</div>
                    <div class="text-secondary text-truncate" style="font-size:12px;">${d.id} • ${d.truckPlate || d.position || '-'}</div>
                    <div class="text-warning fw-bold text-truncate mt-1" style="font-size:12px;"><i class="bi bi-clock-history me-1"></i>อายุงาน: ${window.calcTenure(d.startDate)}</div>
                </div>
                <button class="btn btn-sm btn-outline-warning rounded-pill px-3 fw-bold flex-shrink-0" style="font-size:12px;" onclick="window.u_openEditModal('${d.id}')">
                    <i class="bi bi-person-gear me-1"></i>ข้อมูล
                </button>
            </div>
        </div>

        <div class="driver-card text-center overflow-hidden mb-3 d-none d-lg-block">
            <div class="driver-card-header">
                <div class="mt-2 mb-2"><img src="${photoUrl}" ${imgFallbackAttr} class="rounded-circle object-fit-cover shadow" style="width:105px;height:105px;border:3px solid var(--logistic-primary);background:#f1f5f9;"></div>
                <h5 class="fw-bold mb-1 text-white">${d.name}</h5>
                <div class="text-warning small fw-bold mb-2">${d.nickname ? `(${d.nickname})` : ''}</div>
                <span class="badge bg-dark border border-secondary text-light px-3 py-1 rounded-pill" style="font-size: 0.75rem;">${d.position || '-'}</span>
            </div>
            <div class="p-3 text-start">
                <div class="info-box d-flex justify-content-between"><span class="text-muted">รหัสพนักงาน</span><span class="font-monospace fw-bold">${d.id}</span></div>
                <div class="info-box d-flex justify-content-between"><span class="text-muted">เบอร์โทร</span><span class="fw-bold">${d.phone || '-'}</span></div>
                <div class="info-box d-flex justify-content-between"><span class="text-muted">ทะเบียนรถ</span><span class="text-warning fw-bold">${d.truckPlate || '-'}</span></div>
                <div class="info-box d-flex justify-content-between"><span class="text-muted">ประกันสังคม</span><span class="text-info fw-bold text-truncate" style="max-width:150px;">${ssoText}</span></div>
                <div class="info-box d-flex justify-content-between"><span class="text-muted">อายุงาน</span><span class="text-warning fw-bold">${window.calcTenure(d.startDate)}</span></div>

                <div class="mt-3 p-2 px-3 rounded-3" style="background: rgba(15, 23, 42, 0.04); border: 1px solid rgba(15, 23, 42, 0.08);">
                    <div class="fw-bold text-secondary mb-2" style="font-size: 0.76rem;">
                        <i class="bi bi-shield-exclamation text-warning me-1"></i>วันหมดอายุเอกสารสำคัญ
                    </div>
                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <div>
                            <div class="fw-bold text-white" style="font-size: 0.78rem;">ใบอนุญาตขับขี่</div>
                            <div class="text-muted" style="font-size: 0.72rem;">${licMeta.dateTxt}</div>
                        </div>
                        <span class="badge ${licMeta.badgeCls} rounded-pill" style="font-size: 0.68rem;">${licMeta.statusTxt}</span>
                    </div>
                    <div class="d-flex justify-content-between align-items-center pt-2 border-top border-secondary border-opacity-10">
                        <div>
                            <div class="fw-bold text-white" style="font-size: 0.78rem;">บัตรประชาชน</div>
                            <div class="text-muted" style="font-size: 0.72rem;">${idMeta.dateTxt}</div>
                        </div>
                        <span class="badge ${idMeta.badgeCls} rounded-pill" style="font-size: 0.68rem;">${idMeta.statusTxt}</span>
                    </div>
                </div>

                <button class="btn btn-sm btn-outline-warning w-100 rounded-pill mt-3 py-2 fw-bold" style="font-size: 0.8rem;" onclick="window.u_openEditModal('${d.id}')"><i class="bi bi-pencil-square me-1"></i>อัปเดตข้อมูลส่วนตัว</button>
            </div>
        </div>`;
};

window.u_renderPayslipsList = function() {
    const tab = document.getElementById('u_userPayslipListTab');
    if (!window.globalUserPayslips.length) { tab.innerHTML = '<div class="text-center text-muted py-5 small">ยังไม่มีสลิปเงินเดือนที่ส่งแล้ว</div>'; return; }
    tab.innerHTML = window.globalUserPayslips.map((p, idx) => `
        <div class="history-item d-flex justify-content-between align-items-center border-start border-4 border-warning p-2 px-3 mb-2">
            <div>
                <div class="text-warning fw-bold small">งวดวันที่: ${window.formatDate(p.payDate)}</div>
                <div class="small text-light">รับสุทธิ: <b class="text-white">${window.numberWithCommas(p.netSalary)}</b> บาท</div>
            </div>
            ${p.pdfUrl && p.pdfUrl.startsWith('http')
                ? `<a href="${p.pdfUrl}" target="_blank" class="btn btn-sm btn-warning rounded-pill px-3 fw-bold text-dark" style="font-size:0.78rem;">เปิดสลิป</a>`
                : `<button onclick="window.printPayslipOnFly('${p.empId}','${p.payMonth}',window.globalUserPayslips[${idx}])" class="btn btn-sm btn-warning rounded-pill px-3 fw-bold text-dark" style="font-size:0.78rem;"><i class="bi bi-printer me-1"></i>พิมพ์ / Export</button>`}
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
        return `<div class="col-md-6"><div class="upload-zone p-2 px-3">
            <div class="d-flex justify-content-between align-items-center mb-2">
                <span class="small fw-bold text-light">${t.name}</span>
                ${url ? `<button onclick="window.openPreview('${url}')" class="btn btn-sm btn-outline-success rounded-pill py-0 px-2" style="font-size:0.75rem;">ดูไฟล์</button>` : '<span class="small text-muted" style="font-size:0.75rem;">ยังไม่มีไฟล์</span>'}
            </div>
            <input type="file" class="form-control form-control-sm" id="u_doc_${i}" onchange="window.u_handleSingleUpload('${t.key}','u_doc_${i}')">
        </div></div>`;
    }).join('');
    const docBadge = document.getElementById('u_docCountBadge');
    if (docBadge) docBadge.innerText = `${cnt}/${docTypes.length}`;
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
                phone: window.currentUserData.phone, birthDate: window.currentUserData.birthDate, truckPlate: window.currentUserData.truckPlate,
                address: window.currentUserData.address, nickname: window.currentUserData.nickname, ssoHosp: window.currentUserData.ssoHosp,
                idExp: window.currentUserData.idExp, licExp: window.currentUserData.licExp, idCardNum: window.currentUserData.idCardNum,
                licNum: window.currentUserData.licNum, licType: window.currentUserData.licType, files: { [docKey]: inp.files[0] }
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
    document.getElementById('u_userWarningListTab').innerHTML = list.length ? list.map((w, idx) => {
        let attachBtn = '';
        if (w.pdfUrl && w.pdfUrl.startsWith('http') && !w.pdfUrl.includes('drive.google.com')) {
            attachBtn = `<button onclick="window.openPreview('${w.pdfUrl}')" class="btn btn-sm btn-outline-info rounded-pill px-2" style="font-size:0.75rem;"><i class="bi bi-image"></i></button>`;
        }
        return `
        <div class="history-item border-start border-4 border-danger d-flex justify-content-between align-items-center p-2 px-3 mb-2 gap-2">
            <div><div class="text-danger fw-bold small">${w.docNo} (${window.formatDate(w.issueDate)})</div><div class="small text-light">${w.offense1}</div></div>
            <div class="d-flex gap-1 flex-shrink-0">
                <button onclick="window.printWarningOnFly('${w.docNo}', window.globalUserWarnings[${idx}])" class="btn btn-sm btn-outline-danger rounded-pill px-3" style="font-size:0.75rem;"><i class="bi bi-file-earmark-pdf me-1"></i>เอกสาร</button>
                ${attachBtn}
            </div>
        </div>`;
    }).join('') : '<div class="text-center text-muted py-5 small">ไม่มีประวัติใบเตือน</div>';
};

window.u_renderAccidentsList = function() {
    const lim = document.getElementById('u_accLimit')?.value || '10';
    const list = lim === 'all' ? window.globalUserAccidents : window.globalUserAccidents.slice(0, Number(lim));
    document.getElementById('u_userAccidentListTab').innerHTML = list.length ? list.map((a, idx) => `
        <div class="history-item border-start border-4 border-info d-flex justify-content-between align-items-center p-2 px-3 mb-2 gap-2">
            <div>
                <div class="d-flex align-items-center gap-2 mb-1"><span class="text-info font-monospace fw-bold small">${a.docNo}</span><span class="badge bg-dark">${a.status}</span></div>
                <div class="small text-light">${a.accDate} ${a.accTime} | ${a.location} | ${a.cause}</div>
            </div>
            <div class="d-flex gap-1 flex-shrink-0">
                <button onclick="window.printAccidentOnFly('${a.docNo}', window.globalUserAccidents[${idx}])" class="btn btn-sm btn-outline-danger rounded-pill px-3" style="font-size:0.75rem;"><i class="bi bi-file-earmark-pdf me-1"></i>เอกสาร</button>
            </div>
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
        if (isNaN(avgNum)) return { label: 'ไม่มีคะแนน', color: '#64748b', bg: 'rgba(100,116,139,0.12)', border: 'rgba(100,116,139,0.28)' };
        if (avgNum >= 9) return { label: 'ดีเยี่ยม', color: '#059669', bg: 'rgba(5,150,105,0.12)', border: 'rgba(5,150,105,0.3)' };
        if (avgNum >= 7.5) return { label: 'ดีมาก', color: '#0284c7', bg: 'rgba(2,132,199,0.12)', border: 'rgba(2,132,199,0.3)' };
        if (avgNum >= 5) return { label: 'ปานกลาง', color: '#d97706', bg: 'rgba(217,119,6,0.12)', border: 'rgba(217,119,6,0.3)' };
        return { label: 'ควรปรับปรุง', color: '#dc2626', bg: 'rgba(220,38,38,0.12)', border: 'rgba(220,38,38,0.3)' };
    };

    const summaryHtml = `
        <div class="row g-2 mb-3">
            <div class="col-4">
                <div class="p-2 py-3 rounded-3 text-center h-100" style="background: rgba(236,253,245,0.75); border: 1px solid rgba(5,150,105,0.25);">
                    <div class="text-secondary mb-1" style="font-size: 0.72rem;">เฉลี่ยสะสม</div>
                    <div class="fw-bold fs-5 text-success">${overallAvg}<small class="text-muted" style="font-size:0.72rem;">/10</small></div>
                </div>
            </div>
            <div class="col-4">
                <div class="p-2 py-3 rounded-3 text-center h-100" style="background: rgba(254,243,199,0.65); border: 1px solid rgba(217,119,6,0.25);">
                    <div class="text-secondary mb-1" style="font-size: 0.72rem;">เดือนล่าสุด</div>
                    <div class="fw-bold fs-5 text-warning">${latestAvg}<small class="text-muted" style="font-size:0.72rem;">/10</small></div>
                </div>
            </div>
            <div class="col-4">
                <div class="p-2 py-3 rounded-3 text-center h-100" style="background: rgba(224,242,254,0.65); border: 1px solid rgba(2,132,199,0.25);">
                    <div class="text-secondary mb-1" style="font-size: 0.72rem;">รอบประเมิน</div>
                    <div class="fw-bold fs-5 text-info">${sortedMonths.length} <small class="text-muted" style="font-size:0.72rem;">เดือน</small></div>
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
            const barColor = sc >= 8 ? '#059669' : (sc >= 5 ? '#d97706' : '#dc2626');
            const cleanComment = (item.comment && item.comment !== '-') ? item.comment.trim() : '';

            return `
                <div class="p-2 px-3 rounded-3 mb-2" style="background: rgba(255,255,255,0.72); border: 1px solid rgba(15,23,42,0.08);">
                    <div class="d-flex justify-content-between align-items-center gap-2">
                        <div class="d-flex align-items-center gap-2">
                            <span class="rounded-circle d-inline-flex align-items-center justify-content-center text-secondary" style="width:24px;height:24px;background:rgba(15,23,42,0.06);font-size:0.75rem;">
                                <i class="bi bi-person-fill-lock"></i>
                            </span>
                            <span class="text-light fw-semibold" style="font-size: 0.8rem;">ผู้ประเมินท่านที่ ${idx + 1}</span>
                        </div>
                        ${isNA
                            ? `<span class="badge bg-secondary rounded-pill px-2 py-1" style="font-size: 0.7rem;">ไม่ได้ประสานงาน</span>`
                            : `<div class="d-flex align-items-center gap-2" style="min-width: 120px; justify-content: flex-end;">
                                <div class="progress flex-grow-1" style="height: 6px; background: rgba(15,23,42,0.08); max-width: 70px;">
                                    <div class="progress-bar rounded-pill" style="width: ${itemPct}%; background: ${barColor};"></div>
                                </div>
                                <span class="fw-bold small text-white font-monospace" style="min-width:40px; text-align:right;">${sc}/10</span>
                               </div>`
                        }
                    </div>
                    ${cleanComment ? `<div class="mt-1 ps-4 text-info" style="font-size: 0.76rem;"><i class="bi bi-chat-quote-fill me-1 opacity-75"></i>"${cleanComment}"</div>` : ''}
                </div>`;
        }).join('');

        return `
            <div class="p-3 mb-3 rounded-4" style="background: rgba(255,255,255,0.78); backdrop-filter: blur(14px); border: 1px solid ${meta.border}; box-shadow: 0 4px 16px rgba(15,23,42,0.05);">
                <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                    <div>
                        <div class="d-flex align-items-center gap-2">
                            <span class="fw-bold text-white" style="font-size: 0.92rem;"><i class="bi bi-calendar3 text-warning me-1"></i>${window.u_formatMonthThai(m)}</span>
                            <span class="badge rounded-pill px-2 py-1" style="font-size: 0.7rem; background:${meta.bg}; color:${meta.color}; border:1px solid ${meta.border};">${meta.label}</span>
                        </div>
                        <div class="text-secondary mt-1" style="font-size: 0.75rem;">
                            ให้คะแนน ${g.cnt} ท่าน ${g.naCnt ? `• ไม่ได้ประสานงาน ${g.naCnt} ท่าน` : ''}
                        </div>
                    </div>
                    <div class="text-end">
                        <div class="fw-bold fs-5 lh-1" style="color:${meta.color};">${avgText} <small class="text-secondary" style="font-size: 0.78rem;">/ 10</small></div>
                        <small class="text-muted" style="font-size: 0.68rem;">คะแนนเฉลี่ย</small>
                    </div>
                </div>

                <div class="progress mb-3 rounded-pill" style="height: 7px; background: rgba(15,23,42,0.08);">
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
    tab.innerHTML = '<div class="text-center py-4 text-muted small">กำลังโหลด...</div>';
    const res = await window.callAPI({ action: 'getContactData' });
    tab.innerHTML = res.length ? '<div class="row g-2">' + res.map(c => `
        <div class="col-md-6"><div class="p-3 rounded-3 bg-black bg-opacity-50 border border-secondary border-opacity-25">
            <span class="badge bg-warning text-dark mb-1" style="font-size:0.7rem;">${c.group}</span>
            <div class="fw-bold text-white small">${c.name} ${c.nickname ? `(${c.nickname})` : ''}</div>
            <div class="text-secondary mb-2" style="font-size:0.76rem;">${c.position}</div>
            <a href="tel:${c.phone}" class="btn btn-sm btn-outline-success w-100 rounded-pill py-1" style="font-size:0.8rem;"><i class="bi bi-telephone-fill me-1"></i>${c.phone}</a>
        </div></div>`).join('') + '</div>' : '<div class="text-center py-4 text-muted small">ไม่มีข้อมูลผู้ติดต่อ</div>';
};

window.u_openEditModal = function() {
    const d = window.currentUserData;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    set('u_empId', d.id); set('u_role', d.role); set('u_empStatus', d.status); set('u_username', d.username); set('u_startDate', window.safeDate(d.startDate));
    set('u_fullname', d.name); set('u_gender', d.gender); set('u_ssoType', d.ssoType); set('u_nickname', d.nickname); set('u_phone', d.phone);
    set('u_password', d.password); set('u_birthDate', window.safeDate(d.birthDate)); set('u_truckPlate', d.truckPlate); set('u_address', d.address);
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
            truckPlate: g('u_truckPlate').trim(), address: g('u_address'), nickname: g('u_nickname'), ssoHosp: g('u_ssoHosp'),
            idExp: g('u_idExp'), licExp: g('u_licExp'), idCardNum: g('u_idCardNum'), licNum: g('u_licNum'), licType: g('u_licType')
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
                <div><b class="small">${i + 1}. ${drv.name}</b> <small class="text-warning">${drv.nickname !== '-' ? `(${drv.nickname})` : ''}</small><div class="text-muted" style="font-size:0.75rem;">${drv.position}</div></div>
                <div class="form-check form-switch"><input class="form-check-input eval-na-check" type="checkbox" onchange="window.u_toggleEvalNA(this,'${drv.id}')"><label class="small ms-1" style="font-size:0.75rem;">ไม่ได้ประสานงาน</label></div>
            </div>
            <div class="d-flex justify-content-between small mb-1"><span style="font-size:0.78rem;">คะแนน (0-10)</span><span class="badge bg-secondary" id="score_val_${drv.id}">เลื่อนให้คะแนน</span></div>
            <input type="range" class="eval-range eval-score-input" min="0" max="10" value="0" data-id="${drv.id}" data-name="${drv.name}" data-touched="false" oninput="this.setAttribute('data-touched','true');this.classList.add('touched');document.getElementById('score_val_${drv.id}').innerText=this.value+' คะแนน';document.getElementById('score_val_${drv.id}').className='badge bg-success';">
            <input type="text" class="form-control form-control-sm eval-comment-input mt-2" placeholder="คอมเมนต์ (ไม่บังคับ)">
        </div>`).join('') : '<div class="text-center text-success py-4 fw-bold small">ประเมินครบทุกคนแล้วในเดือนนี้</div>';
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
    document.getElementById('u_yardList').innerHTML = '<div class="text-center py-4 text-muted small">กำลังโหลด...</div>';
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
            <h6 class="text-info fw-bold small mb-1">${y.name}</h6>
            <div class="text-secondary mb-2" style="font-size:0.78rem;">${y.location} | ${y.contact || '-'}</div>
            <a href="${y.map}" target="_blank" class="btn btn-outline-info btn-sm rounded-pill mt-auto py-1" style="font-size:0.78rem;">เปิดแผนที่</a>
        </div></div>`).join('') || '<div class="text-center text-muted py-4 small">ไม่พบข้อมูล</div>';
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

window.u_syncFloatingBackBtn = function(show) {
    let floatBtn = document.getElementById('u_floatingBackMenuBtn');
    if (!floatBtn) {
        const candidates = Array.from(document.querySelectorAll('button, a')).filter(el => {
            if (el.closest('#u_subPageHeader')) return false;
            const oc = el.getAttribute('onclick') || '';
            const txt = (el.innerText || '').trim();
            return oc.includes('u_backToMenuGrid') || txt.includes('กลับหน้าเมนู');
        });
        if (candidates.length > 0) {
            floatBtn = candidates[0];
            floatBtn.id = 'u_floatingBackMenuBtn';
        }
    }

    if (floatBtn) {
        if (floatBtn.parentElement !== document.body) {
            document.body.appendChild(floatBtn);
        }
        Object.assign(floatBtn.style, {
            position: 'fixed',
            right: '16px',
            bottom: '20px',
            zIndex: '1045',
            display: show ? 'inline-flex' : 'none',
            alignItems: 'center',
            gap: '6px',
            boxShadow: '0 6px 20px rgba(15, 23, 42, 0.35)'
        });
    }
};

window.u_openMenuSection = function(key, title = '') {
    const grid = document.getElementById('u_menuGridHome');
    const subHeader = document.getElementById('u_subPageHeader');
    const subTitle = document.getElementById('u_subPageTitle');
    const tabsContent = document.getElementById('userTabsContent');

    if (grid) grid.style.display = 'none';
    if (subHeader) {
        subHeader.classList.remove('d-none');
        subHeader.classList.add('d-flex');
        subHeader.removeAttribute('style');
    }
    if (subTitle) subTitle.innerText = title || '';
    if (tabsContent) tabsContent.style.display = 'block';

    document.querySelectorAll('#userTabsContent > .tab-pane').forEach(p => {
        p.classList.remove('show', 'active');
    });

    const targetPane = document.getElementById(`tab-content-${key}`);
    if (targetPane) targetPane.classList.add('show', 'active');

    window.u_syncFloatingBackBtn(true);

    if (key === 'contacts') window.u_loadContacts();
    if (key === 'trips') window.u_loadTripLogs();

    setTimeout(() => {
        const anchor = subHeader || tabsContent;
        if (anchor) {
            const y = anchor.getBoundingClientRect().top + window.scrollY - 16;
            window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
    }, 80);
};

window.u_backToMenuGrid = function() {
    const grid = document.getElementById('u_menuGridHome');
    const subHeader = document.getElementById('u_subPageHeader');
    const tabsContent = document.getElementById('userTabsContent');

    if (grid) grid.style.display = 'block';
    if (subHeader) {
        subHeader.classList.add('d-none');
        subHeader.classList.remove('d-flex');
    }
    if (tabsContent) tabsContent.style.display = 'none';

    window.u_syncFloatingBackBtn(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.u_selectMobileTab = function(targetId, title) {
    const map = {
        'tab-btn-leave': ['leave', 'ระบบลางานออนไลน์'],
        'tab-btn-trips': ['trips', 'บันทึกเที่ยววิ่ง'],
        'tab-btn-payslips': ['payslips', 'สลิปเงินเดือน'],
        'tab-btn-docs': ['docs', 'เอกสารประจำตัว'],
        'tab-btn-warns': ['warns', 'ใบเตือน'],
        'tab-btn-accs': ['accs', 'ประวัติอุบัติเหตุ'],
        'tab-btn-evals': ['evals', 'ผลประเมินการทำงาน'],
        'tab-btn-contacts': ['contacts', 'ติดต่อศูนย์']
    };
    const item = map[targetId];
    if (item) window.u_openMenuSection(item[0], item[1]);
};

window.printAccidentOnFly = function(docNo, accObj = null) {
    const a = accObj || (window.allAccidentData || []).find(x => x.docNo === docNo);
    if (!a) return;

    const emp = (window.allEmpData || []).find(e => e.id === a.empId) || window.currentUserData || {};
    const pos = emp.position || '-';
    const gender = emp.gender || '-';
    const idCard = (typeof window.formatThaiIdMask === 'function' ? window.formatThaiIdMask(emp.idCardNum) : emp.idCardNum) || '-';
    const phone = emp.phone || '-';
    const tenureRaw = typeof window.calcTenure === 'function' ? window.calcTenure(emp.startDate) : '-';
    const tenure = String(tenureRaw || '-').replace(/<[^>]*>/g, '').trim() || '-';

    const accDateThai = (typeof window.formatThaiDateFull === 'function' && a.accDate)
        ? window.formatThaiDateFull(a.accDate)
        : (a.accDate || '-');
    const now = new Date();
    const issueDateTxt = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

    const logoUrl = new URL('Logo VKT.jpg', window.location.href).href;
    const cleanDetail = typeof window.stripOshTag === 'function' ? window.stripOshTag(a.detail) : (a.detail || '-');
    const causeTxt = typeof window.resolveAccidentCause === 'function' ? window.resolveAccidentCause(a) : (a.cause || '-');
    const causedByTxt = typeof window.resolveAccidentCausedBy === 'function' ? window.resolveAccidentCausedBy(a) : (a.causedBy || '-');

    const osh = typeof window.getOshInjuryByDoc === 'function'
        ? window.getOshInjuryByDoc(a.docNo, a)
        : (() => {
            const m = String(a.detail || '').match(/\[OSH:(YES|NO)\|([^|]*)\|([^|]*)\|([^|]*)\|([^\]]*)\]/);
            return m ? { hasInjury: m[1], severity: m[2] || '-', bodyPart: m[4] || '-' } : { hasInjury: 'NO', severity: '-', bodyPart: '-' };
        })();
    const sevMeta = typeof window.getAccidentSeverityMeta === 'function'
        ? window.getAccidentSeverityMeta(osh.hasInjury, osh.severity)
        : { label: osh.hasInjury === 'YES' ? 'มีผู้บาดเจ็บ' : 'ระดับ 1 : เล็กน้อย (ทรัพย์สิน)', color: '#111' };
    const injuryDisplay = osh.hasInjury === 'YES'
        ? `มีผู้บาดเจ็บ (${osh.severity}${osh.bodyPart && osh.bodyPart !== '-' ? ` — ${osh.bodyPart}` : ''})`
        : 'ไม่มีผู้ได้รับบาดเจ็บ';

    const fixVal = String(a.fixText || '').trim();
    const preventVal = String(a.preventText || '').trim();
    const blankLines = '<div class="write-line"></div><div class="write-line"></div><div class="write-line"></div>';
    const fixHtml = (fixVal && fixVal !== '-') ? `<div class="write-text">${fixVal}</div>` : blankLines;
    const preventHtml = (preventVal && preventVal !== '-') ? `<div class="write-text">${preventVal}</div>` : blankLines;

    const photoTags = (a.photoUrl && a.photoUrl !== '-')
        ? String(a.photoUrl).split(',')
            .map(u => {
                const url = String(u || '').trim();
                if (!url.startsWith('http')) return '';
                if (typeof window.buildPrintableImgTag === 'function') return window.buildPrintableImgTag(url);
                return `<img src="${url}" referrerpolicy="no-referrer" crossorigin="anonymous" alt="photo">`;
            })
            .filter(Boolean)
        : [];
    const photoHtml = photoTags.length
        ? `<div class="sec-title">ส่วนที่ 5 : ภาพถ่ายประกอบเหตุการณ์</div><div class="photo-grid">${photoTags.join('')}</div>`
        : '';

    const w = window.open('', '_blank', 'width=920,height=1100');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>รายงานอุบัติเหตุ_${a.docNo}</title>
        <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
            @page { size: A4 portrait; margin: 8mm 10mm; }
            * { box-sizing: border-box; }
            body { font-family: 'Sarabun', sans-serif; color: #111; font-size: 12px; line-height: 1.38; margin: 0; background: #f3f4f6; padding: 12px 0; }
            .toolbar { max-width: 780px; margin: 0 auto 10px; text-align: right; }
            .btn-print { background: #dc2626; color: #fff; border: none; padding: 8px 20px; border-radius: 6px; font-family: 'Sarabun'; font-weight: 700; cursor: pointer; }
            .page { max-width: 780px; margin: 0 auto; background: #fff; padding: 14px 22px; box-shadow: 0 6px 20px rgba(0,0,0,0.08); }
            .header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid #111; padding-bottom: 7px; margin-bottom: 7px; }
            .header img { width: 60px; height: 60px; object-fit: cover; border: 1px solid #ccc; flex-shrink: 0; }
            .comp-info { font-size: 11px; line-height: 1.36; }
            .title-row { display: flex; justify-content: space-between; align-items: baseline; margin: 4px 0 6px; }
            .title { font-size: 16px; font-weight: 700; }
            .doc-meta { font-size: 11.5px; color: #333; }
            .sec-title { font-weight: 700; background: #e5e7eb; padding: 3px 8px; border: 1px solid #9ca3af; border-bottom: none; margin-top: 7px; font-size: 12px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
            td, th { border: 1px solid #9ca3af; padding: 3px 7px; vertical-align: top; }
            th { background: #f8fafc; text-align: left; width: 19%; font-weight: 700; white-space: nowrap; }
            .box { border: 1px solid #9ca3af; padding: 5px 9px; min-height: 32px; white-space: pre-wrap; }
            .split-grid { display: flex; border: 1px solid #9ca3af; }
            .split-col { width: 50%; padding: 5px 10px 7px; min-height: 76px; }
            .split-col + .split-col { border-left: 1px solid #9ca3af; }
            .split-label { font-weight: 700; font-size: 11.5px; margin-bottom: 3px; color: #111; }
            .write-text { white-space: pre-wrap; line-height: 1.42; }
            .write-line { border-bottom: 1px dotted #6b7280; height: 20px; width: 100%; }
            .photo-grid { display: flex; flex-wrap: wrap; gap: 8px; border: 1px solid #9ca3af; padding: 6px; justify-content: center; }
            .photo-grid img { max-width: 48%; max-height: 138px; object-fit: contain; border: 1px solid #ddd; }
            .sign-row { display: flex; justify-content: space-between; margin-top: 14px; text-align: center; page-break-inside: avoid; }
            .sign-box { width: 45%; line-height: 1.5; }
            .doc-footer { margin-top: 8px; font-size: 10.5px; color: #555; font-style: italic; }
            @media print { body { background: #fff; padding: 0; } .no-print { display: none; } .page { box-shadow: none; padding: 0; max-width: 100%; } }
        </style>
    </head><body>
        <div class="toolbar no-print">
            <button id="btnDownloadPdf" class="btn-dl" onclick="downloadDocPdf()">ดาวน์โหลด PDF ลงเครื่อง</button>
            <button class="btn-print" onclick="window.print()">พิมพ์ / บันทึกเป็น PDF</button>
        </div>
        <div class="page" id="accPage">
            <div class="header">
                <img src="${logoUrl}" crossorigin="anonymous" onerror="this.style.display='none'">
                <div class="comp-info">
                    <div style="font-size:14px;font-weight:700;">ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต</div>
                    <div style="font-weight:600;">VKT & TRANSPORT LIMITED PARTNERSHIP</div>
                    <div>เลขที่ 5/12 หมู่ 15 ตำบลคลองสอง อำเภอคลองหลวง จังหวัดปทุมธานี 12120</div>
                    <div>Tel : 0-2102-1303, Mobile : 081-906-2079, 086-401-8534 | เลขประจำตัวผู้เสียภาษีอากร 0-1335-5400-1057</div>
                </div>
            </div>
            <div class="title-row">
                <div class="title">รายงานการเกิดอุบัติเหตุ (ACCIDENT REPORT)</div>
                <div class="doc-meta">เลขที่เอกสาร: <b>${a.docNo}</b> | สถานะ: <b>${a.status || '-'}</b></div>
            </div>
            <div class="sec-title">ส่วนที่ 1 : ข้อมูลผู้ประสบเหตุ</div>
            <table>
                <tr><th>ชื่อ-นามสกุล</th><td>${a.empName || '-'} (${a.empId || '-'})</td><th>เพศ</th><td>${gender}</td></tr>
                <tr><th>เลขบัตรประชาชน</th><td>${idCard}</td><th>อายุงาน</th><td>${tenure}</td></tr>
                <tr><th>เบอร์โทรศัพท์</th><td>${phone}</td><th>ตำแหน่ง</th><td>${pos}</td></tr>
            </table>
            <div class="sec-title">ส่วนที่ 2 : ข้อมูลการเกิดเหตุ</div>
            <table>
                <tr><th>วันที่เกิดเหตุ</th><td>${accDateThai}</td><th>เวลาโดยประมาณ</th><td>${a.accTime || '-'}</td></tr>
                <tr><th>ประเภทรถ</th><td>${a.vehType || '-'}</td><th>ทะเบียนหัว / หาง</th><td>${a.truckPlate || '-'} / ${a.trailerPlate || '-'}</td></tr>
                <tr><th>สถานที่เกิดเหตุ</th><td colspan="3">${a.location || '-'}</td></tr>
                <tr><th>สาเหตุหลัก</th><td>${causeTxt}</td><th>เหตุเกิดจาก</th><td>${causedByTxt}</td></tr>
                <tr><th>ความเสียหายที่เกิด</th><td colspan="3">${a.damage || '-'}</td></tr>
                <tr><th>ผู้ได้รับบาดเจ็บ</th><td>${injuryDisplay}</td><th>ระดับความร้ายแรง</th><td style="font-weight:700;color:${sevMeta.color};">${sevMeta.label}</td></tr>
            </table>
            <div class="sec-title">ส่วนที่ 3 : รายละเอียดเหตุการณ์</div>
            <div class="box">${cleanDetail || '-'}</div>
            <div class="sec-title">ส่วนที่ 4 : แนวทางการแก้ไข และข้อปฏิบัติ / มาตรการป้องกัน</div>
            <div class="split-grid">
                <div class="split-col"><div class="split-label">แนวทางการแก้ไข :</div>${fixHtml}</div>
                <div class="split-col"><div class="split-label">ข้อปฏิบัติ / มาตรการป้องกัน :</div>${preventHtml}</div>
            </div>
            ${photoHtml}
            <div class="sign-row">
                <div class="sign-box">ลงชื่อ ....................................................... ( พนักงาน )<br>( ${a.empName || '........................................'} )<br>วันที่ ........... / ........... / .................</div>
                <div class="sign-box">ลงชื่อ ....................................................... ( จป. )<br>( นาย กิตติศักดิ์ อุส่าห์ )<br>วันที่ ........... / ........... / .................</div>
            </div>
            <div class="doc-footer">วันที่ออกเอกสาร : ${issueDateTxt}</div>
        </div>
        ${typeof window.getPdfDownloadSnippet === 'function' ? window.getPdfDownloadSnippet('accPage', `รายงานอุบัติเหตุ_${a.docNo}.pdf`) : ''}
    </body></html>`);
    w.document.close();
};

window.u_exportHolidayCalendarPDF = function() {
    const selVal = document.getElementById('u_balanceYearSelect')?.value;
    const year = selVal ? parseInt(selVal, 10) : new Date().getFullYear();
    const thYear = year + 543;
    const showSatOff = !!(window.currentUserData && window.currentUserData.isAltSat);

    const holidays = (window.u_holidayDataMap || [])
        .filter(h => String(h.date || '').startsWith(`${year}-`))
        .sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const shortenHolidayName = (raw) => {
        let s = String(raw || '').trim();
        const isSub = s.includes('ชดเชย');
        s = s.replace(/\s*\([^)]*\)/g, '').trim();

        let shortName = s;
        if (s.includes('สุทิดา') || s.includes('พระราชินี')) shortName = 'วันเฉลิมฯ พระราชินี';
        else if (s.includes('พระเจ้าอยู่หัว') || s.includes('วชิราลงกรณ')) shortName = 'วันเฉลิมฯ ร.10';
        else if (s.includes('สวรรคต') || s.includes('นวมินทร')) shortName = 'วันนวมินทรมหาราช (ร.9)';
        else if (s.includes('วันพ่อ') || s.includes('พระบรมราชสมภพ')) shortName = 'วันพ่อแห่งชาติ / วันชาติ';
        else if (s.includes('วันแม่') || s.includes('สิริกิติ์')) shortName = 'วันแม่แห่งชาติ';
        else if (s.includes('แรงงาน')) shortName = 'วันแรงงานแห่งชาติ';
        else if (s.includes('ปิยมหาราช')) shortName = 'วันปิยมหาราช';
        else if (s.includes('รัฐธรรมนูญ')) shortName = 'วันรัฐธรรมนูญ';
        else if (s.includes('จักรี')) shortName = 'วันจักรี';
        else if (s.includes('ฉัตรมงคล')) shortName = 'วันฉัตรมงคล';
        else if (s.includes('อาสาฬหบูชา')) shortName = 'วันอาสาฬหบูชา';
        else if (s.includes('เข้าพรรษา')) shortName = 'วันเข้าพรรษา';
        else if (s.includes('วิสาขบูชา')) shortName = 'วันวิสาขบูชา';
        else if (s.includes('มาฆบูชา')) shortName = 'วันมาฆบูชา';
        else if (s.includes('สงกรานต์')) shortName = 'วันสงกรานต์';
        else if (s.includes('ขึ้นปีใหม่')) shortName = 'วันขึ้นปีใหม่';
        else if (s.includes('สิ้นปี')) shortName = 'วันสิ้นปี';
        else if (s.includes('กรณีพิเศษ')) shortName = 'วันหยุดพิเศษ';
        else shortName = s.replace(/^วันหยุดชดเชย\s*/g, '').trim();

        return isSub ? `ชดเชย ${shortName}` : shortName;
    };

    const holMap = {};
    holidays.forEach(h => {
        const key = String(h.date).slice(0, 10);
        const sName = shortenHolidayName(h.name);
        holMap[key] = holMap[key] ? `${holMap[key]} / ${sName}` : sName;
    });

    const thMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    const thMonthsShort = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const thDays = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

    const monthsHtml = thMonths.map((mName, mIdx) => {
        const firstDay = new Date(year, mIdx, 1).getDay();
        const daysInMonth = new Date(year, mIdx + 1, 0).getDate();

        let dayOfWeek = firstDay;
        let rows = '<tr>';
        for (let i = 0; i < firstDay; i++) rows += '<td class="empty"></td>';

        for (let d = 1; d <= daysInMonth; d++) {
            const iso = `${year}-${String(mIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const dObj = new Date(year, mIdx, d);
            const isHol = !!holMap[iso];
            const isSun = dayOfWeek === 0;
            const isSatOff = showSatOff && typeof window.u_isAltSatOff === 'function' && window.u_isAltSatOff(dObj);

            const cls = isHol ? 'hol' : (isSun ? 'sun' : (isSatOff ? 'sat-off' : ''));
            const titleTxt = holMap[iso] || (isSatOff ? 'วันเสาร์หยุด' : '');
            rows += `<td class="${cls}" title="${titleTxt}">${d}</td>`;
            dayOfWeek++;
            if (dayOfWeek === 7 && d < daysInMonth) {
                rows += '</tr><tr>';
                dayOfWeek = 0;
            }
        }
        if (dayOfWeek > 0 && dayOfWeek < 7) {
            for (let i = dayOfWeek; i < 7; i++) rows += '<td class="empty"></td>';
        }
        rows += '</tr>';

        return `
            <div class="month-box">
                <div class="month-title">${mName} ${thYear}</div>
                <table class="cal-tbl">
                    <thead><tr>${thDays.map((dn, idx) => `<th class="${idx === 0 ? 'sun-head' : ''}">${dn}</th>`).join('')}</tr></thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>`;
    }).join('');

    const listHtml = holidays.length
        ? holidays.map((h, i) => {
            const dObj = new Date(String(h.date).slice(0, 10) + 'T00:00:00');
            const dTxt = isNaN(dObj) ? h.date : `${dObj.getDate()} ${thMonthsShort[dObj.getMonth()]} ${String(thYear).slice(-2)}`;
            const shortName = shortenHolidayName(h.name);
            return `<div class="hol-item"><span class="hol-num">${i + 1}.</span> <b class="hol-date">${dTxt}</b> : ${shortName}</div>`;
        }).join('')
        : '<div style="color:#666;text-align:center;">ยังไม่มีรายการวันหยุดในปีนี้</div>';

    const satLegendHtml = showSatOff
        ? '<span><span class="dot" style="background:#fef3c7;border:1px solid #f59e0b;"></span>วันเสาร์หยุด</span>'
        : '';

    const logoUrl = new URL('Logo VKT.jpg', window.location.href).href;
    const fileName = `ปฏิทินวันหยุด_${thYear}.pdf`;
    const w = window.open('', '_blank', 'width=1200,height=850');
    if (!w) return;

    w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8">
        <title>ปฏิทินวันหยุดบริษัท_${thYear}</title>
        <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
        <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"><\/script>
        <style>
            @page { size: A4 landscape; margin: 5mm; }
            * { box-sizing: border-box; letter-spacing: normal !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { font-family: 'Sarabun', sans-serif; color: #0f172a; margin: 0; background: #e2e8f0; padding: 10px 0; font-size: 11px; }
            .toolbar { width: 1040px; max-width: 96%; margin: 0 auto 8px; display: flex; justify-content: flex-end; gap: 8px; }
            .btn-dl { background: #0284c7; color: #fff; border: none; padding: 8px 18px; border-radius: 6px; font-family: 'Sarabun', sans-serif; font-weight: 700; font-size: 13px; cursor: pointer; }
            .btn-dl:disabled { opacity: 0.6; cursor: wait; }
            .btn-print { background: #dc2626; color: #fff; border: none; padding: 8px 18px; border-radius: 6px; font-family: 'Sarabun', sans-serif; font-weight: 700; font-size: 13px; cursor: pointer; }
            .page {
                width: 1040px;
                height: 700px;
                overflow: hidden;
                margin: 0 auto;
                background: #fff;
                padding: 10px 14px;
                box-shadow: 0 6px 20px rgba(0,0,0,0.08);
                display: flex;
                flex-direction: column;
                justify-content: space-between;
            }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #059669; padding-bottom: 5px; margin-bottom: 7px; flex-shrink: 0; }
            .head-left { display: flex; align-items: center; gap: 10px; }
            .head-left img { width: 42px; height: 42px; object-fit: cover; border-radius: 6px; border: 1px solid #cbd5e1; }
            .legend { display: flex; gap: 14px; font-size: 12px; font-weight: 600; align-items: center; }
            .dot { display: inline-block; width: 13px; height: 13px; border-radius: 3px; vertical-align: middle; margin-right: 5px; }
            .cal-grid {
                flex: 1;
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                grid-template-rows: repeat(3, 1fr);
                gap: 6px 8px;
                margin-bottom: 7px;
                min-height: 0;
            }
            .month-box { border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; display: flex; flex-direction: column; }
            .month-title { background: #059669; color: #fff; text-align: center; font-weight: 700; padding: 2.5px 0; font-size: 11.5px; }
            .cal-tbl { width: 100%; flex: 1; border-collapse: collapse; table-layout: fixed; text-align: center; font-size: 11px; }
            .cal-tbl th { background: #f1f5f9; padding: 2px 0; font-weight: 700; border-bottom: 1px solid #cbd5e1; font-size: 10px; }
            .cal-tbl th.sun-head { color: #dc2626; }
            .cal-tbl td { padding: 1.5px 0; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
            .cal-tbl td.sun { color: #dc2626; font-weight: 600; background: #fef2f2; }
            .cal-tbl td.sat-off { color: #b45309; font-weight: 700; background: #fef3c7; }
            .cal-tbl td.hol { background: #dc2626; color: #fff; font-weight: 700; border-radius: 2px; }
            .hol-summary { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 12px; background: #f8fafc; flex-shrink: 0; }
            .hol-summary-title { font-weight: 700; color: #059669; margin-bottom: 4px; font-size: 11.5px; }
            .hol-list { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px 12px; font-size: 10.5px; line-height: 1.4; }
            .hol-item { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .hol-num { color: #64748b; }
            .hol-date { color: #b91c1c; }
            @media print {
                body { background: #fff; padding: 0; }
                .no-print { display: none !important; }
                .page { box-shadow: none; padding: 0; width: 100%; height: 195mm; }
            }
        </style>
    </head><body>
        <div class="toolbar no-print">
            <button id="btnDownloadCalPdf" class="btn-dl" onclick="downloadCalendarPdf()">ดาวน์โหลด PDF ลงเครื่อง</button>
            <button class="btn-print" onclick="window.print()">พิมพ์เอกสาร</button>
        </div>
        <div class="page" id="calendarPdfPage">
            <div class="header">
                <div class="head-left">
                    <img src="${logoUrl}" crossorigin="anonymous" onerror="this.style.display='none'">
                    <div>
                        <div style="font-size:15.5px;font-weight:700;color:#059669;">ปฏิทินวันหยุดประจำปี พ.ศ. ${thYear} (${year})</div>
                        <div style="font-size:11.5px;font-weight:600;">ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต (รวม ${holidays.length} วัน)</div>
                    </div>
                </div>
                <div class="legend">
                    <span><span class="dot" style="background:#dc2626;"></span>วันหยุดบริษัท</span>
                    ${satLegendHtml}
                    <span><span class="dot" style="background:#fef2f2;border:1px solid #fca5a5;"></span>วันอาทิตย์</span>
                </div>
            </div>
            <div class="cal-grid">${monthsHtml}</div>
            <div class="hol-summary">
                <div class="hol-summary-title">รายการวันหยุดบริษัทประจำปี พ.ศ. ${thYear} (ทั้งหมด ${holidays.length} วัน)</div>
                <div class="hol-list">${listHtml}</div>
            </div>
        </div>
        <script>
            async function downloadCalendarPdf() {
                const btn = document.getElementById('btnDownloadCalPdf');
                const el = document.getElementById('calendarPdfPage');
                btn.disabled = true;
                btn.innerText = 'กำลังสร้างไฟล์ PDF...';
                const oldMargin = el.style.margin;
                try {
                    if (document.fonts && document.fonts.ready) await document.fonts.ready;
                    window.scrollTo(0, 0);
                    el.style.margin = '0';
                    const opt = {
                        margin: [4, 4, 4, 4],
                        filename: '${fileName}',
                        image: { type: 'jpeg', quality: 0.98 },
                        html2canvas: {
                            scale: 2,
                            useCORS: true,
                            backgroundColor: '#ffffff',
                            scrollX: 0,
                            scrollY: 0,
                            x: 0,
                            y: 0,
                            width: 1040,
                            height: 700,
                            windowWidth: 1040
                        },
                        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
                    };
                    await html2pdf().set(opt).from(el).save();
                } catch (e) {
                    alert('ไม่สามารถดาวน์โหลดอัตโนมัติได้ กรุณากดปุ่ม พิมพ์เอกสาร แล้วเลือก Save as PDF');
                } finally {
                    el.style.margin = oldMargin;
                    btn.disabled = false;
                    btn.innerText = 'ดาวน์โหลด PDF ลงเครื่อง';
                }
            }
        <\/script>
    </body></html>`);
    w.document.close();
};