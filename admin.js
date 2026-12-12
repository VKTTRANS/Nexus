let historyCurrentPage = 1;
let currentSearchStartDate, currentSearchEndDate;
let currentHistoryList = [];
let currentFilteredUserId = null;
let summaryCurrentPage = 1, fullSummaryData = [], filteredSummaryData = [];
let allUsersData = [];
let filteredUsersData = [];
let usersCurrentPage = 1;
let currentManageYear = null;
let allCampaignsData = [];
let currentManpowerRows = [];

function handleLogout() {
    localStorage.removeItem('sessionToken');
    localStorage.removeItem('userRole');
    window.location.href = "login.html";
}

function ensureAdminModalsExist() {
    if (!document.getElementById('history-detail-modal')) {
        const historyModalHTML = `
        <div id="history-detail-modal" class="modal">
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2><i class="fa-solid fa-file-lines"></i> รายละเอียดใบลา</h2>
                    <span class="close-btn" onclick="closeHistoryModal()">×</span>
                </div>
                <div class="modal-body" style="max-height: 70vh; overflow-y: auto; padding-right: 10px;">
                    <div class="detail-row"><div class="detail-label">รหัสอ้างอิง:</div><div class="detail-value" id="hd-id" style="font-family: monospace; color: #93c5fd;"></div></div>
                    <div class="detail-row"><div class="detail-label">ชื่อ-สกุล:</div><div class="detail-value" id="hd-name" style="font-weight: 600;"></div></div>
                    <div class="detail-row"><div class="detail-label">ประเภทการลา:</div><div class="detail-value" id="hd-type"></div></div>
                    <div class="detail-row"><div class="detail-label">ช่วงเวลา:</div><div class="detail-value" id="hd-date-range"></div></div>
                    <div class="detail-row"><div class="detail-label">สถานที่:</div><div class="detail-value" id="hd-location"></div></div>
                    <div class="detail-row"><div class="detail-label">จำนวนวันจริง:</div><div class="detail-value" id="hd-actual-days" style="font-weight: bold; color: #10b981;"></div></div>
                    <div class="detail-row"><div class="detail-label">วันที่ทำรายการ/หัก:</div><div class="detail-value" id="hd-deduct-dates" style="font-size: 0.9em; color: #cbd5e1;"></div></div>
                    <div id="hd-holiday-zone" style="display: none; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.25); padding: 12px; border-radius: 10px; margin: 12px 0;">
                        <div style="display: flex; justify-content: space-between; color: #fca5a5; font-weight: 600; margin-bottom: 5px;">
                            <span>วันหยุดคั่นระหว่างลา:</span><span id="hd-total-holidays"></span>
                        </div>
                        <div style="font-size: 0.85em; color: #fca5a5;"><span>รายการวันหยุด: </span><span id="hd-holiday-found"></span></div>
                    </div>
                    <div class="detail-row"><div class="detail-label">ยื่นเมื่อ:</div><div class="detail-value" id="hd-timestamp" style="font-size: 0.9em; color: #94a3b8;"></div></div>
                    <div class="detail-row"><div class="detail-label">สถานะ:</div><div class="detail-value" id="hd-status" style="font-weight: bold;"></div></div>
                    <div style="margin-top: 15px;">
                        <div style="color: var(--text-muted); font-weight: 500; margin-bottom: 8px;">เหตุผล / รายละเอียด:</div>
                        <div id="hd-reason" style="background: rgba(0, 0, 0, 0.25); padding: 12px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.08); white-space: pre-wrap; color: #e2e8f0;"></div>
                    </div>
                    <div id="hd-action-zone" style="display: none; margin-top: 20px; padding-top: 15px; border-top: 1px dashed rgba(239, 68, 68, 0.3); text-align: right;">
                        <button id="hd-admin-cancel-btn" class="reject-btn" style="background: #ef4444; color: white; width: 100%; padding: 10px;">
                            <i class="fa-solid fa-ban"></i> ยกเลิกใบลานี้ (คืนโควต้าให้พนักงาน)
                        </button>
                    </div>
                </div>
                <div class="modal-footer">
                    <button onclick="closeHistoryModal()" style="background: rgba(255,255,255,0.1); color: white;">ปิดหน้าต่าง</button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', historyModalHTML);
    }

    if (!document.getElementById('holiday-manager-modal')) {
        const holidayModalHTML = `
        <div id="holiday-manager-modal" class="modal">
            <div class="modal-content holiday-modal-content" style="max-width: 750px !important; height: auto; max-height: 85vh;">
                <div class="modal-header">
                    <h2 id="holiday-modal-title"><i class="fa-solid fa-calendar-day"></i> จัดการวันหยุดประจำปี</h2>
                    <span class="close-btn" onclick="closeHolidayModal()">×</span>
                </div>
                <div class="modal-body holiday-modal-body" style="padding-right: 10px;">
                    <input type="hidden" id="edit-original-name">
                    <input type="hidden" id="edit-original-date">
                    <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: flex-end; margin-bottom: 20px; background: rgba(255,255,255,0.03); padding: 15px; border-radius: 12px; border: 1px solid var(--glass-border);">
                        <div style="flex: 1; min-width: 160px;">
                            <label style="display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 5px;">วันที่หยุด</label>
                            <input type="date" id="h-date" style="margin: 0;">
                        </div>
                        <div style="flex: 2; min-width: 200px;">
                            <label style="display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 5px;">ชื่อวันหยุด</label>
                            <input type="text" id="h-name" placeholder="เช่น วันสงกรานต์" style="margin: 0;">
                        </div>
                        <div style="display: flex; gap: 8px;">
                            <button id="btn-save-holiday" class="approve-btn" style="height: 42px;">เพิ่ม</button>
                            <button id="btn-cancel-edit" style="display: none; height: 42px; background: rgba(255,255,255,0.1); color: white;">ยกเลิก</button>
                        </div>
                    </div>
                    <div class="table-responsive-wrapper">
                        <table>
                            <thead><tr><th style="width: 150px;">วันที่</th><th>ชื่อวันหยุด</th><th style="width: 140px; text-align: center;">จัดการ</th></tr></thead>
                            <tbody id="holiday-modal-tbody"></tbody>
                        </table>
                    </div>
                </div>
                <div class="modal-footer">
                    <button onclick="closeHolidayModal()" style="background: rgba(255,255,255,0.1); color: white;">ปิด</button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', holidayModalHTML);
    }
}

