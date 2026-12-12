let userDetails = {};
let holidayDataMap = [];
let myHistoryData = [];
let needFutureSwapDate = false;
let activeHolidayCampaign = null;
let allLocationsList = [];

const HOLIDAY_CHOICE_LABELS = {
    READY_WORK: '1. หยุดตามวันหยุด พร้อมรับงาน',
    NOT_READY: '2. หยุดตามวันหยุด ไม่พร้อมรับงาน',
    LEAVE_BEFORE: '3. ลาก่อนวันหยุด (ให้ลงลาเลย)',
    LEAVE_AFTER: '4. ลาหลังวันหยุด (ให้ลงลาเลย)',
    LEAVE_BOTH: '5. ลาก่อนและหลัง'
};

function handleLogout() {
    localStorage.removeItem('sessionToken');
    localStorage.removeItem('userRole');
    sessionStorage.removeItem('leaveRulesRead');
    window.location.href = "login.html";
}

document.addEventListener('DOMContentLoaded', () => {
    if (!localStorage.getItem('sessionToken')) {
        document.body.innerHTML = `
            <div style="text-align:center; padding:50px; color:white; font-family:'Prompt';">
                <h2><i class="fa-solid fa-triangle-exclamation"></i> เซสชันไม่ถูกต้อง</h2><br>
                <a href="login.html" style="background:#10b981; color:white; padding:10px 20px; text-decoration:none; border-radius:50px;">ล็อกอินใหม่</a>
            </div>`;
        return;
    }

    if (localStorage.getItem('userRole') === 'admin') {
        window.location.replace('admin.html');
        return;
    }

    injectMobileStyles();
    injectCaptureTemplate();
    createModalOnTheFly();
    initCustomSelects();
    injectFlatpickr();
    initializePage();
    setupEventListeners();
});

function injectCaptureTemplate() {
    if (document.getElementById('hidden-capture-frame')) {
        return;
    }

    const div = document.createElement('div');
    div.id = 'hidden-capture-frame';
    div.style.cssText = `position: fixed; top: 0; left: -9999px; width: 375px; min-height: 500px; background-color: white; border: 4px solid #10b981; border-radius: 20px; padding: 25px; box-sizing: border-box; font-family: 'Prompt', sans-serif; color: #333; z-index: 1;`;
    div.innerHTML = `
        <div style="text-align:center; margin-bottom:20px;">
            <h2 style="color:#10b981; margin:0; font-size:26px; font-weight:800;">VKT LEAVE PASS</h2>
            <p style="color:#777; margin:5px 0 0 0; font-size:12px;">ระบบจัดการการลา VKT & TRANSPORT</p>
        </div>
        <hr style="border:0; border-top:2px dashed #10b981; margin-bottom:20px;">
        <div id="capture-content" style="font-size:14px; line-height:1.6;"></div>
        <hr style="border:0; border-top:2px dashed #10b981; margin:20px 0;">
        <div style="text-align:right; font-size:10px; color:#999;">ออกโดยระบบออนไลน์เมื่อ: <span id="capture-timestamp"></span></div>
    `;
    document.body.appendChild(div);
}

function injectMobileStyles() {
    const style = document.createElement('style');
    style.innerHTML = `
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: #475569; border-radius: 4px; }
        ::-webkit-scrollbar-track { background: #1e293b; }
        .swal2-image { border-radius: 8px; border: 1px solid #334155; margin: 15px auto; display: block; box-shadow: 0 4px 10px rgba(0,0,0,0.3); }
        .swal-no-padding { padding: 0 !important; background: transparent !important; box-shadow: none !important; }
    `;
    document.head.appendChild(style);
}

function injectFlatpickr() {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://cdn.jsdelivr.net/npm/flatpickr/dist/themes/dark.css';
    document.head.appendChild(css);

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/flatpickr';
    document.head.appendChild(script);

    script.onload = () => {
        const langScript = document.createElement('script');
        langScript.src = 'https://cdn.jsdelivr.net/npm/flatpickr/dist/l10n/th.js';
        document.head.appendChild(langScript);

        langScript.onload = () => {
            document.querySelectorAll('input[type="date"]').forEach(input => {
                flatpickr(input, {
                    locale: "th",
                    disableMobile: true,
                    dateFormat: "Y-m-d",
                    onChange: function () {
                        input.dispatchEvent(new Event('change'));
                        manageFormLogic();
                    }
                });
            });
        };
    };
}

function initCustomSelects() {
    const overlay = document.createElement('div');
    overlay.className = 'cs-overlay';

    const sheet = document.createElement('div');
    sheet.className = 'cs-sheet';
    sheet.innerHTML = `
        <div class="cs-header">
            <h3 id="cs-title">กรุณาเลือก</h3>
            <i class="fa-solid fa-xmark cs-close" id="cs-close"></i>
        </div>
        <div class="cs-options" id="cs-options"></div>
    `;

    document.body.appendChild(overlay);
    document.body.appendChild(sheet);

    function closeSheet() {
        overlay.classList.remove('active');
        sheet.classList.remove('active');
    }

    overlay.addEventListener('click', closeSheet);
    document.getElementById('cs-close').addEventListener('click', closeSheet);

    document.querySelectorAll('.form-group select').forEach(select => {
        select.style.display = 'none';
        const fakeInput = document.createElement('div');
        fakeInput.className = 'fake-select';

        const updateText = () => {
            let text = select.options.length > 0 && select.selectedIndex >= 0 ? select.options[select.selectedIndex].text : '-- กรุณาเลือก --';
            let color = (select.value === "") ? '#94a3b8' : '#fff';
            fakeInput.innerHTML = `<span class="sel-text" style="color:${color};">${text}</span><i class="fa-solid fa-chevron-down" style="color:#64748b;"></i>`;
        };

        updateText();
        select.parentNode.insertBefore(fakeInput, select);
        select.addEventListener('change', updateText);

        fakeInput.addEventListener('click', (e) => {
            e.preventDefault();
            const labelEl = select.parentNode.querySelector('label');
            let titleText = labelEl ? labelEl.innerHTML.replace(/\<span.*\<\/span\>/g, '').replace(/\<i.*\<\/i\>/g, '').trim() : 'เลือกข้อมูล';
            document.getElementById('cs-title').innerText = titleText;

            const optionsContainer = document.getElementById('cs-options');
            optionsContainer.innerHTML = '';

            Array.from(select.options).forEach(opt => {
                if (opt.value === "") {
                    return;
                }
                const optDiv = document.createElement('div');
                optDiv.className = 'cs-option' + (select.value === opt.value ? ' selected' : '');
                optDiv.innerHTML = `
                    <span>${opt.text}</span>
                    ${select.value === opt.value ? '<i class="fa-solid fa-circle-check"></i>' : ''}
                `;
                optDiv.onclick = () => {
                    select.value = opt.value;
                    select.dispatchEvent(new Event('change'));
                    closeSheet();
                };
                optionsContainer.appendChild(optDiv);
            });
            overlay.classList.add('active');
            sheet.classList.add('active');
        });
    });
}

