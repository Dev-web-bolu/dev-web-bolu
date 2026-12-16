let dataAbsensi = [];
let _tabAbsensiOwner = 'harian';

window.setTabAbsensiOwner = function(mode, btnEl) {
    _tabAbsensiOwner = mode;
    document.querySelectorAll('#tab-mode-absensi-owner .fin-tab-btn').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');

    const inputTgl = document.getElementById('abs-owner-tgl');
    const inputBln = document.getElementById('abs-owner-bulan');
    if (inputTgl) inputTgl.style.display = (mode === 'harian') ? 'block' : 'none';
    if (inputBln) inputBln.style.display = (mode === 'rekap') ? 'block' : 'none';

    renderAbsensi();
};

window.renderAbsensi = async function() {
    const viewPegawai = document.getElementById('absensi-view-pegawai');
    const viewOwner = document.getElementById('absensi-view-owner');
    const badgeRole = document.getElementById('absensi-badge-role');
    if (!viewPegawai || !viewOwner) return;

    // 1. Tarik Konfigurasi Jam Kerja dari Cloud
    let config = {};
    if (typeof db !== 'undefined' && typeof isFirebaseReady !== 'undefined' && isFirebaseReady) {
        try {
            let doc = await db.collection('pengaturan').doc('jam_kerja').get();
            if (doc.exists) config = doc.data();
        } catch (e) {
            console.warn("Gagal menarik config jam kerja:", e);
        }
    }

    let jMasuk = config.jam_masuk || "08:00";
    let toleransi = parseInt(config.toleransi) || 15;
    let jIsMulai = config.ist_mulai || "12:00";
    let jIsSelesai = config.ist_selesai || "13:00";
    let jPulang = config.jam_pulang || "17:00";
    let statusHariIni = config.status_hari || "aktif";

    const toMins = (t) => {
        if (!t || !t.includes(':')) return 0;
        let [h, m] = t.split(':');
        return (parseInt(h) || 0) * 60 + (parseInt(m) || 0);
    };
    let mMasuk = toMins(jMasuk);
    let mIsMulai = toMins(jIsMulai);
    let mIsSelesai = toMins(jIsSelesai);
    let mPulang = toMins(jPulang);

    let userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
    let userCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
    let username = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "";

    let hariIniStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    let bulanIniStr = hariIniStr.slice(0, 7);

    // 2. Kalkulator Status Kehadiran (Mendukung Scan Mesin + Input Manual Owner)
    function hitungStatusHarian(namaUser, tglDiperiksa) {
        let records = dataAbsensi.filter(a => a.user === namaUser && a.tgl === tglDiperiksa);
        let manualRec = records.find(r => r.is_manual);

        // Jika ada catatan manual dari Owner, prioritaskan
        if (manualRec) {
            let st = manualRec.status_manual || 'Hadir';
            let wMasuk = manualRec.jam_masuk || '';
            let wPulang = manualRec.jam_pulang || '';
            let durasiStr = '-';
            if (wMasuk && wPulang && toMins(wPulang) > toMins(wMasuk)) {
                let diff = toMins(wPulang) - toMins(wMasuk);
                durasiStr = `${Math.floor(diff / 60)}j ${diff % 60}m`;
            }

            if (st === 'Izin' || st === 'Sakit') {
                return {
                    kategori: 'izin',
                    badgeClass: 'izin',
                    badgeText: st.toUpperCase(),
                    wMasuk: wMasuk || '-',
                    wKembali: '-',
                    wPulang: wPulang || '-',
                    durasi: '-',
                    menitTelat: 0,
                    catatan: manualRec.catatan || `Diinput manual (${st})`
                };
            }
            if (st === 'Alfa') {
                return {
                    kategori: 'belum',
                    badgeClass: 'belum',
                    badgeText: 'ALFA',
                    wMasuk: '-',
                    wKembali: '-',
                    wPulang: '-',
                    durasi: '-',
                    menitTelat: 0,
                    catatan: manualRec.catatan || 'Diinput manual (Alfa)'
                };
            }
            if (st === 'Terlambat') {
                let mTelat = (wMasuk && toMins(wMasuk) > mMasuk) ? (toMins(wMasuk) - mMasuk) : 0;
                return {
                    kategori: 'telat',
                    badgeClass: 'telat',
                    badgeText: mTelat > 0 ? `TERLAMBAT (${mTelat}m)` : 'TERLAMBAT',
                    wMasuk: wMasuk || jMasuk,
                    wKembali: '-',
                    wPulang: wPulang || '-',
                    durasi: durasiStr,
                    menitTelat: mTelat,
                    catatan: manualRec.catatan || 'Manual'
                };
            }
            return {
                kategori: 'hadir',
                badgeClass: 'hadir',
                badgeText: 'HADIR',
                wMasuk: wMasuk || jMasuk,
                wKembali: '-',
                wPulang: wPulang || '-',
                durasi: durasiStr,
                menitTelat: 0,
                catatan: manualRec.catatan || 'Manual'
            };
        }

        // Jika menggunakan scan mesin sidik jari (3-Gate)
        let userScans = records.map(a => a.jam_masuk).filter(Boolean).sort();
        let waktuMasuk = null, waktuKembali = null, waktuPulang = null;

        userScans.forEach(jam => {
            let m = toMins(jam);
            if (m >= mMasuk - 60 && m < mIsMulai) { if (!waktuMasuk) waktuMasuk = jam; }
            else if (m >= mIsMulai && m < mPulang - 60) { if (!waktuKembali) waktuKembali = jam; }
            else if (m >= mPulang - 60) { waktuPulang = jam; }
        });

        let nowStr = new Date().toLocaleTimeString('id-ID', { hour12: false }).slice(0, 5);
        let isPastDay = tglDiperiksa < hariIniStr;
        let nowMins = isPastDay ? 1440 : toMins(nowStr);

        let durasiStr = '-';
        if (waktuMasuk && waktuPulang && toMins(waktuPulang) > toMins(waktuMasuk)) {
            let breakMins = (waktuKembali && toMins(waktuKembali) > mIsMulai) ? (toMins(waktuKembali) - mIsMulai) : 0;
            let diff = Math.max(0, toMins(waktuPulang) - toMins(waktuMasuk) - breakMins);
            durasiStr = `${Math.floor(diff / 60)}j ${diff % 60}m`;
        }

        if (statusHariIni === 'libur' && tglDiperiksa === hariIniStr) {
            return { kategori: 'libur', badgeClass: 'izin', badgeText: 'LIBUR', wMasuk: '-', wKembali: '-', wPulang: '-', durasi: '-', menitTelat: 0, catatan: '' };
        }

        if (!waktuMasuk) {
            if (nowMins > mMasuk + 60) {
                return { kategori: 'belum', badgeClass: 'belum', badgeText: 'ALPA', wMasuk: '-', wKembali: '-', wPulang: '-', durasi: '-', menitTelat: 0, catatan: '' };
            }
            return { kategori: 'belum', badgeClass: 'belum', badgeText: 'BELUM ABSEN', wMasuk: '-', wKembali: '-', wPulang: '-', durasi: '-', menitTelat: 0, catatan: '' };
        }

        let menitTelat = Math.max(0, toMins(waktuMasuk) - mMasuk);
        let isTelatPagi = toMins(waktuMasuk) > (mMasuk + toleransi);

        if (nowMins >= mIsMulai && nowMins < mIsSelesai) {
            return {
                kategori: isTelatPagi ? 'telat' : 'hadir',
                badgeClass: isTelatPagi ? 'telat' : 'hadir',
                badgeText: isTelatPagi ? `TELAT (${menitTelat}m)` : 'ISTIRAHAT',
                wMasuk: waktuMasuk, wKembali: waktuKembali || '-', wPulang: waktuPulang || '-', durasi: durasiStr, menitTelat: isTelatPagi ? menitTelat : 0, catatan: ''
            };
        }

        if (nowMins >= mIsSelesai && nowMins < mPulang) {
            if (!waktuKembali) {
                return {
                    kategori: 'telat', badgeClass: 'telat', badgeText: 'BLM KEMBALI',
                    wMasuk: waktuMasuk, wKembali: '-', wPulang: '-', durasi: durasiStr, menitTelat: isTelatPagi ? menitTelat : 0, catatan: ''
                };
            }
            let isTelatSiang = toMins(waktuKembali) > (mIsSelesai + toleransi);
            if (isTelatSiang) {
                return {
                    kategori: 'telat', badgeClass: 'telat', badgeText: 'KEMBALI TELAT',
                    wMasuk: waktuMasuk, wKembali: waktuKembali, wPulang: '-', durasi: durasiStr, menitTelat: menitTelat + (toMins(waktuKembali) - mIsSelesai), catatan: ''
                };
            }
            return {
                kategori: isTelatPagi ? 'telat' : 'hadir',
                badgeClass: isTelatPagi ? 'telat' : 'hadir',
                badgeText: isTelatPagi ? `TELAT (${menitTelat}m)` : 'HADIR AKTIF',
                wMasuk: waktuMasuk, wKembali: waktuKembali, wPulang: '-', durasi: durasiStr, menitTelat: isTelatPagi ? menitTelat : 0, catatan: ''
            };
        }

        if (nowMins >= mPulang) {
            if (!waktuPulang) {
                if (nowMins > mPulang + 180) {
                    return {
                        kategori: 'belum', badgeClass: 'belum',
                        badgeText: !waktuKembali ? '1/2 HARI' : 'LUPA PULANG',
                        wMasuk: waktuMasuk, wKembali: waktuKembali || '-', wPulang: '-', durasi: durasiStr, menitTelat: isTelatPagi ? menitTelat : 0, catatan: ''
                    };
                }
                return {
                    kategori: isTelatPagi ? 'telat' : 'hadir',
                    badgeClass: isTelatPagi ? 'telat' : 'hadir',
                    badgeText: 'BELUM PULANG',
                    wMasuk: waktuMasuk, wKembali: waktuKembali || '-', wPulang: '-', durasi: durasiStr, menitTelat: isTelatPagi ? menitTelat : 0, catatan: ''
                };
            }
            if (toMins(waktuPulang) < mPulang) {
                return {
                    kategori: 'telat', badgeClass: 'telat', badgeText: 'PULANG CEPAT',
                    wMasuk: waktuMasuk, wKembali: waktuKembali || '-', wPulang: waktuPulang, durasi: durasiStr, menitTelat: isTelatPagi ? menitTelat : 0, catatan: ''
                };
            }
            return {
                kategori: isTelatPagi ? 'telat' : 'hadir',
                badgeClass: isTelatPagi ? 'telat' : 'hadir',
                badgeText: isTelatPagi ? `SELESAI (TELAT ${menitTelat}m)` : 'SELESAI',
                wMasuk: waktuMasuk, wKembali: waktuKembali || '-', wPulang: waktuPulang, durasi: durasiStr, menitTelat: isTelatPagi ? menitTelat : 0, catatan: ''
            };
        }

        return {
            kategori: isTelatPagi ? 'telat' : 'hadir',
            badgeClass: isTelatPagi ? 'telat' : 'hadir',
            badgeText: isTelatPagi ? `TELAT (${menitTelat}m)` : 'HADIR',
            wMasuk: waktuMasuk, wKembali: waktuKembali || '-', wPulang: waktuPulang || '-', durasi: durasiStr, menitTelat: isTelatPagi ? menitTelat : 0, catatan: ''
        };
    }

    // ========================================================
    // MODE 1: TAMPILAN KHUSUS PEGAWAI (RIWAYAT PRIBADI)
    // ========================================================
    if (userRole !== 'owner') {
        viewPegawai.style.display = 'block';
        viewOwner.style.display = 'none';
        if (badgeRole) badgeRole.innerText = `${username} • ${userCabang}`;

        // A. Kartu Status Hari Ini
        let todayInfo = hitungStatusHarian(username, hariIniStr);
        let elTglToday = document.getElementById('abs-pegawai-tgl-hari-ini');
        let elBadgeToday = document.getElementById('abs-pegawai-status-badge');
        let elMasukToday = document.getElementById('abs-pegawai-jam-masuk');
        let elPulangToday = document.getElementById('abs-pegawai-jam-pulang');

        if (elTglToday) {
            elTglToday.innerText = new Date(hariIniStr + "T00:00:00").toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        }
        if (elBadgeToday) {
            elBadgeToday.className = `abs-badge ${todayInfo.badgeClass}`;
            elBadgeToday.innerText = todayInfo.badgeText;
        }
        if (elMasukToday) elMasukToday.innerText = todayInfo.wMasuk !== '-' ? todayInfo.wMasuk : '--:--';
        if (elPulangToday) elPulangToday.innerText = todayInfo.wPulang !== '-' ? todayInfo.wPulang : '--:--';

        // B. Filter Bulan Riwayat Pribadi
        let filterBlnEl = document.getElementById('abs-pegawai-filter-bulan');
        if (filterBlnEl && !filterBlnEl.value) filterBlnEl.value = bulanIniStr;
        let targetBulan = (filterBlnEl && filterBlnEl.value) ? filterBlnEl.value : bulanIniStr;

        let thn = parseInt(targetBulan.split('-')[0]);
        let bln = parseInt(targetBulan.split('-')[1]);
        let jmlHari = new Date(thn, bln, 0).getDate();

        let sumHadir = 0, sumTelat = 0, sumIzin = 0;
        let listCards = [];

        for (let d = jmlHari; d >= 1; d--) {
            let tglStr = `${thn}-${String(bln).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            if (tglStr > hariIniStr) continue;

            let info = hitungStatusHarian(username, tglStr);
            if (info.kategori === 'hadir') sumHadir++;
            else if (info.kategori === 'telat') sumTelat++;
            else if (info.kategori === 'izin') sumIzin++;

            let labelTgl = new Date(tglStr + "T00:00:00").toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
            listCards.push(`
                <div class="abs-item-card">
                    <div class="abs-item-head">
                        <div>
                            <div class="abs-item-title">${labelTgl}</div>
                            ${info.catatan ? `<div class="abs-item-sub"><i class="fas fa-sticky-note"></i> ${escapeHTML(info.catatan)}</div>` : ''}
                        </div>
                        <span class="abs-badge ${info.badgeClass}">${info.badgeText}</span>
                    </div>
                    <div class="abs-item-meta">
                        <span><i class="fas fa-sign-in-alt" style="color:#16a34a;"></i> Masuk: <b>${info.wMasuk}</b></span>
                        <span><i class="fas fa-utensils" style="color:#d97706;"></i> Istirahat: <b>${info.wKembali}</b></span>
                        <span><i class="fas fa-sign-out-alt" style="color:#ef4444;"></i> Pulang: <b>${info.wPulang}</b></span>
                        <span><i class="far fa-clock" style="color:#64748b;"></i> Durasi: <b>${info.durasi}</b></span>
                    </div>
                </div>
            `);
        }

        const elH = document.getElementById('abs-peg-sum-hadir');
        const elT = document.getElementById('abs-peg-sum-telat');
        const elI = document.getElementById('abs-peg-sum-izin');
        if (elH) elH.innerText = sumHadir;
        if (elT) elT.innerText = sumTelat;
        if (elI) elI.innerText = sumIzin;

        const listContainer = document.getElementById('list-absensi-pegawai');
        if (listContainer) {
            listContainer.innerHTML = listCards.length > 0
                ? listCards.join('')
                : `<div class="stok-empty-msg">Belum ada riwayat absensi pada bulan ini.</div>`;
        }
        return;
    }

    // ========================================================
    // MODE 2: TAMPILAN KHUSUS OWNER / ADMIN (HARIAN & REKAP)
    // ========================================================
    viewPegawai.style.display = 'none';
    viewOwner.style.display = 'block';
    if (badgeRole) badgeRole.innerText = "OWNER / ADMIN";

    const selCabang = document.getElementById('abs-owner-cabang');
    if (selCabang && selCabang.options.length <= 1 && typeof daftarCabang !== 'undefined') {
        selCabang.innerHTML = `<option value="semua">-- Semua Cabang --</option>` +
            daftarCabang.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
    }
    let filterCabang = selCabang ? selCabang.value : 'semua';

    const inputTglOwner = document.getElementById('abs-owner-tgl');
    const inputBlnOwner = document.getElementById('abs-owner-bulan');
    if (inputTglOwner && !inputTglOwner.value) inputTglOwner.value = hariIniStr;
    if (inputBlnOwner && !inputBlnOwner.value) inputBlnOwner.value = bulanIniStr;

    let targetDate = (inputTglOwner && inputTglOwner.value) ? inputTglOwner.value : hariIniStr;
    let targetBulan = (inputBlnOwner && inputBlnOwner.value) ? inputBlnOwner.value : bulanIniStr;
    let keywordCari = (document.getElementById('abs-owner-cari')?.value || '').trim().toLowerCase();

    let listPegawai = (typeof daftarUser !== 'undefined' ? daftarUser : []).filter(u => u.role === 'pegawai');
    if (filterCabang !== 'semua' && filterCabang !== '') {
        listPegawai = listPegawai.filter(u => u.cabang === filterCabang);
    }
    if (keywordCari) {
        listPegawai = listPegawai.filter(u => u.username.toLowerCase().includes(keywordCari));
    }
    listPegawai.sort((a, b) => a.username.localeCompare(b.username));

    const containerOwner = document.getElementById('list-absensi-owner');
    let sumHadir = 0, sumTelat = 0, sumBelum = 0, sumIzin = 0;

    if (_tabAbsensiOwner === 'harian') {
        if (listPegawai.length === 0) {
            containerOwner.innerHTML = `<div class="stok-empty-msg">Tidak ada pegawai yang sesuai filter.</div>`;
        } else {
            containerOwner.innerHTML = listPegawai.map(pegawai => {
                let info = hitungStatusHarian(pegawai.username, targetDate);
                if (info.kategori === 'hadir') sumHadir++;
                else if (info.kategori === 'telat') sumTelat++;
                else if (info.kategori === 'izin') sumIzin++;
                else if (info.kategori === 'belum') sumBelum++;

                return `
                    <div class="abs-item-card">
                        <div class="abs-item-head">
                            <div>
                                <div class="abs-item-title">${escapeHTML(pegawai.username)}</div>
                                <div class="abs-item-sub"><i class="fas fa-store"></i> ${escapeHTML(pegawai.cabang)}</div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 6px;">
                                <span class="abs-badge ${info.badgeClass}">${info.badgeText}</span>
                                <button type="button" class="btn btn-gold" style="min-height: 28px; height: 28px; padding: 0 9px; font-size: 11px;" onclick="bukaModalAbsenManual('${escapeHTML(pegawai.username)}', '${targetDate}')" title="Edit / Input Manual">
                                    <i class="fas fa-edit"></i>
                                </button>
                            </div>
                        </div>
                        <div class="abs-item-meta">
                            <span><i class="fas fa-sign-in-alt" style="color:#16a34a;"></i> Masuk: <b>${info.wMasuk}</b></span>
                            <span><i class="fas fa-utensils" style="color:#d97706;"></i> Istirahat: <b>${info.wKembali}</b></span>
                            <span><i class="fas fa-sign-out-alt" style="color:#ef4444;"></i> Pulang: <b>${info.wPulang}</b></span>
                            <span><i class="far fa-clock" style="color:#64748b;"></i> Durasi: <b>${info.durasi}</b></span>
                        </div>
                        ${info.catatan ? `<div style="font-size: 11px; color: #b45309; font-weight: 700;"><i class="fas fa-sticky-note"></i> ${escapeHTML(info.catatan)}</div>` : ''}
                    </div>
                `;
            }).join('');
        }
    } else {
        // TAB REKAP BULANAN
        let thn = parseInt(targetBulan.split('-')[0]);
        let bln = parseInt(targetBulan.split('-')[1]);
        let jmlHari = new Date(thn, bln, 0).getDate();

        if (listPegawai.length === 0) {
            containerOwner.innerHTML = `<div class="stok-empty-msg">Tidak ada pegawai yang sesuai filter.</div>`;
        } else {
            containerOwner.innerHTML = listPegawai.map(pegawai => {
                let pHadir = 0, pTelat = 0, pIzin = 0, pAlpa = 0, totalMenitTelat = 0;

                for (let d = 1; d <= jmlHari; d++) {
                    let tglStr = `${thn}-${String(bln).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    if (tglStr > hariIniStr) continue;

                    let info = hitungStatusHarian(pegawai.username, tglStr);
                    if (info.kategori === 'hadir') pHadir++;
                    else if (info.kategori === 'telat') {
                        pTelat++;
                        totalMenitTelat += (info.menitTelat || 0);
                    } else if (info.kategori === 'izin') pIzin++;
                    else if (info.kategori === 'belum') pAlpa++;
                }

                sumHadir += pHadir;
                sumTelat += pTelat;
                sumIzin += pIzin;
                sumBelum += pAlpa;

                let telatInfo = totalMenitTelat > 0 ? ` (${totalMenitTelat} mnt)` : '';
                return `
                    <div class="abs-item-card">
                        <div class="abs-item-head">
                            <div>
                                <div class="abs-item-title">${escapeHTML(pegawai.username)}</div>
                                <div class="abs-item-sub"><i class="fas fa-store"></i> ${escapeHTML(pegawai.cabang)}</div>
                            </div>
                            <span class="abs-badge hadir">Total Masuk: ${pHadir + pTelat} Hari</span>
                        </div>
                        <div class="abs-item-meta">
                            <span style="color:#15803d;"><i class="fas fa-check-circle"></i> Tepat Waktu: <b>${pHadir}</b></span>
                            <span style="color:#b45309;"><i class="fas fa-clock"></i> Terlambat: <b>${pTelat}${telatInfo}</b></span>
                            <span style="color:#1d4ed8;"><i class="fas fa-file-medical"></i> Izin/Sakit: <b>${pIzin}</b></span>
                            <span style="color:#dc2626;"><i class="fas fa-times-circle"></i> Alpa: <b>${pAlpa}</b></span>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    const elOwnH = document.getElementById('abs-own-sum-hadir');
    const elOwnT = document.getElementById('abs-own-sum-telat');
    const elOwnB = document.getElementById('abs-own-sum-belum');
    const elOwnI = document.getElementById('abs-own-sum-izin');
    if (elOwnH) elOwnH.innerText = sumHadir;
    if (elOwnT) elOwnT.innerText = sumTelat;
    if (elOwnB) elOwnB.innerText = sumBelum;
    if (elOwnI) elOwnI.innerText = sumIzin;
};

// ========================================================
// MODAL INPUT / EDIT ABSENSI MANUAL (OWNER)
// ========================================================
window.bukaModalAbsenManual = function(presetUser = '', presetTgl = '') {
    if (!sesiAktif || sesiAktif.role !== 'owner') {
        return showToast("Hanya Owner yang dapat mengubah data absensi!", "error");
    }

    const selPegawai = document.getElementById('abs-manual-pegawai');
    const inputTgl = document.getElementById('abs-manual-tgl');
    const selStatus = document.getElementById('abs-manual-status');
    const inputMasuk = document.getElementById('abs-manual-masuk');
    const inputPulang = document.getElementById('abs-manual-pulang');
    const inputCatatan = document.getElementById('abs-manual-catatan');

    let listPegawai = (typeof daftarUser !== 'undefined' ? daftarUser : []).filter(u => u.role === 'pegawai');
    listPegawai.sort((a, b) => a.username.localeCompare(b.username));

    if (selPegawai) {
        selPegawai.innerHTML = listPegawai.map(p =>
            `<option value="${escapeHTML(p.username)}">${escapeHTML(p.username)} (${escapeHTML(p.cabang)})</option>`
        ).join('');
        if (presetUser) selPegawai.value = presetUser;
    }

    let defaultTgl = presetTgl || document.getElementById('abs-owner-tgl')?.value ||
        (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10));
    if (inputTgl) inputTgl.value = defaultTgl;

    // Jika sudah ada data manual sebelumnya pada tanggal tersebut, muat nilainya
    let targetUser = selPegawai ? selPegawai.value : presetUser;
    let existing = dataAbsensi.find(a => a.user === targetUser && a.tgl === defaultTgl && a.is_manual);

    if (selStatus) selStatus.value = existing ? (existing.status_manual || 'Hadir') : 'Hadir';
    if (inputMasuk) inputMasuk.value = existing ? (existing.jam_masuk || '08:00') : '08:00';
    if (inputPulang) inputPulang.value = existing ? (existing.jam_pulang || '') : '';
    if (inputCatatan) inputCatatan.value = existing ? (existing.catatan || '') : '';

    const modal = document.getElementById('modal-absen-manual');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
};

window.simpanAbsenManual = async function() {
    if (!sesiAktif || sesiAktif.role !== 'owner') return;
    if (typeof db === 'undefined' || typeof isFirebaseReady === 'undefined' || !isFirebaseReady) {
        return showToast("Koneksi Cloud terputus!", "error");
    }

    const user = document.getElementById('abs-manual-pegawai')?.value || '';
    const tgl = document.getElementById('abs-manual-tgl')?.value || '';
    const status = document.getElementById('abs-manual-status')?.value || 'Hadir';
    const jamMasuk = document.getElementById('abs-manual-masuk')?.value || '';
    const jamPulang = document.getElementById('abs-manual-pulang')?.value || '';
    const catatan = (document.getElementById('abs-manual-catatan')?.value || '').trim();

    if (!user || !tgl) {
        return showToast("Pegawai dan tanggal wajib diisi!", "error");
    }

    let pegawaiObj = (typeof daftarUser !== 'undefined' ? daftarUser : []).find(u => u.username === user);
    let docId = `manual_${user}_${tgl}`;

    let payload = {
        user: user,
        cabang: pegawaiObj ? pegawaiObj.cabang : '',
        tgl: tgl,
        is_manual: true,
        status_manual: status,
        jam_masuk: (status === 'Hadir' || status === 'Terlambat') ? jamMasuk : '',
        jam_pulang: (status === 'Hadir' || status === 'Terlambat') ? jamPulang : '',
        catatan: catatan,
        updated_by: sesiAktif.username || 'Owner',
        timestamp: Date.now()
    };

    if (typeof showLoading === 'function') showLoading("Menyimpan data absensi...");
    try {
        await db.collection('absensi').doc(docId).set(payload, { merge: true });
        if (typeof hideLoading === 'function') hideLoading();
        if (typeof tutupModal === 'function') tutupModal('modal-absen-manual');
        showToast(`Absensi ${user} (${tgl}) berhasil disimpan!`, "success");
        if (typeof logActivity === 'function') logActivity("UPDATE", `Input/Edit Absensi Manual: ${user} (${tgl}) - ${status}`);
        renderAbsensi();
    } catch (e) {
        if (typeof hideLoading === 'function') hideLoading();
        console.error("Gagal simpan absensi manual:", e);
        showToast("Gagal menyimpan absensi ke Cloud", "error");
    }
};

// ========================================================
// CETAK LAPORAN ABSENSI PDF (HARIAN / REKAP BULANAN)
// ========================================================
window.cetakLaporanAbsensiPDF = async function() {
    let ready = typeof initPdfModules === 'function' ? await initPdfModules() : true;
    if (!ready) return;

    let hariIniStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    let targetCabang = document.getElementById('abs-owner-cabang')?.value || 'semua';
    let targetDate = document.getElementById('abs-owner-tgl')?.value || hariIniStr;
    let targetBulan = document.getElementById('abs-owner-bulan')?.value || hariIniStr.slice(0, 7);

    if (typeof showLoading === 'function') showLoading('Menyiapkan Laporan PDF...');

    setTimeout(() => {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');

        let listPegawai = (typeof daftarUser !== 'undefined' ? daftarUser : []).filter(u => u.role === 'pegawai');
        if (targetCabang !== 'semua' && targetCabang !== '') {
            listPegawai = listPegawai.filter(u => u.cabang === targetCabang);
        }
        listPegawai.sort((a, b) => a.username.localeCompare(b.username));

        doc.setFontSize(16);
        doc.setTextColor(25, 26, 35);

        if (_tabAbsensiOwner === 'harian') {
            doc.text("Laporan Absensi Harian - Bolu Sakinah", 14, 20);
            doc.setFontSize(10.5);
            doc.setTextColor(75, 75, 75);
            doc.text(`Tanggal: ${targetDate} | Cabang: ${targetCabang === 'semua' ? 'Semua Cabang' : targetCabang}`, 14, 27);

            let rows = listPegawai.map((p, idx) => {
                let recs = dataAbsensi.filter(a => a.user === p.username && a.tgl === targetDate);
                let manual = recs.find(r => r.is_manual);
                if (manual) {
                    return [idx + 1, p.username, p.cabang, manual.jam_masuk || '-', manual.jam_pulang || '-', manual.status_manual, manual.catatan || '-'];
                }
                let scans = recs.map(r => r.jam_masuk).filter(Boolean).sort();
                let masuk = scans[0] || '-';
                let pulang = scans.length > 1 ? scans[scans.length - 1] : '-';
                let status = masuk === '-' ? 'Belum / Alpa' : (masuk > '08:15' ? 'Terlambat' : 'Hadir');
                return [idx + 1, p.username, p.cabang, masuk, pulang, status, '-'];
            });

            if (rows.length === 0) rows.push(['-', 'Tidak ada data pegawai', '-', '-', '-', '-', '-']);

            doc.autoTable({
                startY: 33,
                head: [['No', 'Nama Pegawai', 'Cabang', 'Masuk', 'Pulang', 'Status', 'Catatan']],
                body: rows,
                theme: 'grid',
                headStyles: { fillColor: [25, 26, 35], textColor: [255, 255, 255] },
                styles: { fontSize: 9, font: 'helvetica' }
            });
            doc.save(`Absensi_Harian_${targetCabang}_${targetDate}.pdf`);
        } else {
            let thn = parseInt(targetBulan.split('-')[0]);
            let bln = parseInt(targetBulan.split('-')[1]);
            let jmlHariBulan = new Date(thn, bln, 0).getDate();
            let namaBulan = new Date(thn, bln - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

            doc.text("Rekap Absensi Bulanan - Bolu Sakinah", 14, 20);
            doc.setFontSize(10.5);
            doc.setTextColor(75, 75, 75);
            doc.text(`Periode: ${namaBulan} | Cabang: ${targetCabang === 'semua' ? 'Semua Cabang' : targetCabang}`, 14, 27);

            let rows = listPegawai.map((p, idx) => {
                let hadir = 0, telat = 0, izin = 0, alpa = 0;
                for (let i = 1; i <= jmlHariBulan; i++) {
                    let tglStr = `${thn}-${String(bln).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
                    if (tglStr > hariIniStr) continue;

                    let recs = dataAbsensi.filter(a => a.user === p.username && a.tgl === tglStr);
                    let manual = recs.find(r => r.is_manual);
                    if (manual) {
                        if (manual.status_manual === 'Izin' || manual.status_manual === 'Sakit') izin++;
                        else if (manual.status_manual === 'Alfa') alpa++;
                        else if (manual.status_manual === 'Terlambat') telat++;
                        else hadir++;
                    } else if (recs.length > 0) {
                        let scans = recs.map(r => r.jam_masuk).filter(Boolean).sort();
                        if (scans[0] && scans[0] > '08:15') telat++;
                        else hadir++;
                    } else {
                        alpa++;
                    }
                }
                return [idx + 1, p.username, p.cabang, `${hadir} Hari`, `${telat} Hari`, `${izin} Hari`, `${alpa} Hari`];
            });

            if (rows.length === 0) rows.push(['-', 'Tidak ada data pegawai', '-', '-', '-', '-', '-']);

            doc.autoTable({
                startY: 33,
                head: [['No', 'Nama Pegawai', 'Cabang', 'Tepat Waktu', 'Terlambat', 'Izin/Sakit', 'Alpa']],
                body: rows,
                theme: 'grid',
                headStyles: { fillColor: [25, 26, 35], textColor: [255, 255, 255] },
                styles: { fontSize: 9, font: 'helvetica' }
            });
            doc.save(`Rekap_Absensi_${targetCabang}_${targetBulan}.pdf`);
        }

        if (typeof hideLoading === 'function') hideLoading();
        if (typeof showToast === 'function') showToast("Laporan Absensi Diunduh!", "success");
    }, 600);
};
window.cetakPDFAbsensi = window.cetakLaporanAbsensiPDF;

