window.allAccidentData = [];
window.allWarningData = [];
window.allPayrollData = [];
window.allEvalData = [];
window.allContactData = [];
window.allLeaveRequests = [];
window.allCampaignsData = [];
window.allPlanResponses = [];
window.allCertRequests = [];
window.allTripLogs = [];
window.holidayDataMap = [];
window.allLocationsList = ['คลองหลวง ปทุมธานี', 'กิ่งแก้ว สมุทรปราการ', 'แหลมฉบัง ชลบุรี'];
window.baseSaturdayOff = '';
window.currentLeaveHistoryData = [];
window.currentReadinessList = [];

const MP_LABELS = {
    READY_WORK: 'พร้อมรับงาน',
    NOT_READY: 'ไม่พร้อมรับงาน',
    LEAVE_BEFORE: 'ลาก่อนวันหยุด',
    LEAVE_AFTER: 'ลาหลังวันหยุด',
    LEAVE_BOTH: 'ลาก่อนและหลัง'
};

window.showModalSafe = function(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    (bootstrap.Modal.getInstance(el) || new bootstrap.Modal(el)).show();
};

window.resolveAccidentCause = function(acc) {
    if (!acc) return '-';
    const rawCause = String(acc.cause || '').trim();
    const other = String(acc.causeOther || acc.otherCause || acc.cause_other || acc.causeDetail || '').trim();
    const isOther = rawCause === 'อื่นๆ' || rawCause === 'อื่นๆ ระบุ' || rawCause.startsWith('อื่นๆ');
    if (isOther) {
        const stripped = rawCause.replace(/^อื่นๆ\s*(ระบุ)?\s*[:\-]?\s*/i, '').trim();
        if (stripped) return stripped;
        if (other && other !== '-') return other;
        const det = String(acc.detail || '').trim();
        return (det && det !== '-') ? det : (rawCause || '-');
    }
    if (other && other !== '-' && !rawCause.includes(other)) return `${rawCause} (${other})`;
    return rawCause || '-';
};

window.resolveAccidentCausedBy = function(acc) {
    if (!acc) return '-';
    const rawBy = String(acc.causedBy || '').trim();
    const otherBy = String(acc.causedByOther || acc.otherCausedBy || acc.caused_by_other || '').trim();
    const isOther = rawBy === 'อื่นๆ' || rawBy === 'อื่นๆ ระบุ' || rawBy.startsWith('อื่นๆ');
    if (isOther) {
        const stripped = rawBy.replace(/^อื่นๆ\s*(ระบุ)?\s*[:\-]?\s*/i, '').trim();
        if (stripped) return stripped;
        if (otherBy && otherBy !== '-') return otherBy;
        return rawBy || '-';
    }
    if (otherBy && otherBy !== '-' && !rawBy.includes(otherBy)) return `${rawBy} (${otherBy})`;
    return rawBy || '-';
};

window.loadAdminData = async function() {
    const loadingRow = '<tr><td colspan="9" class="text-center py-5 text-muted"><div class="spinner-border text-success spinner-border-sm me-2"></div>กำลังโหลด...</td></tr>';
    ['tableBody', 'adminAccidentTableBody', 'adminWarnTableBody', 'adminPayrollTableBody', 'adminEvalTableBody', 'adminContactTableBody', 'pendingLeaveBody', 'historyLeaveBody', 'adminCertTableBody', 'adminRecruitTableBody', 'adminTripReviewBody'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = loadingRow;
    });

    if (window.currentUser.role !== 'Viewer') {
        document.querySelectorAll('.admin-only').forEach(el => { el.style.display = 'inline-block'; });
    }

    const [empRes, accRes, warnRes, payRes, evalRes, conRes, leaveRes, setLeaveRes, campRes, respRes, certRes, tripRes] = await Promise.allSettled([
        window.callAPI({ action: 'getEmployeesByRole', role: window.currentUser.role, userId: window.currentUser.empId }),
        window.callAPI({ action: 'getAccidentData' }),
        window.callAPI({ action: 'getWarningData' }),
        window.callAPI({ action: 'getUserPayslips', empId: 'ALL' }),
        window.callAPI({ action: 'getAllEvaluations' }),
        window.callAPI({ action: 'getContactData' }),
        window.callAPI({ action: 'getAllLeaveRequests' }),
        window.callAPI({ action: 'getLeaveSettings' }),
        window.callAPI({ action: 'getHolidayCampaigns' }),
        window.callAPI({ action: 'getHolidayPlanResponses' }),
        window.callAPI({ action: 'getCertRequests', role: 'Admin', empId: 'ALL' }),
        window.callAPI({ action: 'getTripLogs', empId: 'ALL', payMonth: 'ALL' })
    ]);

    window.allEmpData = empRes.status === 'fulfilled' && Array.isArray(empRes.value) ? empRes.value : [];
    window.allAccidentData = accRes.status === 'fulfilled' && Array.isArray(accRes.value) ? accRes.value : [];
    window.allWarningData = warnRes.status === 'fulfilled' && Array.isArray(warnRes.value) ? warnRes.value : [];
    window.allPayrollData = payRes.status === 'fulfilled' && Array.isArray(payRes.value) ? payRes.value : [];
    window.allEvalData = evalRes.status === 'fulfilled' && Array.isArray(evalRes.value) ? evalRes.value : [];
    window.allContactData = conRes.status === 'fulfilled' && Array.isArray(conRes.value) ? conRes.value : [];
    window.allLeaveRequests = leaveRes.status === 'fulfilled' && Array.isArray(leaveRes.value) ? leaveRes.value : [];
    window.allCampaignsData = campRes.status === 'fulfilled' && Array.isArray(campRes.value) ? campRes.value : [];
    window.allPlanResponses = respRes.status === 'fulfilled' && Array.isArray(respRes.value) ? respRes.value : [];
    window.allCertRequests = certRes.status === 'fulfilled' && Array.isArray(certRes.value) ? certRes.value : [];
    window.allTripLogs = tripRes.status === 'fulfilled' && Array.isArray(tripRes.value) ? tripRes.value : [];

    if (setLeaveRes.status === 'fulfilled' && Array.isArray(setLeaveRes.value)) {
        const sat = setLeaveRes.value.find(s => s.setting_name === 'baseSaturdayOff');
        if (sat) {
            window.baseSaturdayOff = sat.value || '';
            const inp = document.getElementById('baseSaturdayInput');
            if (inp) inp.value = window.baseSaturdayOff;
        }
        const hol = setLeaveRes.value.find(s => s.setting_name === 'holidays');
        if (hol) {
            try { window.holidayDataMap = JSON.parse(hol.value || '[]'); } catch (e) { window.holidayDataMap = []; }
        }
        const locs = setLeaveRes.value.find(s => s.setting_name === 'locations');
        if (locs) {
            try {
                const arr = JSON.parse(locs.value || '[]');
                if (arr.length) window.allLocationsList = arr;
            } catch (e) {}
        }
    }

    const activeEmps = window.allEmpData.filter(e => e.status === 'Active');
    const empOptHtml = activeEmps.map(e => `<option value="${e.id} : ${e.name} (${e.position || '-'})">`).join('');
    ['contactEmpOptions', 'warnEmpOptions'].forEach(id => {
        const dl = document.getElementById(id);
        if (dl) dl.innerHTML = empOptHtml;
    });

    const posSet = new Set();
    activeEmps.forEach(e => (e.position || '').split(',').forEach(p => { if (p.trim()) posSet.add(p.trim()); }));
    const posSel = document.getElementById('filterPayrollPosition');
    if (posSel) {
        posSel.innerHTML = '<option value="all">ทุกตำแหน่ง</option>' + Array.from(posSet).sort().map(p => `<option value="${p}">${p}</option>`).join('');
    }

    window.renderStats(window.allEmpData);
    window.filterTable();
    window.filterAccidentTable();
    window.filterWarnTable();
    window.filterPayrollTable();
    window.updateTripPendingBadges();
    window.filterAdminEvalTable();
    window.renderContactTable();
    window.filterAdminCertTable();
    window.renderPendingLeave();
    window.populateLeaveYears();
    window.loadLeaveHistoryTable();
    window.renderCampaignsAdmin();
    window.populateHolidayYearSelects();
    window.renderHolidayTable();
    window.renderManpowerTable();
    window.renderLeaveSummaryTable();
    window.initAndRenderDailyReadinessTab();
    if (typeof window.loadAdminRecruitData === 'function') {
        window.loadAdminRecruitData();
    }
};

window.switchAdminTab = function(tab) {
    const map = {
        emp: ['btnTabEmp', 'section-admin-emp'],
        leave: ['btnTabLeave', 'section-admin-leave'],
        payroll: ['btnTabPayroll', 'section-admin-payroll'],
        acc: ['btnTabAcc', 'section-admin-acc'],
        warn: ['btnTabWarn', 'section-admin-warn'],
        eval: ['btnTabEval', 'section-admin-eval'],
        cert: ['btnTabCert', 'section-admin-cert'],
        recruit: ['btnTabRecruit', 'section-admin-recruit'],
        contact: ['btnTabContact', 'section-admin-contact']
    };
    Object.values(map).forEach(([b, s]) => {
        document.getElementById(b)?.classList.remove('active');
        document.getElementById(s)?.classList.add('d-none');
    });
    if (!map[tab]) return;
    document.getElementById(map[tab][0])?.classList.add('active');
    document.getElementById(map[tab][1])?.classList.remove('d-none');

    if (tab === 'leave') {
        window.renderPendingLeave();
        window.renderManpowerTable();
        window.renderLeaveSummaryTable();
        window.loadLeaveHistoryTable();
        window.initAndRenderDailyReadinessTab();
    } else if (tab === 'payroll') {
        const ySel = document.getElementById('filterPayrollYear');
        const curY = new Date().getFullYear();
        if (ySel && ySel.options.length === 0) {
            for (let y = curY - 2; y <= curY + 1; y++) ySel.add(new Option(y, y, y === curY, y === curY));
        }
        const mSel = document.getElementById('filterPayrollMonthSelect');
        if (mSel && !mSel.dataset.init) {
            mSel.value = String(new Date().getMonth() + 1).padStart(2, '0');
            mSel.dataset.init = '1';
        }
        const trMonth = document.getElementById('filterTripReviewMonth');
        if (trMonth && !trMonth.value) {
            trMonth.value = `${curY}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
        }
        window.filterPayrollTable();
        window.renderAdminTripReviewTable();
    } else if (tab === 'eval') {
        const mEl = document.getElementById('filterEvalMonth');
        if (mEl && !mEl.value) {
            const d = new Date();
            mEl.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        }
        window.filterAdminEvalTable();
    } else if (tab === 'cert') {
        window.filterAdminCertTable();
    } else if (tab === 'recruit') {
        if (typeof window.loadAdminRecruitData === 'function') {
            window.loadAdminRecruitData();
        }
    }
};

window.updateTripPendingBadges = function() {
    const submittedPairs = new Set();
    (window.allTripLogs || []).forEach(t => {
        if (t.status === 'Submitted') submittedPairs.add(`${t.empid}_${t.pay_month}`);
    });
    const cnt = submittedPairs.size;
    ['badgeTripPendingTop', 'badgeTripReviewPending'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerText = cnt;
        el.classList.toggle('d-none', cnt === 0);
    });
};

window.loadAdminTripReview = async function() {
    const monthEl = document.getElementById('filterTripReviewMonth');
    if (monthEl && !monthEl.value) {
        const d = new Date();
        monthEl.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
    const logs = await window.callAPI({ action: 'getTripLogs', empId: 'ALL', payMonth: 'ALL' });
    window.allTripLogs = Array.isArray(logs) ? logs : [];
    window.updateTripPendingBadges();
    window.renderAdminTripReviewTable();
};

window.renderAdminTripReviewTable = function() {
    const tbody = document.getElementById('adminTripReviewBody');
    if (!tbody) return;
    const monthVal = document.getElementById('filterTripReviewMonth')?.value || '';
    const statusF = document.getElementById('filterTripReviewStatus')?.value || 'ALL';
    const q = (document.getElementById('searchTripReviewInput')?.value || '').toLowerCase();

    const filteredLogs = (window.allTripLogs || []).filter(t => !monthVal || t.pay_month === monthVal);
    const grouped = {};
    filteredLogs.forEach(t => {
        const key = `${t.empid}_${t.pay_month}`;
        if (!grouped[key]) {
            const emp = window.allEmpData.find(e => e.id === t.empid) || { name: t.empid, position: '-' };
            grouped[key] = { empId: t.empid, empName: emp.name, position: emp.position, payMonth: t.pay_month, trips: [], totalFee: 0 };
        }
        grouped[key].trips.push(t);
        grouped[key].totalFee += Number(t.trip_fee || 0);
    });

    const rows = Object.values(grouped).map(g => {
        const hasSub = g.trips.some(x => x.status === 'Submitted');
        const hasApp = g.trips.every(x => x.status === 'Approved');
        const hasRej = g.trips.some(x => x.status === 'Rejected');
        const status = hasSub ? 'Submitted' : (hasApp ? 'Approved' : (hasRej ? 'Rejected' : 'Draft'));
        return { ...g, status };
    }).filter(r => {
        if (statusF !== 'ALL' && r.status !== statusF) return false;
        if (q && !(r.empId + r.empName + r.position).toLowerCase().includes(q)) return false;
        return true;
    }).sort((a, b) => {
        const order = { Submitted: 0, Rejected: 1, Draft: 2, Approved: 3 };
        return (order[a.status] ?? 9) - (order[b.status] ?? 9);
    });

    if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-5 text-muted">ไม่พบรายการเที่ยววิ่งในเดือนที่เลือก</td></tr>';
        return;
    }

    const stMap = {
        Submitted: '<span class="badge bg-warning rounded-pill px-3">รอตรวจสอบ</span>',
        Approved: '<span class="badge bg-success rounded-pill px-3">อนุมัติแล้ว</span>',
        Rejected: '<span class="badge bg-danger rounded-pill px-3">ตีกลับแก้ไข</span>',
        Draft: '<span class="badge bg-secondary rounded-pill px-3">กำลังบันทึก</span>'
    };

    tbody.innerHTML = rows.map(r => `
        <tr style="cursor:pointer;" onclick="window.openAdminTripReviewModal('${r.empId}','${r.payMonth}')">
            <td class="ps-4 font-monospace text-success fw-bold">${r.empId}</td>
            <td><b>${r.empName}</b><br><small class="text-secondary">${r.position || '-'}</small></td>
            <td class="text-center fw-bold">${r.trips.length} เที่ยว</td>
            <td class="text-end fw-bold text-success">${window.numberWithCommas(r.totalFee)} ฿</td>
            <td class="text-center">${stMap[r.status] || r.status}</td>
            <td class="text-end pe-4">
                <button type="button" class="btn btn-sm btn-outline-success rounded-pill px-3" onclick="event.stopPropagation(); window.openAdminTripReviewModal('${r.empId}','${r.payMonth}')">
                    <i class="bi bi-search me-1"></i>ตรวจสอบ
                </button>
            </td>
        </tr>`).join('');
};

window.openAdminTripReviewModal = function(empId, payMonth) {
    const emp = window.allEmpData.find(e => e.id === empId) || { name: empId };
    const trips = (window.allTripLogs || []).filter(t => t.empid === empId && t.pay_month === payMonth);
    document.getElementById('tr_empId').value = empId;
    document.getElementById('tr_payMonth').value = payMonth;
    document.getElementById('tr_empName').innerText = `${emp.name} (${empId})`;
    document.getElementById('tr_monthText').innerText = payMonth;
    document.getElementById('tr_totalCount').innerText = trips.length;
    const totalFee = trips.reduce((s, r) => s + Number(r.trip_fee || 0), 0);
    document.getElementById('tr_totalFee').innerText = window.numberWithCommas(totalFee);

    const tbody = document.getElementById('tr_tripListBody');
    tbody.innerHTML = trips.map(t => {
        const isCont = t.job_type === 'งานตู้คอนเทนเนอร์' || t.job_type === 'Container';
        const badgeHtml = isCont
            ? `<span class="badge bg-info me-1">${t.container_size || 'งานตู้'}</span><br><small class="text-warning fw-bold">${t.work_scope || '-'}</small>`
            : `<span class="badge bg-primary">งานส่งตรง</span>`;
        const cNoHtml = t.container_no ? `<div class="small font-monospace text-info fw-bold">เบอร์ตู้: ${t.container_no}</div>` : '';
        const locHtml = t.return_location
            ? `<div class="small text-success">คืนตู้ที่: ${t.return_location}</div>`
            : (t.drop_location ? `<div class="small text-warning">ดรอปตู้ที่: ${t.drop_location}</div>` : '');
        const proofHtml = t.proof_url
            ? `<button type="button" class="btn btn-sm btn-outline-info py-0 px-2 rounded-pill" onclick="window.openPreview('${t.proof_url}')"><i class="bi bi-image"></i></button>`
            : '-';
        return `
        <tr>
            <td class="text-nowrap small">${window.formatDate(t.trip_date)}</td>
            <td>${badgeHtml}</td>
            <td class="small">${cNoHtml}<b>${t.route_detail || '-'}</b>${locHtml}${t.note ? `<div class="text-secondary">หมายเหตุ: ${t.note}</div>` : ''}</td>
            <td class="text-center small font-monospace">${t.truck_plate || '-'}</td>
            <td class="text-center">${proofHtml}</td>
            <td class="text-end">
                <input type="number" class="form-control form-control-sm text-end fw-bold text-success tr-fee-input" value="${Number(t.trip_fee || 0)}" min="0" step="any" onchange="window.adminUpdateTripFee(${t.id}, this.value)">
            </td>
        </tr>`;
    }).join('') || '<tr><td colspan="6" class="text-center py-4 text-muted">ไม่พบรายการ</td></tr>';

    window.showModalSafe('adminTripReviewModal');
};

window.adminUpdateTripFee = async function(id, val) {
    const num = Number(val || 0);
    const res = await window.callAPI({ action: 'updateTripFeeAdmin', id, tripFee: num });
    if (res.success) {
        const item = window.allTripLogs.find(x => Number(x.id) === Number(id));
        if (item) item.trip_fee = num;
        let sum = 0;
        document.querySelectorAll('.tr-fee-input').forEach(inp => { sum += Number(inp.value || 0); });
        document.getElementById('tr_totalFee').innerText = window.numberWithCommas(sum);
        window.renderAdminTripReviewTable();
    } else {
        Swal.fire('ผิดพลาด', res.message, 'error');
    }
};

window.adminReviewTrips = async function(status) {
    const empId = document.getElementById('tr_empId').value;
    const payMonth = document.getElementById('tr_payMonth').value;
    let adminNote = '';

    if (status === 'Rejected') {
        const r = await Swal.fire({
            title: 'ตีกลับให้พนักงานแก้ไข?',
            input: 'text',
            inputPlaceholder: 'ระบุเหตุผลหรือจุดที่ต้องแก้ไข...',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'ยืนยันตีกลับ',
            cancelButtonText: 'ยกเลิก'
        });
        if (!r.isConfirmed) return;
        adminNote = r.value || 'กรุณาตรวจสอบยอดและรายละเอียดเที่ยววิ่งอีกครั้ง';
    } else {
        const r = await Swal.fire({
            title: 'ยืนยันอนุมัติยอดค่าเที่ยว?',
            text: 'เมื่ออนุมัติแล้ว ระบบจะดึงยอดรวมนี้ไปเติมในหน้าออกสลิปเงินเดือนให้อัตโนมัติ',
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#059669',
            confirmButtonText: 'อนุมัติยอด',
            cancelButtonText: 'ยกเลิก'
        });
        if (!r.isConfirmed) return;
    }

    const res = await window.callAPI({ action: 'reviewMonthlyTrips', empId, payMonth, status, adminNote });
    if (res.success) {
        bootstrap.Modal.getInstance(document.getElementById('adminTripReviewModal'))?.hide();
        Swal.fire('สำเร็จ', res.message, 'success');
        await window.loadAdminTripReview();
    } else {
        Swal.fire('ผิดพลาด', res.message, 'error');
    }
};

window.syncApprovedTripFeeToPayroll = function() {
    const empId = document.getElementById('pr_empId')?.value;
    const payDate = document.getElementById('pr_payDate')?.value;
    const noteEl = document.getElementById('pr_tripAutoNote');
    if (!empId || !payDate) {
        if (noteEl) noteEl.classList.add('d-none');
        return;
    }
    const payMonth = payDate.slice(0, 7);
    const approvedTrips = (window.allTripLogs || []).filter(t => t.empid === empId && t.pay_month === payMonth && t.status === 'Approved');
    if (approvedTrips.length > 0) {
        const sumFee = approvedTrips.reduce((s, r) => s + Number(r.trip_fee || 0), 0);
        const inc2El = document.getElementById('pr_inc2');
        if (inc2El) inc2El.value = sumFee;
        if (noteEl) {
            noteEl.classList.remove('d-none');
            noteEl.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i>ดึงยอดค่าเที่ยวที่อนุมัติแล้วงวด <b>${payMonth}</b> (${approvedTrips.length} เที่ยว = <b>${window.numberWithCommas(sumFee)} บาท</b>) ใส่ช่องค่าเที่ยวให้อัตโนมัติ`;
        }
    } else if (noteEl) {
        noteEl.classList.add('d-none');
    }
};

window.renderStats = function(data) {
    const active = data.filter(d => d.status === 'Active');
    document.getElementById('statTotal').innerText = active.length;
    document.getElementById('statMale').innerText = active.filter(d => d.gender === 'ชาย').length;
    document.getElementById('statFemale').innerText = active.filter(d => d.gender === 'หญิง').length;
    const thisMonth = new Date().getMonth() + 1;
    const bdays = active.filter(d => d.birthDate && (new Date(d.birthDate).getMonth() + 1) === thisMonth);
    document.getElementById('statBirth').innerText = bdays.length;
};

window.filterTable = function() {
    const q = (document.getElementById('searchInput')?.value || '').toLowerCase();
    const grp = document.getElementById('filterEmpGroup')?.value || 'ALL';
    const typ = document.getElementById('filterEmpType')?.value || 'ALL';
    const showRes = document.getElementById('showResignedCheck')?.checked || false;

    const filtered = window.allEmpData.filter(d => {
        if (!showRes && d.status !== 'Active') return false;
        if (grp !== 'ALL' && d.empGroup !== grp) return false;
        if (typ !== 'ALL' && d.employmentType !== typ) return false;
        if (q) {
            const hay = [d.id, d.name, d.nickname, d.position, d.truckPlate, d.phone, d.baseYard].join(' ').toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });
    window.currentDisplayData = filtered;
    window.renderTable(filtered);
};

window.sortData = function(key) {
    if (window.currentSort.key === key) {
        window.currentSort.order = window.currentSort.order === 'asc' ? 'desc' : 'asc';
    } else {
        window.currentSort = { key, order: 'asc' };
    }
    window.currentDisplayData.sort((a, b) => {
        if (key === 'startDate') {
            const da = a.startDate ? new Date(a.startDate).getTime() : 0;
            const db = b.startDate ? new Date(b.startDate).getTime() : 0;
            return window.currentSort.order === 'asc' ? da - db : db - da;
        }
        const va = String(a[key] || '');
        const vb = String(b[key] || '');
        return window.currentSort.order === 'asc'
            ? va.localeCompare(vb, 'th', { numeric: true })
            : vb.localeCompare(va, 'th', { numeric: true });
    });
    window.renderTable(window.currentDisplayData);
};

window.renderTable = function(data) {
    const tbody = document.getElementById('tableBody');
    if (!tbody) return;
    const limit = document.getElementById('rowsPerPage')?.value || 'all';
    const list = limit === 'all' ? data : data.slice(0, parseInt(limit, 10));
    const footer = document.getElementById('tableFooter');

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center py-5 text-muted">ไม่พบข้อมูลพนักงาน</td></tr>';
        if (footer) footer.innerText = 'Total: 0';
        return;
    }

    const docConfig = [
        { key: 'PHOTO', name: 'รูปถ่าย' }, { key: 'ID_CARD', name: 'บัตรประชาชน' },
        { key: 'LICENSE', name: 'ใบขับขี่' }, { key: 'HOUSE_REG', name: 'ทะเบียนบ้าน' },
        { key: 'HEALTH_CHECK', name: 'ใบตรวจสุขภาพ' }, { key: 'CRIMINAL_RECORD', name: 'ประวัติอาชญากรรม' },
        { key: 'APP_FORM', name: 'ใบสมัครงาน' }
    ];

    tbody.innerHTML = '';
    list.forEach(emp => {
        const badgeCls = emp.status === 'Active' ? 'bg-success text-dark' : (emp.status === 'Resigned' ? 'bg-danger text-white' : 'bg-warning text-dark');
        const accCnt = window.allAccidentData.filter(a => a.empId === emp.id).length;
        const warnCnt = window.allWarningData.filter(w => w.empId === emp.id).length;
        const accBadge = accCnt ? `<span class="badge bg-warning text-dark rounded-pill">${accCnt}</span>` : '<span class="text-muted">-</span>';
        const warnBadge = warnCnt ? `<span class="badge bg-danger rounded-pill">${warnCnt}</span>` : '<span class="text-muted">-</span>';
        const yardInfo = window.resolveYardZoneInfo(emp);
        const yardBadge = yardInfo.yard !== 'ไม่ระบุลาน / ส่วนกลาง'
            ? `<div class="small text-info mt-1"><i class="bi bi-geo-alt me-1"></i>${yardInfo.yard} <span class="text-muted">(${yardInfo.source})</span></div>`
            : '';

        let actionBtns = '';
        if (window.currentUser.role !== 'Viewer') {
            if (emp.status === 'Active') {
                actionBtns += `<button class="btn btn-sm btn-dark border-secondary text-info rounded-circle me-1" onclick="event.stopPropagation(); window.openAdminApproveCertModal(null,'${emp.id}')" title="ออกหนังสือรับรอง"><i class="bi bi-file-earmark-check"></i></button>`;
            }
            actionBtns += `<button class="btn btn-sm btn-dark border-secondary text-warning rounded-circle me-1" onclick="event.stopPropagation(); window.openModal('edit','${emp.id}')" title="แก้ไขข้อมูล & โควต้าวันลา"><i class="bi bi-calendar-plus"></i></button>`;
            actionBtns += `<button class="btn btn-sm btn-dark border-secondary text-light rounded-circle" onclick="event.stopPropagation(); window.openModal('edit','${emp.id}')" title="แก้ไขข้อมูลพนักงาน"><i class="bi bi-pencil-fill"></i></button>`;
        }

        let docHtml = '<span class="text-muted opacity-25">-</span>';
        if (emp.docs && Object.keys(emp.docs).length) {
            const items = docConfig.filter(c => emp.docs[c.key]?.url).map(c =>
                `<li><a class="dropdown-item small py-1" href="${emp.docs[c.key].url}" target="_blank">${c.name}</a></li>`
            ).join('');
            if (items) {
                docHtml = `<div class="dropdown"><button class="btn btn-sm btn-link text-success p-0" data-bs-toggle="dropdown"><i class="bi bi-folder2-open fs-5"></i></button><ul class="dropdown-menu dropdown-menu-dark">${items}</ul></div>`;
            }
        }

        const tr = document.createElement('tr');
        tr.style.cursor = 'pointer';
        tr.onclick = (e) => {
            if (e.target.closest('.dropdown, button, a')) return;
            window.openModal('view', emp.id, emp);
        };
        tr.innerHTML = `
            <td class="ps-4"><span class="font-monospace text-success fw-bold">${emp.id}</span></td>
            <td><div class="fw-bold text-white">${emp.name}</div><div class="small text-secondary">${emp.nickname || '-'} | ${window.calcAge(emp.birthDate)}</div>${yardBadge}</td>
            <td><div class="small text-light">${emp.position || '-'}</div>${emp.truckPlate ? `<small class="text-warning"><i class="bi bi-truck me-1"></i>${emp.truckPlate}</small>` : ''}</td>
            <td class="text-center small text-secondary">${window.calcTenure(emp.startDate)}</td>
            <td class="text-center"><span class="badge rounded-pill ${badgeCls} px-3">${emp.status}</span></td>
            <td class="text-center">${accBadge}</td>
            <td class="text-center">${warnBadge}</td>
            <td class="text-center">${docHtml}</td>
            <td class="text-end pe-4 text-nowrap">${actionBtns}</td>`;
        tbody.appendChild(tr);
    });
    if (footer) footer.innerText = `แสดง ${list.length} จาก ${data.length} รายการ`;
};