async function initAdminApp() {
    if (!localStorage.getItem('sessionToken')) {
        document.body.innerHTML = `<div style="text-align: center; padding: 40px; color: white;"><h2>เข้าถึงไม่ได้</h2><a href="login.html" style="background-color: #10b981; color: white; padding: 10px 20px; border-radius:8px; text-decoration:none;">ไปที่หน้าล็อกอิน</a></div>`;
        return;
    }

    if (localStorage.getItem('userRole') !== 'admin') {
        window.location.replace('index.html');
        return;
    }

    ensureAdminModalsExist();
    document.querySelector('.container').style.display = 'block';

    document.querySelectorAll(".tab-button").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
    document.querySelectorAll(".sub-tab-button").forEach(b => b.addEventListener("click", () => showSubTab(b.dataset.subtab)));

    document.getElementById("select-all")?.addEventListener("change", toggleSelectAll);
    document.getElementById("approve-btn")?.addEventListener('click', () => processSelected('approve'));
    document.getElementById("reject-btn")?.addEventListener('click', () => processSelected('reject'));

    populateReportYears();
    document.getElementById("report-year-select")?.addEventListener("change", loadSummaryReport);
    document.getElementById("summary-search-input")?.addEventListener("keyup", filterSummaryTable);
    document.getElementById("summary-page-size")?.addEventListener("change", () => renderSummaryPage(1));
    document.getElementById("summary-prev-btn")?.addEventListener("click", () => renderSummaryPage(summaryCurrentPage - 1));
    document.getElementById("summary-next-btn")?.addEventListener("click", () => renderSummaryPage(summaryCurrentPage + 1));

    document.getElementById("load-manpower-btn")?.addEventListener("click", loadManpowerSummary);
    document.getElementById("manpower-campaign-select")?.addEventListener("change", loadManpowerSummary);
    document.getElementById("manpower-location-filter")?.addEventListener("change", renderManpowerTable);
    document.getElementById("manpower-group-filter")?.addEventListener("change", renderManpowerTable);
    document.getElementById("manpower-search-input")?.addEventListener("keyup", renderManpowerTable);

    document.querySelectorAll(".quick-filter-controls button").forEach(b => {
        b.addEventListener("click", function () {
            const p = this.dataset.period;
            if (p === 'custom') { toggleCustomRange(this); } else { quickSearch(p, this); }
        });
    });
    document.getElementById("custom-search-btn")?.addEventListener('click', searchByCustomRange);
    document.getElementById("results-per-page")?.addEventListener("change", () => loadHistoryPage(1, currentFilteredUserId));
    document.getElementById("prev-btn")?.addEventListener("click", () => loadHistoryPage(historyCurrentPage - 1, currentFilteredUserId));
    document.getElementById("next-btn")?.addEventListener("click", () => loadHistoryPage(historyCurrentPage + 1, currentFilteredUserId));

    document.getElementById("add-user-btn")?.addEventListener('click', () => openUserModal());
    document.getElementById("sync-btn")?.addEventListener('click', handleSyncHR);
    document.getElementById("user-status-filter")?.addEventListener("change", filterUsersTable);
    document.getElementById("user-search-input")?.addEventListener("keyup", filterUsersTable);
    document.getElementById("users-page-size")?.addEventListener("change", () => renderUsersTable(1));
    document.getElementById("users-prev-btn")?.addEventListener("click", () => renderUsersTable(usersCurrentPage - 1));
    document.getElementById("users-next-btn")?.addEventListener("click", () => renderUsersTable(usersCurrentPage + 1));

    document.getElementById('export-excel-btn')?.addEventListener('click', handleExportExcel);
    document.getElementById("reset-btn")?.addEventListener('click', confirmReset);
    document.getElementById("btn-save-holiday")?.addEventListener('click', saveHolidayLogic);
    document.getElementById("btn-cancel-edit")?.addEventListener('click', resetHolidayForm);

    document.getElementById("btn-save-campaign")?.addEventListener('click', saveCampaignLogic);
    document.getElementById("btn-cancel-campaign")?.addEventListener('click', resetCampaignForm);

    document.querySelector("#user-modal .close-btn")?.addEventListener('click', closeUserModal);
    document.getElementById("modal-cancel-btn")?.addEventListener('click', closeUserModal);
    document.getElementById("modal-save-btn")?.addEventListener('click', saveUser);

    document.getElementById("save-base-saturday-btn")?.addEventListener('click', saveBaseSaturday);

    populateYearSelect();
    showTab("pending");
}

document.addEventListener('DOMContentLoaded', initAdminApp);

function showTab(tabName) {
    document.querySelectorAll(".tab-content").forEach(el => { el.style.display = "none"; el.classList.remove("active"); });
    document.querySelectorAll(".tab-button").forEach(el => el.classList.remove("active"));

    const tabToShow = document.getElementById(tabName);
    const buttonToActivate = document.querySelector(`.tab-button[data-tab='${tabName}']`);

    if (tabToShow) {
        tabToShow.style.display = "block";
        requestAnimationFrame(() => { tabToShow.classList.add("active"); });
    }
    if (buttonToActivate) buttonToActivate.classList.add("active");

    if (tabName === "pending" && tabToShow.dataset.loaded !== 'true') loadPendingRequests();
    if (tabName === "users" && !tabToShow.dataset.loaded) loadUsers();
    if (tabName === "reports") {
        const activeSubBtn = document.querySelector(".sub-tab-button.active");
        const activeSubId = activeSubBtn ? activeSubBtn.dataset.subtab : "sub-manpower";
        showSubTab(activeSubId);
    }
    if (tabName === "settings") {
        loadHolidayCampaigns(false);
        loadHolidayYears();
        loadBaseSaturday();
    }

    if (tabToShow) tabToShow.dataset.loaded = 'true';
}

function showSubTab(subTabId) {
    document.querySelectorAll(".sub-tab-content").forEach(el => { el.style.display = "none"; el.classList.remove("active"); });
    document.querySelectorAll(".sub-tab-button").forEach(el => el.classList.remove("active"));

    const target = document.getElementById(subTabId);
    const btn = document.querySelector(`.sub-tab-button[data-subtab='${subTabId}']`);

    if (target) {
        target.style.display = "block";
        requestAnimationFrame(() => { target.classList.add("active"); });
    }
    if (btn) btn.classList.add("active");

    if (subTabId === "sub-manpower") {
        loadHolidayCampaigns(true);
    } else if (subTabId === "sub-summary" && target && target.dataset.loaded !== 'true') {
        loadSummaryReport();
        target.dataset.loaded = 'true';
    } else if (subTabId === "sub-history" && target && target.dataset.loaded !== 'true') {
        quickSearch('week', document.querySelector(".quick-filter-controls button[data-period='week']"));
        target.dataset.loaded = 'true';
    }
}