// Listener Real-Time Firestore Koleksi 'absensi'
setTimeout(() => {
    if (typeof db !== 'undefined') {
        db.collection('absensi').onSnapshot(snap => {
            if (typeof dataAbsensi !== 'undefined') {
                dataAbsensi.length = 0;
                snap.forEach(doc => {
                    dataAbsensi.push(Object.assign({ _id: doc.id }, doc.data()));
                });
                if (typeof renderAbsensi === 'function') renderAbsensi();
            }
        });
    }
}, 2500);

// ========================================================
// PENGATURAN JAM KERJA & STATUS HARI LIBUR
// ========================================================
function toggleStatusHari(statusPaksa = null) {
    let inputStatus = document.getElementById('absen-status-hari');
    let btnToggle = document.getElementById('btn-toggle-status');
    let statusSekarang = inputStatus.value;
    let statusBaru = statusPaksa ? statusPaksa : (statusSekarang === 'aktif' ? 'libur' : 'aktif');
    inputStatus.value = statusBaru;
    let formInputs = [
        'absen-jam-masuk', 'absen-toleransi',
        'absen-jam-is-mulai', 'absen-jam-is-selesai', 'absen-jam-pulang'
    ];

    if (statusBaru === 'libur') {
        btnToggle.style.background = '#ef4444';
        btnToggle.innerHTML = 'LIBUR ';
        formInputs.forEach(id => {
            let el = document.getElementById(id);
            if (el) {
                el.disabled = true;
                el.style.opacity = '0.4';
                el.style.cursor = 'not-allowed';
            }
        });
    } else {
        btnToggle.style.background = '#16a34a';
        btnToggle.innerHTML = 'AKTIF ';
        formInputs.forEach(id => {
            let el = document.getElementById(id);
            if (el) {
                el.disabled = false;
                el.style.opacity = '1';
                el.style.cursor = 'text';
            }
        });
    }
}