window.exportEmployeesToCSV = function() {
    const list = window.currentDisplayData.length ? window.currentDisplayData : window.allEmpData;
    let csv = '\uFEFFรหัสพนักงาน,กลุ่มงาน,สังกัด,ลานประจำ,สถานะ,ชื่อ-นามสกุล,ชื่อเล่น,เพศ,วันที่เริ่มงาน,เลขบัตรประชาชน,เบอร์โทร,ตำแหน่ง,ทะเบียนรถ,ประเภทรถ,ประเภทใบขับขี่,เลขใบขับขี่,ประกันสังคม,โรงพยาบาล,วันที่พ้นสภาพ,หมายเหตุ\n';
    const esc = v => `"${String(v || '').replace(/"/g, '""')}"`;
    list.forEach(e => {
        csv += [e.id, e.empGroup, e.employmentType, e.baseYard, e.status, e.name, e.nickname, e.gender, e.startDate, e.idCardNum, e.phone, e.position, e.truckPlate, e.truckType, e.licType, e.licNum, e.ssoType, e.ssoHosp, e.resignDate, e.resignReason].map(esc).join(',') + '\n';
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `VKT_Employees_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
};

window.openBirthdayModal = function() {
    const m = new Date().getMonth() + 1;
    const list = window.allEmpData.filter(d => d.status === 'Active' && d.birthDate && (new Date(d.birthDate).getMonth() + 1) === m)
        .sort((a, b) => new Date(a.birthDate).getDate() - new Date(b.birthDate).getDate());
    document.getElementById('birthdayListBody').innerHTML = list.length
        ? '<div class="row g-2">' + list.map(e => `
            <div class="col-md-6"><div class="admin-modal-card hover-warning" onclick="window.openModal('view','${e.id}')">
                <div><div class="admin-modal-title">${e.name} ${e.nickname ? `(${e.nickname})` : ''}</div><div class="admin-modal-subtitle">${e.id} | ${e.position || '-'}</div></div>
                <span class="admin-modal-badge admin-modal-badge-warning">วันที่ ${new Date(e.birthDate).getDate()}</span>
            </div></div>`).join('') + '</div>'
        : '<div class="text-center text-muted py-4">เดือนนี้ไม่มีวันเกิดพนักงาน</div>';
    window.showModalSafe('birthdayModal');
};

window.openPositionStatsModal = function() {
    const stats = {};
    window.allEmpData.filter(d => d.status === 'Active').forEach(r => {
        if (!r.position) return;
        if (r.position.includes('รถร่วมบริการ')) stats['รถร่วมบริการ'] = (stats['รถร่วมบริการ'] || 0) + 1;
        else r.position.split(',').forEach(p => { if (p.trim()) stats[p.trim()] = (stats[p.trim()] || 0) + 1; });
    });
    const sorted = Object.entries(stats).sort((a, b) => b[1] - a[1]);
    document.getElementById('positionStatsList').innerHTML = '<div class="row g-2">' + sorted.map(([n, c]) =>
        `<div class="col-md-6"><div class="admin-modal-card" onclick="window.openPositionDetail('${n.replace(/'/g, "\\'")}')"><div class="admin-modal-title">${n}</div><div class="admin-modal-badge">${c}</div></div></div>`
    ).join('') + '</div>';
    window.showModalSafe('positionStatsModal');
};

window.openPositionDetail = function(pos) {
    const list = window.allEmpData.filter(d => d.status === 'Active' && d.position && d.position.includes(pos));
    document.getElementById('positionDetailTitle').innerText = `ตำแหน่ง: ${pos}`;
    document.getElementById('positionDetailList').innerHTML = list.map(e =>
        `<div class="admin-modal-card hover-info" onclick="window.openModal('view','${e.id}')"><div><div class="admin-modal-title">${e.name}</div><div class="admin-modal-subtitle">${e.phone || '-'}</div></div><span class="badge bg-dark">${e.id}</span></div>`
    ).join('') || '<div class="text-center text-muted">ไม่พบข้อมูล</div>';
    window.showModalSafe('positionDetailModal');
};

window.openYearlyStatsModal = function() {
    const map = {};
    window.allEmpData.forEach(d => {
        if (d.startDate && !isNaN(new Date(d.startDate))) {
            const y = new Date(d.startDate).getFullYear();
            if (!map[y]) map[y] = { j: 0, r: 0 };
            map[y].j++;
        }
        if (d.status === 'Resigned' && d.resignDate && !isNaN(new Date(d.resignDate))) {
            const y = new Date(d.resignDate).getFullYear();
            if (!map[y]) map[y] = { j: 0, r: 0 };
            map[y].r++;
        }
    });
    let cum = 0;
    document.getElementById('yearStatsBodyModal').innerHTML = Object.keys(map).sort().map(y => {
        cum += map[y].j - map[y].r;
        return `<tr><td class="fw-bold">${y}</td><td><span class="badge bg-success bg-opacity-25 text-success cursor-pointer" onclick="window.openYearDetail('${y}','join')">+${map[y].j}</span></td><td><span class="badge bg-danger bg-opacity-25 text-danger cursor-pointer" onclick="window.openYearDetail('${y}','resign')">-${map[y].r}</span></td><td class="fw-bold">${cum}</td></tr>`;
    }).join('');
    window.showModalSafe('yearlyStatsModal');
};

window.openYearDetail = function(year, type) {
    const list = window.allEmpData.filter(d => type === 'join'
        ? (d.startDate && new Date(d.startDate).getFullYear() == year)
        : (d.status === 'Resigned' && d.resignDate && new Date(d.resignDate).getFullYear() == year));
    document.getElementById('yearDetailTitle').innerText = `${type === 'join' ? 'เข้าใหม่' : 'ลาออก'} ปี ${year}`;
    document.getElementById('yearDetailList').innerHTML = list.map(e =>
        `<div class="admin-modal-card" onclick="window.openModal('view','${e.id}')"><div><div class="admin-modal-title">${e.name}</div><div class="admin-modal-subtitle">${e.position || '-'}</div></div><span class="small text-muted">${window.formatDate(type === 'join' ? e.startDate : e.resignDate)}</span></div>`
    ).join('') || '<div class="text-center text-muted py-3">ไม่พบข้อมูล</div>';
    window.showModalSafe('yearDetailModal');
};

window.loadAdminCertData = async function() {
    window.allCertRequests = await window.callAPI({ action: 'getCertRequests', role: 'Admin', empId: 'ALL' });
    window.filterAdminCertTable();
};

window.filterAdminCertTable = function() {
    const q = (document.getElementById('searchCertInput')?.value || '').toLowerCase();
    const st = document.getElementById('filterCertStatus')?.value || 'all';
    const list = window.allCertRequests || [];
    const pendingCnt = list.filter(x => x.status === 'Pending').length;
    const approvedCnt = list.filter(x => x.status === 'Approved').length;

    if (document.getElementById('statCertPending')) document.getElementById('statCertPending').innerText = pendingCnt;
    if (document.getElementById('statCertApproved')) document.getElementById('statCertApproved').innerText = approvedCnt;
    if (document.getElementById('statCertTotal')) document.getElementById('statCertTotal').innerText = list.length;

    const badge = document.getElementById('badgeCertPendingCount');
    if (badge) { badge.innerText = pendingCnt; badge.classList.toggle('d-none', pendingCnt === 0); }

    const filtered = list.filter(r => (r.reqId + r.empId + r.empName + r.purpose).toLowerCase().includes(q) && (st === 'all' || r.status === st));
    const tbody = document.getElementById('adminCertTableBody');
    if (!tbody) return;
    tbody.innerHTML = filtered.map(r => {
        let stBadge = '', btns = '';
        const idx = list.findIndex(x => x.reqId === r.reqId);
        if (r.status === 'Pending') {
            stBadge = '<span class="badge bg-warning text-dark rounded-pill px-3">รออนุมัติ</span>';
            btns = `<button class="btn btn-sm btn-success text-dark fw-bold rounded-pill px-3 me-1" onclick="window.openAdminApproveCertModal('${r.reqId}')">อนุมัติ</button>
                    <button class="btn btn-sm btn-outline-danger rounded-pill px-2" onclick="window.adminRejectCert('${r.reqId}')"><i class="bi bi-x-lg"></i></button>`;
        } else if (r.status === 'Approved') {
            stBadge = '<span class="badge bg-success text-dark rounded-pill px-3">อนุมัติแล้ว</span>';
            const printBtn = r.pdfUrl && r.pdfUrl.startsWith('http')
                ? `<a href="${r.pdfUrl}" target="_blank" class="btn btn-sm btn-outline-info rounded-pill px-3 me-1">เปิด PDF</a>`
                : `<button class="btn btn-sm btn-outline-info rounded-pill px-3 me-1" onclick="window.printWorkCertOnFly(window.allCertRequests[${idx}])"><i class="bi bi-printer me-1"></i>พิมพ์</button>`;
            btns = `${printBtn}<button class="btn btn-sm btn-dark border-secondary text-danger rounded-circle" onclick="window.adminDeleteCert('${r.reqId}')"><i class="bi bi-trash"></i></button>`;
        } else {
            stBadge = '<span class="badge bg-danger rounded-pill px-3">ไม่อนุมัติ</span>';
            btns = `<button class="btn btn-sm btn-dark border-secondary text-danger rounded-circle" onclick="window.adminDeleteCert('${r.reqId}')"><i class="bi bi-trash"></i></button>`;
        }
        const expText = r.expireDate && r.expireDate !== '-' ? `<div class="small text-info">${r.issueDate}</div><div class="small text-warning">ถึง ${r.expireDate}</div>` : '-';
        return `<tr>
            <td class="ps-4"><span class="font-monospace text-success fw-bold">${r.reqId}</span><br><small class="text-muted">${r.reqDate}</small></td>
            <td><b>${r.empName}</b><br><small class="text-info font-monospace">${r.empId}</small></td>
            <td class="small">${r.position || '-'}</td>
            <td class="small">${r.purpose || '-'}</td>
            <td class="text-center">${expText}</td>
            <td class="text-center">${stBadge}</td>
            <td class="text-end pe-4 text-nowrap">${btns}</td>
        </tr>`;
    }).join('') || '<tr><td colspan="7" class="text-center py-5 text-muted">ไม่พบรายการขอหนังสือรับรอง</td></tr>';
};

window.openAdminApproveCertModal = function(reqId, directEmpId) {
    document.getElementById('adminCertApproveForm').reset();
    document.getElementById('adm_cert_issueDate').valueAsDate = new Date();

    let currentPos = 'พนักงาน';
    if (reqId) {
        const r = window.allCertRequests.find(x => x.reqId === reqId);
        if (!r) return;
        document.getElementById('adm_cert_reqId').value = r.reqId;
        document.getElementById('adm_cert_reqId_show').value = r.reqId;
        document.getElementById('adm_cert_empId').value = r.empId;
        document.getElementById('adm_cert_fullname').value = r.empName;
        currentPos = r.position || 'พนักงาน';
        document.getElementById('adm_cert_startDate').value = r.startDate || '-';
        document.getElementById('adm_cert_purpose').value = r.purpose || '-';
    } else if (directEmpId) {
        const e = window.allEmpData.find(x => x.id === directEmpId);
        if (!e) return;
        document.getElementById('adm_cert_reqId').value = 'DIRECT';
        document.getElementById('adm_cert_reqId_show').value = 'ออกเอกสารโดยตรง (Auto ID)';
        document.getElementById('adm_cert_empId').value = e.id;
        document.getElementById('adm_cert_fullname').value = e.name;
        currentPos = e.position || 'พนักงาน';
        document.getElementById('adm_cert_startDate').value = window.formatDate(e.startDate);
        document.getElementById('adm_cert_purpose').value = 'ฝ่ายบุคคลออกเอกสารให้โดยตรง';
    }

    const posSel = document.getElementById('adm_cert_position');
    if (posSel) {
        const posSet = new Set();
        if (currentPos) posSet.add(currentPos.trim());
        String(currentPos || '').split(',').forEach(p => { if (p.trim()) posSet.add(p.trim()); });
        (window.allEmpData || []).forEach(emp => {
            String(emp.position || '').split(',').forEach(p => {
                if (p.trim()) posSet.add(p.trim());
            });
        });
        posSel.innerHTML = Array.from(posSet)
            .sort((a, b) => a.localeCompare(b, 'th'))
            .map(p => `<option value="${p}">${p}</option>`)
            .join('');
        posSel.value = currentPos.trim();
    }

    window.updateCertExpPreview();
    window.showModalSafe('adminCertApproveModal');
};

window.updateCertExpPreview = function() {
    const val = document.getElementById('adm_cert_issueDate').value;
    const d = val ? new Date(val) : new Date();
    document.getElementById('adm_cert_expPreview').innerText = window.formatThaiDateFull(new Date(d.getTime() + 30 * 86400000));
};

window.adminConfirmApproveCert = async function(e) {
    e.preventDefault();
    const payload = {
        reqId: document.getElementById('adm_cert_reqId').value, empId: document.getElementById('adm_cert_empId').value,
        empName: document.getElementById('adm_cert_fullname').value.trim(), position: document.getElementById('adm_cert_position').value.trim(),
        startDate: document.getElementById('adm_cert_startDate').value.trim(), issueDate: document.getElementById('adm_cert_issueDate').value,
        purpose: document.getElementById('adm_cert_purpose').value, approvedBy: window.currentUser?.name || 'Admin'
    };
    const res = await window.callAPI({ action: 'approveWorkCert', payload });
    if (res.success) {
        bootstrap.Modal.getInstance(document.getElementById('adminCertApproveModal'))?.hide();
        await window.loadAdminCertData();
        const item = window.allCertRequests.find(x => x.reqId === res.reqId);
        Swal.fire({ icon: 'success', title: 'อนุมัติเรียบร้อย', text: `ใช้ได้ถึง ${res.expireDate}`, confirmButtonText: 'พิมพ์หนังสือรับรอง' }).then(r => {
            if (r.isConfirmed && item) window.printWorkCertOnFly(item);
        });
    } else Swal.fire('ผิดพลาด', res.message, 'error');
};

window.adminRejectCert = function(reqId) {
    Swal.fire({ title: 'ไม่อนุมัติคำขอนี้?', input: 'text', inputPlaceholder: 'ระบุเหตุผล...', icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'rejectWorkCert', reqId, reason: r.value || 'ไม่ผ่านการพิจารณา' });
        if (res.success) { Swal.fire('เรียบร้อย', res.message, 'success'); window.loadAdminCertData(); }
    });
};

window.adminDeleteCert = function(reqId) {
    Swal.fire({ title: `ลบคำขอ ${reqId}?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'deleteWorkCert', reqId });
        if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); window.loadAdminCertData(); }
    });
};

window.isAltSatOffAdmin = function(dateObj) {
    if (dateObj.getDay() !== 6 || !window.baseSaturdayOff) return false;
    const base = new Date(window.baseSaturdayOff); base.setHours(0, 0, 0, 0);
    const t = new Date(dateObj); t.setHours(0, 0, 0, 0);
    return Math.abs(Math.floor(Math.round((t - base) / 86400000) / 7)) % 2 === 0;
};

window.calcLeaveDaysForYear = function(sDate, eDate, unit, type, isAltSat = false, targetYear = null) {
    if (!sDate || !eDate) return 0;
    let d = 0;
    const curr = new Date(window.safeDate(sDate) + 'T00:00:00');
    const end = new Date(window.safeDate(eDate) + 'T00:00:00');
    if (isNaN(curr.getTime()) || isNaN(end.getTime())) return 0;
    const isEarn = type === 'แจ้งมาทำงานวันหยุด';
    const hols = window.holidayDataMap.map(h => String(h.date || '').slice(0, 10));
    const yrFilter = targetYear ? String(targetYear) : null;
    while (curr <= end) {
        const yStr = String(curr.getFullYear());
        const mStr = String(curr.getMonth() + 1).padStart(2, '0');
        const dStr = String(curr.getDate()).padStart(2, '0');
        const iso = `${yStr}-${mStr}-${dStr}`;
        if (!yrFilter || yStr === yrFilter) {
            const isHol = curr.getDay() === 0 || (isAltSat && window.isAltSatOffAdmin(curr)) || hols.includes(iso);
            if (isEarn ? isHol : !isHol) d++;
        }
        curr.setDate(curr.getDate() + 1);
    }
    if (d === 1 && unit && unit.startsWith('ครึ่งวัน')) {
        if (!yrFilter || String(new Date(window.safeDate(sDate) + 'T00:00:00').getFullYear()) === yrFilter) {
            d = 0.5;
        }
    }
    return d;
};

window.calcLeaveDays = function(sDate, eDate, unit, type, isAltSat = false) {
    return window.calcLeaveDaysForYear(sDate, eDate, unit, type, isAltSat, null);
};

window.renderPendingLeave = function() {
    const pending = window.allLeaveRequests.filter(r => r.status === 'Pending');
    const cntEl = document.getElementById('leavePendingCount');
    if (cntEl) cntEl.innerText = pending.length;
    const tbody = document.getElementById('pendingLeaveBody');
    if (!tbody) return;
    if (!pending.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-5 text-muted">ไม่มีรายการรออนุมัติ</td></tr>';
        return;
    }
    tbody.innerHTML = pending.map(req => {
        const emp = window.allEmpData.find(e => e.id === req.userid) || { name: req.userid, isAltSat: false };
        const days = window.calcLeaveDays(req.startdate, req.enddate, req.leaveunit, req.leavetype, emp.isAltSat);
        return `<tr style="cursor:pointer;" onclick="if(!event.target.closest('input')) window.openAdminLeaveDetail('${req.requestid}')">
            <td class="ps-4"><input type="checkbox" class="form-check-input leave-checkbox" value="${req.requestid}" onclick="event.stopPropagation()"></td>
            <td class="font-monospace text-info">${req.requestid}</td>
            <td><b class="text-light">${emp.name}</b><br><small class="text-muted">${req.userid}</small></td>
            <td><span class="badge bg-primary bg-opacity-25 text-primary">${req.leavetype}</span></td>
            <td>${window.formatDate(req.startdate)}<br><small class="text-muted">ถึง ${window.formatDate(req.enddate)}</small></td>
            <td class="text-center fw-bold text-success">${days} วัน</td>
            <td><div class="text-truncate text-secondary" style="max-width:200px;" title="${req.reason || ''}">${req.reason || '-'}</div></td>
        </tr>`;
    }).join('');
};

window.toggleSelectAllLeave = cb => document.querySelectorAll('.leave-checkbox').forEach(c => { c.checked = cb.checked; });

window.processLeaveRequests = function(status) {
    const ids = Array.from(document.querySelectorAll('.leave-checkbox:checked')).map(c => c.value);
    if (!ids.length) return Swal.fire('แจ้งเตือน', 'กรุณาเลือกรายการใบลาก่อน', 'warning');
    Swal.fire({ title: `ยืนยัน${status === 'Approved' ? 'อนุมัติ' : 'ไม่อนุมัติ'} ${ids.length} รายการ?`, icon: 'question', showCancelButton: true }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'updateLeaveStatus', requestIds: ids, status });
        if (res.success) { Swal.fire('สำเร็จ', 'อัปเดตสถานะเรียบร้อย', 'success'); window.loadAdminData(); }
    });
};

window.populateLeaveYears = function() {
    const curY = new Date().getFullYear();
    ['leaveReportYear', 'leaveSummaryYear'].forEach(id => {
        const sel = document.getElementById(id);
        if (!sel || sel.options.length) return;
        for (let y = curY + 1; y >= 2024; y--) sel.add(new Option(`ปี ${y}`, y, y === curY, y === curY));
    });
};

window.loadLeaveHistoryTable = function() {
    const yr = document.getElementById('leaveReportYear')?.value || String(new Date().getFullYear());
    const mo = document.getElementById('leaveReportMonth')?.value || 'all';
    window.currentLeaveHistoryData = window.allLeaveRequests.filter(r => {
        if (r.status === 'Pending' || !r.startdate || !r.enddate) return false;
        const sIso = window.safeDate(r.startdate);
        const eIso = window.safeDate(r.enddate);
        const sY = sIso.slice(0, 4);
        const eY = eIso.slice(0, 4);
        const spansYear = String(yr) >= sY && String(yr) <= eY;
        if (!spansYear) return false;
        if (mo === 'all') return true;
        const sM = sIso.slice(0, 7);
        const eM = eIso.slice(0, 7);
        const targetYM = `${yr}-${mo}`;
        return targetYM >= sM && targetYM <= eM;
    });
    window.filterLeaveHistoryTable();
};

window.filterLeaveHistoryTable = function() {
    const q = (document.getElementById('searchLeaveHistory')?.value || '').toLowerCase();
    const list = window.currentLeaveHistoryData.filter(r => {
        const emp = window.allEmpData.find(e => e.id === r.userid) || { name: '' };
        return (r.requestid + r.userid + emp.name).toLowerCase().includes(q);
    });
    const tbody = document.getElementById('historyLeaveBody');
    if (!tbody) return;
    tbody.innerHTML = list.slice(0, 200).map(r => {
        const emp = window.allEmpData.find(e => e.id === r.userid) || { name: r.userid, isAltSat: false };
        const days = window.calcLeaveDays(r.startdate, r.enddate, r.leaveunit, r.leavetype, emp.isAltSat);
        return `<tr>
            <td class="ps-4 font-monospace text-info">${r.requestid}</td>
            <td><b class="text-light">${emp.name}</b><br><small class="text-muted">${r.userid}</small></td>
            <td>${r.leavetype}</td>
            <td class="small">${window.formatDate(r.startdate)} - ${window.formatDate(r.enddate)}</td>
            <td class="text-center fw-bold text-success">${days}</td>
            <td class="text-center"><span class="status-pill status-${r.status}">${r.status}</span></td>
            <td class="text-center pe-4"><button class="btn btn-sm btn-outline-info rounded-pill px-3" onclick="window.openAdminLeaveDetail('${r.requestid}')">ดูข้อมูล</button></td>
        </tr>`;
    }).join('') || '<tr><td colspan="7" class="text-center py-5 text-muted">ไม่พบประวัติการลา</td></tr>';
};

window.openAdminLeaveDetail = function(reqId) {
    const r = window.allLeaveRequests.find(x => x.requestid === reqId);
    if (!r) return;
    const emp = window.allEmpData.find(e => e.id === r.userid) || { name: r.userid, isAltSat: false };
    document.getElementById('ald_id').innerText = r.requestid;
    document.getElementById('ald_name').innerText = `${emp.name} (${r.userid})`;
    document.getElementById('ald_type').innerText = `${r.leavetype} (${r.leaveunit || 'เต็มวัน'})`;
    document.getElementById('ald_date').innerText = `${window.formatDate(r.startdate)} ถึง ${window.formatDate(r.enddate)}`;
    document.getElementById('ald_days').innerText = window.calcLeaveDays(r.startdate, r.enddate, r.leaveunit, r.leavetype, emp.isAltSat) + ' วัน';
    document.getElementById('ald_location').innerText = r.location || '-';
    document.getElementById('ald_reason').innerText = r.reason || '-';
    document.getElementById('ald_status').innerText = r.status;
    const btn = document.getElementById('btnAdminCancelLeave');
    btn.style.display = (r.status === 'Approved' || r.status === 'Pending') ? 'inline-block' : 'none';
    btn.onclick = () => window.adminCancelLeave(r.requestid);
    window.showModalSafe('adminLeaveDetailModal');
};

window.adminCancelLeave = function(reqId) {
    Swal.fire({ title: `ยกเลิกใบลา ${reqId}?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'cancelLeaveRequest', requestId: reqId });
        if (res.success) {
            Swal.fire('สำเร็จ', 'ยกเลิกใบลาเรียบร้อยแล้ว', 'success');
            bootstrap.Modal.getInstance(document.getElementById('adminLeaveDetailModal'))?.hide();
            window.loadAdminData();
        }
    });
};

