const SUPABASE_URL = 'https://zsnzwvubofjxfisidavh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_uH1F1l5hn6aSYaxRqlFpsQ_IHnMNlaS';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

window.BACKEND_URL = "https://script.google.com/macros/s/AKfycbyOFq4yA2YaCvA5w9OXlM4wu5lGqCEt6AnMn-2_Pw_Fl-YpIB5hzAFM5YFIVlSPd7Tu-A/exec";
window.FLEET_API_URL = "https://script.google.com/macros/s/AKfycbyw0mIjSyoLO_E1RJmsGpBiPNiNVQiotHNcrkgCBg849wjA83Fel4l6VHYSTe0PrIC-/exec";

window.AUTO_FILLED_USER = "";
window.currentUser = {};
window.allEmpData = [];
window.currentDisplayData = [];
window.currentSort = { key: 'id', order: 'asc' };
window.allPositionsList = [];
window.allHospitals = [];
window.allLicenseTypes = [];
window.modalObj = null;

window.formatThaiIdMask = function(val) {
    if (val === undefined || val === null) return '';
    let str = String(val).trim();
    if (!str || str === '-' || str.toLowerCase() === 'undefined' || str.toLowerCase() === 'null') return '';
    if (/^\d+(\.\d+)?e\+\d+$/i.test(str)) {
        const num = Number(str);
        if (!isNaN(num)) str = num.toLocaleString('fullwide', { useGrouping: false });
    }
    const digits = str.replace(/\D/g, '').substring(0, 13);
    if (!digits.length) return '';
    let out = digits.substring(0, 1);
    if (digits.length > 1) out += '-' + digits.substring(1, 5);
    if (digits.length > 5) out += '-' + digits.substring(5, 10);
    if (digits.length > 10) out += '-' + digits.substring(10, 12);
    if (digits.length > 12) out += '-' + digits.substring(12, 13);
    return out;
};

window.bindThaiIdInputs = function() {
    document.querySelectorAll('#idCardNum, #u_idCardNum').forEach(el => {
        if (el.dataset.maskBound === 'true') return;
        el.dataset.maskBound = 'true';
        el.setAttribute('maxlength', '17');
        el.addEventListener('input', function() {
            const atEnd = this.selectionEnd === this.value.length;
            this.value = window.formatThaiIdMask(this.value);
            if (atEnd) this.setSelectionRange(this.value.length, this.value.length);
        });
    });
};

window.compressImage = function(file, maxWidth = 1280, quality = 0.72) {
    return new Promise((resolve) => {
        if (!file) return resolve(null);
        if (!file.type || !file.type.startsWith('image/')) return resolve(file);
        const reader = new FileReader();
        reader.onload = function(ev) {
            const img = new Image();
            img.onload = function() {
                let w = img.width, h = img.height;
                if (w > maxWidth) { h = Math.round((h * maxWidth) / w); w = maxWidth; }
                const canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                canvas.toBlob((blob) => {
                    if (!blob) return resolve(file);
                    const name = (file.name || 'upload').replace(/\.[^.]+$/, '') + '.jpg';
                    resolve(new File([blob], name, { type: 'image/jpeg' }));
                }, 'image/jpeg', quality);
            };
            img.onerror = () => resolve(file);
            img.src = ev.target.result;
        };
        reader.onerror = () => resolve(file);
        reader.readAsDataURL(file);
    });
};