function bukaModalPengaturanAbsen() {
    if (!isFirebaseReady) return showToast("Fitur ini membutuhkan koneksi Cloud!", "error");

    showLoading("Mengambil konfigurasi absen...");

    db.collection('pengaturan').doc('jam_kerja').get().then((doc) => {
        hideLoading();
        let statusAwal = "aktif";

        if (doc.exists) {
            let data = doc.data();
            statusAwal = data.status_hari || "aktif";
            document.getElementById('absen-jam-masuk').value = data.jam_masuk || "08:00";
            document.getElementById('absen-toleransi').value = data.toleransi || "15";
            document.getElementById('absen-jam-is-mulai').value = data.ist_mulai || "12:00";
            document.getElementById('absen-jam-is-selesai').value = data.ist_selesai || "13:00";
            document.getElementById('absen-jam-pulang').value = data.jam_pulang || "17:00";
        } else {
            document.getElementById('absen-jam-masuk').value = "08:00";
            document.getElementById('absen-toleransi').value = "15";
            document.getElementById('absen-jam-is-mulai').value = "12:00";
            document.getElementById('absen-jam-is-selesai').value = "13:00";
            document.getElementById('absen-jam-pulang').value = "17:00";
        }
        toggleStatusHari(statusAwal);

        let modal = document.getElementById('modal-pengaturan-absen');
        if (modal) {
            modal.style.display = 'flex';
            requestAnimationFrame(() => modal.classList.add('show'));
        }
    }).catch(e => {
        hideLoading();
        console.error("Gagal menarik pengaturan:", e);
        showToast("Gagal menarik data konfigurasi", "error");
    });
}