window.exportLeaveSummaryToExcel = function() {
    if (!window.currentLeaveHistoryData.length) return Swal.fire('แจ้งเตือน', 'ไม่มีข้อมูล', 'warning');
    let csv = '\uFEFFเลขที่ใบลา,รหัสพนักงาน,ชื่อ-นามสกุล,ประเภท,วันที่เริ่ม,วันที่สิ้นสุด,จำนวนวัน,สถานที่,เหตุผล,สถานะ\n';
    window.currentLeaveHistoryData.forEach(r => {
        const emp = window.allEmpData.find(e => e.id === r.userid) || { name: '', isAltSat: false };
        const days = window.calcLeaveDays(r.startdate, r.enddate, r.leaveunit, r.leavetype, emp.isAltSat);
        csv += `"${r.requestid}","${r.userid}","${emp.name}","${r.leavetype}","${r.startdate}","${r.enddate}","${days}","${r.location || ''}","${String(r.reason || '').replace(/"/g, '""').replace(/\n/g, ' ')}","${r.status}"\n`;
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `VKT_Leave_History_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
};

window.renderLeaveSummaryTable = function() {
    const yr = document.getElementById('leaveSummaryYear')?.value || String(new Date().getFullYear());
    const q = (document.getElementById('searchLeaveSummary')?.value || '').toLowerCase();
    const activeEmps = window.allEmpData.filter(e => e.status === 'Active' && (e.name + e.id).toLowerCase().includes(q));
    const approved = window.allLeaveRequests.filter(r => {
        if (r.status !== 'Approved' || !r.startdate || !r.enddate) return false;
        const sY = window.safeDate(r.startdate).slice(0, 4);
        const eY = window.safeDate(r.enddate).slice(0, 4);
        return String(yr) >= sY && String(yr) <= eY;
    });
    const tbody = document.getElementById('leaveSummaryBody');
    if (!tbody) return;
    tbody.innerHTML = activeEmps.map(e => {
        const my = approved.filter(r => r.userid === e.id);
        const sumType = fn => my.filter(fn).reduce((s, r) => s + window.calcLeaveDaysForYear(r.startdate, r.enddate, r.leaveunit, r.leavetype, e.isAltSat, yr), 0);
        return `<tr>
            <td class="text-start ps-4"><b>${e.name}</b> <small class="text-muted">${e.id}</small></td>
            <td>${sumType(r => r.leavetype === 'ลาพักร้อน') || '-'}</td>
            <td>${sumType(r => r.leavetype === 'ลากิจ (ไม่หักเงิน)' || r.leavetype === 'ลากิจ') || '-'}</td>
            <td>${sumType(r => r.leavetype === 'ลากิจ (หักเงิน)') || '-'}</td>
            <td>${sumType(r => r.leavetype === 'ลาป่วย (ไม่มีใบรับรองแพทย์)') || '-'}</td>
            <td>${sumType(r => r.leavetype === 'ลาป่วย (มีใบรับรองแพทย์)') || '-'}</td>
            <td>${sumType(r => r.leavetype === 'สลับวันหยุด') || '-'}</td>
            <td>${sumType(r => !['ลาพักร้อน', 'ลากิจ (ไม่หักเงิน)', 'ลากิจ', 'ลากิจ (หักเงิน)', 'ลาป่วย (ไม่มีใบรับรองแพทย์)', 'ลาป่วย (มีใบรับรองแพทย์)', 'สลับวันหยุด', 'แจ้งมาทำงานวันหยุด'].includes(r.leavetype)) || '-'}</td>
        </tr>`;
    }).join('') || '<tr><td colspan="8" class="py-4 text-muted">ไม่พบข้อมูล</td></tr>';
};

window.exportDailyLeaveCSV = function() {
    const s = document.getElementById('exportDailyStart').value;
    const e = document.getElementById('exportDailyEnd').value;
    if (!s || !e) return Swal.fire('แจ้งเตือน', 'กรุณาเลือกช่วงวันที่', 'warning');
    const dates = [], cur = new Date(s), end = new Date(e);
    if ((end - cur) / 86400000 > 62) return Swal.fire('แจ้งเตือน', 'ช่วงวันที่ต้องไม่เกิน 60 วัน', 'warning');
    while (cur <= end) { dates.push(cur.toISOString().split('T')[0]); cur.setDate(cur.getDate() + 1); }
    const approved = window.allLeaveRequests.filter(r => r.status === 'Approved');
    let csv = '\uFEFFรหัส,ชื่อ-นามสกุล,' + dates.join(',') + '\n';
    window.allEmpData.filter(emp => emp.status === 'Active').forEach(emp => {
        const my = approved.filter(r => r.userid === emp.id);
        csv += `"${emp.id}","${emp.name}",` + dates.map(dt => { const f = my.find(r => dt >= r.startdate && dt <= r.enddate); return f ? `"${f.leavetype}"` : '""'; }).join(',') + '\n';
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `VKT_Daily_Leave_${s}_${e}.csv`;
    a.click();
};

window.renderCampaignsAdmin = function() {
    const tbody = document.getElementById('adminCampaignsBody');
    const sel = document.getElementById('mpCampaignSelect');
    const cntBadge = document.getElementById('campCountBadge');
    if (cntBadge) cntBadge.innerText = `${window.allCampaignsData.length} รายการ`;
    if (tbody) {
        tbody.innerHTML = window.allCampaignsData.length ? window.allCampaignsData.map(c => `
            <tr>
                <td class="fw-bold text-white">${c.campaign_name}</td>
                <td class="small text-secondary font-monospace">${c.start_date} ถึง ${c.end_date}</td>
                <td class="text-center"><span class="badge-mp ${c.is_active ? 'badge-ready' : 'badge-notready'}">${c.is_active ? 'เปิด Popup' : 'ปิดอยู่'}</span></td>
                <td class="text-end text-nowrap">
                    <button class="btn btn-sm btn-outline-info py-0 px-2 me-1" onclick="window.prepareEditCampaignAdmin('${c.campaign_id}')"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-outline-danger py-0 px-2" onclick="window.deleteCampaignAdmin('${c.campaign_id}','${c.campaign_name}')"><i class="bi bi-trash"></i></button>
                </td>
            </tr>`).join('') : '<tr><td colspan="4" class="text-center text-muted py-3">ยังไม่มีเทศกาล</td></tr>';
    }
    if (sel) {
        const prev = sel.value;
        sel.innerHTML = window.allCampaignsData.length
            ? window.allCampaignsData.map(c => `<option value="${c.campaign_id}">${c.campaign_name} (${c.start_date} - ${c.end_date})</option>`).join('')
            : '<option value="">-- ยังไม่มีเทศกาล --</option>';
        if (prev && window.allCampaignsData.some(c => c.campaign_id === prev)) sel.value = prev;
    }
    const locSel = document.getElementById('mpLocationFilter');
    if (locSel) {
        const prevL = locSel.value || 'ALL';
        locSel.innerHTML = '<option value="ALL">ทุกลาน</option>' + window.allLocationsList.map(l => `<option value="${l}">${l}</option>`).join('') + '<option value="UNSPECIFIED">ยังไม่ระบุลาน</option>';
        locSel.value = prevL;
    }
};

window.prepareEditCampaignAdmin = function(id) {
    const c = window.allCampaignsData.find(x => x.campaign_id === id);
    if (!c) return;
    document.getElementById('campIdEdit').value = c.campaign_id;
    document.getElementById('campNameInput').value = c.campaign_name;
    document.getElementById('campStartInput').value = c.start_date;
    document.getElementById('campEndInput').value = c.end_date;
    document.getElementById('campActiveCheck').checked = !!c.is_active;
    document.getElementById('btnCancelCampEdit').style.display = 'inline-block';
};

window.resetCampaignFormAdmin = function() {
    document.getElementById('campIdEdit').value = '';
    document.getElementById('campNameInput').value = '';
    document.getElementById('campStartInput').value = '';
    document.getElementById('campEndInput').value = '';
    document.getElementById('campActiveCheck').checked = true;
    document.getElementById('btnCancelCampEdit').style.display = 'none';
};

window.saveCampaignAdmin = async function() {
    const campaign = {
        campaign_id: document.getElementById('campIdEdit').value || '',
        campaign_name: document.getElementById('campNameInput').value.trim(),
        start_date: document.getElementById('campStartInput').value,
        end_date: document.getElementById('campEndInput').value,
        is_active: document.getElementById('campActiveCheck').checked
    };
    if (!campaign.campaign_name || !campaign.start_date || !campaign.end_date) return Swal.fire('ข้อมูลไม่ครบ', 'กรุณากรอกข้อมูลให้ครบ', 'warning');
    const res = await window.callAPI({ action: 'saveHolidayCampaign', campaign });
    if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); window.resetCampaignFormAdmin(); window.loadAdminData(); }
};

window.deleteCampaignAdmin = function(id, name) {
    Swal.fire({ title: `ลบเทศกาล ${name}?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'deleteHolidayCampaign', campaignId: id });
        if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); window.loadAdminData(); }
    });
};

window.renderManpowerTable = function() {
    const campId = document.getElementById('mpCampaignSelect')?.value;
    const tbody = document.getElementById('manpowerTableBody');
    if (!tbody) return;
    if (!campId) { tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">ยังไม่มีเทศกาล</td></tr>'; return; }
    const camp = window.allCampaignsData.find(c => c.campaign_id === campId);
    const locFilter = document.getElementById('mpLocationFilter')?.value || 'ALL';
    const grpFilter = document.getElementById('mpGroupFilter')?.value || 'ALL';
    const q = (document.getElementById('mpSearchInput')?.value || '').toLowerCase();

    const respMap = {};
    window.allPlanResponses
        .filter(r => String(r.campaign_id || '') === String(campId))
        .forEach(r => { respMap[String(r.userid || '').trim().toUpperCase()] = r; });

    const sCamp = camp ? window.safeDate(camp.start_date) : '';
    const eCamp = camp ? window.safeDate(camp.end_date) : '';
    const sWin = sCamp ? new Date(sCamp + 'T00:00:00').getTime() - 10 * 86400000 : 0;
    const eWin = eCamp ? new Date(eCamp + 'T00:00:00').getTime() + 10 * 86400000 : 0;

    const rows = window.allEmpData.filter(e => e.status === 'Active').map(emp => {
        const normId = String(emp.id || '').trim().toUpperCase();
        const resp = respMap[normId];
        const leaves = window.allLeaveRequests.filter(l => {
            if (String(l.userid || '').trim().toUpperCase() !== normId) return false;
            if (!['Approved', 'Pending'].includes(l.status)) return false;
            const ls = window.safeDate(l.startdate);
            const le = window.safeDate(l.enddate);
            if (!ls || !le || !sWin || !eWin) return false;
            const lStartTs = new Date(ls + 'T00:00:00').getTime();
            const lEndTs = new Date(le + 'T00:00:00').getTime();
            return lEndTs >= sWin && lStartTs <= eWin;
        });

        let categoryKey = 'no_response';
        let label = 'ยังไม่ตอบแผน';
        let missingLeave = false;

        if (resp) {
            if (resp.choice === 'READY_WORK') {
                categoryKey = 'ready_work';
                label = MP_LABELS.READY_WORK;
            } else if (resp.choice === 'NOT_READY') {
                categoryKey = 'not_ready';
                label = MP_LABELS.NOT_READY;
            } else {
                categoryKey = 'extra_leave';
                label = MP_LABELS[resp.choice] || resp.choice;
                if (leaves.length === 0) {
                    missingLeave = true;
                    label += ' (ยังไม่ลงใบลา)';
                }
            }
        } else if (leaves.length > 0) {
            const hasBefore = leaves.some(l => sCamp && window.safeDate(l.startdate) < sCamp);
            const hasAfter = leaves.some(l => eCamp && window.safeDate(l.enddate) > eCamp);
            categoryKey = 'extra_leave';
            if (hasBefore && hasAfter) label = MP_LABELS.LEAVE_BOTH + ' (จากใบลา)';
            else if (hasBefore) label = MP_LABELS.LEAVE_BEFORE + ' (จากใบลา)';
            else if (hasAfter) label = MP_LABELS.LEAVE_AFTER + ' (จากใบลา)';
            else label = 'แจ้งลาช่วงเทศกาล (จากใบลา)';
        }

        const yardName = resp?.location || window.resolveYardZone(emp);
        return {
            empId: emp.id,
            name: emp.name,
            location: yardName,
            categoryKey,
            label,
            missingLeave,
            note: resp?.note || '',
            leaveRanges: leaves.map(l => `${l.leavetype}: ${window.safeDate(l.startdate)} ถึง ${window.safeDate(l.enddate)} (${l.status})`).join('<br>')
        };
    });

    const byLoc = rows.filter(r => locFilter === 'ALL' ? true : (locFilter === 'UNSPECIFIED' ? (!r.location || r.location === 'ไม่ระบุลาน / ส่วนกลาง') : r.location === locFilter));
    document.getElementById('mpStatReady').innerText = byLoc.filter(r => r.categoryKey === 'ready_work').length;
    document.getElementById('mpStatNotReady').innerText = byLoc.filter(r => r.categoryKey === 'not_ready').length;
    document.getElementById('mpStatLeave').innerText = byLoc.filter(r => r.categoryKey === 'extra_leave').length;
    document.getElementById('mpStatMissing').innerText = byLoc.filter(r => r.missingLeave).length;
    document.getElementById('mpStatNoResp').innerText = byLoc.filter(r => r.categoryKey === 'no_response').length;

    const filtered = byLoc.filter(r => {
        const mGrp = grpFilter === 'ALL' ? true : (grpFilter === 'missing_leave' ? r.missingLeave : r.categoryKey === grpFilter);
        return mGrp && (!q || (r.empId + r.name + r.location).toLowerCase().includes(q));
    });

    tbody.innerHTML = filtered.map(r => {
        const cls = r.missingLeave ? 'badge-missing' : (r.categoryKey === 'ready_work' ? 'badge-ready' : (r.categoryKey === 'extra_leave' ? 'badge-leave' : (r.categoryKey === 'no_response' ? 'badge-noresp' : 'badge-notready')));
        return `<tr>
            <td class="ps-4 font-monospace text-info">${r.empId}</td>
            <td class="fw-bold text-light">${r.name}</td>
            <td class="small text-warning">${r.location || '-'}</td>
            <td><span class="badge-mp ${cls}">${r.label}</span></td>
            <td class="small text-secondary">${r.leaveRanges || '-'}${r.note ? `<div class="text-info">หมายเหตุ: ${r.note}</div>` : ''}</td>
        </tr>`;
    }).join('') || '<tr><td colspan="5" class="text-center py-4 text-muted">ไม่พบข้อมูล</td></tr>';
};

window.saveBaseSaturday = async function() {
    const dateStr = document.getElementById('baseSaturdayInput').value;
    if (!dateStr) return Swal.fire('แจ้งเตือน', 'กรุณาเลือกวันที่', 'warning');
    const res = await window.callAPI({ action: 'saveBaseSaturdayOff', dateStr });
    if (res.success) { window.baseSaturdayOff = dateStr; Swal.fire('สำเร็จ', res.message, 'success'); }
};

window.populateHolidayYearSelects = function() {
    const curY = String(new Date().getFullYear());
    const years = [...new Set([
        curY,
        ...window.holidayDataMap.map(h => String(h.date || '').slice(0, 4)).filter(y => /^\d{4}$/.test(y))
    ])].sort((a, b) => b - a);

    const tabSel = document.getElementById('holidayTabYearFilter');
    const modSel = document.getElementById('holidayModalYearFilter');
    const activeYear = (tabSel && tabSel.value) ? tabSel.value : curY;
    const opts = '<option value="all">ทุกปี</option>' + years.map(y => `<option value="${y}">ปี ${y} (พ.ศ. ${parseInt(y, 10) + 543})</option>`).join('');

    if (tabSel) { tabSel.innerHTML = opts; tabSel.value = years.includes(activeYear) || activeYear === 'all' ? activeYear : 'all'; }
    if (modSel) { modSel.innerHTML = opts; modSel.value = tabSel ? tabSel.value : 'all'; }
};

window.syncHolidayYearFilter = function(source, val) {
    const tabSel = document.getElementById('holidayTabYearFilter');
    const modSel = document.getElementById('holidayModalYearFilter');
    if (source === 'tab' && modSel) modSel.value = val;
    if (source === 'modal' && tabSel) tabSel.value = val;
    window.renderHolidayTable();
};

window.openHolidayModal = function() {
    window.populateHolidayYearSelects();
    window.resetHolidayForm();
    window.renderHolidayTable();
    window.showModalSafe('holidayManagerModal');
};

window.renderHolidayTable = function() {
    window.populateHolidayYearSelects();
    const tbody = document.getElementById('holidayTableBody');
    const tabSel = document.getElementById('holidayTabYearFilter');
    const selYear = tabSel ? tabSel.value : 'all';

    window.holidayDataMap.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const filtered = selYear === 'all'
        ? window.holidayDataMap
        : window.holidayDataMap.filter(h => String(h.date || '').startsWith(selYear + '-'));

    const cntBadge = document.getElementById('holidayCountBadge');
    if (cntBadge) cntBadge.innerText = `${filtered.length} วัน`;

    if (!tbody) return;
    tbody.innerHTML = filtered.map(h => `
        <tr>
            <td class="ps-4 text-start font-monospace text-warning">${window.formatDate(h.date)}</td>
            <td class="text-start text-light">${h.name}</td>
            <td class="text-end pe-4 text-nowrap">
                <button class="btn btn-sm btn-outline-info rounded-circle me-1" onclick="window.prepareEditHoliday('${h.date}','${String(h.name || '').replace(/'/g, "\\'")}')"><i class="bi bi-pencil"></i></button>
                <button class="btn btn-sm btn-outline-danger rounded-circle" onclick="window.deleteHolidayFunc('${h.date}','${String(h.name || '').replace(/'/g, "\\'")}')"><i class="bi bi-trash"></i></button>
            </td>
        </tr>`).join('') || `<tr><td colspan="3" class="py-4 text-muted">${selYear === 'all' ? 'ยังไม่มีวันหยุด' : `ไม่มีวันหยุดในปี ${selYear}`}</td></tr>`;
};

window.resetHolidayForm = function() {
    document.getElementById('h_oldDate').value = ''; document.getElementById('h_name').value = ''; document.getElementById('h_date').value = '';
    document.getElementById('btnSaveHoliday').innerText = 'เพิ่มวันหยุด'; document.getElementById('btnCancelEditHoliday').style.display = 'none';
};

window.prepareEditHoliday = function(date, name) {
    document.getElementById('h_oldDate').value = date; document.getElementById('h_date').value = date; document.getElementById('h_name').value = name;
    document.getElementById('btnSaveHoliday').innerText = 'บันทึกแก้ไข'; document.getElementById('btnCancelEditHoliday').style.display = 'inline-block';
};

window.saveHolidayLogic = async function() {
    const name = document.getElementById('h_name').value.trim(), date = document.getElementById('h_date').value, oldDate = document.getElementById('h_oldDate').value;
    if (!name || !date) return Swal.fire('แจ้งเตือน', 'กรุณากรอกข้อมูลให้ครบ', 'warning');
    if (oldDate) { const idx = window.holidayDataMap.findIndex(h => h.date === oldDate); if (idx > -1) window.holidayDataMap[idx] = { date, name }; }
    else window.holidayDataMap.push({ date, name });
    const res = await window.callAPI({ action: 'saveHolidaysList', holidays: window.holidayDataMap });
    if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); window.resetHolidayForm(); window.renderHolidayTable(); }
};