async function loadHolidayCampaigns(autoLoadManpower = false) {
    const tbody = document.getElementById('holiday-campaigns-tbody');
    const select = document.getElementById('manpower-campaign-select');
    if (tbody) tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px; color:#94a3b8;">กำลังโหลด...</td></tr>';

    try {
        const res = await apiCall('getHolidayCampaignsAdmin');
        if (!res.success) return;
        allCampaignsData = res.data || [];

        if (tbody) {
            tbody.innerHTML = '';
            if (allCampaignsData.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px; color:#94a3b8;">ยังไม่มีรายการเทศกาล</td></tr>';
            } else {
                allCampaignsData.forEach(c => {
                    const tr = document.createElement('tr');
                    const statusBadge = c.isActive
                        ? '<span class="badge-mp badge-ready">เปิดแสดง Popup</span>'
                        : '<span class="badge-mp badge-notready">ปิดอยู่</span>';
                    const toggleBtnText = c.isActive ? 'ปิด Popup' : 'เปิด Popup';
                    const toggleBtnClass = c.isActive ? 'edit-btn' : 'approve-btn';

                    tr.innerHTML = `
                        <td style="font-weight:600;">${c.campaignName}</td>
                        <td class="date-col">${c.startDate} ถึง ${c.endDate}</td>
                        <td>${statusBadge}</td>
                        <td style="text-align:center;">
                            <div style="display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">
                                <button class="${toggleBtnClass}" style="padding:4px 10px; font-size:12px;" onclick="toggleCampaignActive('${c.campaignId}', ${!c.isActive})">${toggleBtnText}</button>
                                <button class="edit-btn" style="padding:4px 10px; font-size:12px;" onclick='prepareEditCampaign(${JSON.stringify(c)})'><i class="fa-solid fa-pen"></i></button>
                                <button class="delete-btn" style="padding:4px 10px; font-size:12px;" onclick="deleteCampaignFunc('${c.campaignId}', '${c.campaignName.replace(/'/g, "\\'")}')"><i class="fa-solid fa-trash"></i></button>
                            </div>
                        </td>
                    `;
                    tbody.appendChild(tr);
                });
            }
        }

        if (select) {
            const prevVal = select.value;
            select.innerHTML = '';
            if (allCampaignsData.length === 0) {
                select.add(new Option('-- ยังไม่มีเทศกาล --', ''));
            } else {
                allCampaignsData.forEach(c => {
                    const label = `${c.campaignName} (${c.startDate} - ${c.endDate})${c.isActive ? ' [Active]' : ''}`;
                    select.add(new Option(label, c.campaignId));
                });
                if (prevVal && allCampaignsData.some(c => c.campaignId === prevVal)) {
                    select.value = prevVal;
                } else {
                    const activeOne = allCampaignsData.find(c => c.isActive);
                    if (activeOne) select.value = activeOne.campaignId;
                }
                if (autoLoadManpower) {
                    loadManpowerSummary();
                }
            }
        }
    } catch (e) {}
}

function prepareEditCampaign(camp) {
    document.getElementById('camp-id-edit').value = camp.campaignId;
    document.getElementById('camp-name').value = camp.campaignName;
    document.getElementById('camp-start').value = camp.startDate;
    document.getElementById('camp-end').value = camp.endDate;
    document.getElementById('camp-active').checked = !!camp.isActive;

    const btn = document.getElementById('btn-save-campaign');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> บันทึกการแก้ไข';
    const cancelBtn = document.getElementById('btn-cancel-campaign');
    if (cancelBtn) cancelBtn.style.display = 'inline-flex';
}

function resetCampaignForm() {
    document.getElementById('camp-id-edit').value = '';
    document.getElementById('camp-name').value = '';
    document.getElementById('camp-start').value = '';
    document.getElementById('camp-end').value = '';
    document.getElementById('camp-active').checked = true;

    const btn = document.getElementById('btn-save-campaign');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-check"></i> ยืนยันเทศกาล';
    const cancelBtn = document.getElementById('btn-cancel-campaign');
    if (cancelBtn) cancelBtn.style.display = 'none';
}