function simpanPengaturanAbsen() {
    if (!isFirebaseReady) return showToast("Koneksi terputus!", "error");

    let statusHari = document.getElementById('absen-status-hari').value;
    let jMasuk = document.getElementById('absen-jam-masuk').value;
    let toleransi = parseFloat(document.getElementById('absen-toleransi').value) || 0;
    let jIsMulai = document.getElementById('absen-jam-is-mulai').value;
    let jIsSelesai = document.getElementById('absen-jam-is-selesai').value;
    let jPulang = document.getElementById('absen-jam-pulang').value;
    if (statusHari === 'aktif' && (!jMasuk || !jIsMulai || !jIsSelesai || !jPulang)) {
        return showToast("Lengkapi semua format jam!", "error");
    }

    let payload = {
        status_hari: statusHari,
        jam_masuk: jMasuk,
        toleransi: toleransi,
        ist_mulai: jIsMulai,
        ist_selesai: jIsSelesai,
        jam_pulang: jPulang,
        last_updated: Date.now(),
        updated_by: (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "Admin"
    };

    showLoading("Menyimpan konfigurasi...");

    db.collection('pengaturan').doc('jam_kerja').set(payload, { merge: true }).then(() => {
        hideLoading();
        tutupModal('modal-pengaturan-absen');
        showToast("Konfigurasi & Status Jam Kerja diperbarui!", "success");
        if (typeof logActivity === 'function') logActivity("UPDATE", "Memperbarui Master Konfigurasi Absensi");
        renderAbsensi();
    }).catch(e => {
        hideLoading();
        showToast("Gagal menyimpan ke Cloud", "error");
        console.error(e);
    });
}

// ========================================================
// BAGI HASIL UPAH HARIAN
// ========================================================
window.persiapanHalamanUpah = async function(isManualRefresh = false) {
    if (isManualRefresh) {
        let iconRefresh = document.getElementById('icon-refresh-upah');
        if (iconRefresh) {
            iconRefresh.classList.add('fa-spin');
            setTimeout(() => iconRefresh.classList.remove('fa-spin'), 800);
        }
    }

    let tglEl = document.getElementById('upah-tanggal');
    if (!tglEl.value) {
        tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    }
    let targetDate = tglEl.value;

    let selectCabang = document.getElementById('upah-filter-cabang');
    if (selectCabang.options.length === 0 && typeof daftarCabang !== 'undefined') {
        selectCabang.innerHTML = `<option value="Semua">-- Semua Cabang --</option>`;
        daftarCabang.forEach(c => selectCabang.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
    }
    let filterCabang = selectCabang.value;

    document.getElementById('upah-hasil-kalkulasi').style.display = 'none';

    let totalAdonanHariIni = 0;
    if (typeof checklistHistory !== 'undefined') {
        checklistHistory.forEach(chk => {
            let matchCabang = (filterCabang === "Semua") || (chk.cabang === filterCabang);
            if (chk.tgl === targetDate && matchCabang) {
                totalAdonanHariIni += parseFloat(chk.qty) || 0;
            }
        });
    }
    document.getElementById('upah-total-loyang').value = totalAdonanHariIni;

    let config = {};
    if (typeof db !== 'undefined' && isFirebaseReady) {
        try {
            let doc = await db.collection('pengaturan').doc('jam_kerja').get();
            if (doc.exists) config = doc.data();
        } catch (e) {}
    }
    let mMasuk = config.jam_masuk || "08:00";
    let mIstMulai = config.ist_mulai || "12:00";
    let mIstSelesai = config.ist_selesai || "13:00";
    let mPulang = config.jam_pulang || "17:00";

    const toMins = (t) => { let [h, m] = t.split(':'); return parseInt(h) * 60 + parseInt(m); };
    let stdHrs = (toMins(mPulang) - toMins(mMasuk) - (toMins(mIstSelesai) - toMins(mIstMulai))) / 60;
    document.getElementById('upah-jam-standar').value = stdHrs > 0 ? stdHrs : 8;

    let listPegawai = (typeof daftarUser !== 'undefined' ? daftarUser : []).filter(u => u.role === 'pegawai');
    if (filterCabang !== "Semua") listPegawai = listPegawai.filter(u => u.cabang === filterCabang);
    listPegawai.sort((a, b) => a.username.localeCompare(b.username));

    let container = document.getElementById('upah-list-pegawai');
    if (listPegawai.length === 0) {
        container.innerHTML = `<div style="text-align:center; padding:20px; font-size:12px; color:var(--text-muted); font-weight:700; border: 1px dashed var(--border); border-radius: 8px;">Tidak ada data pegawai.</div>`;
        return;
    }

    let htmlPegawai = '';
    listPegawai.forEach((p, idx) => {
        let recs = dataAbsensi.filter(a => a.user === p.username && a.tgl === targetDate);
        let manualRec = recs.find(r => r.is_manual);

        let wMasuk = null, wKembali = null, wPulang = null;
        let totalJam = 0;

        if (manualRec) {
            if (manualRec.status_manual === 'Hadir' || manualRec.status_manual === 'Terlambat') {
                wMasuk = manualRec.jam_masuk || mMasuk;
                wPulang = manualRec.jam_pulang || mPulang;
                let istDur = (toMins(mIstSelesai) - toMins(mIstMulai)) / 60;
                totalJam = Math.max(0, Math.round(((toMins(wPulang) - toMins(wMasuk)) / 60) - istDur));
                if (totalJam > stdHrs) totalJam = stdHrs;
            }
        } else {
            let userScans = recs.map(a => a.jam_masuk).filter(Boolean).sort();
            userScans.forEach(jam => {
                let m = toMins(jam);
                if (m < toMins(mIstMulai)) { if (!wMasuk) wMasuk = jam; }
                else if (m >= toMins(mIstMulai) && m < toMins(mPulang) - 60) { if (!wKembali) wKembali = jam; }
                else { wPulang = jam; }
            });

            let jamPagi = 0, jamSiang = 0;
            if (wMasuk) jamPagi = Math.max(0, (toMins(mIstMulai) - toMins(wMasuk)) / 60);
            if (wKembali && wPulang) jamSiang = Math.max(0, (toMins(wPulang) - toMins(wKembali)) / 60);

            totalJam = Math.round(jamPagi + jamSiang);
            if (totalJam > stdHrs) totalJam = stdHrs;
        }

        htmlPegawai += `
            <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <div style="font-weight: 800; font-size: 13px; color: var(--primary);"><i class="fas fa-user" style="color: #94a3b8; margin-right: 6px;"></i>${escapeHTML(p.username)}</div>
                    <div style="display: flex; gap: 8px; font-size: 9px; font-weight: 700; color: var(--text-muted); margin-top: 6px;">
                        <span><i class="fas fa-sign-in-alt" style="color: ${wMasuk ? '#10b981' : '#ef4444'};"></i> ${wMasuk || '-'}</span>
                        <span><i class="fas fa-utensils" style="color: ${wKembali ? '#10b981' : '#f59e0b'};"></i> ${wKembali || '-'}</span>
                        <span><i class="fas fa-sign-out-alt" style="color: ${wPulang ? '#10b981' : '#ef4444'};"></i> ${wPulang || '-'}</span>
                    </div>
                </div>
                <div style="display: flex; align-items: center; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; height: 34px; width: 80px;">
                    <input type="number" id="upah-jam-pegawai-${idx}" class="no-spinner" value="${totalJam}" data-nama="${escapeHTML(p.username)}" data-cabang="${escapeHTML(p.cabang)}" style="width: 100%; border: none; text-align: center; font-weight: 800; font-size: 14px; color: var(--primary); outline: none;" onfocus="this.select()">
                    <span style="background: #f8fafc; padding: 0 6px; height: 100%; display: flex; align-items: center; font-size: 9px; font-weight: 800; color: #64748b; border-left: 1px solid #cbd5e1;">JAM</span>
                </div>
            </div>`;
    });
    container.innerHTML = htmlPegawai;
};

window.hitungUpahBagiHasil = function() {
    let totalLoyang = parseFloat(document.getElementById('upah-total-loyang').value) || 0;
    let jamStandar = parseFloat(document.getElementById('upah-jam-standar').value) || 8;
    let uangPerLoyang = parseFloat(document.getElementById('upah-nilai-loyang').value) || 1000;

    if (totalLoyang <= 0) return typeof showToast === 'function' ? showToast("Total loyang produksi 0!", "error") : alert("Loyang 0!");

    let listPegawaiDivs = document.querySelectorAll('input[id^="upah-jam-pegawai-"]');
    if (listPegawaiDivs.length === 0) return;

    let dataKerja = [];
    let totalJamAktual = 0;
    let jumlahPegawaiFull = 0;

    listPegawaiDivs.forEach(inputJam => {
        let jamAktual = parseFloat(inputJam.value) || 0;
        let pNama = inputJam.getAttribute('data-nama');
        let pCabang = inputJam.getAttribute('data-cabang');

        totalJamAktual += jamAktual;
        if (jamAktual >= jamStandar) jumlahPegawaiFull++;

        dataKerja.push({ nama: pNama, cabang: pCabang, jamAktual: jamAktual, upahDasar: 0, bonus: 0, total: 0 });
    });

    let totalJamIdeal = jamStandar * listPegawaiDivs.length;
    let totalUangHarian = totalLoyang * uangPerLoyang;
    let upahPerJam = totalUangHarian / totalJamIdeal;

    let sisaJam = totalJamIdeal - totalJamAktual;
    let bonusPerOrang = (sisaJam > 0 && jumlahPegawaiFull > 0) ? (sisaJam * upahPerJam) / jumlahPegawaiFull : 0;

    dataKerja.forEach(dk => {
        dk.upahDasar = dk.jamAktual * upahPerJam;
        if (dk.jamAktual >= jamStandar) dk.bonus = bonusPerOrang;
        dk.total = dk.upahDasar + dk.bonus;
    });
    let hasilHtml = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed #cbd5e1; padding-bottom: 12px; margin-bottom: 12px;">
            <div>
                <div style="font-size: 10px; font-weight: 800; color: var(--text-muted); text-transform: uppercase;">Total Upah Harian</div>
                <div style="font-size: 18px; font-weight: 900; color: var(--primary);">${typeof rp === 'function' ? rp(totalUangHarian) : "Rp " + Math.round(totalUangHarian)}</div>
            </div>
            <div style="text-align: right;">
                <div style="font-size: 10px; font-weight: 800; color: var(--text-muted); text-transform: uppercase;">Upah / Jam</div>
                <div style="font-size: 14px; font-weight: 900; color: var(--primary);">${typeof rp === 'function' ? rp(upahPerJam) : "Rp " + Math.round(upahPerJam)}</div>
            </div>
        </div>
        
        <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; margin-bottom: 8px;">Rincian Pembagian</div>
        <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 18px;">
    `;

    dataKerja.forEach(dk => {
        let textBonus = dk.bonus > 0 ? `<span style="color:#d97706; font-size:9px; font-weight: 700; background: #fef3c7; padding: 2px 4px; border-radius: 4px;">+Subsidi ${Math.round(dk.bonus).toLocaleString('id-ID')}</span>` : '';
        hasilHtml += `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <div>
                    <div style="font-size: 13px; font-weight: 800; color: var(--primary);">${escapeHTML(dk.nama)}</div>
                    <div style="display: flex; align-items: center; gap: 6px; margin-top: 2px;">
                        <span style="font-size: 10px; font-weight: 700; color: var(--text-muted);">${dk.jamAktual} Jam</span>
                        ${textBonus}
                    </div>
                </div>
                <div style="font-size: 14px; font-weight: 900; color: var(--primary);">${typeof rp === 'function' ? rp(dk.total) : "Rp " + Math.round(dk.total)}</div>
            </div>
        `;
    });

    window.tempDataUpahFin = { total: totalUangHarian, cabang: document.getElementById('upah-filter-cabang').value, tgl: document.getElementById('upah-tanggal').value };

    hasilHtml += `
        </div>
        <button class="btn" style="width: 100%; height: 46px; border-radius: 10px; font-weight: 800; font-size: 13px; background: var(--primary); color: #fff; box-shadow: none; border: none;" onclick="simpanUpahKeKeuangan()">
            <i class="fas fa-save" style="margin-right: 6px;"></i> Simpan & Potong Kas
        </button>
    `;

    let hasilDiv = document.getElementById('upah-hasil-kalkulasi');
    hasilDiv.innerHTML = hasilHtml;
    hasilDiv.style.display = 'block';

    if (typeof showToast === 'function') showToast("Kalkulasi Selesai!", "success");
    scrollKeFormBaru('upah-hasil-kalkulasi');
};

window.simpanUpahKeKeuangan = function() {
    if (!window.tempDataUpahFin || isProcessingApp) return;

    let { total, cabang, tgl } = window.tempDataUpahFin;
    let userName = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "System";
    let ketCabang = cabang === "Semua" ? "Seluruh Cabang" : `Cabang ${cabang}`;

    let isDuplicate = bukuKeuangan.some(bk => bk.kategori === "Beban Upah Gaji" && bk.tanggal === tgl && bk.keterangan.includes(ketCabang));
    if (isDuplicate) {
        if (!confirm(`Peringatan: Anda sudah pernah membagikan upah untuk ${ketCabang} pada tanggal ${tgl}. Lanjutkan pencatatan ganda?`)) return;
    }
    isProcessingApp = true;
    showLoading("Mengunci Transaksi & Memotong Kas...");

    let entryBeban = {
        id: "fin_upah_" + Date.now(),
        tanggal: tgl,
        cabang: cabang === "Semua" ? "Pusat Tasikmalaya" : cabang,
        jenis_transaksi: "Pengeluaran",
        kategori: "Beban Upah Gaji",
        akun: "Kas",
        akun_tujuan: "",
        nominal: total,
        keterangan: "Pembagian Upah Harian Karyawan - " + ketCabang,
        user_input: userName,
        timestamp: Date.now()
    };

    if (typeof bukuKeuangan !== 'undefined') {
        bukuKeuangan.push(entryBeban);
        if (typeof saveData === 'function') saveData();

        try {
            if (typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
                db.collection('buku_keuangan').doc(entryBeban.id).set(entryBeban);
            }
        } catch (e) { console.warn("Firebase upah error: ", e); }
    }

    if (typeof logActivity === 'function') logActivity("INTEGRATION", "Pencatatan beban upah harian otomatis ke Buku Kas");
    if (typeof showToast === 'function') showToast(`Kas Tunai berhasil dipotong sebesar ${typeof rp === 'function' ? rp(total) : total} untuk Upah!`, "success");

    window.tempDataUpahFin = null;

    setTimeout(() => {
        isProcessingApp = false;
        hideLoading();
        goHome();
    }, 1500);
};