window.deleteHolidayFunc = function(date, name) {
    Swal.fire({ title: `ลบ '${name}'?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        window.holidayDataMap = window.holidayDataMap.filter(h => h.date !== date);
        const res = await window.callAPI({ action: 'saveHolidaysList', holidays: window.holidayDataMap });
        if (res.success) { Swal.fire('ลบแล้ว', res.message, 'success'); window.renderHolidayTable(); }
    });
};

window.resolveYardZoneInfo = function(emp) {
    const rawText = [emp.position || '', emp.truckType || '', emp.empGroup || '', emp.address || ''].join(' ');
    const campId = document.getElementById('mpCampaignSelect')?.value;
    const planResp = campId
        ? window.allPlanResponses.find(r => String(r.userid || '').trim().toUpperCase() === String(emp.id || '').trim().toUpperCase() && r.campaign_id === campId)
        : null;

    let loc = '';
    let source = 'ไม่ระบุ';

    if (emp.baseYard && String(emp.baseYard).trim()) {
        loc = String(emp.baseYard).trim();
        source = 'ลานประจำ';
    } else if (Array.isArray(window.allLeaveRequests)) {
        const latestLeave = window.allLeaveRequests
            .filter(l => String(l.userid || '').trim().toUpperCase() === String(emp.id || '').trim().toUpperCase() && String(l.location || '').trim() !== '')
            .sort((a, b) => {
                const da = String(b.enddate || b.startdate || b.timestamp || '').localeCompare(String(a.enddate || a.startdate || a.timestamp || ''));
                if (da !== 0) return da;
                return (Number(b.id) || 0) - (Number(a.id) || 0);
            })[0];
        if (latestLeave) {
            loc = String(latestLeave.location).trim();
            source = 'ประวัติการลา';
        }
    }

    if (!loc && planResp && String(planResp.location || '').trim()) {
        loc = String(planResp.location).trim();
        source = 'แผนเทศกาล';
    }

    const combined = `${loc} ${rawText}`;
    if (combined.includes('คลองหลวง') || combined.includes('ปทุม')) {
        return { yard: 'คลองหลวง ปทุมธานี', source: loc ? source : 'ข้อมูลพนักงาน' };
    }
    if (combined.includes('กิ่งแก้ว') || combined.includes('สมุทรปราการ')) {
        return { yard: 'กิ่งแก้ว สมุทรปราการ', source: loc ? source : 'ข้อมูลพนักงาน' };
    }
    if (combined.includes('แหลมฉบัง') || combined.includes('ชลบุรี')) {
        return { yard: 'แหลมฉบัง ชลบุรี', source: loc ? source : 'ข้อมูลพนักงาน' };
    }
    if (loc) {
        return { yard: loc, source };
    }
    return { yard: 'ไม่ระบุลาน / ส่วนกลาง', source: 'ไม่ระบุ' };
};

window.resolveYardZone = function(emp) {
    return window.resolveYardZoneInfo(emp).yard;
};

window.resolveVehicleCategory = function(emp) {
    const text = `${emp.truckType || ''} ${emp.position || ''} ${emp.empGroup || ''}`.trim();
    if (!text) return 'ไม่ระบุประเภทรถ/ตำแหน่ง';
    const knownTypes = [
        'เทรลเลอร์', '12 ล้อพ่วง', '10 ล้อพ่วง', '6 ล้อพ่วง',
        '12 ล้อ', '10 ล้อ', '6 ล้อ', '4 ล้อ',
        'รถบัส', 'โฟร์คลิฟ', 'โฟล์คลิฟท์', 'รถผู้บริหาร', 'เด็กรถ', 'เด็กช่าง', 'ช่างซ่อม'
    ];
    for (const kt of knownTypes) {
        if (text.includes(kt)) return kt;
    }
    return emp.truckType || emp.position || 'อื่นๆ';
};

window.hasFestivalReadyWorkOnDate = function(emp, dateStr) {
    if (!emp || !dateStr || !Array.isArray(window.allPlanResponses) || !Array.isArray(window.allCampaignsData)) return false;
    return window.allPlanResponses.some(resp => {
        if (String(resp.userid || '').trim().toUpperCase() !== String(emp.id || '').trim().toUpperCase()) return false;
        if (resp.choice !== 'READY_WORK') return false;
        const camp = window.allCampaignsData.find(c => c.campaign_id === resp.campaign_id);
        if (!camp || !camp.start_date || !camp.end_date) return false;
        const sCamp = String(camp.start_date).slice(0, 10);
        const eCamp = String(camp.end_date).slice(0, 10);
        return dateStr >= sCamp && dateStr <= eCamp;
    });
};

window.isEmployeeOffOnDate = function(emp, dateStr) {
    if (!emp || emp.status !== 'Active') return true;
    const dObj = new Date(dateStr + 'T00:00:00');
    if (isNaN(dObj.getTime())) return false;

    if (emp.startDate) {
        const sObj = new Date(window.safeDate(emp.startDate) + 'T00:00:00');
        if (!isNaN(sObj.getTime()) && dObj < sObj) return true;
    }

    const holDates = window.holidayDataMap.map(h => String(h.date || '').slice(0, 10));
    const isSunday = dObj.getDay() === 0;
    const isAltSat = emp.isAltSat && window.isAltSatOffAdmin(dObj);
    const isCompHol = holDates.includes(dateStr);

    const leaves = window.allLeaveRequests.filter(l =>
        String(l.userid || '').trim().toUpperCase() === String(emp.id || '').trim().toUpperCase() &&
        ['Approved', 'Pending'].includes(l.status) &&
        dateStr >= String(l.startdate || '').slice(0, 10) &&
        dateStr <= String(l.enddate || '').slice(0, 10)
    );

    const hasLeaveOff = leaves.some(l => l.leavetype !== 'แจ้งมาทำงานวันหยุด');
    if (hasLeaveOff) return true;

    if (window.hasFestivalReadyWorkOnDate(emp, dateStr)) return false;

    const hasWorkEarn = leaves.some(l => l.leavetype === 'แจ้งมาทำงานวันหยุด');
    if (hasWorkEarn && (isSunday || isAltSat || isCompHol)) return false;

    if (isSunday || isAltSat || isCompHol) return true;
    return false;
};

window.initAndRenderDailyReadinessTab = function() {
    const dateInput = document.getElementById('readyCheckDate');
    if (dateInput && !dateInput.value) {
        dateInput.value = new Date().toISOString().slice(0, 10);
    }
    window.renderDailyReadiness();
};

window.renderDailyReadiness = function() {
    const container = document.getElementById('dailyReadinessContent');
    const badge = document.getElementById('readyTotalBadge');
    if (!container) return;

    const dateStr = document.getElementById('readyCheckDate')?.value || new Date().toISOString().slice(0, 10);
    const yardF = document.getElementById('readyYardFilter')?.value || 'ALL';
    const grpF = document.getElementById('readyGroupFilter')?.value || 'ALL';
    const typF = document.getElementById('readyTypeFilter')?.value || 'ALL';

    const activeList = window.allEmpData.filter(e => {
        if (window.isSystemDummyAccount(e) || e.status !== 'Active') return false;
        if (grpF !== 'ALL' && e.empGroup !== grpF) return false;
        if (typF !== 'ALL' && e.employmentType !== typF) return false;
        return true;
    });

    const readyEmps = activeList
        .filter(e => !window.isEmployeeOffOnDate(e, dateStr))
        .map(emp => {
            const zInfo = window.resolveYardZoneInfo(emp);
            const isFestReady = window.hasFestivalReadyWorkOnDate(emp, dateStr);
            return {
                ...emp,
                _yard: zInfo.yard,
                _yardSource: zInfo.source,
                _vehCat: window.resolveVehicleCategory(emp),
                _isFestReady: isFestReady
            };
        })
        .filter(emp => yardF === 'ALL' || emp._yard === yardF);

    window.currentReadinessList = readyEmps;
    if (badge) badge.innerText = `พร้อมทำงาน ${readyEmps.length} คน`;

    const yardsOrder = yardF === 'ALL'
        ? ['คลองหลวง ปทุมธานี', 'กิ่งแก้ว สมุทรปราการ', 'แหลมฉบัง ชลบุรี', 'ไม่ระบุลาน / ส่วนกลาง']
        : [yardF];

    const byYard = {};
    yardsOrder.forEach(y => { byYard[y] = []; });

    readyEmps.forEach(emp => {
        if (!byYard[emp._yard]) byYard[emp._yard] = [];
        byYard[emp._yard].push(emp);
    });

    const summaryCardsHtml = `
        <div class="row g-2 mb-3">
            ${yardsOrder.map(y => {
                const cnt = (byYard[y] || []).length;
                return `
                <div class="col-md-6 col-xl-3">
                    <div class="stat-card h-100 border-success border-opacity-50 d-flex justify-content-between align-items-center">
                        <div class="small text-info fw-bold">${y}</div>
                        <h4 class="fw-bold text-success mb-0">${cnt} <span class="fs-6 fw-normal text-muted">คน</span></h4>
                    </div>
                </div>`;
            }).join('')}
        </div>`;

    const detailSectionsHtml = yardsOrder.filter(y => (byYard[y] || []).length > 0).map(y => {
        const list = byYard[y];
        const rowsHtml = list.map(e => `
            <tr>
                <td class="ps-3 font-monospace text-success fw-bold">${e.id}</td>
                <td class="fw-bold text-white">
                    ${e.name} ${e.nickname ? `<span class="text-secondary fw-normal">(${e.nickname})</span>` : ''}
                    ${e._isFestReady ? '<span class="badge bg-info text-dark rounded-pill ms-1" style="font-size:0.68rem;">พร้อมรับงานเทศกาล</span>' : ''}
                </td>
                <td class="small text-info">${e._vehCat}</td>
                <td class="small text-light">${e.position || '-'}</td>
                <td class="small font-monospace text-light">${e.truckPlate || '-'}</td>
                <td class="small text-secondary">${e.employmentType || '-'}</td>
                <td class="small text-muted">${e._yardSource}</td>
            </tr>`).join('');

        return `
            <div class="card bg-transparent border-secondary border-opacity-25 mb-3">
                <div class="card-header border-secondary border-opacity-25 d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div>
                        <b class="text-light">${y}</b>
                        <span class="badge bg-success text-dark rounded-pill ms-2">${list.length} คน</span>
                    </div>
                </div>
                <div class="card-body p-0">
                    <div class="table-responsive" style="min-height:auto; max-height:320px;">
                        <table class="table table-dark table-hover table-sm mb-0 align-middle">
                            <thead>
                                <tr>
                                    <th class="ps-3">รหัส</th>
                                    <th>ชื่อ-นามสกุล</th>
                                    <th>ประเภทรถ/งาน</th>
                                    <th>ตำแหน่ง</th>
                                    <th>ทะเบียนรถ</th>
                                    <th>สังกัด</th>
                                    <th>แหล่งข้อมูลลาน</th>
                                </tr>
                            </thead>
                            <tbody>${rowsHtml}</tbody>
                        </table>
                    </div>
                </div>
            </div>`;
    }).join('') || `<div class="text-center py-5 text-muted">ไม่พบพนักงานพร้อมทำงานในวันที่ ${window.formatDate(dateStr)}</div>`;

    container.innerHTML = summaryCardsHtml + detailSectionsHtml;
};

window._toLocalIsoDate = function(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

window.getEmployeeOffDetailOnDate = function(emp, dateStr) {
    if (!emp || emp.status !== 'Active') {
        return { isOff: true, category: 'inactive', reasonLabel: emp?.status || 'ไม่ปกติ' };
    }
    const dObj = new Date(dateStr + 'T00:00:00');
    if (isNaN(dObj.getTime())) return { isOff: false };

    if (emp.startDate) {
        const sObj = new Date(window.safeDate(emp.startDate) + 'T00:00:00');
        if (!isNaN(sObj.getTime()) && dObj < sObj) {
            return { isOff: true, category: 'holiday', reasonLabel: 'ยังไม่เริ่มงาน' };
        }
    }

    const normId = String(emp.id || '').trim().toUpperCase();
    const leaves = (window.allLeaveRequests || []).filter(l =>
        String(l.userid || '').trim().toUpperCase() === normId &&
        ['Approved', 'Pending'].includes(l.status) &&
        dateStr >= window.safeDate(l.startdate) &&
        dateStr <= window.safeDate(l.enddate)
    );

    const leaveOff = leaves.find(l => l.leavetype !== 'แจ้งมาทำงานวันหยุด');
    if (leaveOff) {
        return {
            isOff: true,
            category: 'leave',
            reasonLabel: leaveOff.leavetype || 'ลางาน',
            unit: leaveOff.leaveunit || 'เต็มวัน',
            status: leaveOff.status,
            startDate: window.safeDate(leaveOff.startdate),
            endDate: window.safeDate(leaveOff.enddate)
        };
    }

    if (window.hasFestivalReadyWorkOnDate(emp, dateStr)) {
        return { isOff: false, isFestReady: true };
    }

    const holObj = (window.holidayDataMap || []).find(h => String(h.date || '').slice(0, 10) === dateStr);
    const isSunday = dObj.getDay() === 0;
    const isAltSat = emp.isAltSat && window.isAltSatOffAdmin(dObj);

    const hasWorkEarn = leaves.some(l => l.leavetype === 'แจ้งมาทำงานวันหยุด');
    if (hasWorkEarn && (isSunday || isAltSat || holObj)) {
        return { isOff: false, isWorkEarn: true };
    }

    if (holObj) return { isOff: true, category: 'holiday', reasonLabel: `หยุดบริษัท (${holObj.name})` };
    if (isSunday) return { isOff: true, category: 'holiday', reasonLabel: 'หยุดวันอาทิตย์' };
    if (isAltSat) return { isOff: true, category: 'holiday', reasonLabel: 'หยุดเสาร์เว้นเสาร์' };

    return { isOff: false };
};

window.calcReturnToWorkDate = function(emp, dateStr, offDetail) {
    if (!emp || !dateStr) return '-';
    if (offDetail?.category === 'leave' && offDetail.unit === 'ครึ่งวันเช้า' && offDetail.endDate === dateStr) {
        return `${window.formatDate(dateStr)} (บ่าย)`;
    }

    let startCheckStr = dateStr;
    if (offDetail?.endDate && offDetail.endDate > dateStr) {
        startCheckStr = offDetail.endDate;
    }

    const cur = new Date(startCheckStr + 'T00:00:00');
    if (isNaN(cur.getTime())) return '-';

    const dayNames = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
    for (let i = 1; i <= 60; i++) {
        cur.setDate(cur.getDate() + 1);
        const iso = window._toLocalIsoDate(cur);
        if (!window.isEmployeeOffOnDate(emp, iso)) {
            return `${dayNames[cur.getDay()]} ${window.formatDate(iso)}`;
        }
    }
    return 'เกิน 60 วัน';
};

window.toggleRdPdfCheckAll = function(cbName) {
    const boxes = Array.from(document.querySelectorAll(`input[name="${cbName}"]`));
    const allChecked = boxes.every(b => b.checked);
    boxes.forEach(b => { b.checked = !allChecked; });
    window.renderReadinessPdfReport();
};

window._getRdPdfCheckedState = function(cbName) {
    const boxes = Array.from(document.querySelectorAll(`input[name="${cbName}"]`));
    const values = boxes.filter(b => b.checked).map(b => b.value);
    return { isAll: values.length === boxes.length, values };
};

window.openReadinessPdfModal = function() {
    document.getElementById('rdPdfDate').value = document.getElementById('readyCheckDate')?.value || window._toLocalIsoDate(new Date());
    const syncChecks = (cbName, val) => {
        document.querySelectorAll(`input[name="${cbName}"]`).forEach(cb => {
            cb.checked = (!val || val === 'ALL') ? true : (cb.value === val);
        });
    };
    syncChecks('rdPdfYardCb', document.getElementById('readyYardFilter')?.value || 'ALL');
    syncChecks('rdPdfGroupCb', document.getElementById('readyGroupFilter')?.value || 'ALL');
    syncChecks('rdPdfTypeCb', document.getElementById('readyTypeFilter')?.value || 'ALL');
    window.renderReadinessPdfReport();
    window.showModalSafe('readinessPdfModal');
};

window.renderReadinessPdfReport = function() {
    const container = document.getElementById('readinessPdfPrintArea');
    if (!container) return;

    const dateStr = document.getElementById('rdPdfDate')?.value || window._toLocalIsoDate(new Date());
    const yardState = window._getRdPdfCheckedState('rdPdfYardCb');
    const grpState = window._getRdPdfCheckedState('rdPdfGroupCb');
    const typState = window._getRdPdfCheckedState('rdPdfTypeCb');
    const esc = v => String(v ?? '').replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>');

    const allYards = ['คลองหลวง ปทุมธานี', 'กิ่งแก้ว สมุทรปราการ', 'แหลมฉบัง ชลบุรี', 'ไม่ระบุลาน / ส่วนกลาง'];
    const yardsOrder = yardState.isAll ? allYards : allYards.filter(y => yardState.values.includes(y));

    const activeEmps = (window.allEmpData || [])
        .filter(e => {
            if (window.isSystemDummyAccount(e) || e.status !== 'Active') return false;
            if (!grpState.isAll && !grpState.values.includes(e.empGroup)) return false;
            if (!typState.isAll && !typState.values.includes(e.employmentType)) return false;
            return true;
        })
        .map(emp => {
            const zInfo = window.resolveYardZoneInfo(emp);
            const offInfo = window.getEmployeeOffDetailOnDate(emp, dateStr);
            return {
                ...emp,
                _yard: zInfo.yard,
                _vehCat: window.resolveVehicleCategory(emp),
                _off: offInfo,
                _returnDate: offInfo.isOff ? window.calcReturnToWorkDate(emp, dateStr, offInfo) : '-'
            };
        })
        .filter(emp => yardsOrder.includes(emp._yard));

    const sortById = (a, b) => String(a.id || '').localeCompare(String(b.id || ''), 'th', { numeric: true });

    let sumTotal = 0, sumReady = 0, sumLeave = 0, sumHol = 0;
    const summaryRowsHtml = yardsOrder.map((y, idx) => {
        const inYard = activeEmps.filter(e => e._yard === y);
        const readyCnt = inYard.filter(e => !e._off.isOff).length;
        const leaveCnt = inYard.filter(e => e._off.isOff && e._off.category === 'leave').length;
        const holCnt = inYard.filter(e => e._off.isOff && e._off.category !== 'leave').length;
        const offCnt = leaveCnt + holCnt;
        const pct = inYard.length ? ((readyCnt / inYard.length) * 100).toFixed(1) : '0.0';
        sumTotal += inYard.length;
        sumReady += readyCnt;
        sumLeave += leaveCnt;
        sumHol += holCnt;
        return `<tr>
            <td style="border:1px solid #333;padding:3px;text-align:center;">${idx + 1}</td>
            <td style="border:1px solid #333;padding:3px 6px;font-weight:bold;">${esc(y)}</td>
            <td style="border:1px solid #333;padding:3px;text-align:center;font-weight:bold;">${inYard.length}</td>
            <td style="border:1px solid #333;padding:3px;text-align:center;font-weight:bold;color:#0f5132;background:#eefaf3;">${readyCnt}</td>
            <td style="border:1px solid #333;padding:3px;text-align:center;font-weight:bold;color:#842029;background:#fdf2f2;">${leaveCnt}</td>
            <td style="border:1px solid #333;padding:3px;text-align:center;color:#664d03;">${holCnt}</td>
            <td style="border:1px solid #333;padding:3px;text-align:center;font-weight:bold;">${offCnt}</td>
            <td style="border:1px solid #333;padding:3px;text-align:center;font-weight:bold;">${pct}%</td>
        </tr>`;
    }).join('') || '<tr><td colspan="8" style="border:1px solid #333;padding:8px;text-align:center;color:#666;">- กรุณาติ๊กเลือกอย่างน้อย 1 ลาน -</td></tr>';

    const totalOff = sumLeave + sumHol;
    const totalPct = sumTotal ? ((sumReady / sumTotal) * 100).toFixed(1) : '0.0';

    const yardSectionsHtml = yardsOrder.map(y => {
        const inYard = activeEmps.filter(e => e._yard === y);
        if (!inYard.length) return '';

        const readyList = inYard.filter(e => !e._off.isOff).sort(sortById);
        const offList = inYard.filter(e => e._off.isOff).sort((a, b) => {
            const ca = a._off.category === 'leave' ? 0 : 1;
            const cb = b._off.category === 'leave' ? 0 : 1;
            if (ca !== cb) return ca - cb;
            return sortById(a, b);
        });
        const leaveCnt = offList.filter(e => e._off.category === 'leave').length;
        const holCnt = offList.length - leaveCnt;

        const readyRowsHtml = readyList.length ? readyList.map((e, i) => `<tr>
            <td style="border:1px solid #333;padding:2.5px 3px;text-align:center;">${i + 1}</td>
            <td class="xl-text" style="border:1px solid #333;padding:2.5px 3px;text-align:center;font-weight:bold;">${esc(e.id)}</td>
            <td style="border:1px solid #333;padding:2.5px 5px;">${esc(e.name)}${e.nickname ? ` (${esc(e.nickname)})` : ''}</td>
            <td style="border:1px solid #333;padding:2.5px 4px;">${esc(e._vehCat)}</td>
            <td class="xl-text" style="border:1px solid #333;padding:2.5px 3px;text-align:center;font-weight:bold;">${esc(e.truckPlate || '-')}</td>
            <td style="border:1px solid #333;padding:2.5px 3px;text-align:center;">${esc(e.employmentType || '-')}</td>
        </tr>`).join('') : '<tr><td colspan="6" style="border:1px solid #333;padding:8px;text-align:center;color:#666;">- ไม่มีพนักงานพร้อมทำงาน -</td></tr>';

        const offRowsHtml = offList.length ? offList.map((e, i) => {
            const isLeave = e._off.category === 'leave';
            const periodTxt = isLeave
                ? (e._off.startDate === e._off.endDate
                    ? `${window.formatDate(e._off.startDate)} (${e._off.unit})`
                    : `${window.formatDate(e._off.startDate)} - ${window.formatDate(e._off.endDate)}`)
                : '-';
            const rowBg = isLeave ? 'background:#fff9f9;' : '';
            return `<tr style="${rowBg}">
                <td style="border:1px solid #333;padding:2.5px 3px;text-align:center;">${i + 1}</td>
                <td style="border:1px solid #333;padding:2.5px 5px;"><b>${esc(e.name)}</b>${e.nickname ? ` (${esc(e.nickname)})` : ''}<br><span style="font-size:9px;color:#555;">${esc(e.id)} | ${esc(e._vehCat)} | ${esc(e.truckPlate || '-')}</span></td>
                <td style="border:1px solid #333;padding:2.5px 4px;font-weight:bold;color:${isLeave ? '#b02a37' : '#664d03'};">${esc(e._off.reasonLabel)}${isLeave ? `<div style="font-size:9px;font-weight:normal;color:#444;">${esc(periodTxt)}</div>` : ''}</td>
                <td class="xl-text" style="border:1px solid #333;padding:2.5px 3px;text-align:center;font-weight:bold;color:#0a58ca;background:#eef6ff;white-space:nowrap;">${esc(e._returnDate)}</td>
            </tr>`;
        }).join('') : '<tr><td colspan="4" style="border:1px solid #333;padding:8px;text-align:center;color:#666;">- ไม่มีพนักงานลา/หยุดงาน -</td></tr>';

        return `<div style="margin-top:12px;">
            <div style="background:#f1f5f9;border:1px solid #333;border-left:5px solid #059669;padding:4px 10px;margin-bottom:6px;font-weight:bold;font-size:11.5px;display:flex;justify-content:space-between;align-items:center;page-break-after:avoid;">
                <span>ลานปฏิบัติงาน : ${esc(y)} (ทั้งหมด ${inYard.length} คน)</span>
                <span style="font-size:10.5px;">พร้อมทำงาน <span style="color:#0f5132;">${readyList.length} คน</span> | ลางาน <span style="color:#b02a37;">${leaveCnt} คน</span> | หยุดตามตาราง ${holCnt} คน</span>
            </div>
            <div style="display:flex;gap:10px;align-items:flex-start;">
                <div style="width:55%;">
                    <div style="font-weight:bold;margin-bottom:3px;font-size:10.8px;color:#0f5132;">พร้อมทำงาน (${readyList.length} คน)</div>
                    <table style="width:100%;border-collapse:collapse;font-size:10px;">
                        <thead>
                            <tr style="background:#d1e7dd;">
                                <th style="border:1px solid #333;padding:3px;width:26px;">#</th>
                                <th style="border:1px solid #333;padding:3px;width:58px;">รหัส</th>
                                <th style="border:1px solid #333;padding:3px;">ชื่อ-นามสกุล</th>
                                <th style="border:1px solid #333;padding:3px;width:78px;">ประเภทรถ</th>
                                <th style="border:1px solid #333;padding:3px;width:66px;">ทะเบียน</th>
                                <th style="border:1px solid #333;padding:3px;width:48px;">สังกัด</th>
                            </tr>
                        </thead>
                        <tbody>${readyRowsHtml}</tbody>
                    </table>
                </div>
                <div style="width:45%;">
                    <div style="font-weight:bold;margin-bottom:3px;font-size:10.8px;color:#842029;">ลา / หยุดงาน (${offList.length} คน)</div>
                    <table style="width:100%;border-collapse:collapse;font-size:10px;">
                        <thead>
                            <tr style="background:#f8d7da;">
                                <th style="border:1px solid #333;padding:3px;width:26px;">#</th>
                                <th style="border:1px solid #333;padding:3px;">ชื่อ-นามสกุล / ทะเบียน</th>
                                <th style="border:1px solid #333;padding:3px;width:120px;">ประเภทการลา / หยุด</th>
                                <th style="border:1px solid #333;padding:3px;width:82px;background:#cfe2ff;">วันกลับมาทำงาน</th>
                            </tr>
                        </thead>
                        <tbody>${offRowsHtml}</tbody>
                    </table>
                </div>
            </div>
        </div>`;
    }).join('') || '<div style="text-align:center;padding:20px;color:#666;">- ไม่พบข้อมูลพนักงานตามเงื่อนไขที่เลือก -</div>';

    const reportDateThai = window.formatThaiDateFull(dateStr + 'T00:00:00');
    const printedAt = new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const yardTxt = yardState.isAll ? 'ทุกลาน' : (yardState.values.map(y => y.split(' ')[0]).join(', ') || '-');
    const grpTxt = grpState.isAll ? 'ทุกกลุ่มงาน' : (grpState.values.join(', ') || '-');
    const typTxt = typState.isAll ? 'ทุกสังกัด' : (typState.values.join(', ') || '-');
    const filterSubtitle = `ลาน: ${yardTxt} | กลุ่มงาน: ${grpTxt} | สังกัด: ${typTxt}`;

    container.innerHTML = `<div style="font-family:Sarabun,sans-serif;color:#000;font-size:11px;">
        <div style="text-align:center;margin-bottom:8px;border-bottom:2px solid #222;padding-bottom:6px;">
            <div style="font-size:15.5px;font-weight:bold;">รายงานเช็กความพร้อมกำลังพลประจำวัน (MANPOWER READINESS REPORT)</div>
            <div style="font-size:13px;font-weight:bold;">ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต</div>
            <div style="font-size:11px;color:#333;margin-top:2px;">ประจำวันที่ <b>${esc(reportDateThai)}</b> | ${esc(filterSubtitle)}</div>
            <div style="font-size:10.5px;color:#555;">
                ทั้งหมด <b>${sumTotal} คน</b> | พร้อมทำงาน <b style="color:#0f5132;">${sumReady} คน</b> | ลางาน <b style="color:#b02a37;">${sumLeave} คน</b> | หยุดตามตาราง <b>${sumHol} คน</b> (พิมพ์เมื่อ ${esc(printedAt)})
            </div>
        </div>

        <div style="font-weight:bold;margin-bottom:4px;font-size:11.5px;">ส่วนที่ 1 : สรุปยอดกำลังพลแยกตามลานปฏิบัติงาน</div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:10.5px;">
            <thead>
                <tr style="background:#e9ecef;">
                    <th style="border:1px solid #333;padding:4px;width:40px;">ลำดับ</th>
                    <th style="border:1px solid #333;padding:4px;text-align:left;">ลานปฏิบัติงาน</th>
                    <th style="border:1px solid #333;padding:4px;width:90px;">ทั้งหมด (คน)</th>
                    <th style="border:1px solid #333;padding:4px;width:100px;background:#d1e7dd;">พร้อมทำงาน</th>
                    <th style="border:1px solid #333;padding:4px;width:85px;background:#f8d7da;">ลางาน</th>
                    <th style="border:1px solid #333;padding:4px;width:100px;background:#fff3cd;">หยุดตามตาราง</th>
                    <th style="border:1px solid #333;padding:4px;width:90px;">รวมไม่อยู่</th>
                    <th style="border:1px solid #333;padding:4px;width:85px;">% พร้อมทำงาน</th>
                </tr>
            </thead>
            <tbody>
                ${summaryRowsHtml}
                <tr style="background:#cfe2ff;font-weight:bold;">
                    <td colspan="2" style="border:1px solid #333;padding:4px 8px;text-align:right;">รวมทั้งสิ้น</td>
                    <td style="border:1px solid #333;padding:4px;text-align:center;">${sumTotal}</td>
                    <td style="border:1px solid #333;padding:4px;text-align:center;color:#0f5132;">${sumReady}</td>
                    <td style="border:1px solid #333;padding:4px;text-align:center;color:#842029;">${sumLeave}</td>
                    <td style="border:1px solid #333;padding:4px;text-align:center;">${sumHol}</td>
                    <td style="border:1px solid #333;padding:4px;text-align:center;">${totalOff}</td>
                    <td style="border:1px solid #333;padding:4px;text-align:center;">${totalPct}%</td>
                </tr>
            </tbody>
        </table>

        ${yardSectionsHtml}

        <div style="display:flex;justify-content:space-between;margin-top:18px;padding:0 40px;page-break-inside:avoid;">
            <div style="text-align:center;">ลงชื่อ .................................................. ผู้จัดทำรายงาน<br>( .................................................. )<br>วันที่ ........ / ........ / ............</div>
            <div style="text-align:center;">ลงชื่อ .................................................. หัวหน้าฝ่ายขนส่ง / ผู้อนุมัติ<br>( .................................................. )<br>วันที่ ........ / ........ / ............</div>
        </div>
    </div>`;
};

window._ensureHtml2Pdf = function() {
    if (typeof window.html2pdf !== 'undefined') return Promise.resolve();
    return new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
        sc.onload = resolve;
        sc.onerror = () => reject(new Error('โหลดไลบรารีสร้าง PDF ไม่สำเร็จ'));
        document.head.appendChild(sc);
    });
};

window._segmentThaiDomForPdf = function(root) {
    if (!root || typeof Intl === 'undefined' || !Intl.Segmenter) return;
    const seg = new Intl.Segmenter('th', { granularity: 'word' });
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    nodes.forEach(node => {
        const txt = node.nodeValue;
        if (!txt || !/[\u0E00-\u0E7F]/.test(txt)) return;
        const p = node.parentElement;
        if (!p || ['SCRIPT', 'STYLE'].includes(p.tagName)) return;

        const frag = document.createDocumentFragment();
        for (const part of seg.segment(txt)) {
            const s = part.segment;
            if (/^\s+$/.test(s)) {
                frag.appendChild(document.createTextNode(s));
            } else {
                const sp = document.createElement('span');
                sp.style.display = 'inline-block';
                sp.style.whiteSpace = 'pre';
                sp.style.letterSpacing = 'normal';
                sp.textContent = s;
                frag.appendChild(sp);
            }
        }
        node.parentNode.replaceChild(frag, node);
    });
};

window.exportReadinessOfflineHtml = function() {
    const startStr = document.getElementById('rdPdfDate')?.value || window._toLocalIsoDate(new Date());
    const endInput = document.getElementById('rdPdfEndDate')?.value;
    const endStr = (endInput && endInput >= startStr) ? endInput : startStr;

    const sDate = new Date(startStr + 'T00:00:00');
    const eDate = new Date(endStr + 'T00:00:00');
    const diffDays = Math.round((eDate - sDate) / 86400000) + 1;

    if (diffDays < 1) return Swal.fire('วันที่ไม่ถูกต้อง', 'วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น', 'warning');
    if (diffDays > 31) return Swal.fire('ช่วงวันที่ยาวเกินไป', 'กรุณาเลือกช่วงวันที่ไม่เกิน 31 วันต่อไฟล์ครับ', 'warning');

    const yardState = window._getRdPdfCheckedState('rdPdfYardCb');
    const grpState = window._getRdPdfCheckedState('rdPdfGroupCb');
    const typState = window._getRdPdfCheckedState('rdPdfTypeCb');
    const esc = v => String(v ?? '').replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>');

    const allYards = ['คลองหลวง ปทุมธานี', 'กิ่งแก้ว สมุทรปราการ', 'แหลมฉบัง ชลบุรี', 'ไม่ระบุลาน / ส่วนกลาง'];
    const yardsOrder = yardState.isAll ? allYards : allYards.filter(y => yardState.values.includes(y));
    const sortById = (a, b) => String(a.id || '').localeCompare(String(b.id || ''), 'th', { numeric: true });

    const yardTxt = yardState.isAll ? 'ทุกลาน' : (yardState.values.map(y => y.split(' ')[0]).join(', ') || '-');
    const grpTxt = grpState.isAll ? 'ทุกกลุ่มงาน' : (grpState.values.join(', ') || '-');
    const typTxt = typState.isAll ? 'ทุกสังกัด' : (typState.values.join(', ') || '-');
    const filterSubtitle = `ลาน: ${yardTxt} | กลุ่มงาน: ${grpTxt} | สังกัด: ${typTxt}`;
    const printedAt = new Date().toLocaleString('th-TH', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const thDaysFull = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
    const thDaysShort = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

    const baseEmps = (window.allEmpData || [])
        .filter(e => {
            if (window.isSystemDummyAccount(e) || e.status !== 'Active') return false;
            if (!grpState.isAll && !grpState.values.includes(e.empGroup)) return false;
            if (!typState.isAll && !typState.values.includes(e.employmentType)) return false;
            return true;
        })
        .map(emp => ({
            ...emp,
            _yard: window.resolveYardZoneInfo(emp).yard,
            _vehCat: window.resolveVehicleCategory(emp)
        }))
        .filter(emp => yardsOrder.includes(emp._yard));

    const pagesMap = {};
    const dateOptions = [];
    const cur = new Date(sDate);

    while (cur <= eDate) {
        const dIso = window._toLocalIsoDate(cur);
        const dayFull = thDaysFull[cur.getDay()];
        const dayShort = thDaysShort[cur.getDay()];
        const thaiFull = window.formatThaiDateFull(dIso + 'T00:00:00');

        const dayEmps = baseEmps.map(emp => {
            const offInfo = window.getEmployeeOffDetailOnDate(emp, dIso);
            return {
                ...emp,
                _off: offInfo,
                _returnDate: offInfo.isOff ? window.calcReturnToWorkDate(emp, dIso, offInfo) : '-'
            };
        });

        let sumTotal = 0, sumReady = 0, sumLeave = 0, sumHol = 0;
        const summaryRowsHtml = yardsOrder.map((y, idx) => {
            const inYard = dayEmps.filter(e => e._yard === y);
            const readyCnt = inYard.filter(e => !e._off.isOff).length;
            const leaveCnt = inYard.filter(e => e._off.isOff && e._off.category === 'leave').length;
            const holCnt = inYard.filter(e => e._off.isOff && e._off.category !== 'leave').length;
            const offCnt = leaveCnt + holCnt;
            const pct = inYard.length ? ((readyCnt / inYard.length) * 100).toFixed(1) : '0.0';
            sumTotal += inYard.length;
            sumReady += readyCnt;
            sumLeave += leaveCnt;
            sumHol += holCnt;
            return `<tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td style="font-weight:bold;">${esc(y)}</td>
                <td style="text-align:center;font-weight:bold;">${inYard.length}</td>
                <td style="text-align:center;font-weight:bold;color:#0f5132;background:#eefaf3;">${readyCnt}</td>
                <td style="text-align:center;font-weight:bold;color:#842029;background:#fdf2f2;">${leaveCnt}</td>
                <td style="text-align:center;color:#664d03;">${holCnt}</td>
                <td style="text-align:center;font-weight:bold;">${offCnt}</td>
                <td style="text-align:center;font-weight:bold;">${pct}%</td>
            </tr>`;
        }).join('');

        const totalOff = sumLeave + sumHol;
        const totalPct = sumTotal ? ((sumReady / sumTotal) * 100).toFixed(1) : '0.0';

        const yardSectionsHtml = yardsOrder.map(y => {
            const inYard = dayEmps.filter(e => e._yard === y);
            if (!inYard.length) return '';

            const readyList = inYard.filter(e => !e._off.isOff).sort(sortById);
            const offList = inYard.filter(e => e._off.isOff).sort((a, b) => {
                const ca = a._off.category === 'leave' ? 0 : 1;
                const cb = b._off.category === 'leave' ? 0 : 1;
                if (ca !== cb) return ca - cb;
                return sortById(a, b);
            });
            const leaveCnt = offList.filter(e => e._off.category === 'leave').length;
            const holCnt = offList.length - leaveCnt;

            const readyRowsHtml = readyList.length ? readyList.map((e, i) => `<tr>
                <td style="text-align:center;">${i + 1}</td>
                <td style="text-align:center;font-weight:bold;">${esc(e.id)}</td>
                <td>${esc(e.name)}${e.nickname ? ` (${esc(e.nickname)})` : ''}</td>
                <td>${esc(e._vehCat)}</td>
                <td style="text-align:center;font-weight:bold;">${esc(e.truckPlate || '-')}</td>
                <td style="text-align:center;">${esc(e.employmentType || '-')}</td>
            </tr>`).join('') : '<tr><td colspan="6" style="padding:8px;text-align:center;color:#666;">- ไม่มีพนักงานพร้อมทำงาน -</td></tr>';

            const offRowsHtml = offList.length ? offList.map((e, i) => {
                const isLeave = e._off.category === 'leave';
                const periodTxt = isLeave
                    ? (e._off.startDate === e._off.endDate
                        ? `${window.formatDate(e._off.startDate)} (${e._off.unit})`
                        : `${window.formatDate(e._off.startDate)} - ${window.formatDate(e._off.endDate)}`)
                    : '-';
                return `<tr style="${isLeave ? 'background:#fff9f9;' : ''}">
                    <td style="text-align:center;">${i + 1}</td>
                    <td><b>${esc(e.name)}</b>${e.nickname ? ` (${esc(e.nickname)})` : ''}<br><span style="font-size:9px;color:#555;">${esc(e.id)} | ${esc(e._vehCat)} | ${esc(e.truckPlate || '-')}</span></td>
                    <td style="font-weight:bold;color:${isLeave ? '#b02a37' : '#664d03'};">${esc(e._off.reasonLabel)}${isLeave ? `<div style="font-size:9px;font-weight:normal;color:#444;">${esc(periodTxt)}</div>` : ''}</td>
                    <td style="text-align:center;font-weight:bold;color:#0a58ca;background:#eef6ff;white-space:nowrap;">${esc(e._returnDate)}</td>
                </tr>`;
            }).join('') : '<tr><td colspan="4" style="padding:8px;text-align:center;color:#666;">- ไม่มีพนักงานลา/หยุดงาน -</td></tr>';

            return `<div class="yard-block">
                <div class="yard-header">
                    <span>ลานปฏิบัติงาน : ${esc(y)} (ทั้งหมด ${inYard.length} คน)</span>
                    <span style="font-size:10.5px;">พร้อมทำงาน <span style="color:#0f5132;">${readyList.length} คน</span> | ลางาน <span style="color:#b02a37;">${leaveCnt} คน</span> | หยุดตามตาราง ${holCnt} คน</span>
                </div>
                <div class="two-col">
                    <div class="col-left">
                        <div class="sub-head" style="color:#0f5132;">พร้อมทำงาน (${readyList.length} คน)</div>
                        <table class="tbl tbl-sm">
                            <thead><tr style="background:#d1e7dd;"><th width="26">#</th><th width="58">รหัส</th><th>ชื่อ-นามสกุล</th><th width="78">ประเภทรถ</th><th width="66">ทะเบียน</th><th width="48">สังกัด</th></tr></thead>
                            <tbody>${readyRowsHtml}</tbody>
                        </table>
                    </div>
                    <div class="col-right">
                        <div class="sub-head" style="color:#842029;">ลา / หยุดงาน (${offList.length} คน)</div>
                        <table class="tbl tbl-sm">
                            <thead><tr style="background:#f8d7da;"><th width="26">#</th><th>ชื่อ-นามสกุล / ทะเบียน</th><th width="120">ประเภทการลา / หยุด</th><th width="82" style="background:#cfe2ff;">วันกลับมาทำงาน</th></tr></thead>
                            <tbody>${offRowsHtml}</tbody>
                        </table>
                    </div>
                </div>
            </div>`;
        }).join('');

        pagesMap[dIso] = `
            <div class="doc-head">
                <div class="doc-title">รายงานเช็กความพร้อมกำลังพลประจำวัน (MANPOWER READINESS REPORT)</div>
                <div class="doc-comp">ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต</div>
                <div class="date-banner">ประจำวัน${dayFull}ที่ ${esc(thaiFull)}</div>
                <div class="doc-meta">${esc(filterSubtitle)}</div>
                <div class="doc-sum">
                    ทั้งหมด <b>${sumTotal} คน</b> | พร้อมทำงาน <b style="color:#0f5132;">${sumReady} คน</b> | ลางาน <b style="color:#b02a37;">${sumLeave} คน</b> | หยุดตามตาราง <b>${sumHol} คน</b> (สร้างข้อมูลเมื่อ ${esc(printedAt)})
                </div>
            </div>
            <div class="sub-head" style="color:#000;font-size:11.5px;">ส่วนที่ 1 : สรุปยอดกำลังพลแยกตามลานปฏิบัติงาน</div>
            <table class="tbl" style="margin-bottom:8px;">
                <thead>
                    <tr style="background:#e9ecef;">
                        <th width="40">ลำดับ</th><th style="text-align:left;">ลานปฏิบัติงาน</th><th width="90">ทั้งหมด (คน)</th>
                        <th width="100" style="background:#d1e7dd;">พร้อมทำงาน</th><th width="85" style="background:#f8d7da;">ลางาน</th>
                        <th width="100" style="background:#fff3cd;">หยุดตามตาราง</th><th width="90">รวมไม่อยู่</th><th width="85">% พร้อมทำงาน</th>
                    </tr>
                </thead>
                <tbody>
                    ${summaryRowsHtml}
                    <tr style="background:#cfe2ff;font-weight:bold;">
                        <td colspan="2" style="text-align:right;padding-right:8px;">รวมทั้งสิ้น</td>
                        <td style="text-align:center;">${sumTotal}</td>
                        <td style="text-align:center;color:#0f5132;">${sumReady}</td>
                        <td style="text-align:center;color:#842029;">${sumLeave}</td>
                        <td style="text-align:center;">${sumHol}</td>
                        <td style="text-align:center;">${totalOff}</td>
                        <td style="text-align:center;">${totalPct}%</td>
                    </tr>
                </tbody>
            </table>
            ${yardSectionsHtml}
            <div class="sign-row">
                <div>ลงชื่อ .................................................. ผู้จัดทำรายงาน<br>( .................................................. )<br>วันที่ ........ / ........ / ............</div>
                <div>ลงชื่อ .................................................. หัวหน้าฝ่ายขนส่ง / ผู้อนุมัติ<br>( .................................................. )<br>วันที่ ........ / ........ / ............</div>
            </div>`;

        dateOptions.push({
            iso: dIso,
            label: `${dayShort} ${window.formatDate(dIso)} — พร้อม ${sumReady} | ลา ${sumLeave} | หยุด ${sumHol}`
        });

        cur.setDate(cur.getDate() + 1);
    }

    const safeJson = JSON.stringify(pagesMap).replace(/<\/script/gi, '<\\/script');
    const optHtml = dateOptions.map(o => `<option value="${o.iso}">${esc(o.label)}</option>`).join('');

    const htmlDoc = `<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>รายงานกำลังพล_${startStr}_${endStr}</title>
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
<style>
@page { size: A4 landscape; margin: 8mm 10mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
body { font-family: 'Sarabun', Tahoma, sans-serif; margin: 0; background: #e2e8f0; color: #000; font-size: 11px; }
.topbar { position: sticky; top: 0; z-index: 100; background: #0f172a; color: #fff; padding: 10px 16px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; box-shadow: 0 4px 12px rgba(0,0,0,0.2); }
.nav-grp { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.btn { border: none; border-radius: 999px; padding: 7px 14px; font-family: inherit; font-weight: 700; font-size: 12.5px; cursor: pointer; }
.btn-nav { background: #334155; color: #fff; }
.btn-nav:hover { background: #475569; }
.btn-print { background: #ef4444; color: #fff; }
.btn-print:hover { background: #dc2626; }
select.date-sel { padding: 7px 12px; border-radius: 999px; border: 2px solid #10b981; font-family: inherit; font-weight: 700; font-size: 13px; color: #0f172a; background: #fff; min-width: 280px; }
.sheet { max-width: 1120px; margin: 14px auto; background: #fff; padding: 18px 22px; border-radius: 8px; box-shadow: 0 6px 24px rgba(0,0,0,0.1); }
.doc-head { text-align: center; border-bottom: 2px solid #222; padding-bottom: 8px; margin-bottom: 10px; }
.doc-title { font-size: 16px; font-weight: 700; }
.doc-comp { font-size: 13px; font-weight: 700; margin-top: 1px; }
.date-banner { display: inline-block; margin: 6px 0 4px; padding: 4px 20px; background: #ecfdf5; border: 2px solid #059669; border-radius: 999px; font-size: 15px; font-weight: 700; color: #065f46; }
.doc-meta { font-size: 11px; color: #333; }
.doc-sum { font-size: 10.5px; color: #555; margin-top: 2px; }
.tbl { width: 100%; border-collapse: collapse; font-size: 10.5px; }
.tbl th, .tbl td { border: 1px solid #333; padding: 3px 5px; vertical-align: middle; }
.tbl-sm { font-size: 10px; }
.tbl-sm th, .tbl-sm td { padding: 2.5px 4px; }
.yard-block { margin-top: 12px; }
.yard-header { background: #f1f5f9; border: 1px solid #333; border-left: 5px solid #059669; padding: 4px 10px; margin-bottom: 6px; font-weight: 700; font-size: 11.5px; display: flex; justify-content: space-between; align-items: center; page-break-after: avoid; }
.two-col { display: flex; gap: 10px; align-items: flex-start; }
.col-left { width: 55%; }
.col-right { width: 45%; }
.sub-head { font-weight: 700; margin-bottom: 3px; font-size: 10.8px; }
.sign-row { display: flex; justify-content: space-between; margin-top: 20px; padding: 0 40px; text-align: center; page-break-inside: avoid; }
tr { page-break-inside: avoid; }
thead { display: table-header-group; }
@media (max-width: 820px) { .two-col { flex-direction: column; } .col-left, .col-right { width: 100%; } .sheet { margin: 8px; padding: 12px; } }
@media print { .no-print { display: none !important; } body { background: #fff; } .sheet { max-width: 100%; margin: 0; padding: 0; box-shadow: none; border-radius: 0; } .two-col { flex-direction: row !important; } .col-left { width: 55% !important; } .col-right { width: 45% !important; } }
</style></head><body>
<div class="topbar no-print">
    <div style="font-weight:700;font-size:14px;color:#34d399;">VKT Manpower Offline (${diffDays} วัน)</div>
    <div class="nav-grp">
        <button class="btn btn-nav" onclick="stepDate(-1)">◀ วันก่อนหน้า</button>
        <select id="dateSel" class="date-sel" onchange="renderDay(this.value)">${optHtml}</select>
        <button class="btn btn-nav" onclick="stepDate(1)">วันถัดไป ▶</button>
    </div>
    <button class="btn btn-print" onclick="window.print()">🖨️ พิมพ์ / บันทึก PDF หน้านี้</button>
</div>
<div class="sheet" id="reportRoot"></div>
<script>
const PAGES = ${safeJson};
const KEYS = Object.keys(PAGES);
function renderDay(d) {
    document.getElementById('reportRoot').innerHTML = PAGES[d] || '';
    document.getElementById('dateSel').value = d;
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
function stepDate(delta) {
    const sel = document.getElementById('dateSel');
    const idx = KEYS.indexOf(sel.value) + delta;
    if (idx >= 0 && idx < KEYS.length) renderDay(KEYS[idx]);
}
renderDay(KEYS[0]);
<\/script></body></html>`;

    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff', htmlDoc], { type: 'text/html;charset=utf-8;' }));
    a.download = startStr === endStr ? `VKT_Manpower_${startStr}.html` : `VKT_Manpower_${startStr}_to_${endStr}.html`;
    a.click();
};

window.getOshInjuryByDoc = function(docNo, record) {
    if (record && record.detail && record.detail.includes('[OSH:')) {
        const m = record.detail.match(/\[OSH:(YES|NO)\|([^|]*)\|([^|]*)\|([^|]*)\|([^\]]*)\]/);
        if (m) return { hasInjury: m[1], severity: m[2] || '-', lostDays: parseInt(m[3] || '0', 10) || 0, bodyPart: m[4] || '-', dept: m[5] || 'ฝ่ายขนส่ง' };
    }
    return { hasInjury: 'NO', severity: '-', lostDays: 0, bodyPart: '-', dept: 'ฝ่ายขนส่ง' };
};

window.stripOshTag = text => String(text || '').replace(/\s*\[OSH:[^\]]*\]/g, '').trim();

window.parseAnyYearCE = function(dateStr) {
    if (!dateStr) return null;
    const s = String(dateStr).trim();
    if (!s || s === '-') return null;
    const d = new Date(s);
    if (!isNaN(d.getTime())) { const y = d.getFullYear(); return y > 2400 ? y - 543 : y; }
    for (const p of s.split(/[\/\-\s]/)) {
        const num = parseInt(p, 10);
        if (num > 2400) return num - 543;
        if (num >= 1980 && num <= 2100) return num;
    }
    return null;
};

window.extractAccidentYear = item => {
    const y = window.parseAnyYearCE(item?.accDate);
    return y ? String(y) : 'ไม่ระบุ';
};

window.toggleAccInjuryFields = function() {
    const show = document.getElementById('m_accHasInjury')?.value === 'YES';
    ['divAccSeverity', 'divAccLostDays', 'divAccBodyPart', 'divAccDept'].forEach(id => {
        const el = document.getElementById(id); if (el) el.style.display = show ? 'block' : 'none';
    });
};

window.filterAccidentTable = function() {
    const sel = document.getElementById('accYearFilter');
    const years = [...new Set([String(new Date().getFullYear()), ...window.allAccidentData.map(window.extractAccidentYear).filter(y => y !== 'ไม่ระบุ')])].sort((a, b) => b - a);
    if (sel && !sel.dataset.init) { sel.innerHTML = '<option value="ALL">ทุกปีรวมกัน</option>' + years.map(y => `<option value="${y}">ปี ${y}</option>`).join(''); sel.dataset.init = '1'; }
    const yr = sel?.value || 'ALL', injF = document.getElementById('accInjuryFilter')?.value || 'ALL', q = (document.getElementById('searchAccidentInput')?.value || '').toLowerCase();
    const yearData = yr === 'ALL' ? window.allAccidentData : window.allAccidentData.filter(a => window.extractAccidentYear(a) === yr);
    document.getElementById('accTotalCount').innerText = yearData.length;
    document.getElementById('accInjuryCount').innerText = yearData.filter(a => window.getOshInjuryByDoc(a.docNo, a).hasInjury === 'YES').length;
    document.getElementById('accTopModalYearText').innerText = yr === 'ALL' ? 'ทุกปี' : `ปี ${yr}`;

    const causeCnt = {}, empCnt = {};
    yearData.forEach(a => { const c = window.resolveAccidentCause(a); causeCnt[c] = (causeCnt[c] || 0) + 1; empCnt[a.empName || '-'] = (empCnt[a.empName || '-'] || 0) + 1; });
    document.getElementById('accTopCausesList').innerHTML =
        '<h6 class="text-info small fw-bold">สาเหตุหลัก</h6>' + Object.entries(causeCnt).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v], i) => `<div class="admin-modal-card static"><div>${i + 1}. ${k}</div><span class="admin-modal-badge admin-modal-badge-warning">${v} ครั้ง</span></div>`).join('') +
        '<h6 class="text-warning small fw-bold mt-3">รายชื่อพนักงาน</h6>' + Object.entries(empCnt).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v], i) => `<div class="admin-modal-card static"><div>${i + 1}. ${k}</div><span class="admin-modal-badge admin-modal-badge-warning">${v} ครั้ง</span></div>`).join('');

    const list = yearData.filter(a => {
        const meta = window.getOshInjuryByDoc(a.docNo, a);
        if (injF === 'INJURY' && meta.hasInjury !== 'YES') return false;
        if (injF === 'PROPERTY' && meta.hasInjury === 'YES') return false;
        return !q || [a.docNo, a.empName, a.empId, a.location, a.truckPlate, window.resolveAccidentCause(a)].join(' ').toLowerCase().includes(q);
    });

    document.getElementById('adminAccidentTableBody').innerHTML = list.map(r => {
        const statCls = r.status === 'ปิดงานเรียบร้อย' ? 'bg-success text-white' : 'bg-warning text-dark';
        const pdfBtn = `<button onclick="event.stopPropagation(); window.printAccidentOnFly('${r.docNo}')" class="btn btn-sm btn-outline-danger py-0 px-2 me-1" title="เปิดเอกสารรายงานอุบัติเหตุ"><i class="bi bi-file-earmark-pdf-fill me-1"></i>เอกสาร</button>`;
        const photos = (r.photoUrl && r.photoUrl !== '-') ? r.photoUrl.split(',').map(u => `<button onclick="event.stopPropagation(); window.openPreview('${u.trim()}')" class="btn btn-sm btn-outline-info py-0 px-2 me-1" title="ดูรูปภาพ"><i class="bi bi-image"></i></button>`).join('') : '';
        return `<tr style="cursor:pointer;" onclick="window.openAccidentDetailByDocNo('${r.docNo}')">
            <td class="ps-4"><span class="text-warning font-monospace">${r.docNo}</span><br><span class="badge ${statCls} rounded-pill">${r.status}</span></td>
            <td><b>${r.empName}</b><br><small class="text-muted">${r.empId}</small></td>
            <td>${r.accDate}<br><small class="text-muted">${r.accTime}</small></td>
            <td><div class="text-truncate" style="max-width:150px;">${r.location}</div></td>
            <td>${r.vehType}<br><small class="text-muted">${r.truckPlate}</small></td>
            <td><span class="text-danger">${window.resolveAccidentCause(r)}</span><br><small class="text-muted">${window.resolveAccidentCausedBy(r)}</small></td>
            <td class="text-center pe-4 text-nowrap">${pdfBtn}${photos}</td>
        </tr>`;
    }).join('') || '<tr><td colspan="7" class="text-center py-4 text-muted">ไม่พบข้อมูล</td></tr>';
};

window.openAccidentDetailByDocNo = function(docNo) {
    const d = window.allAccidentData.find(a => a.docNo === docNo);
    if (!d) return;
    document.getElementById('m_accDocNo').innerText = d.docNo; document.getElementById('m_accDocNoHidden').value = d.docNo;
    document.getElementById('m_accEmpName').innerText = `${d.empName} (${d.empId})`; document.getElementById('m_accDateTime').innerText = `${d.accDate} ${d.accTime}`;
    document.getElementById('m_accVehicle').innerText = `${d.vehType} ${d.truckPlate}`; document.getElementById('m_accCause').innerText = window.resolveAccidentCause(d);
    document.getElementById('m_accLocation').value = d.location; document.getElementById('m_accDamage').value = d.damage;
    document.getElementById('m_accDetail').value = window.stripOshTag(d.detail);
    document.getElementById('m_accStatus').value = d.status === 'Pending' ? 'รอดำเนินการ' : d.status;
    document.getElementById('m_accFix').value = d.fixText || ''; document.getElementById('m_accPrevent').value = d.preventText || '';
    const m = window.getOshInjuryByDoc(d.docNo, d);
    document.getElementById('m_accHasInjury').value = m.hasInjury; document.getElementById('m_accSeverity').value = m.severity;
    document.getElementById('m_accLostDays').value = m.lostDays; document.getElementById('m_accBodyPart').value = m.bodyPart === '-' ? '' : m.bodyPart;
    document.getElementById('m_accDept').value = m.dept;
    window.toggleAccInjuryFields(); window.showModalSafe('accidentDetailModal');
};

window.saveAccidentResolution = async function() {
    const docNo = document.getElementById('m_accDocNoHidden').value;
    const hasInjury = document.getElementById('m_accHasInjury').value;
    const cleanDetail = window.stripOshTag(document.getElementById('m_accDetail').value);
    const detail = hasInjury === 'YES' ? `${cleanDetail} [OSH:YES|${document.getElementById('m_accSeverity').value}|${document.getElementById('m_accLostDays').value || 0}|${document.getElementById('m_accBodyPart').value || '-'}|${document.getElementById('m_accDept').value || 'ฝ่ายขนส่ง'}]` : cleanDetail;
    const res = await window.callAPI({
        action: 'updateAccidentResolution',
        payload: { docNo, status: document.getElementById('m_accStatus').value, fixText: document.getElementById('m_accFix').value, preventText: document.getElementById('m_accPrevent').value, location: document.getElementById('m_accLocation').value, damage: document.getElementById('m_accDamage').value, detail }
    });
    if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); bootstrap.Modal.getInstance(document.getElementById('accidentDetailModal'))?.hide(); window.loadAdminData(); }
};

window.deleteAccident = function() {
    const docNo = document.getElementById('m_accDocNoHidden').value;
    Swal.fire({ title: `ลบ ${docNo}?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'deleteAccidentRecord', docNo });
        if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); bootstrap.Modal.getInstance(document.getElementById('accidentDetailModal'))?.hide(); window.loadAdminData(); }
    });
};

window.isSystemDummyAccount = function(emp) {
    if (!emp) return true;
    const n = String(emp.name || '').trim().toLowerCase();
    return !n || n === '-' || n === 'register' || n === 'admin' || n === 'test';
};

window.classifyEmpForSafety = function(emp) {
    const pos = String(emp.position || '').trim();
    const posLower = pos.toLowerCase();
    const isJoint = pos.includes('รถร่วม') || String(emp.employmentType || '').includes('รถร่วม');
    let dept = 'ฝ่ายขนส่ง';
    if (isJoint) dept = 'รถร่วมบริการ';
    else {
        const officeKw = ['สำนักงาน', 'ออฟฟิศ', 'office', 'บัญชี', 'การเงิน', 'ธุรการ', 'บุคคล', 'hr', 'admin', 'ผู้จัดการ', 'บริหาร', 'จัดซื้อ', 'ประสานงาน', 'เสมียน', 'แม่บ้าน', 'ความปลอดภัย', 'จป', 'it', 'ไอที', 'เจ้าหน้าที่'];
        const driverKw = ['ขับรถ', 'พนักงานขับ', 'พขร', 'ติดรถ', 'ท้ายรถ', 'ช่าง', 'ลาน', 'จัดส่ง', 'รถบรรทุก', 'หัวลาก', 'เทรลเลอร์', '6 ล้อ', '10 ล้อ', '12 ล้อ', '4 ล้อ', 'เด็กรถ', 'โฟล์คลิฟท์', 'โฟร์คลิฟ'];
        if (officeKw.some(k => posLower.includes(k)) && !driverKw.some(k => posLower.includes(k))) dept = 'ฝ่ายสำนักงาน';
    }
    const gRaw = String(emp.gender || '').trim(), nameRaw = String(emp.name || '').trim();
    const gender = (gRaw === 'หญิง' || nameRaw.startsWith('นาง') || nameRaw.startsWith('น.ส.')) ? 'หญิง' : 'ชาย';
    const idDigits = String(emp.idCardNum || '').replace(/\D/g, '');
    const textCheck = (pos + ' ' + nameRaw).toLowerCase();
    let nationality = 'ไทย';
    if (['ต่างด้าว', 'พม่า', 'เมียนมา', 'กัมพูชา', 'ลาว'].some(k => textCheck.includes(k)) ||
        (idDigits.length === 13 && ['0', '6', '7'].includes(idDigits[0])) ||
        (!idDigits && emp.docs?.PASSPORT?.url)) nationality = 'ต่างด้าว';
    return { isJoint, dept, gender, nationality };
};

window.openSafetyDoc2Modal = function() {
    const sel = document.getElementById('doc2YearFilter');
    if (sel) {
        const curY = new Date().getFullYear();
        const ys = new Set([curY, curY - 1, curY - 2]);
        window.allEmpData.forEach(e => {
            if (window.isSystemDummyAccount(e)) return;
            const sy = window.parseAnyYearCE(e.startDate), ry = window.parseAnyYearCE(e.resignDate);
            if (sy && sy >= 2000 && sy <= curY + 1) ys.add(sy);
            if (ry && ry >= 2000 && ry <= curY + 1) ys.add(ry);
        });
        const prev = sel.value || 'all';
        sel.innerHTML = '<option value="all">ทุกปี (ทั้งหมด)</option>' + Array.from(ys).sort((a, b) => b - a).map(y => `<option value="${y}">พ.ศ. ${y + 543} (${y})</option>`).join('');
        sel.value = prev;
    }
    window.renderSafetyDoc2();
    window.showModalSafe('safetyDoc2Modal');
};

window.renderSafetyDoc2 = function() {
    const container = document.getElementById('safetyDoc2PrintArea');
    if (!container) return;
    const comp = document.getElementById('doc2CompanyName')?.value.trim() || 'ห้างหุ้นส่วนจำกัด วีเคที ทรานสปอร์ต';
    const stF = document.getElementById('doc2StatusFilter')?.value || 'Active';
    const yrF = document.getElementById('doc2YearFilter')?.value || 'all';
    const yardF = document.getElementById('doc2YardFilter')?.value || 'ALL';
    const targetY = yrF !== 'all' ? parseInt(yrF, 10) : null;
    const includeJoint = (document.getElementById('doc2ScopeFilter')?.value || 'company') === 'all';

    const filtered = window.allEmpData.filter(e => {
        if (window.isSystemDummyAccount(e)) return false;
        if (yardF !== 'ALL' && window.resolveYardZone(e) !== yardF) return false;
        if (!targetY) return stF === 'Active' ? e.status === 'Active' : true;
        const sy = window.parseAnyYearCE(e.startDate), ry = window.parseAnyYearCE(e.resignDate);
        if (sy && sy > targetY) return false;
        if (stF === 'Active') return e.status === 'Active' || (e.status === 'Resigned' && ry && ry > targetY);
        return !(e.status === 'Resigned' && ry && ry < targetY);
    }).sort((a, b) => String(a.id || '').localeCompare(String(b.id || ''), 'th', { numeric: true }));

    const newRow = () => ({ tm: 0, tf: 0, fm: 0, ff: 0, m: 0, f: 0, t: 0 });
    const addRow = (r, info) => {
        if (info.nationality === 'ไทย') info.gender === 'หญิง' ? r.tf++ : r.tm++;
        else info.gender === 'หญิง' ? r.ff++ : r.fm++;
        info.gender === 'หญิง' ? r.f++ : r.m++;
        r.t++;
    };
    const sTruck = newRow(), sOffice = newRow(), sComp = newRow(), sJoint = newRow(), sGrand = newRow();
    const compEmps = [], jointEmps = [];
    filtered.forEach(emp => {
        const info = window.classifyEmpForSafety(emp);
        const yardName = window.resolveYardZone(emp);
        if (info.isJoint) { jointEmps.push({ emp, info, yardName }); addRow(sJoint, info); }
        else { compEmps.push({ emp, info, yardName }); addRow(info.dept === 'ฝ่ายสำนักงาน' ? sOffice : sTruck, info); addRow(sComp, info); }
        addRow(sGrand, info);
    });

    const sumTr = (lbl, r, bg = '', bold = false) => `<tr style="${bg}${bold ? 'font-weight:bold;' : ''}">
        <td style="border:1px solid #333;padding:4px 8px;text-align:left;">${lbl}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${r.tm}</td><td style="border:1px solid #333;padding:4px;text-align:center;">${r.tf}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${r.fm}</td><td style="border:1px solid #333;padding:4px;text-align:center;">${r.ff}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${r.m}</td><td style="border:1px solid #333;padding:4px;text-align:center;">${r.f}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;font-weight:bold;">${r.t}</td></tr>`;

    const empRows = arr => arr.length ? arr.map(({ emp: e, info: inf, yardName }, i) => `<tr>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${i + 1}</td>
        <td class="xl-text" style="border:1px solid #333;padding:4px;text-align:center;">${e.id}</td>
        <td style="border:1px solid #333;padding:4px 6px;">${e.name}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${inf.gender}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${inf.nationality}</td>
        <td style="border:1px solid #333;padding:4px 6px;">${e.position || '-'}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${yardName}</td>
        <td class="xl-text" style="border:1px solid #333;padding:4px;text-align:center;">${window.formatDate(e.startDate)}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${e.status === 'Resigned' ? `ลาออก (${window.formatDate(e.resignDate)})` : (e.status === 'Suspended' ? 'พักงาน' : 'ทำงานปกติ')}</td>
    </tr>`).join('') : '<tr><td colspan="9" style="border:1px solid #333;padding:10px;text-align:center;color:#666;">- ไม่มีรายชื่อ -</td></tr>';

    const todayTh = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    const yardTitle = yardF === 'ALL' ? 'ทุกลาน' : `ประจำลาน: ${yardF}`;
    container.innerHTML = `<div style="font-family:Sarabun,sans-serif;color:#000;font-size:11.5px;">
        <div style="text-align:center;margin-bottom:10px;">
            <div style="font-size:16px;font-weight:bold;">ทะเบียนลูกจ้าง และยอดสรุปจำนวนลูกจ้าง (เอกสารตรวจความปลอดภัยฯ ข้อ 2)</div>
            <div style="font-size:13.5px;font-weight:bold;">สถานประกอบกิจการ: ${comp}</div>
            <div style="font-size:11px;color:#444;">ข้อมูล ณ วันที่ ${todayTh} | ${yardTitle} | ${targetY ? 'พ.ศ. ' + (targetY + 543) : 'ทุกปี'}</div>
        </div>
        <div style="font-weight:bold;margin-bottom:5px;">ส่วนที่ 1 : ตารางสรุปจำนวนลูกจ้าง</div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
            <thead><tr style="background:#e9ecef;"><th rowspan="2" style="border:1px solid #333;padding:5px;">ประเภท / ฝ่าย</th><th colspan="2" style="border:1px solid #333;padding:4px;">ไทย (คน)</th><th colspan="2" style="border:1px solid #333;padding:4px;">ต่างด้าว (คน)</th><th colspan="2" style="border:1px solid #333;padding:4px;">รวมแยกเพศ</th><th rowspan="2" style="border:1px solid #333;padding:5px;">รวมทั้งสิ้น</th></tr>
            <tr style="background:#f8f9fa;"><th style="border:1px solid #333;padding:4px;">ชาย</th><th style="border:1px solid #333;padding:4px;">หญิง</th><th style="border:1px solid #333;padding:4px;">ชาย</th><th style="border:1px solid #333;padding:4px;">หญิง</th><th style="border:1px solid #333;padding:4px;">ชาย</th><th style="border:1px solid #333;padding:4px;">หญิง</th></tr></thead>
            <tbody>
                ${sumTr('1. ฝ่ายขนส่ง (พนักงานขับรถ / ประจำรถ)', sTruck)}
                ${sumTr('2. ฝ่ายสำนักงาน (Office)', sOffice)}
                ${sumTr('รวมลูกจ้างประจำ หจก. (1 + 2)', sComp, 'background:#d1e7dd;', true)}
                ${includeJoint ? sumTr('3. พนักงานรถร่วมบริการ', sJoint, 'background:#fff3cd;') + sumTr('รวมผู้ปฏิบัติงานทั้งหมด', sGrand, 'background:#cfe2ff;', true) : ''}
            </tbody>
        </table>
        <div style="font-weight:bold;margin-bottom:5px;">ส่วนที่ 2 : ทะเบียนรายชื่อลูกจ้าง หจก. (${compEmps.length} คน)</div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:11px;">
            <thead><tr style="background:#e9ecef;"><th style="border:1px solid #333;padding:5px;">ลำดับ</th><th style="border:1px solid #333;padding:5px;">รหัส</th><th style="border:1px solid #333;padding:5px;">ชื่อ-นามสกุล</th><th style="border:1px solid #333;padding:5px;">เพศ</th><th style="border:1px solid #333;padding:5px;">สัญชาติ</th><th style="border:1px solid #333;padding:5px;">ตำแหน่ง</th><th style="border:1px solid #333;padding:5px;">ลานประจำ</th><th style="border:1px solid #333;padding:5px;">วันเริ่มงาน</th><th style="border:1px solid #333;padding:5px;">สถานะ</th></tr></thead>
            <tbody>${empRows(compEmps)}</tbody>
        </table>
        ${includeJoint ? `<div style="font-weight:bold;margin-bottom:5px;">ส่วนที่ 2.2 : ทะเบียนพนักงานรถร่วมบริการ (${jointEmps.length} คน)</div><table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:11px;"><thead><tr style="background:#fff3cd;"><th style="border:1px solid #333;padding:5px;">ลำดับ</th><th style="border:1px solid #333;padding:5px;">รหัส</th><th style="border:1px solid #333;padding:5px;">ชื่อ-นามสกุล</th><th style="border:1px solid #333;padding:5px;">เพศ</th><th style="border:1px solid #333;padding:5px;">สัญชาติ</th><th style="border:1px solid #333;padding:5px;">ตำแหน่ง</th><th style="border:1px solid #333;padding:5px;">ลานประจำ</th><th style="border:1px solid #333;padding:5px;">วันเริ่ม</th><th style="border:1px solid #333;padding:5px;">สถานะ</th></tr></thead><tbody>${empRows(jointEmps)}</tbody></table>` : ''}
        <div style="display:flex;justify-content:space-between;margin-top:24px;padding:0 30px;">
            <div style="text-align:center;">ลงชื่อ .................................................. ผู้จัดทำข้อมูล<br>( .................................................. )<br>วันที่ ........ / ........ / ............</div>
            <div style="text-align:center;">ลงชื่อ .................................................. นายจ้าง / ผู้มีอำนาจ<br>( .................................................. )<br>วันที่ ........ / ........ / ............</div>
        </div>
    </div>`;
};

window.classifyAccidentInjuryLevel = function(acc) {
    const osh = window.getOshInjuryByDoc(acc.docNo, acc);
    if (osh.hasInjury === 'YES') {
        if (osh.severity.includes('เสียชีวิต')) return 'death';
        if (osh.severity.includes('สูญเสีย') || osh.severity.includes('ทุพพลภาพ')) return 'disability';
        if (osh.severity.includes('เกิน 3 วัน')) return 'over3';
        if (osh.severity.includes('ไม่เกิน 3 วัน')) return 'upto3';
        return 'noLostTime';
    }
    const clean = `${acc.damage || ''} ${acc.detail || ''} ${acc.fixText || ''}`.toLowerCase()
        .replace(/ไม่มีผู้บาดเจ็บ|ไม่มีคนเจ็บ|ไม่บาดเจ็บ|ไม่มีผู้เสียชีวิต|ล้อถลอก|สีถลอก|รถถลอก|กันชนถลอก|ตัวถังถลอก|ยางถลอก/g, '');
    if (clean.includes('เสียชีวิต') || clean.includes('คนตาย')) return 'death';
    if (clean.includes('พิการ') || clean.includes('ทุพพลภาพ')) return 'disability';
    if (clean.includes('หยุดงานเกิน 3 วัน') || clean.includes('นอนโรงพยาบาล') || clean.includes('แอดมิท')) return 'over3';
    if (clean.includes('หยุดงาน') || clean.includes('ลาป่วย')) return 'upto3';
    if (clean.includes('บาดเจ็บ') || clean.includes('ปฐมพยาบาล') || clean.includes('ทำแผล') || clean.includes('ฟกช้ำ')) return 'noLostTime';
    return 'propertyOnly';
};

window.openSafetyDoc6Modal = function() {
    const sel = document.getElementById('doc6YearFilter');
    if (sel) {
        const curY = new Date().getFullYear();
        const ys = new Set([curY, curY - 1, curY - 2]);
        window.allAccidentData.forEach(a => { const y = window.parseAnyYearCE(a.accDate); if (y) ys.add(y); });
        const prev = sel.value;
        sel.innerHTML = '<option value="all">ทุกปี (ทั้งหมด)</option>' + Array.from(ys).sort((a, b) => b - a).map(y => `<option value="${y}">พ.ศ. ${y + 543} (${y})</option>`).join('');
        sel.value = prev || String(curY);
    }
    window.renderSafetyDoc6();
    window.showModalSafe('safetyDoc6Modal');
};

window.renderSafetyDoc6 = function() {
    const container = document.getElementById('safetyDoc6PrintArea');
    if (!container) return;
    const comp = document.getElementById('doc6CompanyName')?.value.trim() || 'ห้างหุ้นส่วนจำกัด วีเคที ทรานสปอร์ต';
    const yrVal = document.getElementById('doc6YearFilter')?.value || String(new Date().getFullYear());
    const isAll = yrVal === 'all', selY = isAll ? null : parseInt(yrVal, 10);
    const excludeJoint = (document.getElementById('doc6ScopeFilter')?.value || 'company') === 'company';

    const empMap = {};
    window.allEmpData.forEach(e => { empMap[String(e.id).trim()] = e; });
    const activeCnt = window.allEmpData.filter(e => !window.isSystemDummyAccount(e) && e.status === 'Active' && !(excludeJoint && window.classifyEmpForSafety(e).isJoint)).length;

    const matched = window.allAccidentData.filter(a => {
        if (!isAll && window.parseAnyYearCE(a.accDate) !== selY) return false;
        const emp = empMap[String(a.empId || '').trim()];
        if (excludeJoint && emp && window.classifyEmpForSafety(emp).isJoint) return false;
        return true;
    });

    const counts = { death: 0, disability: 0, over3: 0, upto3: 0, noLostTime: 0, propertyOnly: 0 };
    const compAcc = [], jointAcc = [];
    matched.forEach(acc => {
        const emp = empMap[String(acc.empId || '').trim()];
        const isJ = emp ? window.classifyEmpForSafety(emp).isJoint : false;
        const lvl = window.classifyAccidentInjuryLevel(acc);
        counts[lvl]++;
        (isJ ? jointAcc : compAcc).push({ acc, lvl });
    });

    const totInj = counts.death + counts.disability + counts.over3 + counts.upto3 + counts.noLostTime;
    const lvlMap = { death: 'เสียชีวิต', disability: 'ทุพพลภาพ', over3: 'หยุดงาน > 3 วัน', upto3: 'หยุดงาน ≤ 3 วัน', noLostTime: 'บาดเจ็บเล็กน้อย', propertyOnly: 'ทรัพย์สินเสียหาย (เจ็บ 0)' };
    const accRows = arr => arr.length ? arr.map(({ acc: a, lvl }, i) => `<tr>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${i + 1}</td>
        <td class="xl-text" style="border:1px solid #333;padding:4px;text-align:center;">${a.docNo}</td>
        <td class="xl-text" style="border:1px solid #333;padding:4px;text-align:center;">${a.accDate} ${a.accTime || ''}</td>
        <td style="border:1px solid #333;padding:4px 6px;">${a.empName}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${a.vehType} (${a.truckPlate})</td>
        <td style="border:1px solid #333;padding:4px 6px;">${a.location}</td>
        <td style="border:1px solid #333;padding:4px 6px;">${window.resolveAccidentCause(a)}</td>
        <td style="border:1px solid #333;padding:4px;text-align:center;">${lvlMap[lvl]}</td>
    </tr>`).join('') : '<tr><td colspan="8" style="border:1px solid #333;padding:10px;text-align:center;color:#666;">- ไม่มีประวัติอุบัติเหตุ -</td></tr>';

    const todayTh = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    const periodTitle = isAll ? 'ทุกปี (สะสมทั้งหมด)' : `ประจำปี พ.ศ. ${selY + 543}`;
    container.innerHTML = `<div style="font-family:Sarabun,sans-serif;color:#000;font-size:11.5px;">
        <div style="text-align:center;margin-bottom:10px;">
            <div style="font-size:16px;font-weight:bold;">แบบสรุปสถิติการประสบอันตรายจากการทำงาน ${periodTitle} (เอกสารข้อ 6)</div>
            <div style="font-size:13.5px;font-weight:bold;">สถานประกอบกิจการ: ${comp}</div>
            <div style="font-size:11px;color:#444;">ข้อมูล ณ วันที่ ${todayTh} | จำนวนผู้ปฏิบัติงานปัจจุบัน: ${activeCnt} คน</div>
        </div>
        <div style="font-weight:bold;margin-bottom:5px;">ส่วนที่ 1 : ตารางสรุปสถิติการประสบอันตรายจากการทำงาน</div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
            <thead><tr style="background:#e9ecef;"><th style="border:1px solid #333;padding:5px;width:45px;">ลำดับ</th><th style="border:1px solid #333;padding:5px;text-align:left;">ระดับความรุนแรง</th><th style="border:1px solid #333;padding:5px;width:120px;">จำนวน (ราย)</th><th style="border:1px solid #333;padding:5px;width:160px;">หมายเหตุ</th></tr></thead>
            <tbody>
                <tr><td style="border:1px solid #333;padding:4px;text-align:center;">1</td><td style="border:1px solid #333;padding:4px 8px;">กรณีเสียชีวิตเนื่องจากการทำงาน</td><td style="border:1px solid #333;padding:4px;text-align:center;font-weight:bold;">${counts.death}</td><td style="border:1px solid #333;padding:4px;text-align:center;">${counts.death ? '-' : 'ไม่มีผู้ประสบเหตุ'}</td></tr>
                <tr><td style="border:1px solid #333;padding:4px;text-align:center;">2</td><td style="border:1px solid #333;padding:4px 8px;">กรณีทุพพลภาพ หรือสูญเสียอวัยวะบางส่วน</td><td style="border:1px solid #333;padding:4px;text-align:center;font-weight:bold;">${counts.disability}</td><td style="border:1px solid #333;padding:4px;text-align:center;">${counts.disability ? '-' : 'ไม่มีผู้ประสบเหตุ'}</td></tr>
                <tr><td style="border:1px solid #333;padding:4px;text-align:center;">3</td><td style="border:1px solid #333;padding:4px 8px;">กรณีหยุดงานเกิน 3 วันทำงานติดต่อกัน</td><td style="border:1px solid #333;padding:4px;text-align:center;font-weight:bold;">${counts.over3}</td><td style="border:1px solid #333;padding:4px;text-align:center;">${counts.over3 ? '-' : 'ไม่มีผู้ประสบเหตุ'}</td></tr>
                <tr><td style="border:1px solid #333;padding:4px;text-align:center;">4</td><td style="border:1px solid #333;padding:4px 8px;">กรณีหยุดงานไม่เกิน 3 วันทำงาน</td><td style="border:1px solid #333;padding:4px;text-align:center;font-weight:bold;">${counts.upto3}</td><td style="border:1px solid #333;padding:4px;text-align:center;">${counts.upto3 ? '-' : 'ไม่มีผู้ประสบเหตุ'}</td></tr>
                <tr><td style="border:1px solid #333;padding:4px;text-align:center;">5</td><td style="border:1px solid #333;padding:4px 8px;">กรณีบาดเจ็บเล็กน้อย (ไม่หยุดงาน)</td><td style="border:1px solid #333;padding:4px;text-align:center;font-weight:bold;">${counts.noLostTime}</td><td style="border:1px solid #333;padding:4px;text-align:center;">${counts.noLostTime ? '-' : 'ไม่มีผู้ประสบเหตุ'}</td></tr>
                <tr style="background:#d1e7dd;font-weight:bold;"><td colspan="2" style="border:1px solid #333;padding:5px 8px;text-align:right;">รวมลูกจ้างประสบอันตรายทั้งสิ้น (ข้อ 1 - 5)</td><td style="border:1px solid #333;padding:5px;text-align:center;">${totInj} ราย</td><td style="border:1px solid #333;padding:5px;text-align:center;">${totInj ? 'ตามรายละเอียดแนบ' : 'ปลอดภัย 100%'}</td></tr>
                <tr style="background:#fff3cd;"><td colspan="2" style="border:1px solid #333;padding:4px 8px;text-align:right;">อุบัติเหตุทรัพย์สินเสียหาย (ไม่มีผู้บาดเจ็บ)</td><td style="border:1px solid #333;padding:4px;text-align:center;font-weight:bold;">${counts.propertyOnly} ครั้ง</td><td style="border:1px solid #333;padding:4px;text-align:center;">บันทึกจากระบบ</td></tr>
            </tbody>
        </table>
        <div style="font-weight:bold;margin-bottom:5px;">ส่วนที่ 2.1 : ทะเบียนอุบัติเหตุลูกจ้าง หจก. (${compAcc.length} ครั้ง)</div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:10.5px;">
            <thead><tr style="background:#e9ecef;"><th style="border:1px solid #333;padding:5px;">ลำดับ</th><th style="border:1px solid #333;padding:5px;">เลขที่</th><th style="border:1px solid #333;padding:5px;">วัน-เวลา</th><th style="border:1px solid #333;padding:5px;">ผู้ขับขี่</th><th style="border:1px solid #333;padding:5px;">รถ / ทะเบียน</th><th style="border:1px solid #333;padding:5px;">สถานที่</th><th style="border:1px solid #333;padding:5px;">สาเหตุ</th><th style="border:1px solid #333;padding:5px;">ผลกระทบ</th></tr></thead>
            <tbody>${accRows(compAcc)}</tbody>
        </table>
        ${!excludeJoint ? `<div style="font-weight:bold;margin-bottom:5px;">ส่วนที่ 2.2 : ทะเบียนอุบัติเหตุรถร่วมบริการ (${jointAcc.length} ครั้ง)</div><table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:10.5px;"><thead><tr style="background:#fff3cd;"><th style="border:1px solid #333;padding:5px;">ลำดับ</th><th style="border:1px solid #333;padding:5px;">เลขที่</th><th style="border:1px solid #333;padding:5px;">วัน-เวลา</th><th style="border:1px solid #333;padding:5px;">ผู้ขับขี่</th><th style="border:1px solid #333;padding:5px;">รถ / ทะเบียน</th><th style="border:1px solid #333;padding:5px;">สถานที่</th><th style="border:1px solid #333;padding:5px;">สาเหตุ</th><th style="border:1px solid #333;padding:5px;">ผลกระทบ</th></tr></thead><tbody>${accRows(jointAcc)}</tbody></table>` : ''}
        <div style="display:flex;justify-content:space-between;margin-top:24px;padding:0 30px;">
            <div style="text-align:center;">ลงชื่อ .................................................. จป.บริหาร / ผู้จัดทำ<br>( .................................................. )<br>วันที่ ........ / ........ / ............</div>
            <div style="text-align:center;">ลงชื่อ .................................................. นายจ้าง / ผู้มีอำนาจ<br>( .................................................. )<br>วันที่ ........ / ........ / ............</div>
        </div>
    </div>`;
};

window.printSafetyDoc = function(elementId, docTitle, orientation = 'portrait') {
    const el = document.getElementById(elementId);
    if (!el) return;
    const w = window.open('', '_blank', 'width=1200,height=850');
    if (!w) return;
    const pageOri = orientation === 'landscape' ? 'landscape' : 'portrait';
    w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>${docTitle}</title>
        <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
            @page { size: A4 ${pageOri}; margin: 8mm 10mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { font-family: 'Sarabun', sans-serif; margin: 0; color: #000; background: #fff; }
            tr { page-break-inside: avoid; }
            thead { display: table-header-group; }
        </style>
    </head><body>${el.innerHTML}<script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script></body></html>`);
    w.document.close();
};

window.exportSafetyDocExcel = function(elementId, prefix) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"><style>.xl-text{mso-number-format:"\\@";}td,th{font-family:Sarabun,Tahoma,sans-serif;}</style></head><body>${el.innerHTML}</body></html>`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8;' }));
    a.download = `${prefix}_${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
};

window.filterWarnTable = function() {
    document.getElementById('warnTotalCount').innerText = window.allWarningData.length;
    const cnt = {}; window.allWarningData.forEach(w => { cnt[w.empName] = (cnt[w.empName] || 0) + 1; });
    document.getElementById('warnTopEmployeesList').innerHTML = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 10)
        .map(([n, c], i) => `<div class="admin-modal-card static"><div>${i + 1}. ${n}</div><span class="admin-modal-badge admin-modal-badge-danger">${c} ครั้ง</span></div>`).join('');
    const q = (document.getElementById('searchWarnInput')?.value || '').toLowerCase();
    const list = window.allWarningData.filter(d => (d.docNo + d.empName + d.empId).toLowerCase().includes(q));
    document.getElementById('adminWarnTableBody').innerHTML = list.map(r => {
        let attachBtn = '';
        if (r.pdfUrl && r.pdfUrl.startsWith('http') && !r.pdfUrl.includes('drive.google.com')) {
            attachBtn = `<button onclick="event.stopPropagation(); window.openPreview('${r.pdfUrl}')" class="btn btn-sm btn-outline-info py-0 px-2" title="ดูรูปหลักฐานแนบ"><i class="bi bi-image me-1"></i>รูปแนบ</button>`;
        }
        return `
        <tr style="cursor:pointer;" onclick="window.openWarningDetailByDocNo('${r.docNo}')">
            <td class="ps-4 text-danger font-monospace fw-bold">${r.docNo}</td>
            <td><b>${r.empName}</b><br><small class="text-muted">${r.empId}</small></td>
            <td>${r.issueDate || '-'}</td><td>${r.incidentDate || '-'}</td>
            <td><div class="text-truncate" style="max-width:200px;">${r.offense1}</div></td>
            <td class="text-center pe-4 text-nowrap">
                <button onclick="event.stopPropagation(); window.printWarningOnFly('${r.docNo}')" class="btn btn-sm btn-outline-danger py-0 px-2 me-1" title="เปิดหนังสือเตือน"><i class="bi bi-file-earmark-pdf-fill me-1"></i>เอกสาร</button>
                ${attachBtn}
            </td>
        </tr>`;
    }).join('') || '<tr><td colspan="6" class="text-center py-4 text-muted">ยังไม่มีข้อมูลใบเตือน</td></tr>';
};

window.openCreateWarningModal = function() {
    document.getElementById('warningForm').reset();
    document.getElementById('warnIssueDate').valueAsDate = new Date();
    document.getElementById('warnIncidentDate').valueAsDate = new Date();
    window.showModalSafe('warningCreateModal');
};

window.submitWarningForm = async function(e) {
    e.preventDefault();
    const val = document.getElementById('warnEmpInput').value;
    if (!val.includes(':')) return Swal.fire('แจ้งเตือน', 'กรุณาเลือกพนักงานจากรายการ', 'warning');
    const [empId, rest] = val.split(':');
    const empName = (rest || '').split('(')[0].trim();
    Swal.fire({ title: 'กำลังบันทึก...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const res = await window.callAPI({
        action: 'submitWarningReport',
        form: {
            empId: empId.trim(), empName, issueDate: document.getElementById('warnIssueDate').value,
            incidentDate: document.getElementById('warnIncidentDate').value, attachments: document.getElementById('warnAttachments').value,
            offense1: document.getElementById('warnOffense1').value, offense2: document.getElementById('warnOffense2').value,
            notes: document.getElementById('warnNotes').value, issuedBy: document.getElementById('warnIssuedBy').value,
            photoFile1: document.getElementById('warnPhoto1')?.files[0] || null, photoFile2: document.getElementById('warnPhoto2')?.files[0] || null
        }
    });
    if (res.success) { Swal.fire('สำเร็จ', `${res.message} (${res.docNo})`, 'success'); bootstrap.Modal.getInstance(document.getElementById('warningCreateModal'))?.hide(); window.loadAdminData(); }
    else Swal.fire('ผิดพลาด', res.message, 'error');
};

window.openWarningDetailByDocNo = function(docNo) {
    const d = window.allWarningData.find(w => w.docNo === docNo);
    if (!d) return;
    document.getElementById('e_warnDocNo').innerText = d.docNo; document.getElementById('e_warnDocNoHidden').value = d.docNo;
    document.getElementById('e_warnEmpName').innerText = `${d.empName} (${d.empId})`;
    document.getElementById('e_warnIssueDate').value = window.safeDate(d.issueDate); document.getElementById('e_warnIncidentDate').value = window.safeDate(d.incidentDate);
    document.getElementById('e_warnAttachments').value = d.attachments || ''; document.getElementById('e_warnOffense1').value = d.offense1 || '';
    document.getElementById('e_warnOffense2').value = d.offense2 || ''; document.getElementById('e_warnNotes').value = d.notes || '';
    document.getElementById('e_warnIssuedBy').value = d.issuedBy || '';
    window.showModalSafe('warningDetailModal');
};

window.saveWarningResolution = async function() {
    const res = await window.callAPI({
        action: 'updateWarningResolution',
        payload: {
            docNo: document.getElementById('e_warnDocNoHidden').value, issueDate: document.getElementById('e_warnIssueDate').value,
            incidentDate: document.getElementById('e_warnIncidentDate').value, attachments: document.getElementById('e_warnAttachments').value,
            offense1: document.getElementById('e_warnOffense1').value, offense2: document.getElementById('e_warnOffense2').value,
            notes: document.getElementById('e_warnNotes').value, issuedBy: document.getElementById('e_warnIssuedBy').value
        }
    });
    if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); bootstrap.Modal.getInstance(document.getElementById('warningDetailModal'))?.hide(); window.loadAdminData(); }
};

window.deleteWarning = function() {
    const docNo = document.getElementById('e_warnDocNoHidden').value;
    Swal.fire({ title: `ลบใบเตือน ${docNo}?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'deleteWarningRecord', docNo });
        if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); bootstrap.Modal.getInstance(document.getElementById('warningDetailModal'))?.hide(); window.loadAdminData(); }
    });
};

window.filterPayrollTable = function() {
    const q = (document.getElementById('searchPayrollInput')?.value || '').toLowerCase();
    const pos = document.getElementById('filterPayrollPosition')?.value || 'all';
    const yr = document.getElementById('filterPayrollYear')?.value || String(new Date().getFullYear());
    const mo = document.getElementById('filterPayrollMonthSelect')?.value || 'all';
    const period = mo === 'all' ? yr : `${yr}-${mo}`;
    const slipSt = document.getElementById('filterSlipStatus')?.value || 'all';
    const empSt = document.getElementById('filterPayrollEmpStatus')?.value || 'Active';

    let totalNet = 0, totalSSO = 0, slipCount = 0;
    const filtered = window.allEmpData.filter(d => {
        if (empSt === 'Active' && d.status !== 'Active') return false;
        if (q && !(d.name + d.id).toLowerCase().includes(q)) return false;
        if (pos !== 'all' && !(d.position || '').includes(pos)) return false;
        const has = window.allPayrollData.some(p => p.empId === d.id && p.payMonth && p.payMonth.startsWith(period));
        if (slipSt === 'issued' && !has) return false;
        if (slipSt === 'pending' && has) return false;
        return true;
    });

    document.getElementById('adminPayrollTableBody').innerHTML = filtered.map(r => {
        const slips = window.allPayrollData.filter(p => p.empId === r.id);
        const matched = slips.filter(p => p.payMonth && p.payMonth.startsWith(period));
        const hasUnsent = matched.some(p => !p.isSent);
        let net = 0, sso = 0;
        matched.forEach(s => { slipCount++; net += s.netSalary; sso += s.deducts[1] || 0; totalNet += s.netSalary; totalSSO += (s.deducts[1] || 0) * 2; });
        const baseSal = slips.length ? slips[0].baseSalary : Number(r.appSalary || r.reqSalary || 0);
        const statusBadge = !matched.length
            ? ''
            : (hasUnsent
                ? '<span class="badge bg-warning text-dark ms-1">รอส่ง</span>'
                : '<span class="badge bg-success text-dark ms-1">ส่งแล้ว</span>');
        return `<tr style="cursor:pointer;" onclick="if(!event.target.closest('button')) window.openPayrollHistory('${r.id}')">
            <td class="ps-4 text-warning font-monospace fw-bold">${r.id}</td>
            <td><b>${r.name}</b>${statusBadge}</td>
            <td class="small">${r.position || '-'}</td>
            <td class="text-end">${window.numberWithCommas(baseSal)}</td>
            <td class="text-end text-success fw-bold">${matched.length ? window.numberWithCommas(net) : '-'}</td>
            <td class="text-end text-info">${matched.length ? window.numberWithCommas(sso) : '-'}</td>
            <td class="text-center">${slips.length ? `<button class="btn btn-sm btn-outline-info rounded-pill py-0" onclick="window.openPayrollHistory('${r.id}')">${slips.length} เดือน</button>` : '-'}</td>
            <td class="text-end pe-4"><button class="btn btn-sm btn-outline-warning rounded-pill px-3" onclick="window.openPayrollModal('${r.id}')">ออกสลิป</button></td>
        </tr>`;
    }).join('') || '<tr><td colspan="8" class="text-center py-4 text-muted">ไม่พบข้อมูล</td></tr>';

    document.getElementById('statPayrollNet').innerText = window.numberWithCommas(totalNet);
    document.getElementById('statPayrollSSO').innerText = window.numberWithCommas(totalSSO);
    document.getElementById('statPayrollCount').innerText = slipCount;
    window.renderPayrollSendToolbar(yr, mo);
};

window.renderPayrollSendToolbar = function(yr, mo) {
    const filterRow = document.getElementById('payrollFilterRow');
    if (!filterRow) return;
    let bar = document.getElementById('payrollBatchSendBar');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'payrollBatchSendBar';
        bar.className = 'ms-auto d-flex align-items-center gap-2 flex-wrap';
        filterRow.appendChild(bar);
    }

    const period = mo === 'all' ? yr : `${yr}-${mo}`;
    const unsentList = window.allPayrollData.filter(p => p.payMonth && p.payMonth.startsWith(period) && !p.isSent);

    bar.innerHTML = `
        <span class="badge ${unsentList.length ? 'bg-warning text-dark' : 'bg-secondary'} rounded-pill px-3 py-2">
            รอส่งงวด ${period}: ${unsentList.length} คน
        </span>
        <button type="button" class="btn btn-sm btn-success text-dark fw-bold rounded-pill px-3" ${unsentList.length ? '' : 'disabled'} onclick="window.sendMonthlyPayslipsBatch('${period}')">
            <i class="bi bi-send-check-fill me-1"></i>ทยอยส่งสลิปที่ทำเสร็จแล้ว (${unsentList.length})
        </button>
    `;
};

window.sendMonthlyPayslipsBatch = async function(period) {
    const unsentList = window.allPayrollData.filter(p => p.payMonth && p.payMonth.startsWith(period) && !p.isSent);
    if (!unsentList.length) {
        return Swal.fire('แจ้งเตือน', 'ไม่มีสลิปรอส่งในงวดที่เลือก', 'info');
    }
    const namesPreview = unsentList.slice(0, 8).map(x => `• ${x.empName} (${x.empId})`).join('<br>') + (unsentList.length > 8 ? `<br>...และอีก ${unsentList.length - 8} คน` : '');
    const r = await Swal.fire({
        title: `ยืนยันส่งสลิปงวด ${period}?`,
        html: `<div class="text-start small">ระบบจะส่งสลิปเฉพาะคนที่บันทึกไว้แล้วและยังไม่ถูกส่ง (${unsentList.length} รายการ) ให้พนักงานเห็นในหน้า User:<br><br>${namesPreview}</div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'ยืนยันส่งสลิป',
        cancelButtonText: 'ยกเลิก',
        confirmButtonColor: '#00E676'
    });
    if (!r.isConfirmed) return;

    Swal.fire({ title: 'กำลังส่งสลิปเงินเดือน...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const res = await window.callAPI({ action: 'sendMonthlyPayslips', period });
    Swal.close();
    if (res.success) {
        Swal.fire('สำเร็จ', res.message, 'success');
        window.loadAdminData();
    } else {
        Swal.fire('ผิดพลาด', res.message, 'error');
    }
};

window.openPayrollModal = function(empId, isEdit = false, mData = null) {
    const emp = window.allEmpData.find(e => e.id === empId);
    if (!emp) return;
    document.getElementById('payrollForm').reset();
    document.getElementById('pr_empId').value = emp.id; document.getElementById('pr_empName').innerText = `${emp.name} (${emp.id})`;
    document.getElementById('pr_position').value = emp.position || '';
    const parts = emp.name.split(' ');
    const hasPref = ['นาย', 'นาง', 'นางสาว'].includes(parts[0]);
    document.getElementById('pr_prefix').value = hasPref ? parts[0] : '';
    document.getElementById('pr_firstName').value = hasPref ? (parts[1] || '') : (parts[0] || '');
    document.getElementById('pr_lastName').value = hasPref ? parts.slice(2).join(' ') : parts.slice(1).join(' ');

    const slips = window.allPayrollData.filter(p => p.empId === empId);
    if (isEdit && mData) {
        document.getElementById('keepPrevDataContainer').style.display = 'none';
        document.getElementById('pr_payDate').value = window.safeDate(mData.payDate);
        document.getElementById('pr_baseSalary').value = mData.baseSalary;
        for (let i = 2; i <= 10; i++) document.getElementById('pr_inc' + i).value = mData.incomes[i - 1] || 0;
        for (let i = 3; i <= 10; i++) document.getElementById('pr_dec' + i).value = mData.deducts[i - 1] || 0;
        document.getElementById('pr_tripAutoNote')?.classList.add('d-none');
    } else {
        document.getElementById('keepPrevDataContainer').style.display = 'block';
        document.getElementById('pr_payDate').valueAsDate = new Date();
        document.getElementById('pr_baseSalary').value = slips.length ? slips[0].baseSalary : Number(emp.appSalary || emp.reqSalary || 0);
        window.syncApprovedTripFeeToPayroll();
    }
    window.calcPayrollTotals(); window.showModalSafe('payrollModal');
};

window.toggleKeepData = function() {
    const slips = window.allPayrollData.filter(p => p.empId === document.getElementById('pr_empId').value);
    const checked = document.getElementById('keepPrevData').checked;
    for (let i = 2; i <= 10; i++) document.getElementById('pr_inc' + i).value = (checked && slips.length) ? (slips[0].incomes[i - 1] || 0) : '';
    for (let i = 3; i <= 10; i++) document.getElementById('pr_dec' + i).value = (checked && slips.length) ? (slips[0].deducts[i - 1] || 0) : '';
    window.syncApprovedTripFeeToPayroll();
    window.calcPayrollTotals();
};

window.calcPayrollTotals = function() {
    const emp = window.allEmpData.find(e => e.id === document.getElementById('pr_empId').value);
    const base = Number(document.getElementById('pr_baseSalary').value || 0);
    let manInc = 0; for (let i = 2; i <= 10; i++) manInc += Number(document.getElementById('pr_inc' + i).value || 0);
    const ssoBaseInc = base + Number(document.getElementById('pr_inc2').value || 0) + Number(document.getElementById('pr_inc3').value || 0) + Number(document.getElementById('pr_inc4').value || 0);
    const sso = (emp && (emp.ssoType || '').includes('33')) ? Math.round(Math.min(ssoBaseInc, 17500) * 0.05) : 0;
    document.getElementById('pr_inc1').value = sso; document.getElementById('pr_dec2').value = sso;
    const gross = base + manInc + sso;
    const tax = (emp && (emp.position || '').includes('รถร่วม')) ? Math.round(gross * 0.01) : 0;
    document.getElementById('pr_dec1').value = tax;
    let dec = 0; for (let i = 1; i <= 10; i++) dec += Number(document.getElementById('pr_dec' + i).value || 0);
    document.getElementById('pr_totalIncomeShow').innerText = window.numberWithCommas(gross);
    document.getElementById('pr_totalDeductShow').innerText = window.numberWithCommas(dec);
    document.getElementById('pr_netSalaryShow').innerText = window.numberWithCommas(gross - dec);
};

window.submitPayrollForm = async function(e) {
    e.preventDefault();
    const payload = {
        empId: document.getElementById('pr_empId').value, payDate: document.getElementById('pr_payDate').value,
        baseSalary: Number(document.getElementById('pr_baseSalary').value || 0), prefix: document.getElementById('pr_prefix').value,
        firstName: document.getElementById('pr_firstName').value, lastName: document.getElementById('pr_lastName').value,
        position: document.getElementById('pr_position').value, inc9Name: document.getElementById('pr_inc9_name').value,
        inc10Name: document.getElementById('pr_inc10_name').value, dec9Name: document.getElementById('pr_dec9_name').value, dec10Name: document.getElementById('pr_dec10_name').value,
        isSent: false
    };
    let inc = 0, dec = 0;
    for (let i = 1; i <= 10; i++) {
        payload['inc' + i] = Number(document.getElementById('pr_inc' + i).value || 0);
        payload['dec' + i] = Number(document.getElementById('pr_dec' + i).value || 0);
        inc += payload['inc' + i]; dec += payload['dec' + i];
    }
    payload.totalIncome = payload.baseSalary + inc; payload.totalDeduct = dec; payload.netSalary = payload.totalIncome - dec;
    const res = await window.callAPI({ action: 'generatePayslipNexus', payload });
    if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); bootstrap.Modal.getInstance(document.getElementById('payrollModal'))?.hide(); window.loadAdminData(); }
};

window.openPayrollHistory = function(empId) {
    const slips = window.allPayrollData.filter(p => p.empId === empId);
    document.getElementById('payrollHistoryBody').innerHTML = slips.map(s => `
        <tr>
            <td class="ps-4 text-start">${window.formatDate(s.payDate)} ${s.isSent ? '<span class="badge bg-success text-dark ms-1">ส่งแล้ว</span>' : '<span class="badge bg-warning text-dark ms-1">รอส่ง</span>'}</td>
            <td class="text-end">${window.numberWithCommas(s.totalIncome)}</td>
            <td class="text-end text-danger">${window.numberWithCommas(s.totalDeduct)}</td>
            <td class="text-end text-warning fw-bold">${window.numberWithCommas(s.netSalary)}</td>
            <td><button class="btn btn-sm btn-warning text-dark py-0 px-2 rounded-pill" onclick="window.printPayslipOnFly('${s.empId}','${s.payMonth}')"><i class="bi bi-printer"></i> พิมพ์</button></td>
            <td class="pe-4 text-nowrap">
                <button class="btn btn-sm ${s.isSent ? 'btn-outline-secondary' : 'btn-outline-success'} rounded-circle me-1" title="${s.isSent ? 'ดึงกลับเป็นรอส่ง' : 'ส่งสลิปคนนี้ทันที'}" onclick="window.toggleSinglePayslipSent('${s.empId}','${s.payMonth}',${!s.isSent})"><i class="bi ${s.isSent ? 'bi-arrow-counterclockwise' : 'bi-send'}"></i></button>
                <button class="btn btn-sm btn-outline-info rounded-circle me-1" onclick="window.editPayroll('${s.empId}','${s.payMonth}')"><i class="bi bi-pencil"></i></button>
                <button class="btn btn-sm btn-outline-danger rounded-circle" onclick="window.deletePayslip('${s.empId}','${s.payMonth}')"><i class="bi bi-trash"></i></button>
            </td>
        </tr>`).join('') || '<tr><td colspan="6" class="py-4 text-muted">ไม่มีประวัติ</td></tr>';
    window.showModalSafe('payrollHistoryModal');
};

window.toggleSinglePayslipSent = async function(empId, payMonth, isSent) {
    const res = await window.callAPI({ action: 'setSinglePayslipSent', empId, payMonth, isSent });
    if (res.success) {
        Swal.fire('สำเร็จ', res.message, 'success');
        bootstrap.Modal.getInstance(document.getElementById('payrollHistoryModal'))?.hide();
        window.loadAdminData();
    } else {
        Swal.fire('ผิดพลาด', res.message, 'error');
    }
};

window.numberToThaiBahtText = function(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return '-';
    const fixed = num.toFixed(2);
    const [intPartStr, satangStr] = fixed.split('.');
    const intNum = parseInt(intPartStr, 10);
    const satangNum = parseInt(satangStr, 10);

    const digits = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
    const places = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

    const readUnderMillion = (n) => {
        if (n <= 0) return '';
        const str = String(n);
        let out = '';
        const len = str.length;
        for (let i = 0; i < len; i++) {
            const d = parseInt(str[i], 10);
            const pos = len - i - 1;
            if (d === 0) continue;
            if (pos === 1 && d === 1) {
                out += 'สิบ';
            } else if (pos === 1 && d === 2) {
                out += 'ยี่สิบ';
            } else if (pos === 0 && d === 1 && len > 1) {
                out += 'เอ็ด';
            } else {
                out += digits[d] + places[pos];
            }
        }
        return out;
    };

    const readBaht = (n) => {
        if (n === 0) return 'ศูนย์บาท';
        const millions = Math.floor(n / 1000000);
        const rem = n % 1000000;
        let out = '';
        if (millions > 0) out += readBaht(millions).replace(/บาท$/, '') + 'ล้าน';
        out += readUnderMillion(rem);
        return out + 'บาท';
    };

    if (satangNum === 0) return readBaht(intNum) + 'ถ้วน';
    return readBaht(intNum) + readUnderMillion(satangNum) + 'สตางค์';
};

window.printPayslipOnFly = function(empId, payMonth, slipObj = null) {
    const s = slipObj || window.allPayrollData.find(p => p.empId === empId && p.payMonth === payMonth);
    if (!s) return;
    const targetId = String(s.empId || '').trim().toUpperCase();
    const emp = window.allEmpData.find(e => String(e.id || '').trim().toUpperCase() === targetId) || {};
    const curUserObj = (window.currentUserData && String(window.currentUserData.id || '').trim().toUpperCase() === targetId)
        ? window.currentUserData
        : {};
    let meta = { inc9Name: 'รายได้อื่นๆ 1', inc10Name: 'รายได้อื่นๆ 2', dec9Name: 'ค่างวดรถส่วนตัว', dec10Name: 'ค่าค้างตู้ / อื่นๆ', position: '' };
    if (typeof window.parsePayrollNoteMeta === 'function') {
        meta = { ...meta, ...window.parsePayrollNoteMeta(s.note) };
    } else if (s.note) {
        try { meta = { ...meta, ...JSON.parse(s.note) }; } catch (e) {}
    }

    const incomeRows = [
        { label: 'เงินเดือน ค่าจ้าง', val: s.baseSalary },
        { label: 'ประกันสังคม (ออกให้)', val: s.incomes?.[0] },
        { label: 'ค่าเที่ยว', val: s.incomes?.[1] },
        { label: 'ค่ายกขน', val: s.incomes?.[2] },
        { label: 'ค่าดูแลลูกพ่วง/หาง', val: s.incomes?.[3] },
        { label: 'เบี้ยขยัน', val: s.incomes?.[4] },
        { label: 'เบี้ยพิเศษ', val: s.incomes?.[5] },
        { label: 'เบี้ยเลี้ยง', val: s.incomes?.[6] },
        { label: 'ค่าล่วงเวลา', val: s.incomes?.[7] },
        { label: meta.inc9Name, val: s.incomes?.[8] },
        { label: meta.inc10Name, val: s.incomes?.[9] }
    ];

    const deductRows = [
        { label: 'ภาษีหัก ณ ที่จ่าย', val: s.deducts?.[0] },
        { label: 'ประกันสังคม', val: s.deducts?.[1] },
        { label: 'เงินประกัน', val: s.deducts?.[2] },
        { label: 'เงินเบิกล่วงหน้า', val: s.deducts?.[3] },
        { label: 'ค่าไฟ', val: s.deducts?.[4] },
        { label: 'ค่าผ่อนโทรศัพท์', val: s.deducts?.[5] },
        { label: 'เงินกู้ยืม', val: s.deducts?.[6] },
        { label: 'ค่าเสียหายรถ', val: s.deducts?.[7] },
        { label: meta.dec9Name, val: s.deducts?.[8] },
        { label: meta.dec10Name, val: s.deducts?.[9] }
    ];

    const maxRows = Math.max(incomeRows.length, deductRows.length);
    const bodyRowsHtml = Array.from({ length: maxRows }, (_, idx) => {
        const inc = incomeRows[idx];
        const dec = deductRows[idx];
        const incCell = inc
            ? `<tr><td class="item-name">${inc.label}</td><td class="item-amt">${window.numberWithCommas(inc.val || 0)}</td><td class="item-unit">บาท</td></tr>`
            : `<tr><td class="item-name"></td><td class="item-amt"></td><td class="item-unit"></td></tr>`;
        const decCell = dec
            ? `<tr><td class="item-name">${dec.label}</td><td class="item-amt">${window.numberWithCommas(dec.val || 0)}</td><td class="item-unit">บาท</td></tr>`
            : `<tr><td class="item-name"></td><td class="item-amt"></td><td class="item-unit"></td></tr>`;

        const summaryBlock = idx === 3
            ? `<td rowspan="${maxRows}" class="summary-col">
                <div class="sum-box">
                    <div class="sum-line"><span>รวมรายได้</span><b>${window.numberWithCommas(s.totalIncome || 0)} บาท</b></div>
                    <div class="sum-line"><span>รวมเงินหัก</span><b>${window.numberWithCommas(s.totalDeduct || 0)} บาท</b></div>
                    <div class="sum-line net-line"><span>รายได้สุทธิ</span><b class="net-amt">${window.numberWithCommas(s.netSalary || 0)} บาท</b></div>
                    <div class="baht-text">${window.numberToThaiBahtText(s.netSalary || 0)}</div>
                </div>
               </td>`
            : '';

        return `<tr>
            <td colspan="3" class="sub-cell"><table class="inner-tbl"><tbody>${incCell}</tbody></table></td>
            <td colspan="3" class="sub-cell"><table class="inner-tbl"><tbody>${decCell}</tbody></table></td>
            ${summaryBlock}
        </tr>`;
    }).join('');

    const payDateThai = new Date(window.safeDate(s.payDate) || Date.now()).toLocaleDateString('th-TH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    const positionText = [s.position, emp.position, curUserObj.position]
        .map(v => String(v || '').trim())
        .find(v => v && v !== '-') || '-';
    const logoUrl = new URL('Logo VKT.jpg', window.location.href).href;

    const w = window.open('', '_blank', 'width=960,height=1120');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>Payslip_${s.empId}_${s.payMonth}</title>
        <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
            @page { size: A4 portrait; margin: 12mm 14mm; }
            * { box-sizing: border-box; }
            body { font-family: 'Sarabun', sans-serif; color: #111827; background: #f3f4f6; margin: 0; padding: 18px 0; font-size: 13px; line-height: 1.45; }
            .toolbar { max-width: 780px; margin: 0 auto 12px; display: flex; justify-content: flex-end; gap: 8px; }
            .btn-print { background: #059669; color: #fff; border: none; padding: 8px 18px; border-radius: 6px; font-family: 'Sarabun', sans-serif; font-weight: 700; font-size: 13px; cursor: pointer; }
            .slip-page { max-width: 780px; margin: 0 auto; background: #fff; padding: 24px 28px 28px; box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
            .comp-header { display: flex; align-items: flex-start; gap: 18px; margin-bottom: 16px; }
            .logo-box { width: 104px; height: 104px; background: #050806; border: 1px solid #d1d5db; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; flex-shrink: 0; overflow: hidden; }
            .logo-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
            .logo-fallback { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #00e676; font-weight: 700; font-size: 14px; }
            .comp-info { font-size: 12.5px; color: #111827; line-height: 1.5; }
            .comp-name-th { font-size: 14px; font-weight: 700; }
            .comp-name-en { font-size: 13px; font-weight: 700; }
            .doc-title { text-align: center; font-size: 17px; font-weight: 700; margin: 14px 0 14px; letter-spacing: 0.4px; }
            .emp-meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 13px; font-weight: 700; margin-bottom: 10px; padding: 0 2px; }
            table.main-tbl { width: 100%; border-collapse: collapse; border: 1px solid #9ca3af; }
            table.main-tbl thead th { background: #e5e7eb; color: #111827; font-weight: 700; font-size: 13px; text-align: center; border: 1px solid #9ca3af; padding: 7px 8px; }
            td.sub-cell { padding: 0; border: 1px solid #d1d5db; vertical-align: top; }
            table.inner-tbl { width: 100%; border-collapse: collapse; }
            table.inner-tbl td { border: none; padding: 4.5px 8px; font-size: 12.5px; height: 26px; }
            td.item-name { text-align: left; color: #111827; }
            td.item-amt { text-align: right; color: #111827; font-variant-numeric: tabular-nums; white-space: nowrap; width: 88px; }
            td.item-unit { text-align: left; color: #374151; width: 34px; padding-left: 4px !important; }
            td.summary-col { border: 1px solid #d1d5db; vertical-align: middle; padding: 10px 12px; width: 225px; background: #fafafa; }
            .sum-line { display: flex; justify-content: space-between; align-items: baseline; font-size: 12.5px; margin-bottom: 6px; gap: 8px; }
            .sum-line.net-line { margin-top: 8px; padding-top: 6px; border-top: 1px solid #d1d5db; }
            .net-amt { font-size: 14px; text-decoration: underline; text-underline-offset: 3px; }
            .baht-text { margin-top: 10px; font-size: 12px; font-weight: 600; color: #1f2937; text-align: center; line-height: 1.45; }
            table.foot-tbl { width: 100%; border-collapse: collapse; border: 1px solid #9ca3af; border-top: none; background: #f9fafb; }
            table.foot-tbl td { border: 1px solid #d1d5db; padding: 6px 10px; font-size: 12.5px; font-weight: 700; }
            .foot-inc { width: 35%; }
            .foot-dec { width: 35%; }
            .foot-period { width: 30%; text-align: right; }
            .foot-val { float: right; font-weight: 700; }
            .sign-area { display: flex; justify-content: space-between; align-items: flex-start; margin-top: 28px; padding: 0 24px; gap: 24px; }
            .sign-left { width: 42%; text-align: center; font-size: 12.5px; line-height: 1.75; }
            .sign-right { width: 48%; text-align: center; font-size: 12.5px; line-height: 1.75; position: relative; }
            .sign-blank-space { height: 52px; }
            .sign-line { border-bottom: 1px dotted #374151; width: 210px; margin: 0 auto 4px; height: 22px; }
            .stamp-slot { width: 150px; height: 92px; border: 1px dashed #9ca3af; border-radius: 6px; margin: 8px auto 6px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #6b7280; }
            @media print {
                body { background: #fff; padding: 0; }
                .no-print { display: none !important; }
                .slip-page { max-width: 100%; padding: 0; box-shadow: none; }
                .stamp-slot { border-color: transparent; color: transparent; }
                * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            }
        </style>
    </head><body>
        <div class="toolbar no-print">
            <button id="btnDownloadPdf" class="btn-dl" onclick="downloadDocPdf()">ดาวน์โหลด PDF ลงเครื่อง</button>
            <button class="btn-print" onclick="window.print()">พิมพ์ / บันทึก PDF</button>
        </div>
        <div class="slip-page" id="slipPage">
            <div class="comp-header">
                <div class="logo-box">
                    <img src="${logoUrl}" alt="Logo VKT" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
                    <div class="logo-fallback" style="display:none;">VKT<span style="font-size:8px;color:#fff;">TRANSPORT LP.</span></div>
                </div>
                <div class="comp-info">
                    <div class="comp-name-th">ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต</div>
                    <div class="comp-name-en">VKT & TRANSPORT LIMITED PARTNERSHIP</div>
                    <div>เลขที่ 5/12 หมู่ 15 ตำบลคลองสอง อำเภอคลองหลวง จังหวัดปทุมธานี 12120</div>
                    <div>Tel : 0-2102-1303, Fax : 0-2102-1303, Mobile : 081-906-2079,086-401-8534</div>
                    <div>เลขประจำตัวผู้เสียภาษีอากร 0-1335-5400-1057</div>
                </div>
            </div>

            <div class="doc-title">ใบแจ้งเงินเดือน ( PAY SLIP )</div>

            <div class="emp-meta">
                <div>รหัสพนักงาน : <span style="font-family:monospace;margin-left:6px;">${s.empId}</span></div>
                <div>${s.empName}</div>
                <div>ตำแหน่ง ${positionText}</div>
            </div>

            <table class="main-tbl">
                <thead>
                    <tr>
                        <th colspan="3" style="width:35%;">รายได้ ( Income )</th>
                        <th colspan="3" style="width:35%;">รายการหัก ( Deduction )</th>
                        <th style="width:30%;">สรุปรายได้ ( Total )</th>
                    </tr>
                </thead>
                <tbody>${bodyRowsHtml}</tbody>
            </table>

            <table class="foot-tbl">
                <tbody>
                    <tr>
                        <td class="foot-inc">รวมรายได้ : <span class="foot-val">${window.numberWithCommas(s.totalIncome || 0)} บาท</span></td>
                        <td class="foot-dec">รวมเงินหัก : <span class="foot-val">${window.numberWithCommas(s.totalDeduct || 0)} บาท</span></td>
                        <td class="foot-period">งวดวันที่   ${payDateThai}</td>
                    </tr>
                </tbody>
            </table>

            <div class="sign-area">
                <div class="sign-left">
                    <div class="sign-blank-space"></div>
                    <div class="sign-line"></div>
                    <div>( ${s.empName} )</div>
                    <div>พนักงานผู้รับเงิน</div>
                    <div>วันที่รับเงิน ${payDateThai}</div>
                </div>
                <div class="sign-right">
                    <div class="sign-line"></div>
                    <div>( ........................................ )</div>
                    <div>หุ้นส่วนผู้จัดการ</div>
                    <div class="stamp-slot">ช่องประทับตราห้างฯ</div>
                    <div class="sign-line"></div>
                    <div>( ........................................ )</div>
                    <div>หุ้นส่วนผู้จัดการ</div>
                    <div>${payDateThai}</div>
                </div>
            </div>
        </div>
        ${window.getPdfDownloadSnippet('slipPage', `Payslip_${s.empId}_${s.payMonth}.pdf`)}
    </body></html>`);
    w.document.close();
};

window.editPayroll = function(empId, payMonth) {
    const m = window.allPayrollData.find(p => p.empId === empId && p.payMonth === payMonth);
    if (!m) return;
    bootstrap.Modal.getInstance(document.getElementById('payrollHistoryModal'))?.hide();
    window.openPayrollModal(empId, true, m);
};

window.deletePayslip = function(empId, payMonth) {
    Swal.fire({ title: 'ยืนยันการลบสลิป?', icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'deletePayslipRecord', empId, payMonth });
        if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); bootstrap.Modal.getInstance(document.getElementById('payrollHistoryModal'))?.hide(); window.loadAdminData(); }
    });
};

window.filterAdminEvalTable = function() {
    const q = (document.getElementById('searchEvalInput')?.value || '').toLowerCase();
    const mo = document.getElementById('filterEvalMonth')?.value || '';
    const list = window.allEvalData.filter(d => (!mo || d.monthYear === mo) && (!q || (d.driverName + d.evaluatorName + d.comment).toLowerCase().includes(q)));
    const grouped = {};
    let sum = 0, cnt = 0, na = 0;
    list.forEach(r => {
        const k = `${r.monthYear}_${r.driverId}`;
        if (!grouped[k]) grouped[k] = { monthYear: r.monthYear, evaluatedName: r.driverName, evaluators: [], totalScore: 0, validCount: 0 };
        grouped[k].evaluators.push(r);
        if (r.status === 'ไม่ได้ประสานงาน') na++;
        else { const s = parseFloat(r.score); if (!isNaN(s)) { grouped[k].totalScore += s; grouped[k].validCount++; sum += s; cnt++; } }
    });
    const keys = Object.keys(grouped);
    document.getElementById('adminEvalTableBody').innerHTML = keys.map(k => {
        const g = grouped[k];
        const avg = g.validCount ? (g.totalScore / g.validCount).toFixed(2) : '-';
        const json = encodeURIComponent(JSON.stringify(g));
        return `<tr style="cursor:pointer;" onclick="window.openEvalDetailModal('${json}')">
            <td class="ps-4 text-warning fw-bold">${g.monthYear}</td>
            <td class="fw-bold text-light">${g.evaluatedName}</td>
            <td class="text-center"><span class="badge bg-info text-dark rounded-pill">${g.evaluators.length} คน</span></td>
            <td class="text-center"><span class="badge bg-success">${avg} / 10</span></td>
            <td class="text-center pe-4"><button class="btn btn-sm btn-outline-success rounded-pill px-3">ตรวจสอบ</button></td>
        </tr>`;
    }).join('') || '<tr><td colspan="5" class="text-center py-5 text-muted">ไม่พบข้อมูลประเมิน</td></tr>';
    document.getElementById('statEvalTotal').innerText = keys.length;
    document.getElementById('statEvalAvg').innerText = cnt ? (sum / cnt).toFixed(2) : '0.00';
    document.getElementById('statEvalNA').innerText = na;
};

window.openEvalDetailModal = function(jsonStr) {
    const g = JSON.parse(decodeURIComponent(jsonStr));
    document.getElementById('detailEvalName').innerText = g.evaluatedName;
    document.getElementById('detailEvalMonth').innerText = g.monthYear;
    document.getElementById('detailEvalAvg').innerText = g.validCount ? (g.totalScore / g.validCount).toFixed(2) : '-';
    document.getElementById('evalDetailList').innerHTML = g.evaluators.map(ev => `
        <div class="admin-modal-card static">
            <div><div class="text-info fw-bold">${ev.evaluatorName}</div>${ev.comment ? `<small class="text-light">${ev.comment}</small>` : ''}</div>
            <span class="admin-modal-badge">${ev.status === 'ไม่ได้ประสานงาน' ? 'ไม่ได้ประสานงาน' : ev.score + '/10'}</span>
        </div>`).join('');
    window.showModalSafe('evalDetailModal');
};

window.renderContactTable = function() {
    document.getElementById('contactTotalCount').innerText = window.allContactData.length;
    document.getElementById('adminContactTableBody').innerHTML = window.allContactData.map(c => `
        <tr>
            <td class="ps-4"><span class="badge bg-warning text-dark rounded-pill px-3">${c.group}</span></td>
            <td class="font-monospace text-info">${c.empId}</td>
            <td class="fw-bold text-light">${c.name}</td>
            <td class="small text-secondary">${c.position}</td>
            <td class="font-monospace text-success">${c.phone}</td>
            <td class="text-end pe-4"><button class="btn btn-sm btn-outline-info rounded-pill px-3" onclick="window.openContactModal('${c.group.replace(/'/g, "\\'")}','${c.empId}')">แก้ไข</button></td>
        </tr>`).join('') || '<tr><td colspan="6" class="text-center py-5 text-muted">ยังไม่มีรายชื่อผู้ติดต่อ</td></tr>';
};

window.openContactModal = function(group, empId) {
    document.getElementById('contactForm').reset();
    document.getElementById('c_oldGroup').value = group || ''; document.getElementById('c_oldEmpId').value = empId || '';
    document.getElementById('c_groupName').value = group || '';
    if (empId) {
        const emp = window.allEmpData.find(e => e.id === empId);
        document.getElementById('c_empInput').value = emp ? `${emp.id} : ${emp.name} (${emp.position || '-'})` : empId;
        document.getElementById('btnDeleteContact').style.display = 'inline-block';
    } else document.getElementById('btnDeleteContact').style.display = 'none';
    window.showModalSafe('contactModal');
};

window.saveContact = async function(e) {
    e.preventDefault();
    const val = document.getElementById('c_empInput').value;
    if (!val.includes(':')) return Swal.fire('แจ้งเตือน', 'กรุณาเลือกพนักงานจากรายการ', 'warning');
    const res = await window.callAPI({
        action: 'manageContactData',
        payload: { action: 'save', oldGroup: document.getElementById('c_oldGroup').value, oldEmpId: document.getElementById('c_oldEmpId').value, group: document.getElementById('c_groupName').value.trim(), empId: val.split(':')[0].trim() }
    });
    if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); bootstrap.Modal.getInstance(document.getElementById('contactModal'))?.hide(); window.loadAdminData(); }
};

window.deleteContact = function() {
    Swal.fire({ title: 'ยืนยันการลบผู้ติดต่อ?', icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (!r.isConfirmed) return;
        const res = await window.callAPI({ action: 'manageContactData', payload: { action: 'delete', oldGroup: document.getElementById('c_oldGroup').value, oldEmpId: document.getElementById('c_oldEmpId').value } });
        if (res.success) { Swal.fire('สำเร็จ', res.message, 'success'); bootstrap.Modal.getInstance(document.getElementById('contactModal'))?.hide(); window.loadAdminData(); }
    });
};

window.fillData = function(d, isViewMode) {
    if (!d) return;
    const formattedId = window.formatThaiIdMask(d.idCardNum);
    const yardInfo = window.resolveYardZoneInfo(d);
    const yardDisplay = (yardInfo.yard && yardInfo.yard !== 'ไม่ระบุลาน / ส่วนกลาง')
        ? `${yardInfo.yard} (${yardInfo.source})`
        : (String(d.baseYard || '').trim() || '-');

    if (isViewMode) {
        document.getElementById('view_fullname').innerText = d.name;
        document.getElementById('view_nickname_badge').innerText = d.nickname || '-';
        document.getElementById('view_empId').innerText = d.id;
        const stEl = document.getElementById('view_status_badge');
        stEl.innerText = d.status;
        stEl.className = 'badge rounded-pill fs-6 px-3 py-2 ' + (d.status === 'Active' ? 'bg-success text-black' : 'bg-danger text-white');
        document.getElementById('view_birthDate').innerText = window.formatDate(d.birthDate);
        document.getElementById('view_age').innerText = window.calcAge(d.birthDate);
        document.getElementById('view_gender').innerText = d.gender || '-';
        document.getElementById('view_phone').innerText = d.phone || '-';
        document.getElementById('view_username').innerText = d.username;
        document.getElementById('view_password').innerText = d.password;
        document.getElementById('view_role').innerText = d.role;
        document.getElementById('view_startDate').innerText = window.formatDate(d.startDate);
        document.getElementById('view_tenure').innerHTML = 'อายุงาน: ' + window.calcTenure(d.startDate);
        const yardEl = document.getElementById('view_currentYard');
        if (yardEl) yardEl.innerText = yardDisplay;
        document.getElementById('view_empGroup').innerText = (d.empGroup || '-') + (d.employmentType ? ` (${d.employmentType})` : '');
        document.getElementById('view_truckInfo').innerText = (d.truckPlate || '-') + (d.truckType ? ` / ${d.truckType}` : '');
        document.getElementById('view_ssoType').innerText = d.ssoType || '-';
        document.getElementById('view_ssoHosp').innerText = d.ssoHosp ? `(${d.ssoHosp})` : '';
        const vVac = document.getElementById('view_vacationQuota');
        const vDed = document.getElementById('view_personalLeaveDeductQuota');
        const vSwap = document.getElementById('view_canSwapHoliday');
        const vSat = document.getElementById('view_isAltSat');
        const btnSw = document.getElementById('btnViewSwitchEdit');
        if (vVac) vVac.innerText = `${Number(d.vacationQuota || 0)} วัน`;
        if (vDed) vDed.innerText = `${Number(d.personalLeaveDeductQuota || 0)} วัน`;
        if (vSwap) { vSwap.innerText = d.canSwapHoliday ? 'ได้สิทธิ์' : 'ไม่ได้รับสิทธิ์'; vSwap.className = d.canSwapHoliday ? 'text-info' : 'text-secondary'; }
        if (vSat) { vSat.innerText = d.isAltSat ? 'ใช่ (เสาร์เว้นเสาร์)' : 'ไม่ใช่'; vSat.className = d.isAltSat ? 'text-warning' : 'text-secondary'; }
        if (btnSw) btnSw.style.display = (window.currentUser && window.currentUser.role !== 'Viewer') ? 'inline-block' : 'none';
        document.getElementById('view_idCardNum').innerText = formattedId || d.idCardNum || '-';
        document.getElementById('view_idExp').innerText = d.idExp ? 'หมดอายุ: ' + window.formatDate(d.idExp) : '';
        document.getElementById('view_licType').innerText = d.licType || '-';
        document.getElementById('view_licNum').innerText = d.licNum ? 'เลขที่: ' + d.licNum : '';
        document.getElementById('view_licExp').innerText = d.licExp ? 'หมดอายุ: ' + window.formatDate(d.licExp) : '';
        document.getElementById('view_resign_section').style.display = d.status === 'Resigned' ? 'block' : 'none';
        document.getElementById('view_resignDate').innerText = window.formatDate(d.resignDate);
        document.getElementById('view_resignReason').innerText = d.resignReason || '-';
        const posArr = (d.position || '').split(',').map(p => p.trim()).filter(Boolean);
        document.getElementById('view_positions_badges').innerHTML = posArr.length
            ? posArr.map(p => `<span class="badge bg-dark text-light border border-secondary py-2 px-3">${p}</span>`).join('')
            : '<span class="text-muted small">- ไม่ระบุตำแหน่ง -</span>';
        return;
    }

    let rawName = String(d.name || '').trim();
    let detectedPrefix = '';
    const prefixes = ['นางสาว', 'น.ส.', 'นาย', 'นาง'];
    for (const p of prefixes) {
        if (rawName.startsWith(p + ' ')) {
            detectedPrefix = p === 'น.ส.' ? 'นางสาว' : p;
            rawName = rawName.slice(p.length).trim();
            break;
        } else if (rawName.startsWith(p) && rawName.length > p.length) {
            detectedPrefix = p === 'น.ส.' ? 'นางสาว' : p;
            rawName = rawName.slice(p.length).trim();
            break;
        }
    }

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setVal('empId', d.id); setVal('fullname', rawName); setVal('prefix', detectedPrefix); setVal('nickname', d.nickname);
    setVal('phone', d.phone); setVal('address', d.address); setVal('baseYard', d.baseYard); setVal('username', d.username); setVal('password', d.password);
    setVal('role', d.role || 'User'); setVal('gender', d.gender); setVal('empStatus', d.status || 'Active');
    setVal('startDate', window.safeDate(d.startDate)); setVal('resignDate', window.safeDate(d.resignDate)); setVal('birthDate', window.safeDate(d.birthDate));
    setVal('ssoType', d.ssoType); setVal('ssoHosp', d.ssoHosp); setVal('idExp', window.safeDate(d.idExp)); setVal('licExp', window.safeDate(d.licExp));
    setVal('idCardNum', formattedId || d.idCardNum); setVal('licNum', d.licNum); setVal('licType', d.licType); setVal('resignReason', d.resignReason);
    setVal('empGroup', d.empGroup); setVal('employmentType', d.employmentType); setVal('truckPlate', d.truckPlate); setVal('truckType', d.truckType);
    setVal('medicalCert', d.medicalCert); setVal('vacationQuota', d.vacationQuota); setVal('personalLeaveDeductQuota', d.personalLeaveDeductQuota);
    if (document.getElementById('canSwapHoliday')) document.getElementById('canSwapHoliday').checked = !!d.canSwapHoliday;
    if (document.getElementById('isAltSat')) document.getElementById('isAltSat').checked = !!d.isAltSat;
    const currentPos = (d.position || '').split(',').map(p => p.trim());
    document.querySelectorAll('input[name="posCheckbox"]').forEach(cb => { cb.checked = currentPos.includes(cb.value); });
    window.toggleResignDate();
};

window.buildPrintableImgTag = function(rawUrl, extraStyle = '') {
    if (!rawUrl || rawUrl === '-') return '';
    const u = String(rawUrl).trim();
    if (!u.startsWith('http')) return '';
    if (u.includes('drive.google.com')) {
        const m = u.match(/[-\w]{25,}/);
        if (m) {
            const id = m[0];
            const primary = `https://lh3.googleusercontent.com/d/${id}`;
            const fallback = `https://drive.google.com/thumbnail?id=${id}&sz=w1200`;
            return `<img src="${primary}" referrerpolicy="no-referrer" style="${extraStyle}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${fallback}';}" alt="photo">`;
        }
    }
    return `<img src="${u}" referrerpolicy="no-referrer" style="${extraStyle}" alt="photo">`;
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

window.exportHolidayCalendarPDF = function() {
    const selVal = document.getElementById('holidayModalYearFilter')?.value || 'all';
    const year = selVal === 'all' ? new Date().getFullYear() : parseInt(selVal, 10);
    const thYear = year + 543;

    const holidays = (window.holidayDataMap || [])
        .filter(h => String(h.date || '').startsWith(`${year}-`))
        .sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const shortenHolidayName = (raw) => {
        let s = String(raw || '').trim();
        const isSub = s.includes('ชดเชย');
        // ตัดข้อความในวงเล็บวันที่ เช่น (วันอาทิตย์ 21/2/70) ออก เพราะมีวันที่อยู่ด้านหน้าแล้ว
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
            const isSatOff = typeof window.isAltSatOffAdmin === 'function' && window.isAltSatOffAdmin(dObj);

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

    const logoUrl = new URL('Logo VKT.jpg', window.location.href).href;
    const fileName = `ปฏิทินวันหยุดบริษัท_${thYear}.pdf`;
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
                    <span><span class="dot" style="background:#fef3c7;border:1px solid #f59e0b;"></span>วันเสาร์หยุด</span>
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