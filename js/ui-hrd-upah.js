let dataAbsensi = [];
let _tabAbsensiOwner = 'harian';
let _cacheJamKerja = null;

function _toMins(t) {
    if (!t || !t.includes(':')) return 0;
    const [h, m] = t.split(':');
    return (parseInt(h) || 0) * 60 + (parseInt(m) || 0);
}

async function _getJamKerjaConfig(forceRefresh = false) {
    if (_cacheJamKerja && !forceRefresh) return _cacheJamKerja;
    let config = {};
    if (typeof db !== 'undefined' && typeof isFirebaseReady !== 'undefined' && isFirebaseReady) {
        try {
            const doc = await db.collection('pengaturan').doc('jam_kerja').get();
            if (doc.exists) config = doc.data();
        } catch (e) {
            console.warn("Gagal menarik config jam kerja:", e);
        }
    }
    _cacheJamKerja = config;
    return config;
}

function _buildAbsensiMap() {
    const map = new Map();
    for (let i = 0; i < dataAbsensi.length; i++) {
        const a = dataAbsensi[i];
        const key = `${a.user}|${a.tgl}`;
        let list = map.get(key);
        if (!list) {
            list = [];
            map.set(key, list);
        }
        list.push(a);
    }
    return map;
}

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

    // 1. Ambil Konfigurasi Jam Kerja (dari cache memori jika sudah ada)
    const config = await _getJamKerjaConfig(false);

    const jMasuk = config.jam_masuk || "08:00";
    const toleransi = parseInt(config.toleransi) || 15;
    const jIsMulai = config.ist_mulai || "12:00";
    const jIsSelesai = config.ist_selesai || "13:00";
    const jPulang = config.jam_pulang || "17:00";
    const statusHariIni = config.status_hari || "aktif";

    const mMasuk = _toMins(jMasuk);
    const mIsMulai = _toMins(jIsMulai);
    const mIsSelesai = _toMins(jIsSelesai);
    const mPulang = _toMins(jPulang);

    const userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
    const userCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
    const username = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "";

    const hariIniStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const bulanIniStr = hariIniStr.slice(0, 7);
    const nowMinsToday = _toMins(new Date().toLocaleTimeString('id-ID', { hour12: false }).slice(0, 5));

    const absensiMap = _buildAbsensiMap();

    // 2. Kalkulator Status Kehadiran (Scan Mesin + Input Manual Owner)
    function hitungStatusHarian(namaUser, tglDiperiksa) {
        const records = absensiMap.get(`${namaUser}|${tglDiperiksa}`) || [];
        let manualRec = null;
        for (let i = 0; i < records.length; i++) {
            if (records[i].is_manual) { manualRec = records[i]; break; }
        }

        if (manualRec) {
            const st = manualRec.status_manual || 'Hadir';
            const wMasuk = manualRec.jam_masuk || '';
            const wPulang = manualRec.jam_pulang || '';
            let durasiStr = '-';
            if (wMasuk && wPulang && _toMins(wPulang) > _toMins(wMasuk)) {
                const diff = _toMins(wPulang) - _toMins(wMasuk);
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
                const mTelat = (wMasuk && _toMins(wMasuk) > mMasuk) ? (_toMins(wMasuk) - mMasuk) : 0;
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

        // Scan mesin sidik jari (3-Gate)
        const userScans = records.map(a => a.jam_masuk).filter(Boolean).sort();
        let waktuMasuk = null, waktuKembali = null, waktuPulang = null;

        for (let i = 0; i < userScans.length; i++) {
            const jam = userScans[i];
            const m = _toMins(jam);
            if (m >= mMasuk - 60 && m < mIsMulai) { if (!waktuMasuk) waktuMasuk = jam; }
            else if (m >= mIsMulai && m < mPulang - 60) { if (!waktuKembali) waktuKembali = jam; }
            else if (m >= mPulang - 60) { waktuPulang = jam; }
        }

        const nowMins = (tglDiperiksa < hariIniStr) ? 1440 : nowMinsToday;

        let durasiStr = '-';
        if (waktuMasuk && waktuPulang && _toMins(waktuPulang) > _toMins(waktuMasuk)) {
            const breakMins = (waktuKembali && _toMins(waktuKembali) > mIsMulai) ? (_toMins(waktuKembali) - mIsMulai) : 0;
            const diff = Math.max(0, _toMins(waktuPulang) - _toMins(waktuMasuk) - breakMins);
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

        const mWaktuMasuk = _toMins(waktuMasuk);
        const menitTelat = Math.max(0, mWaktuMasuk - mMasuk);
        const isTelatPagi = mWaktuMasuk > (mMasuk + toleransi);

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
            const mWaktuKembali = _toMins(waktuKembali);
            if (mWaktuKembali > (mIsSelesai + toleransi)) {
                return {
                    kategori: 'telat', badgeClass: 'telat', badgeText: 'KEMBALI TELAT',
                    wMasuk: waktuMasuk, wKembali: waktuKembali, wPulang: '-', durasi: durasiStr, menitTelat: menitTelat + (mWaktuKembali - mIsSelesai), catatan: ''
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
            if (_toMins(waktuPulang) < mPulang) {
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

        const todayInfo = hitungStatusHarian(username, hariIniStr);
        const elTglToday = document.getElementById('abs-pegawai-tgl-hari-ini');
        const elBadgeToday = document.getElementById('abs-pegawai-status-badge');
        const elMasukToday = document.getElementById('abs-pegawai-jam-masuk');
        const elPulangToday = document.getElementById('abs-pegawai-jam-pulang');

        if (elTglToday) {
            elTglToday.innerText = new Date(hariIniStr + "T00:00:00").toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        }
        if (elBadgeToday) {
            elBadgeToday.className = `abs-badge ${todayInfo.badgeClass}`;
            elBadgeToday.innerText = todayInfo.badgeText;
        }
        if (elMasukToday) elMasukToday.innerText = todayInfo.wMasuk !== '-' ? todayInfo.wMasuk : '--:--';
        if (elPulangToday) elPulangToday.innerText = todayInfo.wPulang !== '-' ? todayInfo.wPulang : '--:--';

        const filterBlnEl = document.getElementById('abs-pegawai-filter-bulan');
        if (filterBlnEl && !filterBlnEl.value) filterBlnEl.value = bulanIniStr;
        const targetBulan = (filterBlnEl && filterBlnEl.value) ? filterBlnEl.value : bulanIniStr;

        const [thnStr, blnStr] = targetBulan.split('-');
        const thn = parseInt(thnStr);
        const bln = parseInt(blnStr);
        const jmlHari = new Date(thn, bln, 0).getDate();

        let sumHadir = 0, sumTelat = 0, sumIzin = 0;
        const listCards = [];

        for (let d = jmlHari; d >= 1; d--) {
            const tglStr = `${thn}-${String(bln).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            if (tglStr > hariIniStr) continue;

            const info = hitungStatusHarian(username, tglStr);
            if (info.kategori === 'hadir') sumHadir++;
            else if (info.kategori === 'telat') sumTelat++;
            else if (info.kategori === 'izin') sumIzin++;

            const labelTgl = new Date(tglStr + "T00:00:00").toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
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
    const filterCabang = selCabang ? selCabang.value : 'semua';

    const inputTglOwner = document.getElementById('abs-owner-tgl');
    const inputBlnOwner = document.getElementById('abs-owner-bulan');
    if (inputTglOwner && !inputTglOwner.value) inputTglOwner.value = hariIniStr;
    if (inputBlnOwner && !inputBlnOwner.value) inputBlnOwner.value = bulanIniStr;

    const targetDate = (inputTglOwner && inputTglOwner.value) ? inputTglOwner.value : hariIniStr;
    const targetBulan = (inputBlnOwner && inputBlnOwner.value) ? inputBlnOwner.value : bulanIniStr;
    const keywordCari = (document.getElementById('abs-owner-cari')?.value || '').trim().toLowerCase();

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
                const info = hitungStatusHarian(pegawai.username, targetDate);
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
        const [thnStr, blnStr] = targetBulan.split('-');
        const thn = parseInt(thnStr);
        const bln = parseInt(blnStr);
        const jmlHari = new Date(thn, bln, 0).getDate();

        if (listPegawai.length === 0) {
            containerOwner.innerHTML = `<div class="stok-empty-msg">Tidak ada pegawai yang sesuai filter.</div>`;
        } else {
            containerOwner.innerHTML = listPegawai.map(pegawai => {
                let pHadir = 0, pTelat = 0, pIzin = 0, pAlpa = 0, totalMenitTelat = 0;

                for (let d = 1; d <= jmlHari; d++) {
                    const tglStr = `${thn}-${String(bln).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                    if (tglStr > hariIniStr) continue;

                    const info = hitungStatusHarian(pegawai.username, tglStr);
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

                const telatInfo = totalMenitTelat > 0 ? ` (${totalMenitTelat} mnt)` : '';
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

    const listPegawai = (typeof daftarUser !== 'undefined' ? daftarUser : [])
        .filter(u => u.role === 'pegawai')
        .sort((a, b) => a.username.localeCompare(b.username));

    if (selPegawai) {
        selPegawai.innerHTML = listPegawai.map(p =>
            `<option value="${escapeHTML(p.username)}">${escapeHTML(p.username)} (${escapeHTML(p.cabang)})</option>`
        ).join('');
        if (presetUser) selPegawai.value = presetUser;
    }

    const defaultTgl = presetTgl || document.getElementById('abs-owner-tgl')?.value ||
        (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10));
    if (inputTgl) inputTgl.value = defaultTgl;

    const targetUser = selPegawai ? selPegawai.value : presetUser;
    const existing = dataAbsensi.find(a => a.user === targetUser && a.tgl === defaultTgl && a.is_manual);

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

    const pegawaiObj = (typeof daftarUser !== 'undefined' ? daftarUser : []).find(u => u.username === user);
    const docId = `manual_${user}_${tgl}`;

    const payload = {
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
    const ready = typeof initPdfModules === 'function' ? await initPdfModules() : true;
    if (!ready) return;

    const hariIniStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const targetCabang = document.getElementById('abs-owner-cabang')?.value || 'semua';
    const targetDate = document.getElementById('abs-owner-tgl')?.value || hariIniStr;
    const targetBulan = document.getElementById('abs-owner-bulan')?.value || hariIniStr.slice(0, 7);

    if (typeof showLoading === 'function') showLoading('Menyiapkan Laporan PDF...');

    setTimeout(() => {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        const absensiMap = _buildAbsensiMap();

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

            const rows = listPegawai.map((p, idx) => {
                const recs = absensiMap.get(`${p.username}|${targetDate}`) || [];
                const manual = recs.find(r => r.is_manual);
                if (manual) {
                    return [idx + 1, p.username, p.cabang, manual.jam_masuk || '-', manual.jam_pulang || '-', manual.status_manual, manual.catatan || '-'];
                }
                const scans = recs.map(r => r.jam_masuk).filter(Boolean).sort();
                const masuk = scans[0] || '-';
                const pulang = scans.length > 1 ? scans[scans.length - 1] : '-';
                const status = masuk === '-' ? 'Belum / Alpa' : (masuk > '08:15' ? 'Terlambat' : 'Hadir');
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
            const [thnStr, blnStr] = targetBulan.split('-');
            const thn = parseInt(thnStr);
            const bln = parseInt(blnStr);
            const jmlHariBulan = new Date(thn, bln, 0).getDate();
            const namaBulan = new Date(thn, bln - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

            doc.text("Rekap Absensi Bulanan - Bolu Sakinah", 14, 20);
            doc.setFontSize(10.5);
            doc.setTextColor(75, 75, 75);
            doc.text(`Periode: ${namaBulan} | Cabang: ${targetCabang === 'semua' ? 'Semua Cabang' : targetCabang}`, 14, 27);

            const rows = listPegawai.map((p, idx) => {
                let hadir = 0, telat = 0, izin = 0, alpa = 0;
                for (let i = 1; i <= jmlHariBulan; i++) {
                    const tglStr = `${thn}-${String(bln).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
                    if (tglStr > hariIniStr) continue;

                    const recs = absensiMap.get(`${p.username}|${tglStr}`) || [];
                    const manual = recs.find(r => r.is_manual);
                    if (manual) {
                        if (manual.status_manual === 'Izin' || manual.status_manual === 'Sakit') izin++;
                        else if (manual.status_manual === 'Alfa') alpa++;
                        else if (manual.status_manual === 'Terlambat') telat++;
                        else hadir++;
                    } else if (recs.length > 0) {
                        const scans = recs.map(r => r.jam_masuk).filter(Boolean).sort();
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
                const pageAbsensi = document.getElementById('page-absensi');
                if (pageAbsensi && pageAbsensi.classList.contains('active') && typeof renderAbsensi === 'function') {
                    renderAbsensi();
                }
            }
        });
    }
}, 2500);

// ========================================================
// PENGATURAN JAM KERJA & STATUS HARI LIBUR
// ========================================================
function toggleStatusHari(statusPaksa = null) {
    const inputStatus = document.getElementById('absen-status-hari');
    const btnToggle = document.getElementById('btn-toggle-status');
    const statusSekarang = inputStatus.value;
    const statusBaru = statusPaksa ? statusPaksa : (statusSekarang === 'aktif' ? 'libur' : 'aktif');
    inputStatus.value = statusBaru;

    const formInputs = [
        'absen-jam-masuk', 'absen-toleransi',
        'absen-jam-is-mulai', 'absen-jam-is-selesai', 'absen-jam-pulang'
    ];

    const isLibur = statusBaru === 'libur';
    btnToggle.style.background = isLibur ? '#ef4444' : '#16a34a';
    btnToggle.innerHTML = isLibur ? 'LIBUR ' : 'AKTIF ';
    formInputs.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.disabled = isLibur;
            el.style.opacity = isLibur ? '0.4' : '1';
            el.style.cursor = isLibur ? 'not-allowed' : 'text';
        }
    });
}

function bukaModalPengaturanAbsen() {
    if (!isFirebaseReady) return showToast("Fitur ini membutuhkan koneksi Cloud!", "error");

    showLoading("Mengambil konfigurasi absen...");

    _getJamKerjaConfig(true).then((data) => {
        hideLoading();
        const statusAwal = data.status_hari || "aktif";
        document.getElementById('absen-jam-masuk').value = data.jam_masuk || "08:00";
        document.getElementById('absen-toleransi').value = data.toleransi || "15";
        document.getElementById('absen-jam-is-mulai').value = data.ist_mulai || "12:00";
        document.getElementById('absen-jam-is-selesai').value = data.ist_selesai || "13:00";
        document.getElementById('absen-jam-pulang').value = data.jam_pulang || "17:00";
        const elLat = document.getElementById('absen-gps-lat');
        const elLng = document.getElementById('absen-gps-lng');
        const elRad = document.getElementById('absen-gps-radius');
        if (elLat) elLat.value = data.gps_lat || "";
        if (elLng) elLng.value = data.gps_lng || "";
        if (elRad) elRad.value = data.gps_radius || 50;
        toggleStatusHari(statusAwal);

        const modal = document.getElementById('modal-pengaturan-absen');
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

    const statusHari = document.getElementById('absen-status-hari').value;
    const jMasuk = document.getElementById('absen-jam-masuk').value;
    const toleransi = parseFloat(document.getElementById('absen-toleransi').value) || 0;
    const jIsMulai = document.getElementById('absen-jam-is-mulai').value;
    const jIsSelesai = document.getElementById('absen-jam-is-selesai').value;
    const jPulang = document.getElementById('absen-jam-pulang').value;
    const gpsLat = (document.getElementById('absen-gps-lat')?.value || '').trim();
    const gpsLng = (document.getElementById('absen-gps-lng')?.value || '').trim();
    const gpsRadius = parseInt(document.getElementById('absen-gps-radius')?.value) || 50;
    if (statusHari === 'aktif' && (!jMasuk || !jIsMulai || !jIsSelesai || !jPulang)) {
        return showToast("Lengkapi semua format jam!", "error");
    }

    const payload = {
        status_hari: statusHari,
        jam_masuk: jMasuk,
        toleransi: toleransi,
        ist_mulai: jIsMulai,
        ist_selesai: jIsSelesai,
        jam_pulang: jPulang,
        last_updated: Date.now(),
        gps_lat: gpsLat ? parseFloat(gpsLat) : null,
        gps_lng: gpsLng ? parseFloat(gpsLng) : null,
        gps_radius: gpsRadius,
        updated_by: (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "Admin"
    };

    showLoading("Menyimpan konfigurasi...");

    db.collection('pengaturan').doc('jam_kerja').set(payload, { merge: true }).then(() => {
        _cacheJamKerja = payload;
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
        const iconRefresh = document.getElementById('icon-refresh-upah');
        if (iconRefresh) {
            iconRefresh.classList.add('fa-spin');
            setTimeout(() => iconRefresh.classList.remove('fa-spin'), 800);
        }
    }

    const tglEl = document.getElementById('upah-tanggal');
    if (!tglEl.value) {
        tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    }
    const targetDate = tglEl.value;

    const selectCabang = document.getElementById('upah-filter-cabang');
    if (selectCabang.options.length === 0 && typeof daftarCabang !== 'undefined') {
        selectCabang.innerHTML = `<option value="Semua">-- Semua Cabang --</option>` +
            daftarCabang.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
    }
    const filterCabang = selectCabang.value;

    document.getElementById('upah-hasil-kalkulasi').style.display = 'none';

    let totalAdonanHariIni = 0;
    if (typeof checklistHistory !== 'undefined') {
        for (let i = 0; i < checklistHistory.length; i++) {
            const chk = checklistHistory[i];
            if (chk.tgl === targetDate && (filterCabang === "Semua" || chk.cabang === filterCabang)) {
                totalAdonanHariIni += parseFloat(chk.qty) || 0;
            }
        }
    }
    document.getElementById('upah-total-loyang').value = totalAdonanHariIni;

    const config = await _getJamKerjaConfig(isManualRefresh);
    const mMasuk = config.jam_masuk || "08:00";
    const mIstMulai = config.ist_mulai || "12:00";
    const mIstSelesai = config.ist_selesai || "13:00";
    const mPulang = config.jam_pulang || "17:00";

    const minsIstMulai = _toMins(mIstMulai);
    const minsIstSelesai = _toMins(mIstSelesai);
    const minsPulang = _toMins(mPulang);
    const stdHrs = (minsPulang - _toMins(mMasuk) - (minsIstSelesai - minsIstMulai)) / 60;
    document.getElementById('upah-jam-standar').value = stdHrs > 0 ? stdHrs : 8;

    let listPegawai = (typeof daftarUser !== 'undefined' ? daftarUser : []).filter(u => u.role === 'pegawai');
    if (filterCabang !== "Semua") listPegawai = listPegawai.filter(u => u.cabang === filterCabang);
    listPegawai.sort((a, b) => a.username.localeCompare(b.username));

    const container = document.getElementById('upah-list-pegawai');
    if (listPegawai.length === 0) {
        container.innerHTML = `<div style="text-align:center; padding:20px; font-size:12px; color:var(--text-muted); font-weight:700; border: 1px dashed var(--border); border-radius: 8px;">Tidak ada data pegawai.</div>`;
        return;
    }

    const absensiMap = _buildAbsensiMap();
    const istDur = (minsIstSelesai - minsIstMulai) / 60;

    container.innerHTML = listPegawai.map((p, idx) => {
        const recs = absensiMap.get(`${p.username}|${targetDate}`) || [];
        const manualRec = recs.find(r => r.is_manual);

        let wMasuk = null, wKembali = null, wPulang = null;
        let totalJam = 0;

        if (manualRec) {
            if (manualRec.status_manual === 'Hadir' || manualRec.status_manual === 'Terlambat') {
                wMasuk = manualRec.jam_masuk || mMasuk;
                wPulang = manualRec.jam_pulang || mPulang;
                totalJam = Math.max(0, Math.round(((_toMins(wPulang) - _toMins(wMasuk)) / 60) - istDur));
                if (totalJam > stdHrs) totalJam = stdHrs;
            }
        } else {
            const userScans = recs.map(a => a.jam_masuk).filter(Boolean).sort();
            for (let i = 0; i < userScans.length; i++) {
                const jam = userScans[i];
                const m = _toMins(jam);
                if (m < minsIstMulai) { if (!wMasuk) wMasuk = jam; }
                else if (m >= minsIstMulai && m < minsPulang - 60) { if (!wKembali) wKembali = jam; }
                else { wPulang = jam; }
            }

            let jamPagi = 0, jamSiang = 0;
            if (wMasuk) jamPagi = Math.max(0, (minsIstMulai - _toMins(wMasuk)) / 60);
            if (wKembali && wPulang) jamSiang = Math.max(0, (_toMins(wPulang) - _toMins(wKembali)) / 60);

            totalJam = Math.round(jamPagi + jamSiang);
            if (totalJam > stdHrs) totalJam = stdHrs;
        }

        return `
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
    }).join('');
};

window.hitungUpahBagiHasil = function() {
    const totalLoyang = parseFloat(document.getElementById('upah-total-loyang').value) || 0;
    const jamStandar = parseFloat(document.getElementById('upah-jam-standar').value) || 8;
    const uangPerLoyang = parseFloat(document.getElementById('upah-nilai-loyang').value) || 1000;

    if (totalLoyang <= 0) return typeof showToast === 'function' ? showToast("Total loyang produksi 0!", "error") : alert("Loyang 0!");

    const listPegawaiDivs = document.querySelectorAll('input[id^="upah-jam-pegawai-"]');
    if (listPegawaiDivs.length === 0) return;

    const dataKerja = [];
    let totalJamAktual = 0;
    let jumlahPegawaiFull = 0;

    listPegawaiDivs.forEach(inputJam => {
        const jamAktual = parseFloat(inputJam.value) || 0;
        const pNama = inputJam.getAttribute('data-nama');
        const pCabang = inputJam.getAttribute('data-cabang');

        totalJamAktual += jamAktual;
        if (jamAktual >= jamStandar) jumlahPegawaiFull++;

        dataKerja.push({ nama: pNama, cabang: pCabang, jamAktual: jamAktual, upahDasar: 0, bonus: 0, total: 0 });
    });

    const totalJamIdeal = jamStandar * listPegawaiDivs.length;
    const totalUangHarian = totalLoyang * uangPerLoyang;
    const upahPerJam = totalUangHarian / totalJamIdeal;

    const sisaJam = totalJamIdeal - totalJamAktual;
    const bonusPerOrang = (sisaJam > 0 && jumlahPegawaiFull > 0) ? (sisaJam * upahPerJam) / jumlahPegawaiFull : 0;

    const fmt = (v) => typeof rp === 'function' ? rp(v) : ("Rp " + Math.round(v));

    const rincianHtml = dataKerja.map(dk => {
        dk.upahDasar = dk.jamAktual * upahPerJam;
        if (dk.jamAktual >= jamStandar) dk.bonus = bonusPerOrang;
        dk.total = dk.upahDasar + dk.bonus;

        const textBonus = dk.bonus > 0 ? `<span style="color:#d97706; font-size:9px; font-weight: 700; background: #fef3c7; padding: 2px 4px; border-radius: 4px;">+Subsidi ${Math.round(dk.bonus).toLocaleString('id-ID')}</span>` : '';
        return `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <div>
                    <div style="font-size: 13px; font-weight: 800; color: var(--primary);">${escapeHTML(dk.nama)}</div>
                    <div style="display: flex; align-items: center; gap: 6px; margin-top: 2px;">
                        <span style="font-size: 10px; font-weight: 700; color: var(--text-muted);">${dk.jamAktual} Jam</span>
                        ${textBonus}
                    </div>
                </div>
                <div style="font-size: 14px; font-weight: 900; color: var(--primary);">${fmt(dk.total)}</div>
            </div>
        `;
    }).join('');

    window.tempDataUpahFin = {
        total: totalUangHarian,
        cabang: document.getElementById('upah-filter-cabang').value,
        tgl: document.getElementById('upah-tanggal').value
    };

    const hasilDiv = document.getElementById('upah-hasil-kalkulasi');
    hasilDiv.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed #cbd5e1; padding-bottom: 12px; margin-bottom: 12px;">
            <div>
                <div style="font-size: 10px; font-weight: 800; color: var(--text-muted); text-transform: uppercase;">Total Upah Harian</div>
                <div style="font-size: 18px; font-weight: 900; color: var(--primary);">${fmt(totalUangHarian)}</div>
            </div>
            <div style="text-align: right;">
                <div style="font-size: 10px; font-weight: 800; color: var(--text-muted); text-transform: uppercase;">Upah / Jam</div>
                <div style="font-size: 14px; font-weight: 900; color: var(--primary);">${fmt(upahPerJam)}</div>
            </div>
        </div>
        
        <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; margin-bottom: 8px;">Rincian Pembagian</div>
        <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 18px;">
            ${rincianHtml}
        </div>
        <button class="btn" style="width: 100%; height: 46px; border-radius: 10px; font-weight: 800; font-size: 13px; background: var(--primary); color: #fff; box-shadow: none; border: none;" onclick="simpanUpahKeKeuangan()">
            <i class="fas fa-save" style="margin-right: 6px;"></i> Simpan & Potong Kas
        </button>
    `;
    hasilDiv.style.display = 'block';

    if (typeof showToast === 'function') showToast("Kalkulasi Selesai!", "success");
    scrollKeFormBaru('upah-hasil-kalkulasi');
};

window.simpanUpahKeKeuangan = function() {
    if (!window.tempDataUpahFin || isProcessingApp) return;

    const { total, cabang, tgl } = window.tempDataUpahFin;
    const userName = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "System";
    const ketCabang = cabang === "Semua" ? "Seluruh Cabang" : `Cabang ${cabang}`;

    const isDuplicate = bukuKeuangan.some(bk => bk.kategori === "Beban Upah Gaji" && bk.tanggal === tgl && bk.keterangan.includes(ketCabang));
    if (isDuplicate) {
        if (!confirm(`Peringatan: Anda sudah pernah membagikan upah untuk ${ketCabang} pada tanggal ${tgl}. Lanjutkan pencatatan ganda?`)) return;
    }
    isProcessingApp = true;
    showLoading("Mengunci Transaksi & Memotong Kas...");

    const entryBeban = {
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
// ========================================================
// ABSENSI GPS + BIOMETRIK HP (PEGAWAI & OWNER)
// ========================================================
function _hitungJarakMeter(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (deg) => deg * (Math.PI / 180);
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function _ambilPosisiGpsHp() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            return reject(new Error("Browser HP ini tidak mendukung GPS."));
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => resolve({
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
                akurasi: Math.round(pos.coords.accuracy || 0)
            }),
            (err) => {
                if (err.code === 1) reject(new Error("Izin lokasi ditolak. Aktifkan izin lokasi di Chrome."));
                else if (err.code === 2) reject(new Error("Sinyal GPS tidak ditemukan. Aktifkan GPS HP Anda."));
                else reject(new Error("Waktu pencarian GPS habis. Coba di tempat yang lebih terbuka."));
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
    });
}

window.ambilLokasiTokoSekarang = async function() {
    if (typeof showLoading === 'function') showLoading("Mengambil titik koordinat GPS...");
    try {
        const pos = await _ambilPosisiGpsHp();
        const elLat = document.getElementById('absen-gps-lat');
        const elLng = document.getElementById('absen-gps-lng');
        if (elLat) elLat.value = pos.lat.toFixed(6);
        if (elLng) elLng.value = pos.lng.toFixed(6);
        if (typeof showToast === 'function') showToast(`Lokasi terkunci! (Akurasi ±${pos.akurasi}m)`, "success");
    } catch (e) {
        if (typeof showToast === 'function') showToast(e.message, "error");
    } finally {
        if (typeof hideLoading === 'function') hideLoading();
    }
};

let _isProcessingGpsAbsen = false;

window.prosesAbsenGpsHp = async function() {
    if (_isProcessingGpsAbsen) return;
    if (!sesiAktif) return;
    if (typeof db === 'undefined' || typeof isFirebaseReady === 'undefined' || !isFirebaseReady) {
        return showToast("Absen GPS membutuhkan koneksi internet!", "error");
    }

    const btn = document.getElementById('btn-absen-gps-hp');
    const infoEl = document.getElementById('abs-gps-info-text');
    _isProcessingGpsAbsen = true;
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengecek Lokasi GPS...';
    }

    try {
        // 1. Cek konfigurasi titik GPS toko dari Owner
        const config = await _getJamKerjaConfig(true);
        if (config.status_hari === 'libur') {
            throw new Error("Hari ini disetel LIBUR oleh Owner.");
        }
        if (!config.gps_lat || !config.gps_lng) {
            throw new Error("Titik lokasi GPS toko belum diatur oleh Owner di menu Atur Jam Kerja.");
        }

        // 2. Ambil koordinat GPS HP pegawai & hitung jarak
        const pos = await _ambilPosisiGpsHp();
        const jarak = _hitungJarakMeter(pos.lat, pos.lng, parseFloat(config.gps_lat), parseFloat(config.gps_lng));
        const maxRadius = parseInt(config.gps_radius) || 50;

        if (infoEl) {
            infoEl.innerText = `Jarak Anda: ${jarak}m dari toko (Maks: ${maxRadius}m)`;
        }

        if (jarak > maxRadius) {
            throw new Error(`Di luar area toko! Jarak Anda ${jarak}m (maksimal ${maxRadius}m).`);
        }

        // 3. Verifikasi Sidik Jari / FaceID HP (jika aktif di perangkat ini)
        const bioData = (typeof _getBioData === 'function') ? _getBioData() : null;
        const bioReady = (typeof _isBiometricSupported !== 'undefined' && _isBiometricSupported &&
            bioData && bioData.username === sesiAktif.username && typeof _verifikasiSensorHp === 'function');

        if (bioReady) {
            if (btn) btn.innerHTML = '<i class="fas fa-fingerprint"></i> Verifikasi Sidik Jari / FaceID...';
            const ok = await _verifikasiSensorHp(bioData);
            if (!ok) throw new Error("Verifikasi sidik jari gagal.");
        }

        // 4. Simpan data absensi ke Firestore (kompatibel dengan sistem 3-Gate & Upah)
        if (btn) btn.innerHTML = '<i class="fas fa-cloud-upload-alt"></i> Menyimpan Absensi...';

        const now = new Date();
        const tglStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : now.toISOString().slice(0, 10);
        const jamStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        const docId = `gps_${sesiAktif.username}_${tglStr}_${Date.now()}`;

        await db.collection('absensi').doc(docId).set({
            user: sesiAktif.username,
            cabang: sesiAktif.cabang || 'Pusat Tasikmalaya',
            tgl: tglStr,
            jam_masuk: jamStr,
            sumber: 'GPS_HP',
            jarak_meter: jarak,
            lat: pos.lat,
            lng: pos.lng,
            verified_bio: !!bioReady,
            timestamp: Date.now()
        });

        showToast(`Absensi berhasil dicatat pukul ${jamStr} (${jarak}m dari toko)!`, "success");
        if (infoEl) infoEl.innerText = `Tercatat pukul ${jamStr} • Jarak ${jarak}m dari toko`;
        if (typeof renderAbsensi === 'function') renderAbsensi();
    } catch (err) {
        if (err && err.name === 'NotAllowedError') {
            showToast("Verifikasi sidik jari dibatalkan.", "accent");
        } else {
            showToast(err.message || "Gagal melakukan absen GPS.", "error");
        }
    } finally {
        _isProcessingGpsAbsen = false;
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-map-marker-alt"></i> Absen Sekarang (GPS + Sidik Jari)';
        }
    }
};