window.uploadToSupabase = async function(bucket, file, prefix) {
    if (!file) return null;
    const processed = await window.compressImage(file);
    const ext = (processed.name && processed.name.includes('.')) ? processed.name.split('.').pop() : 'jpg';
    const fileName = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1000)}.${ext}`;
    const { error } = await supabaseClient.storage.from(bucket).upload(fileName, processed, {
        contentType: processed.type || 'application/octet-stream',
        upsert: true
    });
    if (error) throw new Error('อัปโหลดไฟล์ไม่สำเร็จ: ' + error.message);
    const { data } = supabaseClient.storage.from(bucket).getPublicUrl(fileName);
    return data.publicUrl;
};

window.formatThaiDateFull = function(dateObj) {
    const d = new Date(dateObj);
    if (isNaN(d.getTime())) return '-';
    const thMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
    return `${d.getDate()} ${thMonths[d.getMonth()]} ${d.getFullYear() + 543}`;
};

window.parsePayrollNoteMeta = function(rawNote) {
    const defaults = { inc9Name: 'รายได้อื่นๆ 1', inc10Name: 'รายได้อื่นๆ 2', dec9Name: 'ค่างวดรถส่วนตัว', dec10Name: 'ค่าค้างตู้ / อื่นๆ', sent: true };
    if (!rawNote) return defaults;
    try {
        const parsed = JSON.parse(rawNote);
        return {
            ...defaults,
            ...parsed,
            sent: parsed.sent === undefined ? true : Boolean(parsed.sent)
        };
    } catch (e) {
        return defaults;
    }
};

window.callAPI = async function(payload) {
    const action = payload.action;

    if (action === 'loginUser') {
        const { data, error } = await supabaseClient.from('employees')
            .select('*')
            .eq('username', String(payload.username || '').trim())
            .eq('password', String(payload.password || '').trim());
        if (error) throw new Error(error.message);
        if (!data || data.length === 0) return { success: false, message: 'Username หรือ Password ไม่ถูกต้อง' };
        const u = data[0];
        if (['Inactive', 'ลาออก', 'Resigned', 'Suspended'].includes(u.status)) {
            return { success: false, message: 'บัญชีระงับการใช้งาน' };
        }
        return {
            success: true, empId: u.empid, role: u.role || 'User',
            name: u.fullname, loginTime: Date.now(), position: u.position || ''
        };
    }

    if (action === 'recoverAccount') {
        const idCard = String(payload.idCard || '').replace(/[^0-9]/g, '');
        const phone = String(payload.phone || '').replace(/[^0-9]/g, '');
        const { data, error } = await supabaseClient.from('employees').select('username,password,id_card_num,phone');
        if (error) throw new Error(error.message);
        const found = (data || []).find(r =>
            String(r.id_card_num || '').replace(/[^0-9]/g, '') === idCard &&
            String(r.phone || '').replace(/[^0-9]/g, '') === phone
        );
        if (!found) return { success: false, message: 'ไม่พบข้อมูลที่ตรงกันในระบบ' };
        return { success: true, username: found.username, password: found.password };
    }

    if (action === 'getEmployeesByRole') {
        let empQuery = supabaseClient.from('employees').select('*');
        if (payload.role === 'User' && payload.userId) empQuery = empQuery.eq('empid', payload.userId);
        const { data: empData, error: empError } = await empQuery;
        if (empError) throw new Error(empError.message);

        let docQuery = supabaseClient.from('documents').select('*');
        if (payload.role === 'User' && payload.userId) docQuery = docQuery.eq('empid', payload.userId);
        const { data: docData } = await docQuery;
        const docMap = {};
        (docData || []).forEach(doc => {
            const eId = String(doc.empid || '').trim().toUpperCase();
            if (!eId) return;
            if (!docMap[eId]) docMap[eId] = {};
            const dt = String(doc.doctype || '').trim().toUpperCase();
            if (dt === 'WARNING') {
                if (!docMap[eId].WARNING) docMap[eId].WARNING = [];
                docMap[eId].WARNING.push({ url: doc.fileurl, date: doc.timestamp });
            } else {
                docMap[eId][dt] = { url: doc.fileurl };
            }
        });

        const viewerAllowed = ['รถบรรทุก', 'รถบัส', 'รถโฟร์คลิฟ', 'โฟล์คลิฟท์', 'รถร่วมบริการ', 'พนักงานฝึกงาน'];
        return (empData || [])
            .filter(d => {
                const eid = String(d.empid || '').trim().toUpperCase();
                if (eid === 'ADMIN') return false;
                if (payload.role === 'Viewer') return viewerAllowed.some(k => String(d.position || '').includes(k));
                return true;
            })
            .map(d => {
                const eId = String(d.empid || '').trim().toUpperCase();
                return {
                    id: eId, name: d.fullname || '', nickname: d.nickname || '', position: d.position || '',
                    startDate: d.startdate || '', status: d.status || 'Active', gender: d.gender || '',
                    birthDate: d.birthdate || '', phone: d.phone || '', address: d.address || '',
                    baseYard: d.base_yard || '',
                    username: d.username || '', password: d.password || '', role: d.role || 'User',
                    ssoType: d.sso_type || '', ssoHosp: d.sso_hosp || '', idExp: d.id_exp || '',
                    licExp: d.license_exp || '', idCardNum: d.id_card_num || '', licNum: d.license_num || '',
                    licType: d.license_type || '', resignDate: d.resigndate || '', resignReason: d.resignreason || '',
                    reqSalary: d.req_salary || '', appSalary: d.app_salary || '', empGroup: d.emp_group || '',
                    employmentType: d.employment_type || '', truckPlate: d.truck_plate || '', truckType: d.truck_type || '',
                    medicalCert: d.medical_cert || '', docs: docMap[eId] || {},
                    rulesAccepted: d.rule_accepted === true || d.rule_accepted === 'true' || d.rule_accepted === 'ยอมรับแล้ว',
                    vacationQuota: Number(d.vacationquota || 0),
                    personalLeaveDeductQuota: Number(d.personalleavedeductquota || 0),
                    canSwapHoliday: d.canswapholiday === true || d.canswapholiday === 'true',
                    isAltSat: d.isaltsat === true || d.isaltsat === 'true'
                };
            });
    }

    if (action === 'getNextEmployeeId') {
        const prefix = 'VKT';
        const yearCode = String(new Date().getFullYear() + 543).slice(-2);
        const { data } = await supabaseClient.from('employees').select('empid');
        let max = 0;
        (data || []).forEach(r => {
            const id = String(r.empid || '').trim().toUpperCase();
            if (id.startsWith(prefix + yearCode)) {
                const num = parseInt(id.replace(prefix + yearCode, ''), 10);
                if (!isNaN(num) && num > max) max = num;
            }
        });
        return { empId: prefix + yearCode + String(max + 1).padStart(3, '0') };
    }

    if (action === 'handleEmployeeSave') {
        const f = payload.form;
        if (f.currentUserRole === 'Viewer') return { success: false, message: 'ไม่มีสิทธิ์แก้ไข' };
        const empId = String(f.empId || '').trim().toUpperCase();
        const fullName = (f.prefix && f.prefix !== '' && !String(f.fullname || '').startsWith(f.prefix))
            ? `${f.prefix} ${f.fullname}`.trim() : String(f.fullname || '').trim();

        let record = {};
        if (f.currentUserRole === 'User') {
            record = {
                password: f.password, phone: f.phone || '', birthdate: f.birthDate || '',
                truck_plate: f.truckPlate || '',
                address: f.address || '', nickname: f.nickname || '', sso_hosp: f.ssoHosp || '',
                id_exp: f.idExp || '', license_exp: f.licExp || '', id_card_num: f.idCardNum || '',
                license_num: f.licNum || '', license_type: f.licType || ''
            };
        } else {
            record = {
                empid: empId, username: f.username || empId, password: f.password || empId,
                role: f.role || 'User', fullname: fullName, position: f.position || '',
                phone: f.phone || '', status: f.status || 'Active', startdate: f.startDate || '',
                resigndate: f.resignDate || '', birthdate: f.birthDate || '', gender: f.gender || '',
                address: f.address || '', base_yard: f.baseYard || '', nickname: f.nickname || '', sso_type: f.ssoType || '',
                sso_hosp: f.ssoHosp || '', id_exp: f.idExp || '', license_exp: f.licExp || '',
                id_card_num: f.idCardNum || '', license_num: f.licNum || '', license_type: f.licType || '',
                resignreason: f.resignReason || '', vacationquota: Number(f.vacationQuota || 0),
                personalleavedeductquota: Number(f.personalLeaveDeductQuota || 0),
                canswapholiday: !!f.canSwapHoliday, isaltsat: !!f.isAltSat,
                emp_group: f.empGroup || '', employment_type: f.employmentType || '',
                truck_plate: f.truckPlate || '', truck_type: f.truckType || '', medical_cert: f.medicalCert || ''
            };
        }

        if (payload.mode === 'create') {
            const { error } = await supabaseClient.from('employees').insert([record]);
            if (error) return { success: false, message: error.message };
        } else {
            const { error } = await supabaseClient.from('employees').update(record).eq('empid', empId);
            if (error) return { success: false, message: error.message };
        }

        if (f.files && typeof f.files === 'object') {
            const nowIso = new Date().toISOString();
            for (const [docType, fileObj] of Object.entries(f.files)) {
                if (!fileObj) continue;
                const url = await window.uploadToSupabase('employee_docs', fileObj, `${empId}_${docType}`);
                if (url) {
                    await supabaseClient.from('documents').insert([{
                        docid: crypto.randomUUID ? crypto.randomUUID() : `DOC-${Date.now()}`,
                        empid: empId, doctype: docType, fileurl: url, timestamp: nowIso, expirydate: '-'
                    }]);
                }
            }
        }
        return { success: true, message: 'บันทึกข้อมูลเรียบร้อยแล้ว' };
    }

    if (action === 'acceptRules') {
        const { error } = await supabaseClient.from('employees').update({ rule_accepted: true }).eq('empid', payload.empId);
        if (error) throw new Error(error.message);
        return { success: true };
    }

    if (action === 'getSettingsData') {
        const { data, error } = await supabaseClient.from('settings').select('*');
        if (error) throw new Error(error.message);
        const positions = [], hospitals = [], licenseTypes = [];
        (data || []).forEach(r => {
            if (r.position && r.position.trim() && !positions.includes(r.position.trim())) positions.push(r.position.trim());
            if (r.hospital && r.hospital.trim() && !hospitals.includes(r.hospital.trim())) hospitals.push(r.hospital.trim());
            if (r.license_types && r.license_types.trim() && !licenseTypes.includes(r.license_types.trim())) licenseTypes.push(r.license_types.trim());
        });
        return { success: true, positions, hospitals, licenseTypes };
    }

    if (action === 'getOpenContainers') {
        const { data, error } = await supabaseClient.from('container_tracking')
            .select('*')
            .eq('status', 'Open')
            .order('updated_at', { ascending: true });
        if (error) return [];
        return data || [];
    }

    if (action === 'getTripLogs') {
        let q = supabaseClient.from('trip_logs').select('*').order('trip_date', { ascending: false }).order('id', { ascending: false });
        if (payload.empId && payload.empId !== 'ALL') q = q.eq('empid', payload.empId);
        if (payload.payMonth && payload.payMonth !== 'ALL') q = q.eq('pay_month', payload.payMonth);
        const { data, error } = await q;
        if (error) return [];
        return data || [];
    }

    if (action === 'saveTripLog') {
        const d = payload.data || {};
        const nowIso = new Date().toISOString();
        const isContainer = d.jobType === 'งานตู้คอนเทนเนอร์';
        const c1 = isContainer ? String(d.containerNo1 || '').trim().toUpperCase() : '';
        const c2 = isContainer ? String(d.containerNo2 || '').trim().toUpperCase() : '';
        const containerNos = [...new Set([c1, c2].filter(Boolean))];
        const containerNoJoined = containerNos.join(', ');
        const workScope = isContainer ? (d.workScope || '-') : 'งานส่งตรง';
        const hasPickup = workScope.includes('รับตู้');
        const hasReturn = workScope.includes('คืนตู้');

        if (isContainer && containerNos.length && !d.id && hasPickup) {
            const { data: openList } = await supabaseClient.from('container_tracking')
                .select('*')
                .in('container_no', containerNos)
                .eq('status', 'Open');
            if (openList && openList.length > 0) {
                const dup = openList[0];
                return {
                    success: false,
                    message: `เบอร์ตู้ ${dup.container_no} มีอยู่ในรายการรอคืนแล้ว (ค้างอยู่ที่: ${dup.current_location || '-'}) กรุณาเลือกจากแท็บตู้รอคืนแทนการลงรับซ้ำ`
                };
            }
        }

        let proofUrl = d.proofUrl || '';
        if (d.proofFile) {
            proofUrl = await window.uploadToSupabase('employee_docs', d.proofFile, `TRIP_${d.empId}`);
        }
        const payMonth = String(d.tripDate || '').slice(0, 7) || d.payMonth;
        const empId = String(d.empId || '').trim().toUpperCase();
        const empName = String(d.empName || empId).trim();

        const row = {
            empid: empId,
            pay_month: payMonth,
            trip_date: d.tripDate,
            job_type: d.jobType || 'งานตู้คอนเทนเนอร์',
            container_size: isContainer ? (d.containerSize || '-') : '-',
            work_scope: workScope,
            container_no: containerNoJoined,
            drop_location: (isContainer && !hasReturn) ? String(d.dropLocation || '').trim() : '',
            return_location: (isContainer && hasReturn) ? String(d.returnLocation || '').trim() : '',
            route_detail: String(d.routeDetail || '').trim(),
            truck_plate: String(d.truckPlate || '').trim(),
            trip_fee: Number(d.tripFee || 0),
            note: String(d.note || '').trim(),
            proof_url: proofUrl,
            updated_at: nowIso
        };

        if (d.id) {
            const { error } = await supabaseClient.from('trip_logs').update(row).eq('id', d.id);
            if (error) return { success: false, message: error.message };
        } else {
            row.status = 'Draft';
            const { error } = await supabaseClient.from('trip_logs').insert([row]);
            if (error) return { success: false, message: error.message };
        }

        if (isContainer && containerNos.length) {
            for (const cNo of containerNos) {
                const { data: existTrack } = await supabaseClient.from('container_tracking')
                    .select('*')
                    .eq('container_no', cNo)
                    .order('id', { ascending: false })
                    .limit(1);

                const trackPayload = hasReturn ? {
                    container_no: cNo,
                    container_size: row.container_size,
                    job_detail: row.route_detail,
                    current_location: row.return_location,
                    last_driver_id: empId,
                    last_driver_name: empName,
                    status: 'Returned',
                    return_location: row.return_location,
                    returned_by: empName,
                    returned_at: nowIso,
                    updated_at: nowIso
                } : {
                    container_no: cNo,
                    container_size: row.container_size,
                    job_detail: row.route_detail,
                    current_location: row.drop_location,
                    last_driver_id: empId,
                    last_driver_name: empName,
                    status: 'Open',
                    return_location: '',
                    returned_by: '',
                    returned_at: null,
                    updated_at: nowIso
                };

                if (existTrack && existTrack.length > 0) {
                    await supabaseClient.from('container_tracking').update(trackPayload).eq('id', existTrack[0].id);
                } else {
                    await supabaseClient.from('container_tracking').insert([trackPayload]);
                }
            }
        }

        return { success: true, message: d.id ? 'อัปเดตรายการเที่ยววิ่งเรียบร้อยแล้ว' : 'บันทึกเที่ยววิ่งเรียบร้อยแล้ว' };
    }

    if (action === 'deleteTripLog') {
        const { error } = await supabaseClient.from('trip_logs').delete().eq('id', payload.id);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'ลบรายการเที่ยววิ่งเรียบร้อยแล้ว' };
    }

    if (action === 'submitMonthlyTrips') {
        const { error } = await supabaseClient.from('trip_logs')
            .update({ status: 'Submitted', admin_note: '', updated_at: new Date().toISOString() })
            .eq('empid', payload.empId)
            .eq('pay_month', payload.payMonth)
            .in('status', ['Draft', 'Rejected']);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'ส่งสรุปเที่ยววิ่งให้ออฟฟิศตรวจสอบเรียบร้อยแล้ว' };
    }

    if (action === 'reviewMonthlyTrips') {
        const { error } = await supabaseClient.from('trip_logs')
            .update({
                status: payload.status,
                admin_note: payload.adminNote || '',
                updated_at: new Date().toISOString()
            })
            .eq('empid', payload.empId)
            .eq('pay_month', payload.payMonth);
        if (error) return { success: false, message: error.message };
        return {
            success: true,
            message: payload.status === 'Approved' ? 'อนุมัติยอดเที่ยววิ่งเรียบร้อยแล้ว' : 'ตีกลับให้พนักงานแก้ไขเรียบร้อยแล้ว'
        };
    }

    if (action === 'updateTripFeeAdmin') {
        const { error } = await supabaseClient.from('trip_logs')
            .update({ trip_fee: Number(payload.tripFee || 0), updated_at: new Date().toISOString() })
            .eq('id', payload.id);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'แก้ไขค่าเที่ยวเรียบร้อยแล้ว' };
    }

    if (action === 'getCertRequests') {
        let q = supabaseClient.from('cert_requests').select('*').order('id', { ascending: false });
        if (payload.role !== 'Admin' && payload.empId && payload.empId !== 'ALL') q = q.eq('empid', payload.empId);
        const { data, error } = await q;
        if (error) return [];
        return (data || []).map(r => ({
            reqId: r.reqid || '', reqDate: r.reqdate || '', empId: r.empid || '', empName: r.empname || '',
            position: r.position || '', startDate: r.startdate || '', purpose: r.purpose || '',
            status: r.status || 'Pending', issueDate: r.issuedate || '-', expireDate: r.expiredate || '-',
            expireDateRaw: r.expiredateraw || '', pdfUrl: r.pdfurl || '-', approvedBy: r.approvedby || '-', rejectReason: r.rejectreason || ''
        }));
    }

    if (action === 'requestWorkCert') {
        const p = payload.payload;
        const now = new Date();
        const yy = String(now.getFullYear() + 543).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const reqid = `CERT-${yy}${mm}-${Math.floor(100 + Math.random() * 900)}`;
        const reqdate = now.toLocaleString('th-TH-u-ca-gregory', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        const { error } = await supabaseClient.from('cert_requests').insert([{
            reqid, reqdate, empid: p.empId, empname: p.empName, position: p.position || 'พนักงาน',
            startdate: p.startDate || '-', purpose: p.purpose || '-', status: 'Pending',
            issuedate: '-', expiredate: '-', expiredateraw: '', pdfurl: '-', approvedby: '-', rejectreason: ''
        }]);
        if (error) return { success: false, message: error.message };
        return { success: true, reqId: reqid, message: 'ส่งคำขอหนังสือรับรองเรียบร้อยแล้ว' };
    }

    if (action === 'approveWorkCert') {
        const p = payload.payload;
        const issueObj = p.issueDate ? new Date(p.issueDate) : new Date();
        const expObj = new Date(issueObj.getTime() + 30 * 86400000);
        const issueThai = window.formatThaiDateFull(issueObj);
        const expThai = window.formatThaiDateFull(expObj);
        const expISO = expObj.toISOString().split('T')[0];

        if (!p.reqId || p.reqId === 'DIRECT') {
            const now = new Date();
            const yy = String(now.getFullYear() + 543).slice(-2);
            const mm = String(now.getMonth() + 1).padStart(2, '0');
            const reqid = `CERT-${yy}${mm}-${Math.floor(100 + Math.random() * 900)}`;
            const reqdate = now.toLocaleString('th-TH-u-ca-gregory', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
            const { error } = await supabaseClient.from('cert_requests').insert([{
                reqid, reqdate, empid: p.empId, empname: p.empName, position: p.position, startdate: p.startDate,
                purpose: p.purpose || 'ฝ่ายบุคคลออกเอกสารให้โดยตรง', status: 'Approved', issuedate: issueThai,
                expiredate: expThai, expiredateraw: expISO, pdfurl: 'PRINT_ON_FLY', approvedby: p.approvedBy || 'Admin', rejectreason: ''
            }]);
            if (error) return { success: false, message: error.message };
            return { success: true, reqId: reqid, issueDate: issueThai, expireDate: expThai, pdfUrl: 'PRINT_ON_FLY' };
        }

        const { error } = await supabaseClient.from('cert_requests').update({
            empname: p.empName, position: p.position, startdate: p.startDate, status: 'Approved',
            issuedate: issueThai, expiredate: expThai, expiredateraw: expISO, pdfurl: 'PRINT_ON_FLY',
            approvedby: p.approvedBy || 'Admin', rejectreason: ''
        }).eq('reqid', p.reqId);
        if (error) return { success: false, message: error.message };
        return { success: true, reqId: p.reqId, issueDate: issueThai, expireDate: expThai, pdfUrl: 'PRINT_ON_FLY' };
    }

    if (action === 'rejectWorkCert') {
        const { error } = await supabaseClient.from('cert_requests').update({ status: 'Rejected', rejectreason: payload.reason || 'ไม่อนุมัติ' }).eq('reqid', payload.reqId);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'ปฏิเสธคำขอเรียบร้อยแล้ว' };
    }

    if (action === 'deleteWorkCert') {
        const { error } = await supabaseClient.from('cert_requests').delete().eq('reqid', payload.reqId);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'ลบรายการเรียบร้อยแล้ว' };
    }

    if (action === 'getAccidentData') {
        let q = supabaseClient.from('accidents').select('*').order('id', { ascending: false });
        if (payload.empId && payload.empId !== 'ALL') q = q.eq('empid', payload.empId);
        const { data, error } = await q;
        if (error) return [];
        return (data || []).map(r => ({
            ...r, docNo: r.doc_no || '', empId: r.empid || '', empName: r.fullname || '',
            accDate: r.accident_date || '', accTime: r.accident_time || '', location: r.accident_location || '',
            vehType: r.car_type || '', truckPlate: r.plate_head || '', trailerPlate: r.plate_tail || '',
            cause: r.cause || '', causedBy: r.causes || '', damage: r.damge || '', detail: r.detail || '',
            timestamp: r.timestamp || '', status: r.status || 'รอดำเนินการ', photoUrl: r.picture_link || '-',
            pdfUrl: r.pdf_link || '-', fixText: r.fix_text || '', preventText: r.prevent_text || ''
        }));
    }

    if (action === 'submitAccidentReport') {
        const f = payload.form;
        const now = new Date();
        const yy = String(now.getFullYear() + 543).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const docNo = `ACC-${yy}${mm}-${Math.floor(100 + Math.random() * 900)}`;

        const urls = [];
        if (f.photoFile1) { const u1 = await window.uploadToSupabase('accident_photos', f.photoFile1, `${docNo}_1`); if (u1) urls.push(u1); }
        if (f.photoFile2) { const u2 = await window.uploadToSupabase('accident_photos', f.photoFile2, `${docNo}_2`); if (u2) urls.push(u2); }

        const { error } = await supabaseClient.from('accidents').insert([{
            timestamp: now.toISOString(), doc_no: docNo, empid: f.empId, fullname: f.empName,
            accident_date: f.accDate, accident_time: f.accTime, accident_location: f.location,
            car_type: f.vehicleType, plate_head: f.truckPlate, plate_tail: f.trailerPlate || '-',
            cause: f.cause === 'อื่นๆ ระบุ' ? (f.causeOther || 'อื่นๆ') : f.cause,
            causes: f.causedBy === 'อื่นๆ ระบุ' ? ('อื่นๆ: ' + (f.causedByOther || '')) : f.causedBy,
            damge: f.damage, detail: f.detail, picture_link: urls.length ? urls.join(', ') : '-',
            pdf_link: '-', status: 'รอดำเนินการ', fix_text: '', prevent_text: ''
        }]);
        if (error) return { success: false, message: error.message };
        return { success: true, docNo, message: 'บันทึกรายงานอุบัติเหตุสำเร็จ' };
    }

    if (action === 'updateAccidentResolution') {
        const p = payload.payload;
        const { error } = await supabaseClient.from('accidents').update({
            accident_location: p.location, damge: p.damage, detail: p.detail,
            status: p.status, fix_text: p.fixText, prevent_text: p.preventText
        }).eq('doc_no', p.docNo);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'อัปเดตข้อมูลอุบัติเหตุเรียบร้อยแล้ว' };
    }

    if (action === 'deleteAccidentRecord') {
        const { error } = await supabaseClient.from('accidents').delete().eq('doc_no', payload.docNo);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'ลบรายการอุบัติเหตุเรียบร้อยแล้ว' };
    }

    if (action === 'getWarningData') {
        const { data, error } = await supabaseClient.from('warnings').select('*').order('id', { ascending: false });
        if (error) return [];
        return (data || []).map(r => ({
            ...r, docNo: r.docno || '', empId: r.empid || '', empName: r.empname || '',
            issueDate: r.issuedate || '', incidentDate: r.incidentdate || '',
            issueDateEdit: r.issuedate || '', incidentDateEdit: r.incidentdate || '',
            offense1: r.offense1 || '', offense2: r.offense2 || '',
            attachments: r.attachments || '', notes: r.notes || '', issuedBy: r.issuedby || '', pdfUrl: r.pdfurl || '-'
        }));
    }

    if (action === 'submitWarningReport') {
        const f = payload.form;
        const now = new Date();
        const yy = String(now.getFullYear() + 543).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const docNo = `WARN-${yy}${mm}-${Math.floor(100 + Math.random() * 900)}`;

        const urls = [];
        if (f.photoFile1) { const u1 = await window.uploadToSupabase('employee_docs', f.photoFile1, `${docNo}_1`); if (u1) urls.push(u1); }
        if (f.photoFile2) { const u2 = await window.uploadToSupabase('employee_docs', f.photoFile2, `${docNo}_2`); if (u2) urls.push(u2); }

        const { error } = await supabaseClient.from('warnings').insert([{
            timestamp: now.toISOString(), docno: docNo, empid: f.empId, empname: f.empName,
            issuedate: f.issueDate, incidentdate: f.incidentDate, offense1: f.offense1,
            offense2: f.offense2 || '-', attachments: f.attachments || '-', notes: f.notes || '',
            issuedby: f.issuedBy, pdfurl: urls.length ? urls.join(', ') : '-'
        }]);
        if (error) return { success: false, message: error.message };
        return { success: true, docNo, message: 'บันทึกใบเตือนเรียบร้อยแล้ว' };
    }

    if (action === 'updateWarningResolution') {
        const p = payload.payload;
        const { error } = await supabaseClient.from('warnings').update({
            issuedate: p.issueDate, incidentdate: p.incidentDate, offense1: p.offense1,
            offense2: p.offense2, attachments: p.attachments, notes: p.notes, issuedby: p.issuedBy
        }).eq('docno', p.docNo);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'อัปเดตใบเตือนเรียบร้อยแล้ว' };
    }

    if (action === 'deleteWarningRecord') {
        const { error } = await supabaseClient.from('warnings').delete().eq('docno', payload.docNo);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'ลบใบเตือนเรียบร้อยแล้ว' };
    }

    if (action === 'getUserPayslips') {
        let q = supabaseClient.from('payroll_history').select('*').order('id', { ascending: false });
        if (payload.empId && payload.empId !== 'ALL') q = q.eq('empid', payload.empId);
        const { data, error } = await q;
        if (error) return [];
        const onlySent = payload.onlySent === true;
        return (data || [])
            .map(r => {
                const meta = window.parsePayrollNoteMeta(r.note);
                return {
                    ...r,
                    empId: r.empid || '',
                    empName: r.empname || '',
                    position: r.position || meta.position || '',
                    payDate: r.paymonth || '',
                    payMonth: String(r.paymonth || '').slice(0, 7),
                    baseSalary: Number(r.basesalary || 0),
                    netSalary: Number(r.netsalary || 0),
                    totalIncome: Number(r.totalincome || 0),
                    totalDeduct: Number(r.totaldeduct || 0),
                    pdfUrl: r.pdfurl || '#',
                    isSent: meta.sent,
                    incomes: [r.inc1, r.inc2, r.inc3, r.inc4, r.inc5, r.inc6, r.inc7, r.inc8, r.inc9, r.inc10].map(v => Number(v || 0)),
                    deducts: [r.dec1, r.dec2, r.dec3, r.dec4, r.dec5, r.dec6, r.dec7, r.dec8, r.dec9, r.dec10].map(v => Number(v || 0))
                };
            })
            .filter(item => !onlySent || item.isSent);
    }

    if (action === 'generatePayslipNexus') {
        const f = payload.payload;
        const payMonthPrefix = String(f.payDate || '').slice(0, 7);
        const fullName = `${f.prefix || ''} ${f.firstName || ''} ${f.lastName || ''}`.trim();
        const isSent = f.isSent === undefined ? false : Boolean(f.isSent);
        await supabaseClient.from('payroll_history').delete().eq('empid', f.empId).like('paymonth', `${payMonthPrefix}%`);
        const row = {
            timestamp: new Date().toISOString(), paymonth: f.payDate, empid: f.empId, empname: fullName,
            basesalary: Number(f.baseSalary || 0), totalincome: Number(f.totalIncome || 0),
            totaldeduct: Number(f.totalDeduct || 0), netsalary: Number(f.netSalary || 0),
            pdfurl: 'PRINT_ON_FLY', pdfid: '',
            note: JSON.stringify({ inc9Name: f.inc9Name, inc10Name: f.inc10Name, dec9Name: f.dec9Name, dec10Name: f.dec10Name, sent: isSent, position: f.position || '' })
        };
        for (let i = 1; i <= 10; i++) { row['inc' + i] = Number(f['inc' + i] || 0); row['dec' + i] = Number(f['dec' + i] || 0); }
        const { error } = await supabaseClient.from('payroll_history').insert([row]);
        if (error) return { success: false, message: error.message };
        return { success: true, message: isSent ? 'บันทึกและส่งสลิปเงินเดือนเรียบร้อยแล้ว' : 'บันทึกสลิปเงินเดือนไว้แล้ว (รอส่งให้พนักงาน)' };
    }

    if (action === 'sendMonthlyPayslips') {
        const period = String(payload.period || '').trim();
        if (!period) return { success: false, message: 'ไม่ระบุเดือน/ปีที่จะส่ง' };
        const { data, error } = await supabaseClient.from('payroll_history')
            .select('id,note,paymonth')
            .like('paymonth', `${period}%`);
        if (error) return { success: false, message: error.message };

        const unsentRows = (data || []).filter(r => !window.parsePayrollNoteMeta(r.note).sent);
        if (!unsentRows.length) {
            return { success: true, sentCount: 0, message: 'ไม่มีสลิปรอส่งเพิ่มเติมในงวดที่เลือก' };
        }

        for (const r of unsentRows) {
            const meta = window.parsePayrollNoteMeta(r.note);
            const nextNote = JSON.stringify({ ...meta, sent: true });
            const { error: updErr } = await supabaseClient.from('payroll_history').update({ note: nextNote }).eq('id', r.id);
            if (updErr) return { success: false, message: updErr.message };
        }

        return { success: true, sentCount: unsentRows.length, message: `ทยอยส่งสลิปเงินเดือนเรียบร้อย ${unsentRows.length} รายการ` };
    }

    if (action === 'setSinglePayslipSent') {
        const payMonthPrefix = String(payload.payMonth || '').slice(0, 7);
        const isSent = Boolean(payload.isSent);
        const { data, error } = await supabaseClient.from('payroll_history')
            .select('id,note')
            .eq('empid', payload.empId)
            .like('paymonth', `${payMonthPrefix}%`);
        if (error) return { success: false, message: error.message };
        for (const r of (data || [])) {
            const meta = window.parsePayrollNoteMeta(r.note);
            const { error: updErr } = await supabaseClient.from('payroll_history')
                .update({ note: JSON.stringify({ ...meta, sent: isSent }) })
                .eq('id', r.id);
            if (updErr) return { success: false, message: updErr.message };
        }
        return { success: true, message: isSent ? 'ส่งสลิปให้พนักงานแล้ว' : 'ดึงสลิปกลับเป็นรอส่งแล้ว' };
    }

    if (action === 'deletePayslipRecord') {
        const { error } = await supabaseClient.from('payroll_history').delete().eq('empid', payload.empId).like('paymonth', `${payload.payMonth}%`);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'ลบประวัติสลิปเงินเดือนเรียบร้อยแล้ว' };
    }

    if (action === 'getAllEvaluations' || action === 'getUserEvaluations') {
        let q = supabaseClient.from('evaluations').select('*').order('id', { ascending: false });
        if (action === 'getUserEvaluations' && payload.empId) q = q.eq('driverid', payload.empId);
        const { data, error } = await q;
        if (error) return [];
        return (data || []).map(r => ({
            ...r, driverId: r.driverid || '', driverName: r.drivername || '',
            evaluatorId: r.evaluatorid || '', evaluatorName: r.evaluatorname || '',
            monthYear: r.monthyear || '', score: r.score || 0, status: r.status || 'ประเมินแล้ว', comment: r.comment || ''
        }));
    }

    if (action === 'getEmployeesToEvaluate') {
        const { data } = await supabaseClient.from('employees').select('empid,fullname,nickname,position,status').eq('status', 'Active');
        const pos = payload.position || '';
        const isDriver = pos.includes('พนักงานขับรถ') && !pos.includes('รถร่วม');
        const isSub = pos.includes('รถร่วม');
        const isOffice = !isDriver && !isSub;
        return (data || []).filter(r => {
            const eid = String(r.empid || '').trim().toUpperCase();
            if (['ADMIN', 'VKT68001', 'VKT68002'].includes(eid)) return false;
            const ePos = r.position || '';
            const tDriver = ePos.includes('พนักงานขับรถ') && !ePos.includes('รถร่วม');
            const tSub = ePos.includes('รถร่วม');
            const tOffice = !tDriver && !tSub;
            return (isDriver && tOffice) || (isOffice && tDriver);
        }).map(r => ({ id: r.empid, name: r.fullname, nickname: r.nickname || '-', position: r.position || '' }));
    }

    if (action === 'checkEvaluationStatus') {
        const { data } = await supabaseClient.from('evaluations').select('driverid')
            .eq('monthyear', payload.payload.monthYear).eq('evaluatorid', payload.payload.evaluatorId);
        return { evaluatedDriverIds: (data || []).map(d => d.driverid) };
    }

    if (action === 'submitEvaluations') {
        const p = payload.payload;
        const ts = new Date().toISOString();
        const rows = (p.evaluations || []).map(ev => ({
            timestamp: ts, monthyear: p.monthYear, evaluatorid: p.evaluatorId, evaluatorname: p.evaluatorName,
            driverid: ev.driverId, drivername: ev.driverName, score: String(ev.score), status: ev.status, comment: ev.comment || ''
        }));
        const { error } = await supabaseClient.from('evaluations').insert(rows);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'บันทึกผลประเมินเรียบร้อยแล้ว' };
    }

    if (action === 'getContactData') {
        const { data: contacts, error } = await supabaseClient.from('contact_groups').select('*');
        if (error) return [];
        const empIds = [...new Set((contacts || []).map(c => c.empid).filter(Boolean))];
        let empMap = {};
        if (empIds.length) {
            const { data: emps } = await supabaseClient.from('employees').select('empid,fullname,position,phone,nickname').in('empid', empIds);
            (emps || []).forEach(e => { empMap[e.empid] = e; });
        }
        return (contacts || []).map(c => {
            const e = empMap[c.empid] || {};
            return { id: c.id, group: c.group || '', empId: c.empid || '', name: e.fullname || 'ไม่พบข้อมูลพนักงาน', position: e.position || '-', phone: e.phone || '-', nickname: e.nickname || '' };
        });
    }

    if (action === 'manageContactData') {
        const p = payload.payload;
        if (p.action === 'delete') {
            const { error } = await supabaseClient.from('contact_groups').delete().eq('group', p.oldGroup).eq('empid', p.oldEmpId);
            if (error) return { success: false, message: error.message };
            return { success: true, message: 'ลบผู้ติดต่อเรียบร้อยแล้ว' };
        }
        if (p.oldGroup && p.oldEmpId) {
            const { error } = await supabaseClient.from('contact_groups').update({ group: p.group, empid: p.empId })
                .eq('group', p.oldGroup).eq('empid', p.oldEmpId);
            if (error) return { success: false, message: error.message };
            return { success: true, message: 'อัปเดตผู้ติดต่อเรียบร้อยแล้ว' };
        }
        const { error } = await supabaseClient.from('contact_groups').insert([{ group: p.group, empid: p.empId }]);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'เพิ่มผู้ติดต่อใหม่เรียบร้อยแล้ว' };
    }

    if (action === 'getLeaveSettings') {
        const { data, error } = await supabaseClient.from('settings_leave').select('*');
        if (error) throw new Error(error.message);
        return data || [];
    }

    if (action === 'saveBaseSaturdayOff') {
        const { error } = await supabaseClient.from('settings_leave').upsert({ setting_name: 'baseSaturdayOff', value: payload.dateStr });
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'บันทึกวันเสาร์หยุดตั้งต้นเรียบร้อยแล้ว' };
    }

    if (action === 'saveHolidaysList') {
        const { error } = await supabaseClient.from('settings_leave').upsert({ setting_name: 'holidays', value: JSON.stringify(payload.holidays || []) });
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'อัปเดตวันหยุดประจำปีเรียบร้อยแล้ว' };
    }

    if (action === 'getAllLeaveRequests') {
        let all = [], from = 0, step = 1000;
        while (true) {
            const { data, error } = await supabaseClient
                .from('leave_requests')
                .select('*')
                .order('id', { ascending: true })
                .range(from, from + step - 1);
            if (error) throw new Error(error.message);
            if (!data || data.length === 0) break;
            all = all.concat(data);
            if (data.length < step) break;
            from += step;
        }
        return all;
    }

    if (action === 'getUserLeaveRequests') {
        const { data, error } = await supabaseClient.from('leave_requests').select('*').eq('userid', payload.empId).order('id', { ascending: false });
        if (error) throw new Error(error.message);
        return data || [];
    }

    if (action === 'submitLeaveRequest') {
        const requestid = `REQ-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
        const { error } = await supabaseClient.from('leave_requests').insert([{
            requestid, userid: payload.data.empId, leavetype: payload.data.leaveType,
            startdate: payload.data.startDate, enddate: payload.data.endDate,
            leaveunit: payload.data.leaveUnit, reason: payload.data.reason,
            location: payload.data.location, status: 'Pending', timestamp: new Date().toISOString()
        }]);
        if (error) return { success: false, message: error.message };
        return { success: true, requestid };
    }

    if (action === 'updateLeaveStatus') {
        const { error } = await supabaseClient.from('leave_requests').update({ status: payload.status }).in('requestid', payload.requestIds);
        if (error) return { success: false, message: error.message };
        return { success: true };
    }

    if (action === 'cancelLeaveRequest') {
        const { error } = await supabaseClient.from('leave_requests').update({ status: 'Canceled' }).eq('requestid', payload.requestId);
        if (error) return { success: false, message: error.message };
        return { success: true };
    }

    if (action === 'getHolidayCampaigns') {
        const { data, error } = await supabaseClient.from('holiday_campaigns').select('*').order('start_date', { ascending: false });
        if (error) return [];
        return data || [];
    }

    if (action === 'saveHolidayCampaign') {
        const c = payload.campaign;
        const { error } = await supabaseClient.from('holiday_campaigns').upsert({
            campaign_id: c.campaign_id || `CAMP_${Date.now()}`,
            campaign_name: c.campaign_name, start_date: c.start_date, end_date: c.end_date,
            is_active: !!c.is_active, updated_at: new Date().toISOString()
        });
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'บันทึกเทศกาลเรียบร้อยแล้ว' };
    }

    if (action === 'deleteHolidayCampaign') {
        const { error } = await supabaseClient.from('holiday_campaigns').delete().eq('campaign_id', payload.campaignId);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'ลบเทศกาลเรียบร้อยแล้ว' };
    }

    if (action === 'getHolidayPlanResponses') {
        let q = supabaseClient.from('holiday_plan_responses').select('*');
        if (payload.campaignId) q = q.eq('campaign_id', payload.campaignId);
        if (payload.empId) q = q.eq('userid', payload.empId);
        const { data, error } = await q;
        if (error) return [];
        return data || [];
    }

    if (action === 'submitHolidayPlanChoice') {
        const p = payload.data;
        const { error } = await supabaseClient.from('holiday_plan_responses').upsert({
            campaign_id: p.campaignId, userid: p.empId, choice: p.choice,
            note: p.note || '', location: p.location || '', updated_at: new Date().toISOString()
        }, { onConflict: 'campaign_id,userid' });
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'บันทึกแผนเทศกาลเรียบร้อยแล้ว' };
    }

    if (action === 'checkApplicantIdCard') {
        const cleanId = String(payload.idCard || '').replace(/\D/g, '');
        const { data, error } = await supabaseClient.from('job_applications').select('id_card,status');
        if (error) throw new Error(error.message);
        const dup = (data || []).find(r => String(r.id_card || '').replace(/\D/g, '') === cleanId);
        if (dup) return { status: 'fail', message: 'ท่านได้สมัครงานไปแล้ว (จำกัด 1 บัตรประชาชน ต่อ 1 การสมัคร)' };
        return { status: 'pass' };
    }

    if (action === 'getRecruitmentQuizzes') {
        let q = supabaseClient.from('recruitment_quizzes').select('*').eq('is_active', true).order('id', { ascending: true });
        const { data, error } = await q;
        if (error) return [];
        const pos = String(payload.position || '').trim();
        if (!payload.isAdmin) {
            return (data || [])
                .filter(r => !r.position || r.position.toLowerCase() === 'all' || r.position.trim() === pos)
                .map(r => ({ id: r.id, question: r.question, options: [r.opt1, r.opt2, r.opt3, r.opt4], correct: r.correct_ans, position: r.position }));
        }
        return data || [];
    }

    if (action === 'uploadApplicantDoc') {
        const url = await window.uploadToSupabase('employee_docs', payload.file, `APP_${payload.idCard}_${payload.docKey}`);
        return { success: true, url };
    }

    if (action === 'submitJobApplication') {
        const f = payload.form || {};
        const cleanId = String(f.idCard || '').replace(/\D/g, '');
        const { data: exist } = await supabaseClient.from('job_applications').select('id_card');
        if ((exist || []).some(r => String(r.id_card || '').replace(/\D/g, '') === cleanId)) {
            return { success: false, message: 'เลขบัตรประชาชนนี้เคยยื่นใบสมัครในระบบแล้ว' };
        }
        const now = new Date();
        const ymd = now.toISOString().slice(0, 10).replace(/-/g, '');
        const appNo = `APP-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`;
        const addrParts = [
            f.addressNo ? f.addressNo : '',
            f.subdistrict ? `ต.${f.subdistrict}` : '',
            f.district ? `อ.${f.district}` : '',
            f.province ? `จ.${f.province}` : '',
            f.zipcode ? f.zipcode : ''
        ].filter(Boolean).join(' ');

        const extra = {
            height: f.height || '', weight: f.weight || '', nationality: f.nationality || 'ไทย',
            military: f.military || '', religion: f.religion || '',
            addressNo: f.addressNo || '', subdistrict: f.subdistrict || '', district: f.district || '',
            province: f.province || '', zipcode: f.zipcode || '',
            maritalStatus: f.maritalStatus || '', spouseName: f.spouseName || '',
            fatherName: f.fatherName || '', fatherAge: f.fatherAge || '',
            motherName: f.motherName || '', motherAge: f.motherAge || '',
            sonCount: f.sonCount || '0', daughterCount: f.daughterCount || '0',
            emergencyName: f.emergencyName || '', emergencyPhone: f.emergencyPhone || '',
            emergencyAddr: f.emergencyAddr || '', relationship: f.relationship || '',
            refName: f.refName || '', refPosition: f.refPosition || '',
            refPhone: f.refPhone || '', refAddress: f.refAddress || '',
            workHistory: f.workHistory || '', oldCompany: f.oldCompany || '',
            oldAddress: f.oldAddress || '', oldPosition: f.oldPosition || '', leaveReason: f.leaveReason || '',
            guarantor: f.guarantor || '', canMove: f.canMove || '', defect: f.defect || '',
            hospitalized: f.hospitalized || '', bankruptcy: f.bankruptcy || '',
            fired: f.fired || '', drugs: f.drugs || '', health: f.health || '',
            quizDetails: payload.quizDetails || []
        };

        const row = {
            app_no: appNo,
            created_at: now.toISOString(),
            status: 'Pending',
            emp_id: '',
            hr_note: '',
            position: f.position || '',
            prefix: f.prefix || '',
            fullname: f.name || '',
            nickname: f.nickname || '',
            gender: f.gender || '',
            birthdate: f.birthdate || '',
            age: String(f.age || ''),
            id_card: cleanId,
            id_exp: f.idExp || '',
            phone: String(f.phone || '').trim(),
            line_id: f.lineId || '',
            email: f.email || '',
            salary_expect: f.salary || '',
            start_work: f.startWork || '',
            address_full: addrParts,
            driver_type: f.driverType || '',
            driver_no: f.driverNo || '',
            driver_exp: f.driverExp || '',
            edu_level: f.eduLevel || '',
            school_name: f.schoolName || '',
            quiz_score: f.quizScore || '',
            nfc_tag: f.nfcTagId || '',
            consent: f.consent || 'ยอมรับเงื่อนไข',
            extra_data: extra,
            files_data: payload.urls || {}
        };

        const { error } = await supabaseClient.from('job_applications').insert([row]);
        if (error) return { success: false, message: error.message };
        return { success: true, appNo };
    }

    if (action === 'checkJobApplicationStatus') {
        const cleanId = String(payload.idCard || '').replace(/\D/g, '');
        const { data, error } = await supabaseClient.from('job_applications').select('*').order('id', { ascending: false });
        if (error) throw new Error(error.message);
        const found = (data || []).find(r => String(r.id_card || '').replace(/\D/g, '') === cleanId);
        if (!found) return { found: false };
        return {
            found: true,
            appNo: found.app_no,
            name: `${found.prefix || ''}${found.fullname || ''}`.trim(),
            pos: found.position || '-',
            date: window.formatDate(found.created_at),
            startWork: window.formatDate(found.start_work),
            status: found.status || 'Pending',
            empId: found.emp_id || '-',
            note: found.hr_note || ''
        };
    }

    if (action === 'getAllJobApplications') {
        const { data, error } = await supabaseClient.from('job_applications').select('*').order('id', { ascending: false });
        if (error) return [];
        return data || [];
    }

    if (action === 'approveJobApplicantToEmployee') {
        const p = payload.payload;
        const { data: apps, error: appErr } = await supabaseClient.from('job_applications').select('*').eq('app_no', p.appNo);
        if (appErr || !apps || !apps.length) return { success: false, message: 'ไม่พบใบสมัครนี้ในระบบ' };
        const app = apps[0];

        const empId = String(p.empId || '').trim().toUpperCase();
        if (!empId) return { success: false, message: 'กรุณาระบุรหัสพนักงาน' };

        const fullName = (app.prefix && !String(app.fullname || '').startsWith(app.prefix))
            ? `${app.prefix} ${app.fullname}`.trim() : String(app.fullname || '').trim();
        const rawPhone = String(app.phone || '').replace(/\D/g, '') || empId;

        const empRecord = {
            empid: empId,
            username: empId,
            password: p.password || rawPhone,
            role: 'User',
            fullname: fullName,
            nickname: app.nickname || '',
            position: p.position || app.position || '',
            phone: app.phone || '',
            status: 'Active',
            startdate: p.startDate || app.start_work || new Date().toISOString().slice(0, 10),
            birthdate: app.birthdate || '',
            gender: app.gender || '',
            address: app.address_full || '',
            id_card_num: window.formatThaiIdMask(app.id_card),
            id_exp: app.id_exp || '',
            license_type: app.driver_type || '',
            license_num: app.driver_no || '',
            license_exp: app.driver_exp || '',
            emp_group: p.empGroup || (String(app.position || '').includes('ขับรถ') ? 'พขร.' : (String(app.position || '').includes('เด็กรถ') || String(app.position || '').includes('โฟร์คลิฟ') || String(app.position || '').includes('โฟล์คลิฟท์') ? 'เด็กรถ,โฟร์คลิฟ' : 'ออฟฟิศ')),
            employment_type: p.employmentType || (String(app.position || '').includes('รถร่วม') ? 'รถร่วม' : 'VKT'),
            sso_type: p.ssoType || 'มาตรา 33',
            vacationquota: Number(p.vacationQuota ?? 0),
            personalleavedeductquota: Number(p.personalLeaveDeductQuota ?? 30),
            canswapholiday: false,
            isaltsat: false
        };

        const { error: insErr } = await supabaseClient.from('employees').upsert([empRecord], { onConflict: 'empid' });
        if (insErr) return { success: false, message: 'สร้างข้อมูลพนักงานไม่สำเร็จ: ' + insErr.message };

        const filesObj = app.files_data || {};
        const docMapKeys = ['PHOTO', 'ID_CARD', 'LICENSE', 'HOUSE_REG', 'EDU_CERT', 'CRIMINAL_RECORD', 'HEALTH_CHECK', 'OTHER_1', 'OTHER_2'];
        const nowIso = new Date().toISOString();
        const docRows = [];
        docMapKeys.forEach(k => {
            const u = filesObj[k];
            if (u && u !== '-' && String(u).startsWith('http')) {
                docRows.push({
                    docid: crypto.randomUUID ? crypto.randomUUID() : `DOC-${Date.now()}-${Math.random()}`,
                    empid: empId,
                    doctype: k,
                    fileurl: u,
                    timestamp: nowIso,
                    expirydate: '-'
                });
            }
        });
        if (docRows.length) {
            await supabaseClient.from('documents').insert(docRows);
        }

        const { error: updErr } = await supabaseClient.from('job_applications').update({
            status: 'Approved',
            emp_id: empId,
            start_work: empRecord.startdate,
            hr_note: p.hrNote || `อนุมัติเข้าทำงานรหัส ${empId}`
        }).eq('app_no', p.appNo);
        if (updErr) return { success: false, message: updErr.message };

        return { success: true, empId, password: empRecord.password, message: `อนุมัติและสร้างรหัสพนักงาน ${empId} เรียบร้อยแล้ว!` };
    }

    if (action === 'rejectJobApplication') {
        const { error } = await supabaseClient.from('job_applications').update({
            status: 'Rejected',
            hr_note: payload.reason || 'ไม่ผ่านการพิจารณา'
        }).eq('app_no', payload.appNo);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'บันทึกสถานะไม่ผ่านการพิจารณาเรียบร้อยแล้ว' };
    }

    if (action === 'deleteJobApplication') {
        const { error } = await supabaseClient.from('job_applications').delete().eq('app_no', payload.appNo);
        if (error) return { success: false, message: error.message };
        return { success: true, message: 'ลบใบสมัครเรียบร้อยแล้ว' };
    }

    const response = await fetch(window.BACKEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (result.status === 'success') return result.data;
    throw new Error(result.message || 'API Error');
};