function isCampaignInPopupWindow_(camp) {
    if (!camp || !camp.enabled || !camp.startDate || !camp.endDate) return false;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const sp = String(camp.startDate).split('-').map(Number);
    const ep = String(camp.endDate).split('-').map(Number);
    if (sp.length !== 3 || ep.length !== 3) return false;

    const windowStart = new Date(sp[0], sp[1] - 1, sp[2] - 30);
    const endObj = new Date(ep[0], ep[1] - 1, ep[2]);
    return today >= windowStart && today <= endObj;
}

function addDaysISO_(dateStr, deltaDays) {
    const p = String(dateStr).split('-').map(Number);
    if (p.length !== 3) return '';
    const d = new Date(p[0], p[1] - 1, p[2] + deltaDays);
    return d.toLocaleDateString('en-CA');
}

function jumpToLeaveFormForCampaign_(camp) {
    if (!camp) return;
    const chosen = camp.userPlanChoice;
    const targetDate = (chosen === 'LEAVE_AFTER')
        ? addDaysISO_(camp.endDate, 1)
        : addDaysISO_(camp.startDate, -1);

    const locSelect = document.getElementById('user-location');
    if (locSelect && camp.userPlanLocation) {
        locSelect.value = camp.userPlanLocation;
        locSelect.dispatchEvent(new Event('change'));
    }

    const startInput = document.getElementById('start-date');
    if (startInput && targetDate) {
        startInput.value = targetDate;
        if (startInput._flatpickr) startInput._flatpickr.setDate(targetDate);
        manageFormLogic();
        startInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

function renderHolidayCampaignBanner_(camp) {
    const banner = document.getElementById('holiday-campaign-banner');
    const statusEl = document.getElementById('holiday-campaign-status');
    const btn = document.getElementById('change-holiday-plan-btn');
    if (!banner || !statusEl || !btn) return;

    if (!isCampaignInPopupWindow_(camp)) {
        banner.style.display = 'none';
        return;
    }

    banner.style.display = 'flex';
    const locTag = camp.userPlanLocation ? ` | ลาน: <b style="color:#93c5fd;">${camp.userPlanLocation}</b>` : '';

    if (camp.missingLeaveRequest) {
        banner.style.background = 'rgba(239, 68, 68, 0.14)';
        banner.style.borderColor = 'rgba(239, 68, 68, 0.45)';
        statusEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color:#fca5a5; margin-right:6px;"></i><b>${camp.name}:</b> คุณเลือก <b style="color:#fcd34d;">${HOLIDAY_CHOICE_LABELS[camp.userPlanChoice] || camp.userPlanChoice}</b>${locTag}<br><span style="color:#fca5a5; font-size:0.9em;">⚠️ ยังไม่ได้ยื่นใบลาจริงในระบบ กรุณากดลงใบลาด้านล่าง</span>`;
        btn.innerHTML = '<i class="fa-solid fa-rotate"></i> เปลี่ยนใจ';
        btn.onclick = () => openHolidayCampaignPopup(camp, true);

        let goLeaveBtn = document.getElementById('go-leave-from-banner-btn');
        if (!goLeaveBtn) {
            goLeaveBtn = document.createElement('button');
            goLeaveBtn.id = 'go-leave-from-banner-btn';
            goLeaveBtn.type = 'button';
            goLeaveBtn.style.cssText = 'background:#ef4444; color:white; border:none; padding:7px 14px; border-radius:50px; font-family:"Prompt",sans-serif; font-size:0.85em; cursor:pointer; margin-right:6px;';
            btn.parentNode.insertBefore(goLeaveBtn, btn);
        }
        goLeaveBtn.style.display = 'inline-block';
        goLeaveBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> ไปลงใบลาเลย';
        goLeaveBtn.onclick = () => jumpToLeaveFormForCampaign_(camp);
        return;
    }

    const oldGoBtn = document.getElementById('go-leave-from-banner-btn');
    if (oldGoBtn) oldGoBtn.style.display = 'none';

    banner.style.background = 'rgba(16, 185, 129, 0.12)';
    banner.style.borderColor = 'rgba(16, 185, 129, 0.35)';

    const currentText = camp.userPlanChoice
        ? `แผนของคุณ: <b style="color:#6ee7b7;">${HOLIDAY_CHOICE_LABELS[camp.userPlanChoice] || camp.userPlanChoice}</b>${locTag}`
        : `<span style="color:#fde047;">ยังไม่ได้เลือกแผนช่วงวันหยุดยาว (${camp.startDate} ถึง ${camp.endDate})</span>`;

    statusEl.innerHTML = `<i class="fa-solid fa-calendar-check" style="color:#10b981; margin-right:6px;"></i><b>${camp.name}:</b> ${currentText}`;
    btn.innerHTML = camp.userPlanChoice
        ? '<i class="fa-solid fa-rotate"></i> เปลี่ยนใจ'
        : '<i class="fa-solid fa-hand-pointer"></i> เลือกแผน';
    btn.onclick = () => openHolidayCampaignPopup(camp, true);
}

async function openHolidayCampaignPopup(camp, isManualChange = false) {
    if (!isCampaignInPopupWindow_(camp)) return;

    const sessionDismissKey = `holidayPlanDismissed_${camp.id}`;
    if (!isManualChange) {
        if (camp.userPlanChoice && !camp.missingLeaveRequest) return;
        if (sessionStorage.getItem(sessionDismissKey) === '1') return;
    }

    if (!isManualChange && camp.missingLeaveRequest) {
        const remind = await Swal.fire({
            icon: 'warning',
            title: 'แจ้งลาไว้แล้ว แต่ยังไม่ลงใบลาจริง',
            html: `<div style="text-align:left; font-size:0.95em; color:#cbd5e1; font-family:'Prompt',sans-serif;">เทศกาล: <b>${camp.name}</b><br>แผนที่เลือก: <b style="color:#fcd34d;">${HOLIDAY_CHOICE_LABELS[camp.userPlanChoice] || camp.userPlanChoice}</b><br><br>ระบบยังไม่พบใบลาของคุณในช่วงเทศกาลนี้ กรุณากดลงใบลาจริงหรือกดเปลี่ยนใจหากไม่ต้องการลาครับ</div>`,
            showDenyButton: true,
            showCancelButton: true,
            confirmButtonText: 'ไปลงใบลาเลย',
            denyButtonText: 'เปลี่ยนใจ',
            cancelButtonText: 'ไว้ทีหลัง',
            confirmButtonColor: '#10b981',
            denyButtonColor: '#f59e0b',
            background: '#1e293b',
            color: '#f1f5f9'
        });

        if (remind.isConfirmed) {
            jumpToLeaveFormForCampaign_(camp);
        } else if (remind.isDenied) {
            await openHolidayCampaignPopup(camp, true);
        } else {
            sessionStorage.setItem(sessionDismissKey, '1');
        }
        return;
    }

    const choices = [
        { key: 'READY_WORK', label: HOLIDAY_CHOICE_LABELS.READY_WORK },
        { key: 'NOT_READY', label: HOLIDAY_CHOICE_LABELS.NOT_READY },
        { key: 'LEAVE_BEFORE', label: HOLIDAY_CHOICE_LABELS.LEAVE_BEFORE },
        { key: 'LEAVE_AFTER', label: HOLIDAY_CHOICE_LABELS.LEAVE_AFTER },
        { key: 'LEAVE_BOTH', label: HOLIDAY_CHOICE_LABELS.LEAVE_BOTH }
    ];

    const optionsHtml = choices.map(item => {
        const checked = (camp.userPlanChoice === item.key) ? 'checked' : '';
        return `
            <label style="display:flex; align-items:center; gap:10px; padding:10px 12px; margin-bottom:8px; background:rgba(15,23,42,0.75); border:1px solid rgba(255,255,255,0.12); border-radius:10px; cursor:pointer; text-align:left;">
                <input type="radio" name="holiday-plan-radio" value="${item.key}" ${checked} style="width:auto; margin:0;">
                <span style="color:#f1f5f9; font-size:0.95em;">${item.label}</span>
            </label>
        `;
    }).join('');

    const locOptionsHtml = ['<option value="">-- กรุณาเลือกสถานที่ปฏิบัติงาน (ลาน) --</option>']
        .concat(allLocationsList.map(loc => {
            const sel = (camp.userPlanLocation === loc) ? 'selected' : '';
            const safeLoc = String(loc).replace(/"/g, '"');
            return `<option value="${safeLoc}" ${sel}>${loc}</option>`;
        })).join('');

    const safeNote = String(camp.userPlanNote || '').replace(/"/g, '"');

    const result = await Swal.fire({
        title: isManualChange ? 'เปลี่ยนแผนช่วงวันหยุดยาว' : 'แจ้งแผนช่วงวันหยุดยาว',
        html: `
            <div style="text-align:left; color:#cbd5e1; font-family:'Prompt',sans-serif;">
                <div style="background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.3); padding:10px 12px; border-radius:10px; margin-bottom:12px; font-size:0.9em;">
                    <b>เทศกาล:</b> ${camp.name}<br>
                    <b>วันหยุดยาว:</b> ${camp.startDate} ถึง ${camp.endDate}
                </div>
                <div style="margin-bottom:12px;">
                    <label style="font-size:0.85em; color:#93c5fd; display:block; margin-bottom:4px;">สถานที่ปฏิบัติงาน (ลาน) <span style="color:#ef4444;">*</span></label>
                    <select id="swal-plan-location" style="width:100%; padding:10px 12px; border-radius:8px; background:#0f172a; color:#fff; border:1px solid rgba(255,255,255,0.18); font-family:'Prompt',sans-serif;">
                        ${locOptionsHtml}
                    </select>
                </div>
                ${optionsHtml}
                <div style="margin-top:10px;">
                    <label style="font-size:0.85em; color:#94a3b8; display:block; margin-bottom:4px;">หมายเหตุเพิ่มเติม (ถ้ามี)</label>
                    <input id="swal-plan-note" type="text" value="${safeNote}" placeholder="ระบุรายละเอียดเพิ่มเติม..." style="width:100%; padding:10px 12px; border-radius:8px; background:#0f172a; color:#fff; border:1px solid rgba(255,255,255,0.15);">
                </div>
            </div>
        `,
        confirmButtonText: isManualChange ? 'ยืนยันการเปลี่ยน' : 'ยืนยันตัวเลือก',
        confirmButtonColor: '#10b981',
        cancelButtonText: 'ไว้ทีหลัง',
        showCancelButton: true,
        background: '#1e293b',
        color: '#f1f5f9',
        preConfirm: () => {
            const loc = document.getElementById('swal-plan-location').value;
            if (!loc) {
                Swal.showValidationMessage('กรุณาเลือกสถานที่ปฏิบัติงาน (ลาน)');
                return false;
            }
            const selected = document.querySelector('input[name="holiday-plan-radio"]:checked');
            if (!selected) {
                Swal.showValidationMessage('กรุณาเลือก 1 ตัวเลือกก่อนยืนยัน');
                return false;
            }
            return {
                location: loc,
                choice: selected.value,
                note: document.getElementById('swal-plan-note').value.trim()
            };
        }
    });

    if (!result.isConfirmed) {
        if (!isManualChange) {
            sessionStorage.setItem(sessionDismissKey, '1');
        }
        return;
    }

    const chosen = result.value.choice;
    const chosenLoc = result.value.location;
    const res = await apiCall('submitHolidayPlanChoice', {
        campaignId: camp.id,
        choice: chosen,
        note: result.value.note,
        location: chosenLoc
    });

    if (!res.success) {
        Swal.fire('ผิดพลาด', res.message, 'error');
        return;
    }

    camp.userPlanChoice = chosen;
    camp.userPlanNote = result.value.note;
    camp.userPlanLocation = chosenLoc;
    camp.missingLeaveRequest = (chosen === 'LEAVE_BEFORE' || chosen === 'LEAVE_AFTER' || chosen === 'LEAVE_BOTH');
    activeHolidayCampaign = camp;
    renderHolidayCampaignBanner_(camp);

    const locSelect = document.getElementById('user-location');
    if (locSelect && chosenLoc) {
        locSelect.value = chosenLoc;
        locSelect.dispatchEvent(new Event('change'));
    }

    if (chosen === 'LEAVE_BEFORE' || chosen === 'LEAVE_AFTER' || chosen === 'LEAVE_BOTH') {
        jumpToLeaveFormForCampaign_(camp);
        const msgExtra = (chosen === 'LEAVE_BOTH')
            ? 'บันทึกแผนแล้ว กรุณายื่นใบลาช่วงก่อนวันหยุด และหากคาบข้ามปีปฏิทินให้ยื่นแยกอีก 1 ใบตามปีครับ'
            : 'บันทึกแผนแล้ว ระบบตั้งวันที่เริ่มลาเบื้องต้นให้ที่ฟอร์มด้านล่าง กรุณาตรวจสอบและกดยืนยันใบลาครับ';

        await Swal.fire('บันทึกเรียบร้อย', msgExtra, 'info');
    } else {
        Swal.fire('สำเร็จ', isManualChange ? 'อัปเดตตัวเลือกใหม่เรียบร้อยแล้ว' : 'บันทึกแผนเรียบร้อยแล้ว', 'success');
    }
}

async function initializePage() {
    try {
        const res = await apiCall('getInitialIndexData');
        if (res.success) {
            document.querySelector('.container').style.display = 'block';
            userDetails = res.data.userDetails;
            holidayDataMap = res.data.holidays || [];
            window.annualHolidays = holidayDataMap.map(h => h.date);
            window.baseSaturdayOff = res.data.baseSaturdayOff;
            activeHolidayCampaign = res.data.activeHolidayCampaign || null;
            allLocationsList = res.data.locations || [];

            let displayName = userDetails.fullName + (userDetails.nickname ? ` (${userDetails.nickname})` : "");
            document.getElementById('user-fullname').innerText = displayName;

            const currentLoc = document.getElementById('user-location').value;
            updateLeaveOptions(userDetails.gender);
            displayLeaveBalance(res.data.leaveBalance);
            displayLeaveHistory(res.data.leaveHistory);

            const locSelect = document.getElementById('user-location');
            locSelect.innerHTML = '';
            locSelect.add(new Option("-- กรุณาเลือกสถานที่ --", ""));

            allLocationsList.forEach(loc => locSelect.appendChild(new Option(loc, loc)));
            if (currentLoc) {
                locSelect.value = currentLoc;
            }
            locSelect.dispatchEvent(new Event('change'));

            renderHolidayCampaignBanner_(activeHolidayCampaign);
            await showLeaveRules();
            if (activeHolidayCampaign) {
                await openHolidayCampaignPopup(activeHolidayCampaign, false);
            }
        } else {
            localStorage.removeItem('sessionToken');
            document.body.innerHTML = `
                <div style="text-align:center; padding:50px; color:white; font-family:'Prompt';">
                    <h2><i class="fa-solid fa-triangle-exclamation"></i> ${res.message}</h2><br>
                    <a href="login.html" style="background:#10b981; color:white; padding:10px 20px; text-decoration:none; border-radius:50px;">กลับไปหน้าล็อกอิน</a>
                </div>
            `;
        }
    } catch (e) {
        localStorage.removeItem('sessionToken');
        window.location.href = 'login.html';
    }
}

function setupEventListeners() {
    document.getElementById('submit-btn').onclick = submitForm;
    document.getElementById('start-date').onchange = manageFormLogic;
    document.getElementById('end-date').onchange = manageFormLogic;
    document.getElementById('leave-unit').onchange = manageFormLogic;
    document.getElementById('leave-type').onchange = manageFormLogic;

    document.getElementById('change-password-link').onclick = (e) => {
        e.preventDefault();
        document.getElementById('password-modal').style.display = 'block';
    };

    document.getElementById('save-password-btn').onclick = changePassword;
}

function createModalOnTheFly() {
    if (document.getElementById('user-history-detail-modal')) {
        return;
    }

    const modalHTML = `
        <div id="user-history-detail-modal" class="modal">
            <div class="modal-content">
                <div class="modal-header">
                    <h2><i class="fas fa-info-circle"></i> รายละเอียดการลา</h2>
                    <span class="close-history-btn" style="color:#94a3b8; font-size:24px; cursor:pointer;">×</span>
                </div>
                <div class="modal-body">
                    <div style="display:flex; border-bottom:1px solid rgba(255,255,255,0.05); padding:10px 0;">
                        <div style="width:110px; font-weight:bold; color:#93c5fd;">ID:</div>
                        <div id="uhd-id" style="color:#f1f5f9;"></div>
                    </div>
                    <div style="display:flex; border-bottom:1px solid rgba(255,255,255,0.05); padding:10px 0;">
                        <div style="width:110px; font-weight:bold; color:#93c5fd;">ประเภท:</div>
                        <div id="uhd-type" style="color:#f1f5f9;"></div>
                    </div>
                    <div style="display:flex; border-bottom:1px solid rgba(255,255,255,0.05); padding:10px 0;">
                        <div style="width:110px; font-weight:bold; color:#93c5fd;">สถานที่:</div>
                        <div id="uhd-location" style="color:#f1f5f9;"></div>
                    </div>
                    <div style="display:flex; border-bottom:1px solid rgba(255,255,255,0.05); padding:10px 0;">
                        <div style="width:110px; font-weight:bold; color:#93c5fd;">ระยะเวลา:</div>
                        <div id="uhd-date" style="color:#f1f5f9;"></div>
                    </div>
                    <div style="display:flex; border-bottom:1px solid rgba(255,255,255,0.05); padding:10px 0;">
                        <div style="width:110px; font-weight:bold; color:#93c5fd;">จำนวนวัน:</div>
                        <div style="color:#f1f5f9;">
                            <span id="uhd-days" style="font-weight:bold; color:#10b981;"></span>
                            <span id="uhd-days-detail" style="font-size:0.85em; color:#94a3b8; margin-left:5px;"></span>
                        </div>
                    </div>
                    <div id="uhd-holiday-zone" style="display:none; background:rgba(239, 68, 68, 0.1); color:#fca5a5; padding:10px; border-radius:8px; border:1px solid rgba(239, 68, 68, 0.2); margin-top:10px;">
                        <div style="display:flex; justify-content:space-between; font-weight:bold; margin-bottom:5px;">
                            <span>วันหยุดรวม:</span>
                            <span id="uhd-hol-count"></span>
                        </div>
                        <div style="font-size:0.9em; color:#fca5a5;">
                            <span>รายการ: </span>
                            <span id="uhd-hol-list"></span>
                        </div>
                    </div>
                    <div style="display:flex; border-bottom:1px solid rgba(255,255,255,0.05); padding:10px 0;">
                        <div style="width:110px; font-weight:bold; color:#93c5fd;">สถานะ:</div>
                        <div id="uhd-status" style="font-weight:bold;"></div>
                    </div>
                    <div style="margin-top:20px;">
                        <div style="font-weight:bold; color:#93c5fd; margin-bottom:8px;">เหตุผลการลา:</div>
                        <div id="uhd-reason" style="background:rgba(0,0,0,0.2); padding:12px; border-radius:8px; border:1px solid rgba(255,255,255,0.05); white-space:pre-wrap; color:#cbd5e1;"></div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button id="btn-close-detail" class="secondary-btn">ปิด</button>
                </div>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    document.querySelector('.close-history-btn').onclick = () => {
        document.getElementById('user-history-detail-modal').style.display = 'none';
    };

    document.getElementById('btn-close-detail').onclick = () => {
        document.getElementById('user-history-detail-modal').style.display = 'none';
    };
}

function openUserHistoryDetail(id) {
    const item = myHistoryData.find(x => String(x.requestID).trim() === String(id).trim());
    if (!item) {
        return;
    }

    document.getElementById('uhd-id').innerText = item.requestID;
    document.getElementById('uhd-type').innerText = item.leaveType;
    document.getElementById('uhd-location').innerText = item.location || '-';
    document.getElementById('uhd-date').innerText = `${item.startDate} ถึง ${item.endDate}`;

    if (item.deductDays !== undefined) {
        document.getElementById('uhd-days').innerText = item.deductDays + " วัน";
        document.getElementById('uhd-days-detail').innerText = `(รวม: ${item.totalDays} วัน)`;
    } else {
        document.getElementById('uhd-days').innerText = item.totalDays + " วัน";
        document.getElementById('uhd-days-detail').innerText = "";
    }

    const holZone = document.getElementById('uhd-holiday-zone');
    if (item.holidayCount > 0) {
        holZone.style.display = 'block';
        document.getElementById('uhd-hol-count').innerText = item.holidayCount + " วัน";
        document.getElementById('uhd-hol-list').innerText = item.holidayFound || "-";
    } else {
        holZone.style.display = 'none';
    }

    const statusEl = document.getElementById('uhd-status');
    statusEl.innerText = item.status;
    statusEl.style.color = (item.status === 'Approved') ? '#10b981' : (item.status === 'Rejected' || item.status === 'Canceled') ? '#ef4444' : '#fde047';

    document.getElementById('uhd-reason').innerText = item.reason || '-';
    document.getElementById('user-history-detail-modal').style.display = 'block';
}

function updateLeaveOptions(gender) {
    const sel = document.getElementById('leave-type');
    const specs = ["ลาบวช", "ลาช่วยภรรยาคลอดบุตร", "ลาคลอด", "แจ้งมาทำงานวันหยุด", "สลับวันหยุด"];

    for (let i = sel.options.length - 1; i >= 0; i--) {
        if (specs.includes(sel.options[i].value)) {
            sel.remove(i);
        }
    }

    if (gender === 'ชาย') {
        sel.add(new Option('ลาบวช', 'ลาบวช'));
        sel.add(new Option('ลาช่วยภรรยาคลอดบุตร', 'ลาช่วยภรรยาคลอดบุตร'));
    } else {
        sel.add(new Option('ลาคลอด', 'ลาคลอด'));
    }

    if (userDetails && userDetails.canSwapHoliday) {
        sel.add(new Option('แจ้งมาทำงานวันหยุด (สะสมสิทธิ์)', 'แจ้งมาทำงานวันหยุด'));
        sel.add(new Option('ใช้สิทธิ์สลับวันหยุด', 'สลับวันหยุด'));
    }

    sel.selectedIndex = 0;
    sel.dispatchEvent(new Event('change'));
}

function getAvailableSwapDates() {
    let earned = [];
    let usedDays = 0;

    myHistoryData.forEach(req => {
        if (req.leaveType === 'แจ้งมาทำงานวันหยุด' && req.status === 'Approved') {
            earned.push({ date: req.startDate, days: parseFloat(req.deductDays) || 1 });
        }
    });

    earned.sort((a, b) => new Date(a.date) - new Date(b.date));

    myHistoryData.forEach(req => {
        if (req.leaveType === 'สลับวันหยุด' && (req.status === 'Approved' || req.status === 'Pending')) {
            usedDays += (parseFloat(req.deductDays) || parseFloat(req.totalDays) || 1);
        }
    });

    let remainingEarned = [];
    for (let i = 0; i < earned.length; i++) {
        if (usedDays >= earned[i].days) {
            usedDays -= earned[i].days;
        } else if (usedDays > 0) {
            let left = earned[i].days - usedDays;
            remainingEarned.push({ date: earned[i].date, days: left });
            usedDays = 0;
        } else {
            remainingEarned.push(earned[i]);
        }
    }
    return remainingEarned;
}

function isAlternateSaturdayOff(targetDateObj, baseSatStr) {
    if (targetDateObj.getDay() !== 6) {
        return false;
    }
    if (!baseSatStr) {
        return false;
    }

    const baseDate = new Date(baseSatStr);
    baseDate.setHours(0, 0, 0, 0);

    const target = new Date(targetDateObj);
    target.setHours(0, 0, 0, 0);

    const diffTime = target.getTime() - baseDate.getTime();
    const diffDays = Math.round(diffTime / (1000 * 3600 * 24));
    const diffWeeks = Math.floor(diffDays / 7);

    return (Math.abs(diffWeeks) % 2 === 0);
}

function manageFormLogic() {
    const s = document.getElementById('start-date').value;
    const e = document.getElementById('end-date');
    const u = document.getElementById('leave-unit').value;

    if (u.startsWith("ครึ่งวัน") && s) {
        e.value = s;
        e.disabled = true;
        if (e._flatpickr) {
            e._flatpickr.setDate(s);
        }
    } else {
        e.disabled = false;
    }

    calculateDays();
}

function calculateDays() {
    const s = document.getElementById('start-date').value;
    const e = document.getElementById('end-date').value;
    const u = document.getElementById('leave-unit').value;
    const type = document.getElementById('leave-type').value;
    const t = document.getElementById('total-leave-days');

    if (!s || !e) {
        t.innerText = '0';
        const swapCont = document.getElementById('swap-info-container');
        if (swapCont) swapCont.style.display = 'none';
        needFutureSwapDate = false;
        return;
    }

    let d = 0;
    let curr = new Date(s);
    let end = new Date(e);
    const isEarnMode = (type === 'แจ้งมาทำงานวันหยุด');
    const isSatOffUser = userDetails && userDetails.isAltSat;

    while (curr <= end) {
        const dateStr = curr.toLocaleDateString('en-CA');
        const isSunday = (curr.getDay() === 0);
        const isSatOff = isSatOffUser && isAlternateSaturdayOff(curr, window.baseSaturdayOff);
        const isHoliday = isSunday || isSatOff || window.annualHolidays.includes(dateStr);

        if (isEarnMode) {
            if (isHoliday) {
                d++;
            }
        } else {
            if (!isHoliday) {
                d++;
            }
        }
        curr.setDate(curr.getDate() + 1);
    }

    if (d === 1 && u.startsWith("ครึ่งวัน")) {
        d = 0.5;
    }

    t.innerText = d;

    const swapContainer = document.getElementById('swap-info-container');
    const swapText = document.getElementById('swap-available-text');
    const futureInputWrapper = document.getElementById('future-swap-wrapper');

    if (swapContainer && type === 'สลับวันหยุด' && d > 0) {
        swapContainer.style.display = 'block';
        const availDates = getAvailableSwapDates();
        let totalAvail = availDates.reduce((sum, item) => sum + item.days, 0);

        let usedText = "";
        let daysToCover = d;
        let datesUsed = [];

        if (totalAvail > 0) {
            for (let a of availDates) {
                if (daysToCover <= 0) {
                    break;
                }
                const dateObj = new Date(a.date);
                datesUsed.push(dateObj.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }));
                daysToCover -= a.days;
            }
            usedText = "✅ นำสิทธิ์ที่สะสมไว้มาใช้ของวันที่: <b>" + datesUsed.join(', ') + "</b>";
        }

        if (daysToCover > 0) {
            needFutureSwapDate = true;
            if (totalAvail > 0) {
                usedText += "<br><span style='color:#fca5a5;'>⚠️ สิทธิ์สะสมไม่พอ (ขาดอีก " + daysToCover + " วัน) กรุณาเลือกวันที่ชดเชยล่วงหน้าด้านล่าง</span>";
            } else {
                usedText = "<span style='color:#fca5a5;'>⚠️ คุณไม่มีสิทธิ์สะสม (ใช้วันหยุดล่วงหน้า) กรุณาเลือกวันที่ชดเชยด้านล่าง</span>";
            }
            if (futureInputWrapper) futureInputWrapper.style.display = 'block';
        } else {
            needFutureSwapDate = false;
            if (futureInputWrapper) futureInputWrapper.style.display = 'none';
        }

        if (swapText) swapText.innerHTML = usedText;
        window.currentSwapUsedText = datesUsed.join(', ');
    } else if (swapContainer) {
        swapContainer.style.display = 'none';
        needFutureSwapDate = false;
    }
}

function resetForm() {
    document.getElementById('leave-type').selectedIndex = 0;
    document.getElementById('leave-type').dispatchEvent(new Event('change'));

    document.getElementById('leave-unit').selectedIndex = 0;
    document.getElementById('leave-unit').dispatchEvent(new Event('change'));

    document.getElementById('start-date').value = '';
    document.getElementById('end-date').value = '';
    document.getElementById('end-date').disabled = false;

    document.querySelectorAll('input[type="date"]').forEach(el => {
        if (el._flatpickr) {
            el._flatpickr.clear();
        }
    });

    document.getElementById('reason').value = '';
    document.getElementById('total-leave-days').innerText = '0';

    document.getElementById('user-location').selectedIndex = 0;
    document.getElementById('user-location').dispatchEvent(new Event('change'));

    const swapCont = document.getElementById('swap-info-container');
    if (swapCont) swapCont.style.display = 'none';
    const futWrap = document.getElementById('future-swap-wrapper');
    if (futWrap) futWrap.style.display = 'none';
    needFutureSwapDate = false;
}

function getAuditData(start, end, unit, reason, location, type) {
    let workingDays = [];
    let holsFound = [];
    let calendarDays = 0;

    let curr = new Date(start);
    let last = new Date(end);
    const isEarnMode = (type === 'แจ้งมาทำงานวันหยุด');
    const isSatOffUser = userDetails && userDetails.isAltSat;

    while (curr <= last) {
        calendarDays++;
        let dateISO = curr.toLocaleDateString('en-CA');
        let dateTH = curr.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
        const holidayObj = holidayDataMap.find(h => h.date === dateISO);
        const isSunday = (curr.getDay() === 0);
        const isSatOff = isSatOffUser && isAlternateSaturdayOff(curr, window.baseSaturdayOff);

        if (isEarnMode) {
            if (isSunday || isSatOff || holidayObj) {
                let hName = isSunday ? "วันอาทิตย์" : (isSatOff ? "วันเสาร์หยุด" : holidayObj.name);
                workingDays.push(dateTH + ` (${hName})`);
            }
        } else {
            if (isSunday) {
                holsFound.push(dateTH + " (วันอาทิตย์)");
            } else if (isSatOff) {
                holsFound.push(dateTH + " (วันเสาร์หยุด)");
            } else if (holidayObj) {
                holsFound.push(dateTH + " (" + holidayObj.name + ")");
            } else {
                workingDays.push(dateTH);
            }
        }
        curr.setDate(curr.getDate() + 1);
    }

    let actualVal = workingDays.length;
    if (actualVal === 1 && unit.startsWith("ครึ่งวัน")) {
        actualVal = 0.5;
        calendarDays -= 0.5;
    }

    return {
        working: workingDays.join(', '),
        hols: holsFound,
        leaveVal: actualVal,
        grandTotal: calendarDays,
        type: type,
        unit: unit,
        start: start,
        end: end,
        reason: reason,
        location: location,
        isEarnMode: isEarnMode
    };
}

async function submitForm() {
    const data = {
        leaveType: document.getElementById('leave-type').value,
        leaveUnit: document.getElementById('leave-unit').value,
        startDate: document.getElementById('start-date').value,
        endDate: document.getElementById('end-date').value,
        reason: document.getElementById('reason').value,
        location: document.getElementById('user-location').value
    };

    if (!data.location) {
        Swal.fire('ข้อมูลไม่ครบ', 'กรุณาเลือกสถานที่ปฏิบัติงาน', 'warning');
        return;
    }

    if (!data.startDate || !data.reason || document.getElementById('total-leave-days').innerText == '0') {
        Swal.fire('ข้อมูลไม่ถูกต้อง', 'กรุณาตรวจสอบวันที่และเหตุผล (ระวังการเลือกวันที่ไม่ตรงเงื่อนไข)', 'warning');
        return;
    }

    if (data.leaveType === 'สลับวันหยุด') {
        let prefix = "";
        if (window.currentSwapUsedText) {
            prefix += "[ใช้สิทธิ์ของวันที่: " + window.currentSwapUsedText + "] ";
        }
        if (needFutureSwapDate) {
            const futureInput = document.getElementById('future-swap-input');
            const futureDateVal = futureInput ? futureInput.value.trim() : "";
            if (!futureDateVal) {
                Swal.fire('ข้อมูลไม่ครบ', 'กรุณาระบุวันที่จะมาทำงานแทน (เนื่องจากใช้วันหยุดล่วงหน้า)', 'warning');
                return;
            }
            const fdObj = new Date(futureDateVal);
            const futureDateStr = fdObj.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
            prefix += "[จะทำแทนวันที่: " + futureDateStr + "] ";
        }
        data.reason = prefix + "\n" + data.reason;
    }

    Swal.fire({
        title: 'กำลังส่ง...',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
    });

    try {
        const res = await apiCall('processLeaveRequest', data);
        Swal.close();
        if (res.success) {
            const audit = getAuditData(data.startDate, data.endDate, data.leaveUnit, data.reason, data.location, data.leaveType);
            showSummaryPopup(audit);
            resetForm();
            initializePage();
        } else {
            Swal.fire('ผิดพลาด', res.message, 'error');
        }
    } catch (e) {
        Swal.fire('Error', e.message, 'error');
    }
}

function showSummaryPopup(audit) {
    const timestamp = new Date().toLocaleString('th-TH');
    let displayName = userDetails.fullName + (userDetails.nickname ? ` (${userDetails.nickname})` : "");
    let holidayHtml = '';

    if (audit.hols.length > 0) {
        holidayHtml = `
            <div style="background:#fff1f2; padding:10px; border-radius:10px; margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; color:#e11d48; font-weight:bold;">
                    <span>วันหยุดรวมคั่น:</span><span>${audit.grandTotal} วัน</span>
                </div>
                <div style="font-size:11px; color:#e11d48; margin-top:5px; text-align:right;">${audit.hols.join(', ')}</div>
            </div>
        `;
    }

    const labelDays = audit.isEarnMode ? 'วันที่เข้าทำงาน (เพื่อสะสมสิทธิ์):' : 'วันที่หักโควต้า:';
    const mainAction = audit.isEarnMode ? 'วันทำงานจริง:' : 'วันลาจริง:';

    const html = `
        <div style="background:white; color:#333; padding:25px; border: 4px solid #10b981; border-radius:20px; text-align:left; font-family:'Prompt'; position: relative;">
            <div style="text-align:center; margin-bottom:15px;">
                <h2 style="color:#10b981; margin:0; font-size:26px; font-weight:800;">VKT LEAVE PASS</h2>
                <p style="color:#777; margin:5px 0 0 0; font-size:12px;">ระบบจัดการการลา VKT & TRANSPORT</p>
            </div>
            <hr style="border:0; border-top:2px dashed #10b981; margin-bottom:15px;">
            <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                <span style="font-weight:bold; color:#555;">ผู้ทำรายการ:</span><span style="font-weight:bold;">${displayName}</span>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                <span style="font-weight:bold; color:#555;">ประเภท:</span><span>${audit.type} (${audit.unit})</span>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                <span style="font-weight:bold; color:#555;">สถานที่:</span><span>${audit.location || '-'}</span>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                <span style="font-weight:bold; color:#555;">ระยะเวลา:</span><span>${audit.start} ถึง ${audit.end}</span>
            </div>
            <div style="display:flex; justify-content:space-between; margin-top:15px; margin-bottom:15px; align-items:center;">
                <span style="font-weight:bold; color:#555;">${mainAction}</span>
                <span style="color:#10b981; font-size:24px; font-weight:bold;">${audit.leaveVal} วัน</span>
            </div>
            <div style="font-size:12px; color:#999; margin-bottom:10px;">${labelDays} ${audit.working}</div>
            ${holidayHtml}
            <div style="margin-top:10px;">
                <span style="font-weight:bold; color:#555;">เหตุผล/รายละเอียด:</span>
                <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #e2e8f0; margin-top:5px; font-size:14px; white-space:pre-wrap;">${audit.reason}</div>
            </div>
            <hr style="border:0; border-top:2px dashed #10b981; margin:15px 0;">
            <div style="text-align:right; font-size:10px; color:#999;">ออกโดยระบบออนไลน์เมื่อ: ${timestamp}</div>
        </div>
    `;

    Swal.fire({
        html: html,
        showCancelButton: true,
        confirmButtonText: '💾 บันทึกรูป',
        cancelButtonText: 'ปิด',
        confirmButtonColor: '#10b981',
        cancelButtonColor: '#475569',
        background: 'transparent',
        customClass: { popup: 'swal-no-padding' },
        padding: 0
    }).then(result => {
        if (result.isConfirmed) {
            saveCapture(audit);
        }
    });
}

function saveCapture(audit) {
    const loadingToast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });
    loadingToast.fire({ icon: 'info', title: 'กำลังสร้างรูปภาพ...' });

    fillCaptureContent(audit);
    const captureFrame = document.getElementById('hidden-capture-frame');

    html2canvas(captureFrame, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: 375,
        windowWidth: 375
    }).then(canvas => {
        Swal.fire({
            title: 'บันทึกรูปภาพ',
            text: 'แตะค้างที่รูปภาพเพื่อบันทึก',
            imageUrl: canvas.toDataURL('image/png'),
            imageAlt: 'Pass',
            showConfirmButton: true,
            confirmButtonText: 'ปิด'
        });
    });
}

function fillCaptureContent(audit) {
    const container = document.getElementById('capture-content');
    let displayName = userDetails.fullName + (userDetails.nickname ? ` (${userDetails.nickname})` : "");
    let holidayHtml = '';

    if (audit.hols.length > 0) {
        holidayHtml = `
            <div style="background:#fff1f2; padding:10px; border-radius:10px; margin-bottom:10px;">
                <div style="display:flex; justify-content:space-between; color:#e11d48; font-weight:bold;">
                    <span>วันหยุดรวมคั่น:</span><span>${audit.grandTotal} วัน</span>
                </div>
                <div style="font-size:11px; color:#e11d48; margin-top:5px;">${audit.hols.join(', ')}</div>
            </div>
        `;
    }

    const row = (l, v, c = 'black', s = '14px') => `
        <div style="display:flex; justify-content:space-between; margin-bottom:10px; border-bottom:1px solid #f1f5f9; padding-bottom:5px;">
            <span style="font-weight:bold; color:#555;">${l}</span><span style="text-align:right; color:${c}; font-size:${s}; font-weight:bold;">${v}</span>
        </div>
    `;

    const labelDays = audit.isEarnMode ? 'วันที่เข้าทำงาน (เพื่อสะสมสิทธิ์):' : 'วันที่หักโควต้า:';
    const mainAction = audit.isEarnMode ? 'วันทำงานจริง:' : 'วันลาจริง:';

    container.innerHTML =
        row('ผู้ทำรายการ:', displayName) +
        row('ประเภท:', `${audit.type} (${audit.unit})`) +
        row('สถานที่:', audit.location || '-') +
        row('ระยะเวลา:', `${audit.start} ถึง ${audit.end}`) +
        row(mainAction, `${audit.leaveVal} วัน`, '#10b981', '18px') +
        `<div style="font-size:12px; color:#999; margin-bottom:10px;">${labelDays} ${audit.working}</div>` +
        holidayHtml +
        `<div style="margin-top:10px;">
            <span style="font-weight:bold; color:#555;">เหตุผล/รายละเอียด:</span>
            <div style="background:#f8fafc; padding:10px; border-radius:8px; border:1px solid #e2e8f0; margin-top:5px; font-size:13px; white-space:pre-wrap;">${audit.reason}</div>
        </div>`;

    document.getElementById('capture-timestamp').innerText = new Date().toLocaleString('th-TH');
}

function displayLeaveBalance(bal) {
    const cont = document.getElementById('balance-container');
    cont.innerHTML = '';

    const isMale = userDetails.gender === 'ชาย';

    Object.keys(bal).forEach(k => {
        if (isMale && k === 'ลาคลอด') return;
        if (!isMale && (k === 'ลาบวช' || k === 'ลาช่วยภรรยาคลอดบุตร')) return;
        if (k === 'สลับวันหยุด' && !userDetails.canSwapHoliday) return;

        let valColorStyle = '';
        if (k === 'สลับวันหยุด' && parseFloat(bal[k]) < 0) {
            valColorStyle = 'color: #ef4444;';
        }

        cont.innerHTML += `
            <div class="balance-card">
                <div class="days" style="${valColorStyle}">${bal[k]}</div>
                <div class="type">${k}</div>
            </div>
        `;
    });
}

function displayLeaveHistory(hist) {
    myHistoryData = hist || [];
    const tbody = document.getElementById('history-tbody');
    tbody.innerHTML = '';

    myHistoryData.forEach(h => {
        const reqIdClean = String(h.requestID || '').trim();
        const statusClean = String(h.status || '').trim();
        const isPending = statusClean.toLowerCase() === 'pending';

        const btnView = `<button onclick="openUserHistoryDetail('${reqIdClean}')" class="btn-action btn-view-detail" title="ดูรายละเอียด"><i class="fas fa-eye"></i></button>`;
        const btnSave = `<button onclick="reAction('${reqIdClean}', 'save')" class="btn-action btn-save" title="บันทึกรูป"><i class="fas fa-save"></i></button>`;
        const btnCancel = isPending ? `<button onclick="cancelReq('${reqIdClean}')" class="btn-action btn-cancel" title="ยกเลิก"><i class="fas fa-times"></i></button>` : '';

        const reasonDisplay = h.reason ? h.reason : "-";

        const sDateObj = new Date(h.startDate);
        const eDateObj = new Date(h.endDate);
        const shortStart = sDateObj.toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: '2-digit' });
        const shortEnd = eDateObj.toLocaleDateString('th-TH', { day: '2-digit', month: 'short', year: '2-digit' });

        tbody.innerHTML += `
        <tr id="row-${reqIdClean}">
            <td data-label="ประเภท" style="font-weight:600; color:#fff;">
                ${h.leaveType}
            </td>
            <td data-label="เริ่ม" style="color: #94a3b8;">
                ${shortStart}
            </td>
            <td data-label="สิ้นสุด" style="color: #94a3b8;">
                ${shortEnd}
            </td>
            <td data-label="เหตุผล">
                <span class="reason-truncate" title="${reasonDisplay}">${reasonDisplay}</span>
            </td>
            <td data-label="สถานะ">
                <span class="status-pill status-${statusClean}">${statusClean}</span>
            </td>
            <td data-label="จัดการ">
                <div class="action-column">${btnView}${btnSave}${btnCancel}</div>
            </td>
        </tr>`;
    });
}

async function reAction(id, type) {
    try {
        const res = await apiCall('getInitialIndexData');
        const leave = res.data.leaveHistory.find(x => String(x.requestID).trim() === String(id).trim());

        if (leave) {
            const audit = getAuditData(leave.startDate, leave.endDate, leave.leaveUnit || "เต็มวัน", leave.reason, leave.location, leave.leaveType);
            if (type === 'save') {
                saveCapture(audit);
            }
        }
    } catch (e) {
        console.error(e);
    }
}

function cancelReq(id) {
    const cleanId = String(id).trim();
    Swal.fire({
        title: 'ยกเลิกคำร้อง?',
        text: "ID: " + cleanId,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        confirmButtonText: 'OK',
        cancelButtonText: 'Cancel'
    }).then(async r => {
        if (r.isConfirmed) {
            Swal.fire({
                title: 'กำลังยกเลิกคำร้อง...',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            try {
                const res = await apiCall('cancelLeaveRequest', cleanId);

                if (res && res.success) {
                    const targetItem = myHistoryData.find(x => String(x.requestID).trim() === cleanId);
                    if (targetItem) {
                        targetItem.status = 'Canceled';
                        displayLeaveHistory(myHistoryData);
                    }

                    await Swal.fire('สำเร็จ', res.message || 'ยกเลิกแล้ว', 'success');
                    await initializePage();
                } else {
                    Swal.fire('ไม่สามารถยกเลิกได้', (res && res.message) ? res.message : 'ระบบไม่สามารถอัปเดตสถานะในฐานข้อมูลได้ กรุณาตรวจสอบสิทธิ์หรือติดต่อแอดมิน', 'error');
                }
            } catch (e) {
                Swal.fire('Error', e.message, 'error');
            }
        }
    });
}

async function changePassword() {
    const cur = document.getElementById('current-password').value;
    const newP = document.getElementById('new-password').value;

    if (newP !== document.getElementById('confirm-password').value) {
        return Swal.fire('ผิดพลาด', 'รหัสผ่านไม่ตรงกัน', 'error');
    }

    try {
        const res = await apiCall('updateUserPassword', { currentPassword: cur, newPassword: newP });
        Swal.fire(res.success ? 'สำเร็จ' : 'ผิดพลาด', res.message, res.success ? 'success' : 'error');
        if (res.success) {
            document.getElementById('password-modal').style.display = 'none';
        }
    } catch (e) {
        Swal.fire('Error', e.message, 'error');
    }
}

async function showLeaveRules(forceShow = false) {
    if (!forceShow && sessionStorage.getItem('leaveRulesRead')) {
        return;
    }

    const rulesHTML = `
        <div style="text-align: left; font-size: 0.95em; line-height: 1.6; color: #cbd5e1; font-family: 'Prompt', sans-serif;">
            <p style="margin-top:0;"><strong style="color: #fde047;">การลาป่วย :</strong> จะต้องแจ้งให้ผู้บังคับบัญชาทราบก่อนเวลา 10.00 น. ของวันที่ลานั้นและ จะต้องเขียนใบลาวันแรกที่กลับเข้ามาทำงาน การลาป่วยตั้งแต่ 3 วันทำงานขึ้นไปไม่ว่าจะมีวันหยุดคั่นหรือไม่ก็ตามต้องมีใบรับรองของแพทย์</p>
            <p><strong style="color: #fde047;">การลากิจ :</strong> จะต้องแจ้งให้ผู้บังคับบัญชาทราบล่วงหน้าก่อนอย่างน้อย 2 วันทำการและต้องได้รับการอนุมัติก่อนจึงจะหยุดงานได้</p>
            <ol style="margin-top: 5px; padding-left: 20px;">
                <li>การลาจะลาได้ตามระเบียบข้อบังคับของห้างฯ เท่านั้น</li>
                <li>โปรดระบุเหตุผลที่ขอลาให้ชัดเจนว่ามีธุรกิจเป็นเรื่องอะไร จำเป็นมากน้อยเพียงใด</li>
                <li>การลาหยุดพักผ่อนประจำปีต้องลาล่วงหน้าอย่างน้อย 3 วัน และได้รับอนุมัติแล้วจึงหยุดได้</li>
            </ol>
            <div style="color: #fca5a5; background: rgba(239, 68, 68, 0.1); padding: 12px; border-radius: 8px; border: 1px solid rgba(239, 68, 68, 0.3); margin-top: 15px;">
                <strong>หมายเหตุ :</strong> การลาจะมีผลสมบูรณ์ ต่อเมื่อได้รับการอนุมัติจากผู้บังคับบัญชา หากไม่เขียนนำส่งจะถูกหัก 1,000 บาท/วัน และเมื่อเขียนเสร็จให้นำส่งคืนฝ่ายบุคคลเพื่อใช้เขียนครั้งต่อไป
            </div>
        </div>
    `;

    await Swal.fire({
        title: '<i class="fa-solid fa-circle-info" style="color:#10b981;"></i> เงื่อนไขและระเบียบการลา',
        html: rulesHTML,
        confirmButtonText: 'รับทราบและเข้าใจ',
        confirmButtonColor: '#10b981',
        width: '650px',
        background: '#1e293b',
        color: '#f1f5f9',
        allowOutsideClick: false,
        allowEscapeKey: false
    });
    sessionStorage.setItem('leaveRulesRead', 'true');
}