async function saveCampaignLogic() {
    const payload = {
        campaignId: document.getElementById('camp-id-edit').value,
        campaignName: document.getElementById('camp-name').value.trim(),
        startDate: document.getElementById('camp-start').value,
        endDate: document.getElementById('camp-end').value,
        isActive: document.getElementById('camp-active').checked
    };

    if (!payload.campaignName || !payload.startDate || !payload.endDate) {
        Swal.fire('ข้อมูลไม่ครบ', 'กรุณากรอกชื่อเทศกาล วันเริ่ม และวันสิ้นสุดให้ครบถ้วน', 'warning');
        return;
    }

    Swal.fire({ title: 'กำลังบันทึก...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
        const res = await apiCall('saveHolidayCampaign', payload);
        if (res.success) {
            Swal.fire('สำเร็จ', res.message, 'success');
            resetCampaignForm();
            loadHolidayCampaigns(false);
        } else {
            Swal.fire('ผิดพลาด', res.message, 'error');
        }
    } catch (e) {
        Swal.fire('Error', e.message, 'error');
    }
}

async function toggleCampaignActive(campaignId, makeActive) {
    Swal.fire({ title: 'กำลังอัปเดต...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
        const res = await apiCall('toggleHolidayCampaignActive', { campaignId: campaignId, isActive: makeActive });
        if (res.success) {
            Swal.fire('สำเร็จ', res.message, 'success');
            loadHolidayCampaigns(false);
        } else {
            Swal.fire('ผิดพลาด', res.message, 'error');
        }
    } catch (e) {
        Swal.fire('Error', e.message, 'error');
    }
}

function deleteCampaignFunc(campaignId, name) {
    Swal.fire({
        title: `ลบเทศกาล '${name}'?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'ลบ',
        cancelButtonText: 'ยกเลิก'
    }).then(async r => {
        if (r.isConfirmed) {
            try {
                const res = await apiCall('deleteHolidayCampaign', { campaignId: campaignId });
                if (res.success) {
                    Swal.fire('ลบแล้ว', res.message, 'success');
                    loadHolidayCampaigns(false);
                } else {
                    Swal.fire('ผิดพลาด', res.message, 'error');
                }
            } catch (e) {}
        }
    });
}

async function loadManpowerSummary() {
    const campaignId = document.getElementById('manpower-campaign-select')?.value;
    const tbody = document.getElementById('manpower-tbody');
    if (!campaignId) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:25px; color:#94a3b8;">กรุณาเพิ่มเทศกาลในแท็บตั้งค่าก่อน</td></tr>';
        return;
    }

    if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:25px; color:#94a3b8;">กำลังประมวลผล Manpower...</td></tr>';

    try {
        const res = await apiCall('getHolidayManpowerSummary', { campaignId: campaignId });
        if (!res.success) {
            if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:25px; color:#fca5a5;">${res.message}</td></tr>`;
            return;
        }

        const locSelect = document.getElementById('manpower-location-filter');
        if (locSelect) {
            const prevLoc = locSelect.value || 'ALL';
            locSelect.innerHTML = '';
            locSelect.add(new Option('ทุกลาน', 'ALL'));
            (res.data.locations || []).forEach(loc => {
                locSelect.add(new Option(loc, loc));
            });
            locSelect.add(new Option('ยังไม่ระบุลาน', 'UNSPECIFIED'));
            if (Array.from(locSelect.options).some(o => o.value === prevLoc)) {
                locSelect.value = prevLoc;
            }
        }

        currentManpowerRows = res.data.rows || [];
        renderManpowerTable();
    } catch (e) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:25px; color:#fca5a5;">${e.message}</td></tr>`;
    }
}

function renderManpowerTable() {
    const tbody = document.getElementById('manpower-tbody');
    if (!tbody) return;

    const locFilter = document.getElementById('manpower-location-filter')?.value || 'ALL';
    const groupFilter = document.getElementById('manpower-group-filter')?.value || 'ALL';
    const searchTxt = (document.getElementById('manpower-search-input')?.value || '').toLowerCase().trim();

    const rowsByLocation = currentManpowerRows.filter(r => {
        const loc = String(r.location || '').trim();
        if (locFilter === 'ALL') return true;
        if (locFilter === 'UNSPECIFIED') return !loc;
        return loc === locFilter;
    });

    let cReady = 0, cNotReady = 0, cLeave = 0, cMissing = 0, cNoResp = 0;
    rowsByLocation.forEach(r => {
        if (r.categoryKey === 'ready_work') cReady++;
        else if (r.categoryKey === 'not_ready') cNotReady++;
        else if (r.categoryKey === 'extra_leave') {
            cLeave++;
            if (r.missingLeave) cMissing++;
        } else {
            cNoResp++;
        }
    });

    document.getElementById('mp-stat-ready').innerText = cReady;
    document.getElementById('mp-stat-notready').innerText = cNotReady;
    document.getElementById('mp-stat-leave').innerText = cLeave;
    const missingEl = document.getElementById('mp-stat-missing');
    if (missingEl) missingEl.innerText = cMissing;
    document.getElementById('mp-stat-noresp').innerText = cNoResp;

    const filtered = rowsByLocation.filter(r => {
        const matchGroup = (groupFilter === 'ALL')
            || (groupFilter === 'missing_leave' ? !!r.missingLeave : r.categoryKey === groupFilter);
        const matchText = !searchTxt
            || String(r.fullName || '').toLowerCase().includes(searchTxt)
            || String(r.empCode || '').toLowerCase().includes(searchTxt)
            || String(r.location || '').toLowerCase().includes(searchTxt);
        return matchGroup && matchText;
    });

    tbody.innerHTML = '';
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:25px; color:#94a3b8;">ไม่พบข้อมูลตามเงื่อนไข</td></tr>';
        return;
    }

    filtered.forEach(r => {
        let badgeCls = 'badge-notready';
        if (r.missingLeave) badgeCls = 'badge-missing';
        else if (r.categoryKey === 'ready_work') badgeCls = 'badge-ready';
        else if (r.categoryKey === 'extra_leave') badgeCls = 'badge-leave';
        else if (r.categoryKey === 'no_response') badgeCls = 'badge-noresp';

        const noteHtml = r.note ? `<div style="font-size:0.85em; color:#93c5fd; margin-top:4px;">หมายเหตุ: ${r.note}</div>` : '';
        const pendingTag = r.hasPending ? ' <span style="color:#fde047; font-size:0.8em;">(มีรออนุมัติ)</span>' : '';
        const locDisplay = r.location ? r.location : '<span style="color:#64748b;">ยังไม่ระบุ</span>';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="font-family:monospace; color:#94a3b8;">${r.empCode}</td>
            <td style="font-weight:600;">${r.fullName}</td>
            <td style="font-size:0.88em; color:#93c5fd;">${locDisplay}</td>
            <td><span class="badge-mp ${badgeCls}">${r.categoryLabel}</span></td>
            <td style="font-size:0.9em; color:#cbd5e1;">${r.leaveBreakdown}</td>
            <td style="font-weight:700; color:${r.totalLeaveDays > 0 ? '#fcd34d' : '#94a3b8'};">${r.totalLeaveDays > 0 ? r.totalLeaveDays + ' วัน' : '-'}</td>
            <td style="font-size:0.88em; color:#e2e8f0;">${r.leaveRangesText}${pendingTag}${noteHtml}</td>
        `;
        tbody.appendChild(tr);
    });
}

function handleSyncHR() {
    Swal.fire({
        title: 'ยืนยันการดึงข้อมูล?',
        html: `<div style="text-align:left; font-size:0.95em;">ระบบจะเชื่อมต่อ <b>HR Database</b> เพื่อ:<ul style="margin-top:5px; margin-bottom:5px; padding-left:20px;"><li>ดึงรหัสพนักงาน Active จาก HR อัตโนมัติ</li><li>รองรับคนลาออกแล้วเข้าใหม่ด้วยรหัสใหม่</li><li>ระงับรหัสเก่าที่ลาออกหรือไม่มีใน HR</li></ul></div>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'เริ่มดึงข้อมูล',
        cancelButtonText: 'ยกเลิก',
        confirmButtonColor: '#3b82f6',
        cancelButtonColor: '#475569',
        reverseButtons: true
    }).then(async (result) => {
        if (result.isConfirmed) {
            Swal.fire({ title: 'กำลังประมวลผล...', text: 'กรุณารอสักครู่', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            try {
                const res = await apiCall('syncUsersFromHR');
                if (res.success) {
                    Swal.fire('สำเร็จ!', res.message, 'success');
                    loadUsers();
                } else {
                    Swal.fire('เกิดข้อผิดพลาด', res.message, 'error');
                }
            } catch (err) {
                Swal.fire('Error', err.message, 'error');
            }
        }
    });
}

function populateReportYears() {
    const select = document.getElementById("report-year-select");
    const currentYear = new Date().getFullYear();
    select.innerHTML = "";
    for (let y = currentYear + 1; y >= 2024; y--) {
        const option = document.createElement("option");
        option.value = y;
        option.text = "ปี " + y;
        if (y === currentYear) option.selected = true;
        select.appendChild(option);
    }
}

async function loadHolidayYears() {
    const grid = document.getElementById('year-grid');
    const addBtn = grid.lastElementChild;
    grid.innerHTML = '';
    try {
        const res = await apiCall('getHolidayYears');
        if (res.success) {
            res.data.forEach(year => {
                const card = document.createElement('div');
                card.className = 'year-card';
                card.innerHTML = `<h3>${year}</h3><p style="color:#94a3b8; font-size:0.8em; margin:5px 0 0;">จัดการวันหยุด</p>`;
                card.onclick = () => openHolidayModal(year);
                grid.appendChild(card);
            });
        }
        grid.appendChild(addBtn);
    } catch (e) {}
}

async function loadBaseSaturday() {
    try {
        const res = await apiCall('getInitialAdminData');
        if (res.success && res.data.baseSaturdayOff) {
            document.getElementById('base-saturday-input').value = res.data.baseSaturdayOff;
        }
    } catch (e) {}
}

async function saveBaseSaturday() {
    const dateStr = document.getElementById('base-saturday-input').value;
    if (!dateStr) return Swal.fire('ข้อมูลไม่ครบ', 'กรุณาเลือกวันที่ก่อน', 'warning');

    Swal.fire({ title: 'กำลังบันทึก...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
        const res = await apiCall('updateBaseSaturdayOff', { dateStr: dateStr });
        if (res.success) Swal.fire('สำเร็จ', 'อัปเดตวันเสาร์หยุดตั้งต้นเรียบร้อยแล้ว', 'success');
        else Swal.fire('ผิดพลาด', res.message, 'error');
    } catch (e) {
        Swal.fire('Error', e.message, 'error');
    }
}

function openHolidayModal(year) {
    ensureAdminModalsExist();
    currentManageYear = year;
    document.getElementById('holiday-modal-title').innerText = `จัดการวันหยุดปี ${year}`;
    document.getElementById('holiday-manager-modal').style.display = 'block';
    resetHolidayForm();
    loadHolidaysForModal(year);
}

function closeHolidayModal() {
    const modal = document.getElementById('holiday-manager-modal');
    if (modal) modal.style.display = 'none';
    loadHolidayYears();
}

async function loadHolidaysForModal(year) {
    const tbody = document.getElementById('holiday-modal-tbody');
    tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:20px; color:#aaa;">กำลังโหลด...</td></tr>';
    try {
        const res = await apiCall('getHolidaysByYear', year);
        tbody.innerHTML = '';
        if (res.success && res.data.length > 0) {
            res.data.forEach(h => {
                const tr = document.createElement('tr');
                const dateStr = new Date(h.date).toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: 'numeric' });
                tr.innerHTML = `<td>${dateStr}</td><td>${h.name}</td><td style="text-align:center;"><div style="display:flex; gap:5px; justify-content:center;"><button class="edit-btn" style="padding:4px 10px; font-size:12px;" onclick='prepareEditHoliday(${JSON.stringify(h)})'>แก้ไข</button> <button class="delete-btn" style="padding:4px 10px; font-size:12px;" onclick="deleteHolidayFunc('${h.date}', '${h.name}')">ลบ</button></div></td>`;
                tbody.appendChild(tr);
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:#757575; padding:20px;">ยังไม่มีข้อมูล</td></tr>';
        }
    } catch (e) {}
}

function prepareEditHoliday(holiday) {
    document.getElementById('h-name').value = holiday.name;
    document.getElementById('h-date').value = holiday.date;
    document.getElementById('edit-original-name').value = holiday.name;
    document.getElementById('edit-original-date').value = holiday.date;
    const btn = document.getElementById('btn-save-holiday');
    btn.innerText = 'บันทึก';
    btn.classList.remove('approve-btn');
    btn.classList.add('edit-btn');
    document.getElementById('btn-cancel-edit').style.display = 'inline-block';
}

function resetHolidayForm() {
    document.getElementById('h-name').value = '';
    document.getElementById('h-date').value = '';
    document.getElementById('edit-original-name').value = '';
    document.getElementById('edit-original-date').value = '';
    const btn = document.getElementById('btn-save-holiday');
    if (btn) {
        btn.innerText = 'เพิ่ม';
        btn.classList.add('approve-btn');
        btn.classList.remove('edit-btn');
    }
    const cancelBtn = document.getElementById('btn-cancel-edit');
    if (cancelBtn) cancelBtn.style.display = 'none';
}

async function saveHolidayLogic() {
    const name = document.getElementById('h-name').value;
    const date = document.getElementById('h-date').value;
    const originalName = document.getElementById('edit-original-name').value;
    const originalDate = document.getElementById('edit-original-date').value;

    if (!name || !date) { Swal.fire('ข้อมูลไม่ครบ', 'กรุณากรอกข้อมูลให้ครบ', 'warning'); return; }

    const btn = document.getElementById('btn-save-holiday');
    btn.disabled = true;
    btn.innerText = '...';

    const payload = originalName ? { oldName: originalName, oldDate: originalDate, newName: name, newDate: date } : { name: name, date: date };
    const method = originalName ? 'editHoliday' : 'addHoliday';

    try {
        const res = await apiCall(method, payload);
        btn.disabled = false;
        if (res.success) {
            Swal.fire('สำเร็จ', res.message, 'success');
            resetHolidayForm();
            loadHolidaysForModal(currentManageYear);
        } else {
            Swal.fire('Error', res.message, 'error');
        }
    } catch (e) {
        btn.disabled = false;
    }
}

function deleteHolidayFunc(date, name) {
    Swal.fire({ title: `ลบ '${name}'?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async (r) => {
        if (r.isConfirmed) {
            try {
                const res = await apiCall('deleteHoliday', date);
                if (res.success) { Swal.fire('ลบแล้ว', res.message, 'success'); loadHolidaysForModal(currentManageYear); }
            } catch (e) {}
        }
    });
}

function showStatus(el, message, isSuccess) {
    if (!el) return;
    el.innerText = message;
    el.className = 'status-bar ' + (isSuccess ? 'success' : 'error');
    el.style.display = 'inline-block';
    setTimeout(() => { el.style.display = 'none'; }, 3000);
}

async function loadPendingRequests() {
    const tbody = document.getElementById("pending-requests-tbody");
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:30px; color:#aaa;">กำลังโหลด...</td></tr>';
    try {
        const res = await apiCall('getInitialAdminData');
        displayRequests(res);
    } catch (e) {}
}

function displayRequests(response) {
    const tbody = document.getElementById("pending-requests-tbody");
    tbody.innerHTML = "";

    if (!response.success) { handleLogout(); return; }

    const requests = response.data.pendingRequests;
    if (requests.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:30px; color:#aaa;">ไม่มีรายการรออนุมัติ</td></tr>';
        return;
    }

    requests.forEach(req => {
        const row = document.createElement("tr");
        const reasonText = req.reason || "-";
        const safeReasonEncoded = encodeURIComponent(reasonText);
        row.innerHTML = `
            <td data-label="เลือก"><input type="checkbox" class="request-checkbox" value="${req.requestID}" style="width:18px; height:18px;"></td>
            <td data-label="ID" style="font-family:monospace; color:#aaa;">${req.requestID}</td>
            <td data-label="ชื่อ">${req.fullName}</td>
            <td data-label="ประเภท"><span style="background:rgba(59, 130, 246, 0.15); color:#93c5fd; padding:3px 8px; border-radius:4px; font-size:0.85em;">${req.leaveType}</span></td>
            <td data-label="เริ่ม" class="date-col">${req.startDate}</td>
            <td data-label="สิ้นสุด" class="date-col">${req.endDate}</td>
            <td data-label="วัน" style="font-weight:bold;">${req.totalDays}</td>
            <td data-label="เหตุผล" class="truncate-cell" onclick="viewReason('${safeReasonEncoded}')">${reasonText}</td>
        `;
        tbody.appendChild(row);
    });
}

function viewReason(encodedText) {
    Swal.fire({ title: 'เหตุผลการลา', text: decodeURIComponent(encodedText), confirmButtonColor: '#3b82f6' });
}

function toggleSelectAll(event) {
    document.querySelectorAll("#pending .request-checkbox").forEach(cb => cb.checked = event.target.checked);
}

function processSelected(action) {
    const requestIds = Array.from(document.querySelectorAll("#pending .request-checkbox:checked")).map(cb => cb.value);
    if (requestIds.length === 0) { Swal.fire('แจ้งเตือน', 'กรุณาเลือกรายการก่อน', 'warning'); return; }

    Swal.fire({
        title: 'ยืนยันการทำรายการ',
        text: `ต้องการ ${action === 'approve' ? 'อนุมัติ' : 'ปฏิเสธ'} ${requestIds.length} รายการ?`,
        icon: 'question',
        showCancelButton: true
    }).then(async (r) => {
        if (r.isConfirmed) {
            const statusBar = document.getElementById("status-bar");
            showStatus(statusBar, "กำลังประมวลผล...", true);
            try {
                const method = action === 'approve' ? 'approveRequests' : 'rejectRequests';
                const res = await apiCall(method, requestIds);
                showStatus(statusBar, res.message, res.success);
                if (res.success) loadPendingRequests();
            } catch (e) {}
        }
    });
}

async function loadSummaryReport() {
    const tbody = document.getElementById("summary-tbody");
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:30px;">กำลังโหลด...</td></tr>';
    const selectedYear = document.getElementById("report-year-select").value;
    try {
        const res = await apiCall('getLeaveSummaryReport', selectedYear);
        if (res.success) { fullSummaryData = res.data; filterSummaryTable(); }
    } catch (e) {}
}

function filterSummaryTable() {
    const filter = document.getElementById('summary-search-input').value.toLowerCase();
    filteredSummaryData = fullSummaryData.filter(user => user.fullName.toLowerCase().includes(filter));
    renderSummaryPage(1);
}

function renderSummaryPage(page) {
    summaryCurrentPage = page;
    const pageSize = parseInt(document.getElementById("summary-page-size").value);
    const tbody = document.getElementById("summary-tbody");
    const pageInfo = document.getElementById("summary-page-info");
    const prevBtn = document.getElementById("summary-prev-btn");
    const nextBtn = document.getElementById("summary-next-btn");

    tbody.innerHTML = "";
    const totalRecords = filteredSummaryData.length;
    const totalPages = Math.ceil(totalRecords / pageSize) || 1;

    if (totalRecords === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:30px; color:#aaa;">ไม่พบข้อมูล</td></tr>';
        pageInfo.innerText = ""; return;
    }

    const pagedData = filteredSummaryData.slice((page - 1) * pageSize, page * pageSize);
    pagedData.forEach(user => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><a href="#" class="truncate-cell" onclick="showUserHistoryOnClick('${user.userID}', '${user.fullName}'); return false;">${user.fullName}</a></td>
            <td class="text-center">${user["ลาพักร้อน"]}</td>
            <td class="text-center">${user["ลากิจ (ไม่หักเงิน)"]}</td>
            <td class="text-center">${user["ลากิจ (หักเงิน)"]}</td>
            <td class="text-center">${user["ลาป่วย (ไม่มีใบรับรองแพทย์)"]}</td>
            <td class="text-center">${user["ลาป่วย (มีใบรับรองแพทย์)"]}</td>
            <td class="text-center">${user["ลาบวช"]}</td>
            <td class="text-center">${user["ลาช่วยภรรยาคลอดบุตร"]}</td>
            <td class="text-center">${user["ลาคลอด"]}</td>
        `;
        tbody.appendChild(row);
    });

    pageInfo.innerText = `หน้า ${summaryCurrentPage}/${totalPages}`;
    prevBtn.disabled = summaryCurrentPage === 1;
    nextBtn.disabled = summaryCurrentPage >= totalPages;
}

function showUserHistoryOnClick(userId, fullName) {
    const historyTab = document.getElementById('sub-history');
    if (historyTab) historyTab.dataset.loaded = 'true';
    showSubTab('sub-history');

    currentFilteredUserId = userId;
    document.getElementById('history-header').innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> ประวัติ: <span style="color:var(--primary)">${fullName}</span>`;
    const selectedYear = document.getElementById("report-year-select").value || new Date().getFullYear();
    currentSearchStartDate = `${selectedYear}-01-01`;
    currentSearchEndDate = `${selectedYear}-12-31`;
    document.querySelectorAll('.quick-filter-controls button').forEach(btn => btn.classList.remove('active'));
    document.getElementById('custom-range-controls').style.display = 'none';
    loadHistoryPage(1, userId);
}

function quickSearch(period, element) {
    currentFilteredUserId = null;
    document.querySelectorAll('.quick-filter-controls button').forEach(btn => btn.classList.remove('active'));
    if (element) element.classList.add('active');
    document.getElementById('custom-range-controls').style.display = 'none';

    const today = new Date(); let startDate, endDate;
    switch (period) {
        case 'today': startDate = new Date(new Date().setHours(0, 0, 0, 0)); endDate = new Date(new Date().setHours(23, 59, 59, 999)); break;
        case 'week': const day = today.getDay(); const diff = today.getDate() - day + (day === 0 ? -6 : 1); startDate = new Date(new Date().setDate(diff)); endDate = new Date(new Date(startDate).setDate(startDate.getDate() + 6)); break;
        case 'month': startDate = new Date(today.getFullYear(), today.getMonth(), 1); endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0); break;
        case 'year': startDate = new Date(today.getFullYear(), 0, 1); endDate = new Date(today.getFullYear(), 11, 31); break;
    }
    currentSearchStartDate = startDate.toLocaleDateString('en-CA');
    currentSearchEndDate = endDate.toLocaleDateString('en-CA');
    document.getElementById('history-header').innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> ประวัติการลา`;
    loadHistoryPage(1, null);
}

function toggleCustomRange(element) {
    document.querySelectorAll('.quick-filter-controls button').forEach(btn => btn.classList.remove('active'));
    if (element) element.classList.add('active');
    document.getElementById('custom-range-controls').style.display = 'flex';
}

function searchByCustomRange() {
    currentFilteredUserId = null;
    const startDate = document.getElementById("search-start").value;
    const endDate = document.getElementById("search-end").value;
    if (!startDate || !endDate) { Swal.fire('', 'เลือกช่วงวันให้ครบ', 'warning'); return; }
    currentSearchStartDate = startDate;
    currentSearchEndDate = endDate;
    document.getElementById('history-header').innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> ประวัติการลา`;
    loadHistoryPage(1, null);
}

async function loadHistoryPage(page, userId = null) {
    if (!currentSearchStartDate || !currentSearchEndDate) { quickSearch('month', document.querySelector('#qf-month')); return; }
    const pageSize = document.getElementById("results-per-page").value;
    historyCurrentPage = page;
    const tbody = document.getElementById("history-tbody");
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px; color:#aaa;">กำลังค้นหา...</td></tr>';
    const criteria = { startDate: currentSearchStartDate, endDate: currentSearchEndDate, page: page, pageSize: pageSize };
    if (userId) criteria.userID = userId;
    try {
        const res = await apiCall('searchLeaveHistory', criteria);
        displayHistory(res);
    } catch (e) {}
}

function displayHistory(response) {
    if (!response.success) { return; }
    const data = response.data;
    currentHistoryList = data.data;
    const tbody = document.getElementById("history-tbody"),
        pageInfo = document.getElementById("page-info"),
        prevBtn = document.getElementById("prev-btn"),
        nextBtn = document.getElementById("next-btn"),
        pageSize = parseInt(document.getElementById("results-per-page").value);

    tbody.innerHTML = "";
    if (0 === data.totalRecords) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px; color:#aaa;">ไม่พบข้อมูล</td></tr>';
        pageInfo.innerText = ""; return;
    }
    const totalPages = Math.ceil(data.totalRecords / pageSize) || 1;

    data.data.forEach((item, index) => {
        const row = document.createElement("tr");
        row.className = "clickable-row";
        row.onclick = () => openHistoryDetail(index);
        const reasonText = item.reason || "-";
        row.innerHTML = `
            <td data-label="ID" style="font-family:monospace; color:#aaa;">${item.requestID}</td>
            <td data-label="ชื่อ-สกุล">${item.fullName}</td>
            <td data-label="ประเภท"><span style="font-size:0.9em;">${item.leaveType}</span></td>
            <td data-label="เริ่ม" class="date-col">${item.startDate}</td>
            <td data-label="สิ้นสุด" class="date-col">${item.endDate}</td>
            <td data-label="สาเหตุการลา" class="truncate-cell">${reasonText}</td>
        `;
        tbody.appendChild(row);
    });

    pageInfo.innerText = `หน้า ${historyCurrentPage}/${totalPages}`;
    prevBtn.disabled = 1 === historyCurrentPage;
    nextBtn.disabled = historyCurrentPage >= totalPages;
}

function openHistoryDetail(index) {
    ensureAdminModalsExist();
    const item = currentHistoryList[index];
    if (!item) return;

    document.getElementById('hd-id').innerText = item.requestID;
    document.getElementById('hd-name').innerText = item.fullName;
    document.getElementById('hd-type').innerText = item.leaveType + (item.leaveUnit ? ` (${item.leaveUnit})` : '');
    document.getElementById('hd-date-range').innerText = `${item.startDate} ถึง ${item.endDate}`;
    document.getElementById('hd-location').innerText = item.location || '-';
    document.getElementById('hd-actual-days').innerText = item.actualDays + " วัน";
    document.getElementById('hd-deduct-dates').innerText = item.deductionDates || "-";

    const holZone = document.getElementById('hd-holiday-zone');
    if (item.holidayCount > 0) {
        holZone.style.display = 'block';
        document.getElementById('hd-total-holidays').innerText = item.holidayCount + " วัน";
        document.getElementById('hd-holiday-found').innerText = item.holidayFound || "-";
    } else {
        holZone.style.display = 'none';
    }

    document.getElementById('hd-timestamp').innerText = item.timestamp;
    const statusEl = document.getElementById('hd-status');
    statusEl.innerText = item.status;
    statusEl.style.color = (item.status === 'Approved') ? '#10b981' : (item.status === 'Rejected' || item.status === 'Canceled') ? '#ef4444' : '#f59e0b';
    document.getElementById('hd-reason').innerText = item.reason || '-';

    const actionZone = document.getElementById('hd-action-zone');
    const cancelBtn = document.getElementById('hd-admin-cancel-btn');
    if (item.status === 'Approved') {
        actionZone.style.display = 'block';
        cancelBtn.onclick = () => adminCancelApprovedLeave(item.requestID, item.fullName);
    } else {
        actionZone.style.display = 'none';
    }
    document.getElementById('history-detail-modal').style.display = 'block';
}

function closeHistoryModal() {
    const modal = document.getElementById('history-detail-modal');
    if (modal) modal.style.display = 'none';
}

function adminCancelApprovedLeave(requestID, fullName) {
    Swal.fire({
        title: 'ยกเลิกใบลา?',
        text: `ของ ${fullName} (ID: ${requestID})`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'ยืนยันยกเลิก',
        cancelButtonText: 'ปิด'
    }).then(async r => {
        if (r.isConfirmed) {
            closeHistoryModal();
            Swal.fire({ title: 'กำลังประมวลผล', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            try {
                const res = await apiCall('adminCancelLeave', requestID);
                Swal.fire(res.success ? 'เรียบร้อย' : 'ผิดพลาด', res.message, res.success ? 'success' : 'error');
                if (res.success) {
                    loadSummaryReport();
                    loadHistoryPage(historyCurrentPage, currentFilteredUserId);
                }
            } catch (e) {
                Swal.fire('Error', e.message, 'error');
            }
        }
    });
}

async function loadUsers() {
    const tbody = document.getElementById("users-tbody");
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:30px; color:#aaa;">กำลังโหลด...</td></tr>';
    try {
        const res = await apiCall('getUsers');
        if (res.success) { allUsersData = res.data; filterUsersTable(); }
    } catch (e) {}
}

function filterUsersTable() {
    const filter = document.getElementById('user-search-input').value.toLowerCase();
    const statusFilter = document.getElementById('user-status-filter')?.value || 'Active';

    filteredUsersData = allUsersData.filter(user => {
        const uID = String(user.userID || "").toLowerCase();
        const uUsername = String(user.username || "").toLowerCase();
        const uName = String(user.fullName || "").toLowerCase();
        const uNick = String(user.nickname || "").toLowerCase();
        const uStatus = (user.status === 'Disabled') ? 'Disabled' : 'Active';

        const matchText = uID.includes(filter) || uUsername.includes(filter) || uName.includes(filter) || uNick.includes(filter);
        const matchStatus = (statusFilter === 'ALL') || (uStatus === statusFilter);
        return matchText && matchStatus;
    });
    renderUsersTable(1);
}

function renderUsersTable(page) {
    usersCurrentPage = page;
    const pageSizeStr = document.getElementById("users-page-size").value;
    const tbody = document.getElementById("users-tbody");
    const pageInfo = document.getElementById("users-page-info");
    const prevBtn = document.getElementById("users-prev-btn");
    const nextBtn = document.getElementById("users-next-btn");
    tbody.innerHTML = "";
    const totalRecords = filteredUsersData.length;

    if (totalRecords === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:20px; color:#aaa;">ไม่พบข้อมูล</td></tr>';
        pageInfo.innerText = ""; return;
    }

    let pagedData = [], totalPages = 1;
    if (pageSizeStr === 'all') {
        pagedData = filteredUsersData;
    } else {
        const pageSize = parseInt(pageSizeStr);
        totalPages = Math.ceil(totalRecords / pageSize) || 1;
        if (usersCurrentPage > totalPages) usersCurrentPage = totalPages;
        const startIndex = (usersCurrentPage - 1) * pageSize;
        pagedData = filteredUsersData.slice(startIndex, startIndex + pageSize);
    }

    pagedData.forEach(user => {
        const row = document.createElement("tr");
        let displayName = user.fullName;
        if (user.nickname) { displayName += " (" + user.nickname + ")"; }
        let statusColor = (user.status === 'Disabled') ? '#ef4444' : '#10b981';
        row.innerHTML = `
            <td data-label="UserID" style="font-family:monospace;">${user.userID}</td>
            <td data-label="ชื่อ-สกุล">${displayName}</td>
            <td data-label="Username">${user.username}</td>
            <td data-label="เพศ">${user.gender}</td>
            <td data-label="พักร้อน">${user.vacationQuota}</td>
            <td data-label="กิจ(หัก)">${user.personalLeaveDeductQuota}</td>
            <td data-label="Admin">${user.isAdmin ? '<i class="fa-solid fa-check" style="color:#10b981;"></i>' : '-'}</td>
            <td data-label="สถานะ" style="font-weight:bold; color:${statusColor}">${user.status || 'Active'}</td>
            <td data-label="จัดการ">
                <button class="edit-btn" style="padding:4px 8px; font-size:12px;"><i class="fa-solid fa-pen"></i></button>
                <button class="delete-btn" style="padding:4px 8px; font-size:12px;"><i class="fa-solid fa-trash"></i></button>
            </td>
        `;
        row.querySelector(".edit-btn").onclick = () => openUserModal(user);
        row.querySelector(".delete-btn").onclick = () => confirmDeleteUser(user.userID, user.fullName);
        tbody.appendChild(row);
    });

    pageInfo.innerText = `หน้า ${usersCurrentPage}/${totalPages}`;
    if (pageSizeStr === 'all') {
        prevBtn.disabled = true; nextBtn.disabled = true;
    } else {
        prevBtn.disabled = usersCurrentPage === 1; nextBtn.disabled = usersCurrentPage >= totalPages;
    }
}

function openUserModal(user = null) {
    const modal = document.getElementById("user-modal");
    modal.style.display = "block";
    const title = modal.querySelector("#modal-title"),
        userIdField = modal.querySelector("#user-id-edit"),
        fullNameField = modal.querySelector("#user-fullName"),
        nicknameField = modal.querySelector("#user-nickname"),
        usernameField = modal.querySelector("#user-username"),
        passwordField = modal.querySelector("#user-password"),
        genderField = modal.querySelector("#user-gender"),
        isAdminField = modal.querySelector("#user-isAdmin"),
        vacationQuotaField = modal.querySelector("#user-vacationQuota"),
        personalLeaveDeductQuotaField = modal.querySelector("#user-personalLeaveDeductQuota"),
        canSwapHolidayField = modal.querySelector("#user-canSwapHoliday"),
        isAltSatUserField = modal.querySelector("#user-isAltSat");

    if (user) {
        title.innerText = "แก้ไขข้อมูล";
        userIdField.value = user.userID;
        fullNameField.value = user.fullName;
        nicknameField.value = user.nickname || "";
        usernameField.value = user.username;
        usernameField.disabled = true;
        genderField.value = user.gender;
        isAdminField.checked = user.isAdmin;
        vacationQuotaField.value = user.vacationQuota;
        personalLeaveDeductQuotaField.value = user.personalLeaveDeductQuota;
        passwordField.value = "";
        canSwapHolidayField.checked = user.canSwapHoliday;
        isAltSatUserField.checked = user.isAltSatUser;
    } else {
        title.innerText = "เพิ่มผู้ใช้";
        userIdField.value = "";
        fullNameField.value = "";
        nicknameField.value = "";
        usernameField.value = "";
        usernameField.disabled = false;
        passwordField.value = "";
        genderField.value = "ชาย";
        isAdminField.checked = false;
        vacationQuotaField.value = "6";
        personalLeaveDeductQuotaField.value = "30";
        canSwapHolidayField.checked = false;
        isAltSatUserField.checked = false;
    }
}

function closeUserModal() {
    document.getElementById("user-modal").style.display = "none";
}

async function saveUser() {
    const userData = {
        userID: document.getElementById("user-id-edit").value,
        fullName: document.getElementById("user-fullName").value,
        nickname: document.getElementById("user-nickname").value,
        username: document.getElementById("user-username").value,
        password: document.getElementById("user-password").value,
        gender: document.getElementById("user-gender").value,
        isAdmin: document.getElementById("user-isAdmin").checked,
        vacationQuota: document.getElementById("user-vacationQuota").value,
        personalLeaveDeductQuota: document.getElementById("user-personalLeaveDeductQuota").value,
        canSwapHoliday: document.getElementById("user-canSwapHoliday").checked,
        isAltSatUser: document.getElementById("user-isAltSat").checked
    };

    if (!userData.fullName || !userData.username) { Swal.fire('', 'ข้อมูลไม่ครบ', 'warning'); return; }
    const serverFunction = userData.userID ? "updateUser" : "addUser";
    if (serverFunction === 'addUser' && !userData.password) { Swal.fire('', 'กรุณาตั้งรหัสผ่าน', 'warning'); return; }

    try {
        const res = await apiCall(serverFunction, userData);
        Swal.fire('สำเร็จ', res.message, 'success');
        if (res.success) { closeUserModal(); loadUsers(); }
    } catch (e) { Swal.fire('Error', e.message, 'error'); }
}

function confirmDeleteUser(userID, fullName) {
    Swal.fire({ title: `ลบ '${fullName}'?`, icon: 'warning', showCancelButton: true, confirmButtonColor: '#d33' }).then(async r => {
        if (r.isConfirmed) {
            try {
                const res = await apiCall('deleteUser', userID);
                Swal.fire('ลบแล้ว', res.message, 'success');
                if (res.success) loadUsers();
            } catch (e) {}
        }
    });
}

function populateYearSelect() {
    const select = document.getElementById("reset-year-select");
    const currentYear = new Date().getFullYear();
    [currentYear - 1, currentYear].forEach(year => {
        const option = document.createElement("option");
        option.value = year; option.text = year;
        if (year === currentYear - 1) option.selected = true;
        select.appendChild(option);
    });
}

function confirmReset() {
    const selectedYear = document.getElementById("reset-year-select").value;
    Swal.fire({
        title: `รีเซ็ตข้อมูลปี ${selectedYear}?`,
        html: `ข้อมูลเก่าจะถูกย้ายไปเก็บถาวร<br>และชีตจะถูกเตรียมพร้อมสำหรับปีใหม่`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'ยืนยันการรีเซ็ต'
    }).then(async r => {
        if (r.isConfirmed) {
            Swal.fire({ title: 'กำลังประมวลผล', didOpen: () => Swal.showLoading() });
            try {
                const res = await apiCall('performAnnualLeaveReset', parseInt(selectedYear));
                Swal.fire('เสร็จสิ้น', res.message, 'success');
                if (res.success) { loadPendingRequests(); loadSummaryReport(); }
            } catch (e) {}
        }
    });
}

async function handleExportExcel() {
    const start = document.getElementById('export-start-date').value;
    const end = document.getElementById('export-end-date').value;

    if (!start || !end) { Swal.fire('แจ้งเตือน', 'กรุณาเลือกตั้งแต่วันที่ และ ถึงวันที่ ให้ครบถ้วน', 'warning'); return; }

    const sDate = new Date(start); const eDate = new Date(end);
    const diffDays = Math.ceil(Math.abs(eDate - sDate) / (1000 * 60 * 60 * 24));

    if (diffDays > 60) { Swal.fire('แจ้งเตือน', 'ช่วงเวลาการดึงข้อมูลต้องไม่เกิน 60 วัน เพื่อป้องกันระบบค้าง', 'warning'); return; }

    const btn = document.getElementById('export-excel-btn');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังโหลด...';
    btn.disabled = true;

    try {
        const res = await apiCall('exportLeaveDailySummary', { start: start, end: end });
        btn.innerHTML = originalText;
        btn.disabled = false;

        if (res.success) {
            try {
                const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.style.display = 'none';
                link.href = url;
                link.download = res.filename;

                document.body.appendChild(link);
                link.click();
                setTimeout(() => { document.body.removeChild(link); window.URL.revokeObjectURL(url); }, 15000);

                Swal.fire('สำเร็จ', 'ดาวน์โหลดรายงานเรียบร้อยแล้ว', 'success');
            } catch (e) { Swal.fire('Error', 'ไม่สามารถสร้างไฟล์ได้: ' + e.message, 'error'); }
        } else { Swal.fire('Error', res.message, 'error'); }
    } catch (err) {
        btn.innerHTML = originalText;
        btn.disabled = false;
        Swal.fire('Error', err.message, 'error');
    }
}