window.printWorkCertOnFly = function(item) {
    if (!item) return;
    const logoUrl = new URL('Logo VKT.jpg', window.location.href).href;
    const signUrl = new URL('Sign Vachira.png', window.location.href).href;
    const fileName = `หนังสือรับรอง_${item.reqId || 'VKT'}.pdf`;

    const w = window.open('', '_blank', 'width=920,height=1100');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>หนังสือรับรอง_${item.reqId}</title>
        <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
        <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"><\/script>
        <style>
            @page { size: A4 portrait; margin: 20mm 22mm; }
            * { box-sizing: border-box; }
            body { font-family: 'Sarabun', sans-serif; font-size: 16px; line-height: 1.85; color: #111; margin: 0; background: #f3f4f6; padding: 16px 10px; }
            .toolbar { max-width: 760px; margin: 0 auto 12px; display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
            .btn-dl { background: #0284c7; color: #fff; border: none; padding: 9px 18px; border-radius: 6px; font-family: 'Sarabun'; font-weight: 700; font-size: 14px; cursor: pointer; }
            .btn-dl:disabled { opacity: 0.6; cursor: wait; }
            .btn-print { background: #059669; color: #fff; border: none; padding: 9px 18px; border-radius: 6px; font-family: 'Sarabun'; font-weight: 700; font-size: 14px; cursor: pointer; }
            .page-wrap { overflow-x: auto; }
            .page { width: 760px; min-height: 1020px; margin: 0 auto; background: #fff; padding: 28px 36px; box-shadow: 0 6px 20px rgba(0,0,0,0.08); position: relative; }
            .header { display: flex; align-items: center; gap: 16px; border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 14px; }
            .header img { width: 68px; height: 68px; object-fit: cover; border: 1px solid #ccc; flex-shrink: 0; }
            .comp-info { font-size: 11.5px; line-height: 1.42; }
            .doc-meta { display: flex; justify-content: space-between; font-size: 14px; color: #333; margin-bottom: 24px; }
            .title { font-size: 22px; font-weight: 700; text-align: center; margin: 18px 0 24px; text-decoration: underline; text-underline-offset: 5px; }
            .indent { text-indent: 56px; text-align: justify; margin: 0 0 16px; }
            .sign-wrap { margin-top: 48px; display: flex; justify-content: flex-end; }
            .sign-box { text-align: center; width: 300px; line-height: 1.65; }
            .sign-img-wrap { height: 70px; display: flex; align-items: flex-end; justify-content: center; margin-top: 8px; margin-bottom: -10px; }
            .sign-img-wrap img { max-height: 68px; max-width: 190px; object-fit: contain; }
            .footer { margin-top: 80px; font-size: 12.5px; color: #555; border-top: 1px solid #ccc; padding-top: 8px; white-space: nowrap; }
            @media print {
                body { background: #fff; padding: 0; }
                .no-print { display: none; }
                .page-wrap { overflow: visible; }
                .page { box-shadow: none; padding: 0; width: 100%; min-height: auto; }
                .footer { position: fixed; bottom: 0; left: 0; right: 0; margin-top: 0; white-space: nowrap; font-size: 12.5px; }
            }
        </style>
    </head><body>
        <div class="toolbar no-print">
            <button id="btnDownloadPdf" class="btn-dl" onclick="downloadCertPdf()">ดาวน์โหลด PDF ลงเครื่อง</button>
            <button class="btn-print" onclick="window.print()">พิมพ์เอกสาร</button>
        </div>
        <div class="page-wrap">
            <div class="page" id="certPage">
                <div class="header">
                    <img src="${logoUrl}" crossorigin="anonymous" onerror="this.style.display='none'" alt="Logo VKT">
                    <div class="comp-info">
                        <div style="font-size:16px;font-weight:700;">ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต</div>
                        <div style="font-weight:600;">VKT & TRANSPORT LIMITED PARTNERSHIP</div>
                        <div>เลขที่ 5/12 หมู่ 15 ตำบลคลองสอง อำเภอคลองหลวง จังหวัดปทุมธานี 12120</div>
                        <div>Tel : 0-2102-1303, Mobile : 081-906-2079, 086-401-8534 | เลขประจำตัวผู้เสียภาษีอากร 0-1335-5400-1057</div>
                    </div>
                </div>

                <div class="doc-meta">
                    <div><b>เลขที่เอกสาร:</b> ${item.reqId || '-'}</div>
                    <div><b>วันที่ออกเอกสาร:</b> ${item.issueDate || '-'}</div>
                </div>

                <div class="title">หนังสือรับรองการทำงาน</div>

                <p class="indent">หนังสือฉบับนี้ให้ไว้เพื่อรับรองว่า <b>${item.empName}</b> (รหัสพนักงาน ${item.empId}) เป็นพนักงานของ ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต ในตำแหน่ง <b>${item.position}</b> โดยเริ่มปฏิบัติงานตั้งแต่วันที่ <b>${item.startDate}</b> จนถึงปัจจุบัน และยังคงมีสถานะเป็นพนักงานของห้างฯ อยู่จริง</p>
                <p class="indent">ออกให้เพื่อใช้เป็นหลักฐานสำหรับ: <b>${item.purpose}</b></p>
                <p class="indent">ขอรับรองว่าข้อความข้างต้นเป็นความจริงทุกประการ</p>

                <div class="sign-wrap">
                    <div class="sign-box">
                        <div>ขอแสดงความนับถือ</div>
                        <div class="sign-img-wrap">
                            <img src="${signUrl}" crossorigin="anonymous" onerror="this.style.display='none'" alt="ลายเซ็นผู้บริหาร">
                        </div>
                        <div>ลงชื่อ ............................................................</div>
                        <div>( นาย วชิระ อังธนะดิลก )</div>
                        <div>หุ้นส่วนผู้จัดการ</div>
                        <div>ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต</div>
                    </div>
                </div>

                <div class="footer">หมายเหตุ: เอกสารฉบับนี้มีผลบังคับใช้ 30 วัน นับจากวันที่ออกเอกสาร (ใช้ได้ถึงวันที่ ${item.expireDate})</div>
            </div>
        </div>
        <script>
            async function downloadCertPdf() {
                const btn = document.getElementById('btnDownloadPdf');
                const el = document.getElementById('certPage');
                btn.disabled = true;
                btn.innerText = 'กำลังสร้างไฟล์ PDF...';
                try {
                    const opt = {
                        margin: 8,
                        filename: '${fileName}',
                        image: { type: 'jpeg', quality: 0.98 },
                        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
                        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
                    };
                    await html2pdf().set(opt).from(el).save();
                } catch (e) {
                    alert('ไม่สามารถดาวน์โหลดอัตโนมัติได้ กรุณากดปุ่ม พิมพ์เอกสาร แล้วเลือก Save as PDF');
                } finally {
                    btn.disabled = false;
                    btn.innerText = 'ดาวน์โหลด PDF ลงเครื่อง';
                }
            }
        <\/script>
    </body></html>`);
    w.document.close();
};

window.safeDate = function(d) {
    if (!d) return '';
    const s = String(d).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const dt = new Date(s);
    return isNaN(dt.getTime()) ? '' : dt.toISOString().split('T')[0];
};

window.formatDate = function(d) {
    if (!d) return '-';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    return dt.toLocaleDateString('th-TH-u-ca-gregory', { year: 'numeric', month: '2-digit', day: '2-digit' });
};

window.calcAge = function(d) {
    if (!d) return '-';
    const birth = new Date(d);
    if (isNaN(birth.getTime())) return '-';
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age + ' ปี';
};

window.calcTenure = function(dateString) {
    if (!dateString) return '-';
    const start = new Date(dateString);
    const now = new Date();
    start.setHours(0, 0, 0, 0); now.setHours(0, 0, 0, 0);
    if (isNaN(start.getTime())) return '-';
    if (start > now) return '<span class="badge bg-warning text-dark">รอเริ่มงาน</span>';
    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();
    let days = now.getDate() - start.getDate();
    if (days < 0) { months--; days += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
    if (months < 0) { years--; months += 12; }
    const res = [];
    if (years > 0) res.push(years + ' ปี');
    if (months > 0) res.push(months + ' เดือน');
    if (days > 0) res.push(days + ' วัน');
    return res.length ? res.join(' ') : 'เริ่มงานวันนี้';
};

window.numberWithCommas = function(x) {
    if (!x && x !== 0) return '0';
    const parts = Number(x).toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
};

window.openPreview = function(rawUrl) {
    if (!rawUrl || rawUrl === '-') return;
    const match = String(rawUrl).match(/[-\w]{25,}/);
    if (match && rawUrl.includes('drive.google.com')) {
        const id = match[0];
        document.getElementById('previewLoading').style.display = 'block';
        document.getElementById('previewImage').src = 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1200';
        document.getElementById('previewFullLink').href = 'https://drive.google.com/file/d/' + id + '/view';
        new bootstrap.Modal(document.getElementById('imagePreviewModal')).show();
    } else if (String(rawUrl).startsWith('http')) {
        if (/\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(rawUrl)) {
            document.getElementById('previewLoading').style.display = 'block';
            document.getElementById('previewImage').src = rawUrl;
            document.getElementById('previewFullLink').href = rawUrl;
            new bootstrap.Modal(document.getElementById('imagePreviewModal')).show();
        } else {
            window.open(rawUrl, '_blank');
        }
    }
};

window.switchView = function(id) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(id);
    if (target) target.classList.add('active');
};

window.logout = function() {
    try {
        localStorage.removeItem('hr_user_session');
        sessionStorage.clear();
    } catch (e) {}
    window.currentUser = {};
    window.location.reload();
};

window.performLogin = async function(e) {
    e.preventDefault();
    Swal.fire({ title: 'กำลังตรวจสอบ...', background: '#ffffff', color: '#0f172a', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
        const res = await window.callAPI({ action: 'loginUser', username: document.getElementById('loginUser').value, password: document.getElementById('loginPass').value });
        Swal.close();
        if (!res.success) return Swal.fire({ icon: 'error', title: 'เข้าสู่ระบบไม่สำเร็จ', text: res.message, background: '#ffffff', color: '#0f172a' });
        window.currentUser = res;
        localStorage.setItem('hr_user_session', JSON.stringify(res));
        if (res.role === 'Admin' || res.role === 'Viewer') {
            window.switchView('view-admin');
            if (typeof window.loadAdminData === 'function') window.loadAdminData();
        } else {
            window.switchView('view-user');
            if (typeof window.loadUserData === 'function') window.loadUserData();
        }
    } catch (err) {
        Swal.close();
        Swal.fire({ icon: 'error', title: 'ข้อผิดพลาด', text: err.message, background: '#ffffff', color: '#0f172a' });
    }
};

window.openRecoverModal = function(e) {
    e.preventDefault();
    document.getElementById('recoverForm').reset();
    document.getElementById('recoverResult').classList.add('d-none');
    document.getElementById('recoverActionBtns').classList.remove('d-none');
    new bootstrap.Modal(document.getElementById('recoverModal')).show();
};

window.submitRecoverAccount = async function(e) {
    e.preventDefault();
    const idCard = document.getElementById('recoverIdCard').value.replace(/-/g, '').trim();
    const phone = document.getElementById('recoverPhone').value.replace(/-/g, '').trim();
    if (idCard.length !== 13 || phone.length < 9) return Swal.fire({ icon: 'warning', title: 'ข้อมูลไม่ครบ', text: 'กรุณากรอกเลขบัตรประชาชน 13 หลักและเบอร์โทรให้ถูกต้อง' });
    const res = await window.callAPI({ action: 'recoverAccount', idCard, phone });
    if (res.success) {
        document.getElementById('resUsername').innerText = res.username;
        document.getElementById('resPassword').innerText = res.password;
        document.getElementById('recoverResult').classList.remove('d-none');
        document.getElementById('recoverActionBtns').classList.add('d-none');
    } else Swal.fire({ icon: 'error', title: 'ไม่พบข้อมูล', text: res.message });
};

window.useRecoveredAccount = function() {
    document.getElementById('loginUser').value = document.getElementById('resUsername').innerText;
    document.getElementById('loginPass').value = document.getElementById('resPassword').innerText;
    bootstrap.Modal.getInstance(document.getElementById('recoverModal'))?.hide();
    document.querySelector('#view-login form button[type="submit"]').click();
};

window.loadSettings = async function(cb) {
    try {
        const res = await window.callAPI({ action: 'getSettingsData' });
        window.allPositionsList = res.positions || [];
        window.allHospitals = res.hospitals || [];
        window.allLicenseTypes = res.licenseTypes || [];
        const c = document.getElementById('positionCheckboxList');
        if (c) c.innerHTML = window.allPositionsList.map(p => `<div class="form-check py-1 ps-4"><input class="form-check-input border-secondary shadow-none" type="checkbox" name="posCheckbox" value="${p}" id="cb_${p}"><label class="form-check-label text-truncate text-light ms-1" for="cb_${p}">${p}</label></div>`).join('');
        const hSelect = document.getElementById('ssoHosp');
        if (hSelect) hSelect.innerHTML = '<option value="">- เลือกโรงพยาบาล -</option>' + window.allHospitals.map(h => `<option value="${h}">${h}</option>`).join('');
        const lSelect = document.getElementById('licType');
        if (lSelect) lSelect.innerHTML = '<option value="">- ประเภทใบขับขี่ -</option>' + window.allLicenseTypes.map(t => `<option value="${t}">${t}</option>`).join('');
        if (cb) cb();
    } catch (e) {}
};

window.toggleResignDate = function() {
    const st = document.getElementById('empStatus').value;
    const rd = document.getElementById('resignDate');
    const divReason = document.getElementById('divResignReason');
    if (st === 'Resigned') { rd.disabled = false; divReason.style.display = 'block'; }
    else { rd.disabled = true; rd.value = ''; document.getElementById('resignReason').value = ''; divReason.style.display = 'none'; }
};

window.genId = async function() {
    document.getElementById('empId').value = '...';
    const res = await window.callAPI({ action: 'getNextEmployeeId' });
    document.getElementById('empId').value = res.empId;
    if (!document.getElementById('username').value) document.getElementById('username').value = res.empId;
};

window.openModal = function(mode, targetId, preloadedData) {
    window.bindThaiIdInputs();
    document.getElementById('empForm').reset();
    document.getElementById('formMode').value = mode;
    const modalEl = document.getElementById('empModal');
    window.modalObj = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
    const targetData = preloadedData || (targetId ? window.allEmpData.find(x => x.id === String(targetId).trim().toUpperCase()) : null);
    const viewSec = document.getElementById('viewModeSection');
    const editSec = document.getElementById('editModeSection');
    const btnSave = document.getElementById('btnSaveModal');
    viewSec.style.display = 'none'; editSec.style.display = 'none'; btnSave.style.display = 'none';

    if (mode === 'create') {
        document.getElementById('modalTitle').innerHTML = '<i class="bi bi-person-plus-fill me-2"></i>เพิ่มพนักงานใหม่';
        editSec.style.display = 'block'; btnSave.style.display = 'block';
        document.getElementById('empId').readOnly = false;
        document.getElementById('btnGenId').style.display = 'inline-block';
        document.getElementById('empStatus').value = 'Active';
        document.getElementById('vacationQuota').value = 6;
        document.getElementById('personalLeaveDeductQuota').value = 30;
        window.toggleResignDate(); window.genId();
    } else if (mode === 'view' || window.currentUser.role === 'Viewer') {
        document.getElementById('modalTitle').innerHTML = '<i class="bi bi-eye-fill me-2"></i>ดูข้อมูลพนักงาน';
        viewSec.style.display = 'block';
        if (targetData) window.fillData(targetData, true);
    } else {
        document.getElementById('modalTitle').innerHTML = '<i class="bi bi-pencil-square me-2"></i>แก้ไขข้อมูลพนักงาน';
        editSec.style.display = 'block'; btnSave.style.display = 'block';
        document.getElementById('empId').readOnly = true;
        document.getElementById('btnGenId').style.display = 'none';
        if (targetData) window.fillData(targetData, false);
    }
    window.modalObj.show();
    window.loadSettings(() => { if (mode !== 'view' && targetData) window.fillData(targetData, false); });
};

window.fillData = function(d, isViewMode) {
    if (!d) return;
    const formattedId = window.formatThaiIdMask(d.idCardNum);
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
        document.getElementById('view_empGroup').innerText = (d.empGroup || '-') + (d.employmentType ? ` (${d.employmentType})` : '');
        document.getElementById('view_truckInfo').innerText = (d.truckPlate || '-') + (d.truckType ? ` / ${d.truckType}` : '');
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

window.submitEmpForm = async function(e) {
    e.preventDefault();
    const rawId = (document.getElementById('idCardNum')?.value || '').trim();
    const digitsOnly = rawId.replace(/\D/g, '');
    if (digitsOnly.length > 0 && digitsOnly.length !== 13) {
        return Swal.fire({ icon: 'warning', title: 'เลขบัตรประชาชนไม่ครบ 13 หลัก', text: `ขณะนี้กรอกไป ${digitsOnly.length} หลัก กรุณาตรวจสอบหรือเว้นว่างไว้` });
    }
    const finalIdCard = digitsOnly.length === 13 ? window.formatThaiIdMask(digitsOnly) : rawId;

    Swal.fire({ title: 'กำลังบันทึกข้อมูล...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const g = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };
    const f = (id) => { const el = document.getElementById(id); return el && el.files ? el.files[0] : null; };
    const pos = Array.from(document.querySelectorAll('input[name="posCheckbox"]:checked')).map(c => c.value).join(', ');
    const form = {
        empId: g('empId'), role: g('role'), status: g('empStatus'), resignDate: g('resignDate'), birthDate: g('birthDate'),
        gender: g('gender'), username: g('username'), password: g('password'), prefix: g('prefix'), fullname: g('fullname'),
        nickname: g('nickname'), address: g('address'), baseYard: g('baseYard'), ssoType: g('ssoType'), ssoHosp: g('ssoHosp'), idExp: g('idExp'),
        licExp: g('licExp'), idCardNum: finalIdCard, licNum: g('licNum'), licType: g('licType'), resignReason: g('resignReason'),
        empGroup: g('empGroup'), employmentType: g('employmentType'), truckPlate: g('truckPlate'), truckType: g('truckType'),
        medicalCert: g('medicalCert'), position: pos, startDate: g('startDate'), phone: g('phone'),
        currentUserRole: window.currentUser.role, vacationQuota: g('vacationQuota'), personalLeaveDeductQuota: g('personalLeaveDeductQuota'),
        canSwapHoliday: document.getElementById('canSwapHoliday')?.checked || false,
        isAltSat: document.getElementById('isAltSat')?.checked || false,
        files: {
            PHOTO: f('filePhoto'), ID_CARD: f('fileIdCard'), PASSPORT: f('filePassport'), HOUSE_REG: f('fileHouse'),
            LICENSE: f('fileDrive'), EDU_CERT: f('fileEdu'), CRIMINAL_RECORD: f('fileCriminal'), HEALTH_CHECK: f('fileHealth'),
            OTHER_1: f('fileOther1'), OTHER_2: f('fileOther2')
        }
    };
    try {
        const res = await window.callAPI({ action: 'handleEmployeeSave', form, mode: g('formMode') });
        if (res.success) {
            Swal.fire('สำเร็จ', res.message, 'success');
            if (window.modalObj) window.modalObj.hide();
            if (window.currentUser.role === 'Admin') window.loadAdminData();
            else window.loadUserData();
        } else Swal.fire('ผิดพลาด', res.message, 'error');
    } catch (err) { Swal.fire('ผิดพลาด', err.message, 'error'); }
};

window.toggleAccOther = function(selectId, divId) {
    const val = document.getElementById(selectId).value;
    const div = document.getElementById(divId);
    const input = div.querySelector('input');
    div.style.display = val === 'อื่นๆ ระบุ' ? 'block' : 'none';
    input.required = val === 'อื่นๆ ระบุ';
    if (val !== 'อื่นๆ ระบุ') input.value = '';
};

window.getAccidentSeverityMeta = function(hasInjury, injurySeverity) {
    if (hasInjury !== 'YES') {
        return { level: 1, label: 'ระดับ 1 : เล็กน้อย (ทรัพย์สิน)', bg: 'rgba(5,150,105,0.1)', border: 'rgba(5,150,105,0.3)', color: '#047857' };
    }
    const sev = String(injurySeverity || '');
    if (sev.includes('เสียชีวิต') || sev.includes('สูญเสีย') || sev.includes('ทุพพลภาพ')) {
        return { level: 4, label: 'ระดับ 4 : ร้ายแรงมาก (วิกฤต)', bg: 'rgba(185,28,28,0.15)', border: 'rgba(185,28,28,0.45)', color: '#991b1b' };
    }
    if (sev.includes('เกิน 3 วัน')) {
        return { level: 3, label: 'ระดับ 3 : ร้ายแรง (สูง)', bg: 'rgba(220,38,38,0.12)', border: 'rgba(220,38,38,0.35)', color: '#dc2626' };
    }
    return { level: 2, label: 'ระดับ 2 : ปานกลาง (บาดเจ็บ)', bg: 'rgba(217,119,6,0.14)', border: 'rgba(217,119,6,0.38)', color: '#b45309' };
};

window.calcAccSeverityPreview = function() {
    const hasInj = document.getElementById('accHasInjury')?.value || 'NO';
    const sevSel = document.getElementById('accInjurySeverity');
    const divSev = document.getElementById('divUserAccSeverity');
    const divBody = document.getElementById('divUserAccBodyPart');
    const box = document.getElementById('accSeverityPreviewBox');
    const badge = document.getElementById('accSeverityBadge');

    if (divSev) divSev.style.display = hasInj === 'YES' ? 'block' : 'none';
    if (divBody) divBody.style.display = hasInj === 'YES' ? 'block' : 'none';

    const meta = window.getAccidentSeverityMeta(hasInj, sevSel?.value);
    if (box) {
        box.style.background = meta.bg;
        box.style.borderColor = meta.border;
        box.style.color = meta.color;
    }
    if (badge) badge.innerText = meta.label;
};

window.openAccidentModal = function() {
    document.getElementById('accidentForm')?.reset();
    const timeSelect = document.getElementById('accTime');
    if (timeSelect && timeSelect.options.length <= 1) {
        timeSelect.innerHTML = '<option value="">- เลือกเวลาโดยประมาณ -</option>';
        for (let h = 0; h < 24; h++) {
            const hr = String(h).padStart(2, '0');
            timeSelect.innerHTML += `<option value="${hr}:00">${hr}:00 น.</option><option value="${hr}:30">${hr}:30 น.</option>`;
        }
    }
    document.getElementById('divCauseOther').style.display = 'none';
    document.getElementById('divCausedByOther').style.display = 'none';
    window.calcAccSeverityPreview();
    new bootstrap.Modal(document.getElementById('accidentModal')).show();
};

window.submitAccident = async function(e) {
    e.preventDefault();
    const btn = document.getElementById('btnSubmitAccident');
    btn.disabled = true; btn.innerHTML = 'กำลังบันทึก...';
    try {
        const emp = window.currentUserData || window.currentUser || {};
        const hasInj = document.getElementById('accHasInjury')?.value || 'NO';
        const injSev = document.getElementById('accInjurySeverity')?.value || '-';
        const bodyPart = document.getElementById('accBodyPart')?.value.trim() || '-';
        const rawDetail = document.getElementById('accDetail').value.trim();
        const finalDetail = hasInj === 'YES'
            ? `${rawDetail} [OSH:YES|${injSev}|0|${bodyPart}|ฝ่ายขนส่ง]`
            : rawDetail;

        const form = {
            empId: emp.id || emp.empId || '-', empName: emp.name || '-',
            accDate: document.getElementById('accDate').value, accTime: document.getElementById('accTime').value,
            location: document.getElementById('accLocation').value, vehicleType: document.getElementById('accVehicleType').value,
            truckPlate: document.getElementById('accTruckPlate').value, trailerPlate: document.getElementById('accTrailerPlate').value || '-',
            cause: document.getElementById('accCause').value, causeOther: document.getElementById('accCauseOther').value,
            causedBy: document.getElementById('accCausedBy').value, causedByOther: document.getElementById('accCausedByOther').value,
            damage: document.getElementById('accDamage').value, detail: finalDetail,
            photoFile1: document.getElementById('accPhoto1')?.files[0] || null,
            photoFile2: document.getElementById('accPhoto2')?.files[0] || null
        };
        const res = await window.callAPI({ action: 'submitAccidentReport', form });
        if (res.success) {
            Swal.fire({ icon: 'success', title: 'ส่งรายงานสำเร็จ', html: `เลขที่อ้างอิง: <b class="text-success">${res.docNo}</b>` });
            bootstrap.Modal.getInstance(document.getElementById('accidentModal'))?.hide();
            if (window.currentUser.role === 'Admin') window.loadAdminData();
            else window.loadUserData();
        } else Swal.fire('ผิดพลาด', res.message, 'error');
    } catch (err) { Swal.fire('ผิดพลาด', err.message, 'error'); }
    finally { btn.disabled = false; btn.innerHTML = 'ส่งรายงานอุบัติเหตุ'; }
};

window.onload = async function() {
    if ('serviceWorker' in navigator) {
        try {
            const regs = await navigator.serviceWorker.getRegistrations();
            for (const reg of regs) await reg.unregister();
            if (window.caches) {
                const keys = await caches.keys();
                for (const k of keys) await caches.delete(k);
            }
        } catch (e) {}
    }

    for (const file of ['admin.html', 'user.html', 'recruit.html']) {
        try {
            const res = await fetch(`${file}?t=${Date.now()}`, { cache: 'no-store' });
            if (!res.ok) continue;
            const div = document.createElement('div');
            div.innerHTML = await res.text();
            while (div.firstChild) document.body.appendChild(div.firstChild);
        } catch (e) {}
    }

    const fixBackMenuHeader = () => {
        const subHeader = document.getElementById('u_subPageHeader');
        if (!subHeader) return;
        Object.assign(subHeader.style, {
            position: 'sticky',
            top: '10px',
            zIndex: '1040',
            background: 'rgba(255, 255, 255, 0.96)',
            border: '1.5px solid #10b981',
            borderRadius: '999px',
            padding: '8px 14px',
            boxShadow: '0 6px 18px rgba(15, 23, 42, 0.12)'
        });
        const btn = subHeader.querySelector('button');
        if (btn) {
            Object.assign(btn.style, {
                position: 'static',
                bottom: 'auto',
                right: 'auto',
                padding: '6px 14px',
                fontSize: '13px'
            });
        }
    };
    fixBackMenuHeader();

    const origOpenMenu = window.u_openMenuSection;
    if (typeof origOpenMenu === 'function') {
        window.u_openMenuSection = function(key, title = '') {
            origOpenMenu(key, title);
            fixBackMenuHeader();
            const floatBtn = document.getElementById('u_floatingBackMenuBtn');
            const subHeader = document.getElementById('u_subPageHeader');
            if (floatBtn && subHeader && floatBtn.parentElement === document.body) {
                subHeader.appendChild(floatBtn);
                fixBackMenuHeader();
            }
        };
    }

    window.bindThaiIdInputs();
    document.getElementById('globalLoader').style.display = 'none';
    const params = new URLSearchParams(window.location.search);
    if (params.get('user')) document.getElementById('loginUser').value = params.get('user');
    if (params.get('apply') === '1' || params.get('tag')) {
        if (typeof window.openRecruitmentView === 'function') {
            window.openRecruitmentView(params.get('tag') || '');
            return;
        }
    }

    try {
        const saved = localStorage.getItem('hr_user_session');
        if (saved) {
            const u = JSON.parse(saved);
            if (u.loginTime && Date.now() - u.loginTime < 14400000) {
                window.currentUser = u;
                if (u.role === 'Admin' || u.role === 'Viewer') {
                    window.switchView('view-admin');
                    if (typeof window.loadAdminData === 'function') window.loadAdminData();
                } else {
                    window.switchView('view-user');
                    if (typeof window.loadUserData === 'function') window.loadUserData();
                }
                return;
            }
            localStorage.removeItem('hr_user_session');
        }
    } catch (e) {}
    window.switchView('view-login');
};

window.getPdfDownloadSnippet = function(elementId, fileName) {
    const safeName = String(fileName || 'document.pdf').replace(/'/g, '');
    return `
        <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"><\/script>
        <style>
            .btn-dl { background: #0284c7; color: #fff; border: none; padding: 8px 18px; border-radius: 6px; font-family: 'Sarabun', sans-serif; font-weight: 700; font-size: 13px; cursor: pointer; margin-right: 6px; }
            .btn-dl:disabled { opacity: 0.6; cursor: wait; }
        </style>
        <script>
            function segmentThaiDomForPdf(root) {
                if (!root || typeof Intl === 'undefined' || !Intl.Segmenter) return;
                const seg = new Intl.Segmenter('th', { granularity: 'word' });
                const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
                const textNodes = [];
                while (walker.nextNode()) textNodes.push(walker.currentNode);

                textNodes.forEach(node => {
                    const txt = node.nodeValue;
                    if (!txt || !/[\\u0E00-\\u0E7F]/.test(txt)) return;
                    const p = node.parentElement;
                    if (!p || ['SCRIPT', 'STYLE'].includes(p.tagName)) return;

                    const frag = document.createDocumentFragment();
                    for (const part of seg.segment(txt)) {
                        const s = part.segment;
                        if (/^\\s+$/.test(s)) {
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
            }

            async function downloadDocPdf() {
                const btn = document.getElementById('btnDownloadPdf');
                const el = document.getElementById('${elementId}');
                if (!el) return;
                btn.disabled = true;
                btn.innerText = 'กำลังสร้างไฟล์ PDF...';

                let stage = null;
                try {
                    if (document.fonts && document.fonts.ready) {
                        await document.fonts.ready;
                    }
                    window.scrollTo(0, 0);

                    // ล็อกความกว้าง 730px ให้พอดีกระดาษ A4 แนวตั้ง (หัก margin 8mm ซ้าย-ขวาแล้วไม่กินขอบขวา)
                    const pdfSafeWidth = 730;
                    stage = document.createElement('div');
                    stage.style.position = 'fixed';
                    stage.style.left = '0';
                    stage.style.top = '0';
                    stage.style.width = pdfSafeWidth + 'px';
                    stage.style.background = '#ffffff';
                    stage.style.zIndex = '-9999';
                    stage.style.pointerEvents = 'none';

                    const clone = el.cloneNode(true);
                    clone.style.margin = '0';
                    clone.style.boxShadow = 'none';
                    clone.style.width = pdfSafeWidth + 'px';
                    clone.style.maxWidth = pdfSafeWidth + 'px';
                    clone.style.padding = '12px 16px';
                    clone.style.boxSizing = 'border-box';

                    segmentThaiDomForPdf(clone);
                    stage.appendChild(clone);
                    document.body.appendChild(stage);

                    await new Promise(r => setTimeout(r, 150));

                    const opt = {
                        margin: [7, 7, 7, 7],
                        filename: '${safeName}',
                        image: { type: 'jpeg', quality: 0.98 },
                        html2canvas: {
                            scale: 2,
                            useCORS: true,
                            backgroundColor: '#ffffff',
                            letterRendering: false,
                            scrollX: 0,
                            scrollY: 0,
                            x: 0,
                            y: 0,
                            width: pdfSafeWidth,
                            windowWidth: pdfSafeWidth
                        },
                        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
                    };
                    await html2pdf().set(opt).from(clone).save();
                } catch (e) {
                    alert('ไม่สามารถดาวน์โหลดอัตโนมัติได้ กรุณากดปุ่ม พิมพ์ แล้วเลือก Save as PDF');
                } finally {
                    if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
                    btn.disabled = false;
                    btn.innerText = 'ดาวน์โหลด PDF ลงเครื่อง';
                }
            }
        <\/script>
    `;
};

window.printWarningOnFly = function(docNo, warnObj = null) {
    const r = warnObj || (window.allWarningData || []).find(x => x.docNo === docNo);
    if (!r) return;

    const emp = (window.allEmpData || []).find(e => e.id === r.empId) || window.currentUserData || {};
    const pos = emp.position || '-';
    const logoUrl = new URL('Logo VKT.jpg', window.location.href).href;

    const issueDateTxt = (typeof window.formatThaiDateFull === 'function' && r.issueDate)
        ? window.formatThaiDateFull(r.issueDate)
        : (window.formatDate ? window.formatDate(r.issueDate) : (r.issueDate || '-'));
    const incidentDateTxt = (typeof window.formatThaiDateFull === 'function' && r.incidentDate)
        ? window.formatThaiDateFull(r.incidentDate)
        : (window.formatDate ? window.formatDate(r.incidentDate) : (r.incidentDate || '-'));

    const rawPhotoStr = [r.photoUrl, r.photo_url, r.picture_link, r.pdfUrl]
        .filter(v => v && v !== '-' && v !== 'PRINT_ON_FLY')
        .join(',');

    const photoTags = rawPhotoStr
        ? rawPhotoStr.split(',')
            .map(u => {
                const url = String(u || '').trim();
                if (!url.startsWith('http')) return '';
                if (url.includes('drive.google.com') || /\.pdf(\?|$)/i.test(url)) return '';
                return `<img src="${url}" referrerpolicy="no-referrer" crossorigin="anonymous" alt="evidence">`;
            })
            .filter(Boolean)
        : [];
    const photoHtml = photoTags.length
        ? `<div class="sec-title">ส่วนที่ 3 : ภาพถ่าย / หลักฐานประกอบ</div><div class="photo-grid">${photoTags.join('')}</div>`
        : '';

    const noteVal = String(r.notes || '').trim();
    const noteHtml = (noteVal && noteVal !== '-')
        ? `<tr><td class="penalty-cell"><b>บทลงโทษ / หมายเหตุ :</b> ${noteVal}</td></tr>`
        : '';

    const off1 = String(r.offense1 || '-').trim();
    const off2 = String(r.offense2 || '').trim();

    const w = window.open('', '_blank', 'width=920,height=1100');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>หนังสือเตือน_${r.docNo}</title>
        <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
            @page { size: A4 portrait; margin: 10mm 12mm; }
            * { box-sizing: border-box; letter-spacing: normal !important; }
            body {
                font-family: 'Sarabun', sans-serif;
                color: #111;
                font-size: 13px;
                line-height: 1.65;
                margin: 0;
                background: #f3f4f6;
                padding: 12px 0;
            }
            .toolbar { width: 750px; max-width: 96%; margin: 0 auto 10px; text-align: right; }
            .btn-print { background: #dc2626; color: #fff; border: none; padding: 8px 20px; border-radius: 6px; font-family: 'Sarabun', sans-serif; font-weight: 700; cursor: pointer; }
            .page { width: 750px; margin: 0 auto; background: #fff; padding: 22px 28px; box-shadow: 0 6px 20px rgba(0,0,0,0.08); }
            .header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 10px; }
            .header img { width: 60px; height: 60px; object-fit: cover; border: 1px solid #ccc; flex-shrink: 0; }
            .comp-info { font-size: 11px; line-height: 1.45; }
            .title-box { text-align: center; margin: 10px 0 12px; }
            .title { display: inline-block; font-size: 18px; font-weight: 700; border-bottom: 1.5px solid #111; padding-bottom: 3px; }
            .doc-meta-tbl { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
            .doc-meta-tbl td { font-size: 12.5px; padding: 2px 0; }
            .sec-title { font-weight: 700; background: #e5e7eb; padding: 4px 10px; border: 1px solid #9ca3af; border-bottom: none; margin-top: 10px; font-size: 12.5px; }
            table.info-tbl { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
            table.info-tbl th, table.info-tbl td { border: 1px solid #9ca3af; padding: 5px 9px; vertical-align: top; font-size: 12.5px; }
            table.info-tbl th { background: #f8fafc; text-align: left; width: 18%; font-weight: 700; white-space: nowrap; }
            table.offense-tbl { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
            table.offense-tbl td { border: 1px solid #9ca3af; padding: 9px 12px; font-size: 12.8px; line-height: 1.68; vertical-align: top; }
            td.penalty-cell { background: #fef2f2; color: #991b1b; font-size: 12.5px; }
            .para-box { margin: 10px 0; font-size: 13px; line-height: 1.7; }
            .validity-note { margin-top: 8px; padding: 6px 10px; background: #f8fafc; border: 1px solid #cbd5e1; font-size: 12px; color: #1f2937; font-weight: 600; }
            .photo-grid { display: flex; flex-wrap: wrap; gap: 8px; border: 1px solid #9ca3af; padding: 8px; justify-content: center; }
            .photo-grid img { max-width: 48%; max-height: 155px; object-fit: contain; border: 1px solid #ddd; }
            .sign-tbl { width: 100%; border-collapse: collapse; margin-top: 28px; page-break-inside: avoid; }
            .sign-tbl td { width: 50%; text-align: center; line-height: 1.7; font-size: 12.5px; vertical-align: top; }
            @media print {
                body { background: #fff; padding: 0; }
                .no-print { display: none; }
                .page { box-shadow: none; padding: 0; width: 100%; }
            }
        </style>
    </head><body>
        <div class="toolbar no-print">
            <button id="btnDownloadPdf" class="btn-dl" onclick="downloadDocPdf()">ดาวน์โหลด PDF ลงเครื่อง</button>
            <button class="btn-print" onclick="window.print()">พิมพ์ / บันทึกเป็น PDF</button>
        </div>
        <div class="page" id="warnPage">
            <div class="header">
                <img src="${logoUrl}" crossorigin="anonymous" onerror="this.style.display='none'">
                <div class="comp-info">
                    <div style="font-size:14px;font-weight:700;">ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต</div>
                    <div style="font-weight:600;">VKT & TRANSPORT LIMITED PARTNERSHIP</div>
                    <div>เลขที่ 5/12 หมู่ 15 ตำบลคลองสอง อำเภอคลองหลวง จังหวัดปทุมธานี 12120</div>
                    <div>Tel : 0-2102-1303, Mobile : 081-906-2079, 086-401-8534 | เลขประจำตัวผู้เสียภาษีอากร 0-1335-5400-1057</div>
                </div>
            </div>

            <div class="title-box">
                <span class="title">หนังสือตักเตือนเป็นลายลักษณ์อักษร</span>
            </div>

            <table class="doc-meta-tbl">
                <tr>
                    <td style="text-align:left;"><b>เลขที่เอกสาร:</b> ${r.docNo || '-'}</td>
                    <td style="text-align:right;"><b>วันที่ออกหนังสือ:</b> ${issueDateTxt}</td>
                </tr>
            </table>

            <div class="sec-title">ส่วนที่ 1 : ข้อมูลพนักงานผู้รับหนังสือเตือน</div>
            <table class="info-tbl">
                <tr>
                    <th>ชื่อ-นามสกุล</th>
                    <td>${r.empName || '-'} (${r.empId || '-'})</td>
                    <th>ตำแหน่ง</th>
                    <td>${pos}</td>
                </tr>
                <tr>
                    <th>วันที่กระทำความผิด</th>
                    <td>${incidentDateTxt}</td>
                    <th>สิ่งที่แนบมาด้วย</th>
                    <td>${r.attachments || '-'}</td>
                </tr>
            </table>

            <div class="para-box">เนื่องจากเมื่อวันที่ <b>${incidentDateTxt}</b> ท่านได้กระทำความผิดระเบียบข้อบังคับเกี่ยวกับการทำงานของห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต ดังรายละเอียดต่อไปนี้</div>

            <div class="sec-title">ส่วนที่ 2 : รายละเอียดการกระทำความผิดและบทลงโทษ</div>
            <table class="offense-tbl">
                <tr><td><b>1.</b> ${off1}</td></tr>
                ${(off2 && off2 !== '-') ? `<tr><td><b>2.</b> ${off2}</td></tr>` : ''}
                ${noteHtml}
            </table>

            ${photoHtml}

            <div class="para-box" style="margin-top:12px;">ห้างหุ้นส่วนจำกัด วีเคที แอนด์ ทรานสปอร์ต จึงขอออกหนังสือตักเตือนฉบับนี้เพื่อให้ท่านปรับปรุงแก้ไขพฤติกรรมและปฏิบัติตามระเบียบข้อบังคับอย่างเคร่งครัด หากท่านยังคงกระทำความผิดซ้ำในลักษณะเดียวกันหรือฝ่าฝืนระเบียบข้อบังคับอื่นอีก ทางห้างฯ มีความจำเป็นต้องพิจารณาลงโทษทางวินัยขั้นสูงขึ้น จนถึงขั้นเลิกจ้างโดยไม่จ่ายค่าชดเชยตามกฎหมายต่อไป</div>

            <div class="validity-note">หมายเหตุ : หนังสือตักเตือนฉบับนี้มีผลบังคับใช้เป็นระยะเวลา 1 ปี นับแต่วันที่กระทำความผิด</div>

            <table class="sign-tbl">
                <tr>
                    <td>
                        ลงชื่อ .......................................................<br>
                        ( ${r.empName || '........................................'} )<br>
                        <b>พนักงานผู้รับทราบความผิด</b><br>
                        วันที่ ........... / ........... / .................
                    </td>
                    <td>
                        ลงชื่อ .......................................................<br>
                        ( ${r.issuedBy || '........................................'} )<br>
                        <b>ผู้ออกหนังสือเตือน</b><br>
                        วันที่ ........... / ........... / .................
                    </td>
                </tr>
            </table>
        </div>
        ${typeof window.getPdfDownloadSnippet === 'function' ? window.getPdfDownloadSnippet('warnPage', `หนังสือเตือน_${r.docNo}.pdf`) : ''}
    </body></html>`);
    w.document.close();
};