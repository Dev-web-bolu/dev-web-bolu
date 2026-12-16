const WAKTU_KUNCI_LAYAR = 5 * 60 * 1000;   
const WAKTU_LOGOUT_TOTAL = 15 * 60 * 1000;

let lockTimer;
let logoutTimer;
let lastActivityTime = 0;
let isProcessingAuth = false;
async function hashPIN(pin) {
    const utf8 = new TextEncoder().encode(pin);
    const hashBuffer = await crypto.subtle.digest('SHA-256', utf8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function setupActivityListeners() {
    ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'].forEach(evt => {
        document.addEventListener(evt, resetActivityTimer, { passive: true });
    });
}
function resetActivityTimer() {
    if (!sesiAktif) return;
    
    let now = Date.now();
    if (now - lastActivityTime < 2000) return; 
    lastActivityTime = now;
    
    clearTimeout(lockTimer);
    clearTimeout(logoutTimer);
    
    lockTimer = setTimeout(kunciLayar, WAKTU_KUNCI_LAYAR);
    logoutTimer = setTimeout(() => {
        if(typeof showToast === 'function') showToast("Sesi habis karena tidak ada aktivitas. Sistem diamankan.", "error");
        logoutUser();
    }, WAKTU_LOGOUT_TOTAL);
}

function kunciLayar() {
    if (!sesiAktif) return;
    document.getElementById('lock-username').innerText = sesiAktif.username;
    document.getElementById('unlock-pin').value = '';
    const modalLock = document.getElementById('lock-screen-modal');
    modalLock.style.display = 'flex';
    requestAnimationFrame(() => modalLock.classList.add('show'));
}

window.addEventListener('offline', () => {
    if (sesiAktif) {
        kunciLayar();
        if(typeof showToast === 'function') showToast("Koneksi terputus! Layar dikunci demi keamanan.", "error");
    }
});

async function bukaKunciLayar() { 
    if (isProcessingAuth) return;
    isProcessingAuth = true;

    let pinInput = document.getElementById('unlock-pin').value;
    let userTerkini = daftarUser.find(u => u.id === sesiAktif.id);
    
    if (!userTerkini) {
        logoutUser();
        isProcessingAuth = false;
        if(typeof showToast === 'function') return showToast("Sesi tidak valid, sistem mengamankan data. Harap login ulang.", "error");
        return;
    }

    let hashedInput = await hashPIN(pinInput);
    if (hashedInput === userTerkini.pin || pinInput === userTerkini.pin) {
        tutupModal('lock-screen-modal');
        resetActivityTimer();
        if(typeof showToast === 'function') showToast("Kunci layar dibuka", "success");
    } else {
        if(typeof showToast === 'function') showToast("PIN Salah!", "error");
        document.getElementById('unlock-pin').value = '';
    }
    
    setTimeout(() => { isProcessingAuth = false; }, 500);
}

async function prosesLogin() { 
    if (isProcessingAuth) return;
    isProcessingAuth = true;

    let lockedTime = parseInt(localStorage.getItem('bs_lock_time')) || 0;
    if (Date.now() < lockedTime) {
        let sisaWaktu = Math.ceil((lockedTime - Date.now()) / 1000);
        isProcessingAuth = false;
        if(typeof showToast === 'function') return showToast(`Sistem terkunci dari spam. Coba lagi dalam ${sisaWaktu} detik`, "error");
        return;
    } else {
        localStorage.removeItem('bs_lock_time'); 
    }

    let rawU = document.getElementById('login-user').value.trim();
    let p = document.getElementById('login-pin').value.trim();
    let u = rawU.replace(/[^a-zA-Z0-9 _.-]/g, '');

    if (!u || !p) {
        isProcessingAuth = false;
        if(typeof showToast === 'function') return showToast("Username dan PIN harus diisi!", "error");
        return;
    }
    let searchUser = u.toLowerCase();
    let hashedInputPIN = await hashPIN(p);
    
    let userAktif = daftarUser.find(x => 
        x.username.toLowerCase() === searchUser && 
        (x.pin === hashedInputPIN || x.pin === p) 
    );
    
    if (userAktif) {
        localStorage.removeItem('bs_fail_count');
        let safeUser = JSON.parse(JSON.stringify(userAktif));
        delete safeUser.pin; 
        
        buatSesiAktif(safeUser);
    } else {
        let currentFail = parseInt(localStorage.getItem('bs_fail_count')) || 0;
        currentFail++;
        localStorage.setItem('bs_fail_count', currentFail);
        
        if (currentFail >= 5) {
            localStorage.setItem('bs_lock_time', Date.now() + 30000); 
            localStorage.removeItem('bs_fail_count'); 
            if(typeof showToast === 'function') showToast("Terlalu banyak Percobaan. Sistem terkunci 30 detik!", "error");
        } else {
            if(typeof showToast === 'function') showToast(`Username atau PIN salah! (Peringatan: ${currentFail}/5)`, "error");
        }
    }
    
    setTimeout(() => { isProcessingAuth = false; }, 800);
}

function buatSesiAktif(userObj) {
    sesiAktif = userObj;
    
    document.getElementById('auth-screen').style.display = 'none';
    document.getElementById('main-header').style.display = 'flex';
    
    const logPetugas = document.getElementById('log-petugas');
    const chkPetugas = document.getElementById('chk-petugas');
    if(logPetugas) logPetugas.value = userObj.username;
    if(chkPetugas) chkPetugas.value = userObj.username;
    
    document.getElementById('display-user-name').innerText = userObj.username;
    const ownerMenu = document.getElementById('owner-menu');
    const bottomNav = document.getElementById('bottom-nav-pegawai');

    if (userObj.role === "owner") {
        document.body.classList.remove('pegawai-mode');
        document.body.classList.add('owner-mode');
        if (ownerMenu) ownerMenu.style.display = 'flex';
        if (bottomNav) bottomNav.style.display = 'flex';
    } else {
        document.body.classList.add('pegawai-mode');
        if (ownerMenu) ownerMenu.style.display = 'none';
        if (bottomNav) bottomNav.style.display = 'flex';
    }
    
    let lastPage = localStorage.getItem('activePageBoluSakinah') || 'page-home';
    if(typeof bukaPage === 'function') bukaPage('page-home', document.querySelector('[onclick*="page-home"]'));
    renderHomeMenu();
    
    if(typeof updateAutoNoAdonan === 'function') updateAutoNoAdonan();
    
    resetActivityTimer();
    setTimeout(() => {
        if (typeof renderPesanan === 'function') renderPesanan();
        if (typeof renderPenjualan === 'function') renderPenjualan();
        if (typeof renderChecklistHistory === 'function') renderChecklistHistory();
    }, 300);
}


function cekSesiLogin() {
    localStorage.removeItem('bs_session_user');
    sessionStorage.removeItem('bs_session_user');
    if (!sesiAktif) {
        document.getElementById('auth-screen').style.display = 'flex';
        document.getElementById('main-header').style.display = 'none';
    }
}

function bukaProfileMenu() {
    if (!sesiAktif) return;
    document.getElementById('profile-dropdown-name').innerText = sesiAktif.username;
    document.getElementById('profile-dropdown-role').innerText = sesiAktif.role === 'owner' ? 'Owner / Admin' : 'Pegawai (' + sesiAktif.cabang + ')';
    const modal = document.getElementById('modal-profile-menu');
    modal.style.display = 'flex';
    requestAnimationFrame(() => modal.classList.add('show'));
}

function logoutUser() {
    sesiAktif = null;
    localStorage.removeItem('activePageBoluSakinah'); 
    
    let authScreen = document.getElementById('auth-screen');
    let mainHeader = document.getElementById('main-header');
    if(authScreen) authScreen.style.display = 'flex';
    if(mainHeader) mainHeader.style.display = 'none';
    
    let loginUser = document.getElementById('login-user');
    let loginPin = document.getElementById('login-pin');
    if(loginUser) loginUser.value = '';
    if(loginPin) loginPin.value = '';
    
    if(typeof tutupModal === 'function') {
        tutupModal('lock-screen-modal');
        tutupModal('modal-profile-menu');
    }
    
    clearTimeout(lockTimer);
    clearTimeout(logoutTimer);
    
    if(typeof showToast === 'function') showToast("Berhasil Keluar dari Sistem", "success");
}
window.bukaHalamanAdmin = function() {
    let ulCabang = document.getElementById('list-cabang-admin');
    if(ulCabang) {
        ulCabang.innerHTML = daftarCabang.map((c, i) => `
            <li style="display:flex; justify-content:space-between; padding:12px 15px; background:#f8fafc; margin-bottom:8px; border-radius:10px; border:1px solid #cbd5e1; align-items:center; font-size: 14px;">
                <span><i class="fas fa-store-alt" style="color: #64748b; margin-right: 10px;"></i> ${escapeHTML(c)}</span>
                <button class="btn-danger" style="padding:8px 12px; font-size:12px; border-radius:8px;" onclick="hapusCabang(${i})" title="Hapus Cabang"><i class="fas fa-trash"></i></button>
            </li>
        `).join('');
    }
    
    let selCabangPegawai = document.getElementById('new-pegawai-cabang');
    if(selCabangPegawai) {
        let options = ['<option value="">-- Pilih Cabang Penempatan --</option>'];
        options.push(...daftarCabang.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`));
        selCabangPegawai.innerHTML = options.join('');
    }
    
    let ulPegawai = document.getElementById('list-akun-pegawai');
    if(ulPegawai) {
        ulPegawai.innerHTML = daftarUser.map((u, i) => {
            let badgeRole = u.role === 'owner' 
                ? '<span style="background:var(--primary); color:var(--secondary); padding:3px 6px; border-radius:6px; font-size:9px; font-weight:900; letter-spacing:0.5px; white-space: nowrap;">OWNER</span>' 
                : '<span style="background:var(--accent); color:var(--text-muted); padding:3px 6px; border-radius:6px; font-size:9px; font-weight:900; letter-spacing:0.5px; white-space: nowrap;">PEGAWAI</span>';
            let infoPin = `<button class="btn" style="background: #fee2e2; color: #ef4444; padding: 6px 10px; border-radius: 6px; font-weight: 800; border: 1px solid #fca5a5; font-size: 10.5px; cursor: pointer; box-shadow: none;" onclick="resetPinPegawai(${i}, '${escapeHTML(u.username)}')">
                <i class="fas fa-sync-alt"></i> Reset PIN
            </button>`;
            let badgeJari = '';
            let btnUpdateJari = '';
            
            if (u.role !== 'owner') {
                if (u.fingerprint_id) {
                    badgeJari = `<span style="background:#dcfce7; color:#16a34a; padding:3px 6px; border-radius:6px; font-size:9px; font-weight:900; border: 1px solid #86efac; white-space: nowrap;"><i class="fas fa-fingerprint"></i> ID Jari: #${u.fingerprint_id}</span>`;
                    btnUpdateJari = `<button class="btn" style="background: #e0f2fe; color: #0284c7; padding: 6px 10px; border-radius: 6px; font-weight: 800; border: 1px solid #7dd3fc; font-size: 10.5px; cursor: pointer; box-shadow: none;" onclick="updateJariPegawai('${escapeHTML(u.username)}', ${u.fingerprint_id})">
                        <i class="fas fa-hand-pointer"></i> Perbarui Jari
                    </button>`;
                } else {
                    badgeJari = `<span style="background:#fee2e2; color:#dc2626; padding:3px 6px; border-radius:6px; font-size:9px; font-weight:900; border: 1px solid #fca5a5; white-space: nowrap;"><i class="fas fa-exclamation-circle"></i> Belum Rekam</span>`;
                    btnUpdateJari = `<button class="btn" style="background: #fef3c7; color: #d97706; padding: 6px 10px; border-radius: 6px; font-weight: 800; border: 1px solid #fcd34d; font-size: 10.5px; cursor: pointer; box-shadow: none;" onclick="updateJariPegawai('${escapeHTML(u.username)}', 0)">
                        <i class="fas fa-fingerprint"></i> Rekam Jari
                    </button>`;
                }
            }
            return `
            <li style="padding:15px; background: ${u.role === 'owner' ? '#f0f9ff' : '#ffffff'}; border: 1px solid ${u.role === 'owner' ? '#bae6fd' : '#e2e8f0'}; border-radius: 12px; margin-bottom: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
                    <div>
                        <div style="display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-bottom: 4px;">
                            <b style="color:var(--primary); font-size:15px; display:flex; align-items:center;">
                                <i class="fas fa-user-circle" style="color: ${u.role === 'owner' ? '#0ea5e9' : '#94a3b8'}; margin-right: 6px;"></i>${escapeHTML(u.username)}
                            </b>
                            ${badgeRole}
                            ${badgeJari}
                        </div>
                        <span style="font-size:11px; color:var(--text-muted); font-weight:600;">
                            <i class="fas fa-store" style="margin-right: 4px;"></i> ${escapeHTML(u.cabang)}
                        </span>
                    </div>
                    
                    <button class="btn-danger" onclick="hapusPegawai(${i}, '${u.role}')" title="Hapus Akun Secara Permanen" style="padding: 8px 12px; border-radius: 8px; flex-shrink: 0; margin-left: 10px; height: auto;">
                        <i class="fas fa-trash-alt" style="font-size: 14px;"></i>
                    </button>
                </div>
                
                <div style="display: flex; flex-wrap: wrap; gap: 8px; border-top: 1px dashed ${u.role === 'owner' ? '#bae6fd' : '#e2e8f0'}; padding-top: 10px;">
                    ${infoPin}
                    ${btnUpdateJari}
                </div>

            </li>`;
        }).join('');
    }
    
    if (typeof renderPelangganList === 'function') renderPelangganList();
    if (typeof bukaPage === 'function') bukaPage('page-admin', null);
}
window.updateJariPegawai = function(username, targetId) {
    if (!isFirebaseReady) return typeof showToast === 'function' ? showToast("Koneksi Cloud Terputus!", "error") : alert("Sistem Offline!");
    
    let msg = targetId === 0 
        ? `Siapkan pegawai bernama ${username} di depan mesin untuk REKAM JARI SUSULAN. Lanjutkan?`
        : `Siapkan pegawai bernama ${username} di depan mesin untuk MEMPERBARUI jari (ID Jari lama #${targetId} akan ditimpa/dihapus). Lanjutkan?`;
        
    if (!confirm(msg)) return;

    showLoading(`Menunggu jari ${username} ditempel ke Mesin Absen...`);

    let hardwareRef = db.collection('hardware_control').doc('fingerprint');
    hardwareRef.set({
        mode: "UPDATE",
        target_user: username,
        target_id: targetId, 
        status: "WAITING",
        timestamp: Date.now()
    }, { merge: true }).then(() => {
        console.log("[IoT Sinyal] Perintah UPDATE dikirim ke ESP32");
        
        let unsubscribeIoT = hardwareRef.onSnapshot((doc) => {
            let data = doc.data();
            if (data && data.status === "SUCCESS" && data.target_user === username) {
                hideLoading();
                let userIndex = daftarUser.findIndex(u => u.username === username);
                if (userIndex !== -1) {
                    daftarUser[userIndex].fingerprint_id = data.registered_id;
                    saveData();
                }
                
                if(typeof showToast === 'function') showToast(`Sidik Jari ${username} berhasil diperbarui di alat!`, "success");
                bukaHalamanAdmin(); 
                
                hardwareRef.update({
                    status: 'WAITING',
                    mode: 'SCAN'
                }).catch(e => console.warn(e));
                
                unsubscribeIoT(); 
            } 
            else if (data && data.status === "FAILED") {
                hideLoading();
                if(typeof showToast === 'function') showToast("Alat gagal membaca jari atau memori mesin penuh!", "error");
                unsubscribeIoT();
            }
        });
    }).catch(e => {
        hideLoading();
        console.error("Gagal mengirim perintah IoT ke Cloud:", e);
        if(typeof showToast === 'function') showToast("Gagal menyambung ke Mesin", "error");
    });
}

async function tambahOwnerBaru() {
    if (isProcessingAuth) return;
    
    let u = document.getElementById('new-owner-user').value.trim();
    let p = document.getElementById('new-owner-pin').value.trim();
    
    if(!u || !p) return (typeof showToast === 'function') && showToast("Username dan PIN Owner harus diisi!", "error");
    if(daftarUser.some(x => x.username.toLowerCase() === u.toLowerCase())) return (typeof showToast === 'function') && showToast("Username sudah dipakai!", "error");

    isProcessingAuth = true;
    let hashedPin = await hashPIN(p); 

    daftarUser.push({ id: "usr_own_" + Date.now(), username: u, pin: hashedPin, cabang: "Pusat/Semua", role: "owner", tgl_daftar: new Date().toISOString().slice(0,10) });
    
    if(typeof saveData === 'function') saveData();
    document.getElementById('new-owner-user').value = '';
    document.getElementById('new-owner-pin').value = '';
    
    bukaHalamanAdmin(); 
    if(typeof showToast === 'function') showToast("Akun Owner Baru Berhasil Ditambahkan!", "success");
    
    setTimeout(() => { isProcessingAuth = false; }, 1000);
}

async function tambahPegawaiBaru() {
    if (isProcessingAuth) return;
    
    let u = document.getElementById('new-pegawai-user').value.trim();
    let c = document.getElementById('new-pegawai-cabang').value;
    
    if(!u || !c) return (typeof showToast === 'function') && showToast("Username dan Cabang harus diisi!", "error");
    if(daftarUser.some(x => x.username.toLowerCase() === u.toLowerCase())) return (typeof showToast === 'function') && showToast("Username sudah dipakai, pilih nama lain!", "error");

    isProcessingAuth = true;
    let defaultHashedPin = await hashPIN("1234");
    
    daftarUser.push({ id: "usr_" + Date.now(), username: u, pin: defaultHashedPin, cabang: c, role: "pegawai", tgl_daftar: new Date().toISOString().slice(0,10) });
    
    if(typeof saveData === 'function') saveData();
    document.getElementById('new-pegawai-user').value = '';
    
    bukaHalamanAdmin(); 
    if(typeof showToast === 'function') showToast("Akun Pegawai Baru Berhasil Dibuat!", "success");
    
    setTimeout(() => { isProcessingAuth = false; }, 1000);
}

function hapusPegawai(idx, role) {
    if(role === 'owner') {
        let ownerCount = daftarUser.filter(x => x.role === 'owner').length;
        if(ownerCount <= 1) return (typeof showToast === 'function') && showToast("Gagal! Harus ada minimal 1 akun Owner di sistem.", "error");
    }
    if(typeof confirmDelete === 'function') {
        confirmDelete("Hapus akun ini secara permanen?", () => {
            daftarUser.splice(idx, 1); 
            if(typeof saveData === 'function') saveData(); 
            bukaHalamanAdmin(); 
        });
    }
}

async function resetPinPegawai(idx, namaPegawai) {
    if (confirm(`Apakah Anda yakin ingin me-reset PIN milik ${namaPegawai} menjadi 1234?`)) {
        let hashedDefault = await hashPIN("1234");
        daftarUser[idx].pin = hashedDefault;
        if(typeof saveData === 'function') saveData();
        if(typeof showToast === 'function') showToast(`PIN ${namaPegawai} berhasil direset ke 1234`, "success");
        bukaHalamanAdmin(); 
    }
}

function tambahCabangBaru() { 
    let input = document.getElementById('input-cabang-baru'); 
    let val = input.value.trim(); 
    if(!val) return; 
    if(daftarCabang.includes(val)) return (typeof showToast === 'function') && showToast("Cabang sudah ada!", "error"); 
    daftarCabang.push(val); 
    input.value = ''; 
    if(typeof saveData === 'function') saveData(); 
    bukaHalamanAdmin(); 
    if(typeof showToast === 'function') showToast("Cabang ditambahkan", "success"); 
}

function hapusCabang(idx) { 
    if(typeof confirmDelete === 'function') {
        confirmDelete("Hapus cabang ini?", () => { 
            daftarCabang.splice(idx, 1); 
            if(typeof saveData === 'function') saveData(); 
            bukaHalamanAdmin(); 
        }); 
    }
}

function bukaModalGantiPinUser() {
    let oldPinEl = document.getElementById('change-pin-old');
    let newPinEl = document.getElementById('change-pin-new');
    if(oldPinEl) oldPinEl.value = '';
    if(newPinEl) newPinEl.value = '';
    
    if(typeof updatePwaUI === 'function') updatePwaUI(); 
    const modal = document.getElementById('modal-ganti-pin-user');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

async function eksekusiGantiPin() {
    if (isProcessingAuth) return;
    
    let pinLama = document.getElementById('change-pin-old').value;
    let pinBaru = document.getElementById('change-pin-new').value;

    if (!pinLama || !pinBaru) return (typeof showToast === 'function') && showToast("Semua kolom harus diisi!", "error");
    if (pinBaru.length < 4) return (typeof showToast === 'function') && showToast("PIN baru minimal 4 digit!", "error");

    isProcessingAuth = true;
    let userIdx = daftarUser.findIndex(u => u.id === sesiAktif.id);

    if (userIdx !== -1) {
        let hashedPinLama = await hashPIN(pinLama);
        let hashedPinBaru = await hashPIN(pinBaru);
        
        if (daftarUser[userIdx].pin !== hashedPinLama && daftarUser[userIdx].pin !== pinLama) {
            isProcessingAuth = false;
            return (typeof showToast === 'function') && showToast("PIN lama yang Anda masukkan salah!", "error");
        }
        
        daftarUser[userIdx].pin = hashedPinBaru;
        
        try {
            if (typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
                await db.collection('bolu_sakinah').doc('auth_data').set({
                    daftarUser: daftarUser,
                    daftarCabang: daftarCabang,
                    daftarToken: daftarToken
                }, { merge: true });
                if(typeof showToast === 'function') showToast("PIN berhasil diperbarui & dienkripsi ke Cloud!", "success");
            } else {
                if(typeof showToast === 'function') showToast("PIN tersimpan secara lokal (Mode Offline)", "success");
            }
        } catch (e) {
            if(typeof showToast === 'function') showToast("Gagal menyambung ke Cloud", "error");
        } finally {
            if(typeof saveToLocal === 'function') saveToLocal();
            if(typeof tutupModal === 'function') tutupModal('modal-ganti-pin-user');
        }
    }
    setTimeout(() => { isProcessingAuth = false; }, 1000);
}
setTimeout(() => {
    const inputUser = document.getElementById('login-user');
    const inputPinLgn = document.getElementById('login-pin');
    const inputUnlock = document.getElementById('unlock-pin');
    
    if (inputUser) {
        inputUser.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                if(this.value.trim() !== '' && inputPinLgn) inputPinLgn.focus();
            }
        });
    }
    if (inputPinLgn) {
        inputPinLgn.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') { e.preventDefault(); prosesLogin(); }
        });
    }
    if (inputUnlock) {
        inputUnlock.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') { e.preventDefault(); bukaKunciLayar(); }
        });
    }
}, 500);
// === SISTEM OTORISASI STOK MINUS (TOKEN 6 DIGIT SEKALI PAKAI) ===
let _callbackOtorisasiStok = null;
let _ringkasanItemMinus = '';

// === HALAMAN OTORISASI STOK MINUS (GENERATOR + RIWAYAT AUDIT) ===
let _isGeneratingOtp = false;
let _otpCountdownTimer = null;
let _filterOtpAktif = 'semua';
let _cacheRiwayatOtp = [];

async function buatKodeOtorisasiStok() {
    if (!sesiAktif || sesiAktif.role !== 'owner') {
        showToast('Hanya Owner yang dapat membuat kode izin!', 'error');
        return;
    }
    if (typeof db === 'undefined') {
        showToast('Koneksi Cloud belum siap!', 'error');
        return;
    }
    if (_isGeneratingOtp) return;
    _isGeneratingOtp = true;

    const btn = document.getElementById('btn-buat-otp-stok');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Membuat Kode...';
    }

    const kode = String(Math.floor(100000 + Math.random() * 900000));
    const sekarang = Date.now();
    const expiredAt = sekarang + (15 * 60 * 1000);

    try {
        await db.collection('otorisasi_stok').doc(kode).set({
            kode: kode,
            createdBy: sesiAktif.user || sesiAktif.username || 'Owner',
            createdAt: sekarang,
            expiredAt: expiredAt,
            used: false
        });

        tampilkanKodeAktifOtp(kode, expiredAt);
        showToast('Kode izin dibuat (berlaku 15 menit)', 'success');
        renderRiwayatOtpStok();
    } catch (err) {
        console.error('Gagal membuat kode otorisasi:', err);
        showToast('Gagal menyimpan kode ke Cloud', 'error');
    } finally {
        _isGeneratingOtp = false;
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-plus-circle"></i> Buat Kode Izin Baru';
        }
    }
}

function tampilkanKodeAktifOtp(kode, expiredAt) {
    const box = document.getElementById('box-hasil-otp-stok');
    const teks = document.getElementById('teks-kode-otp-stok');
    const timerEl = document.getElementById('timer-otp-stok');
    if (!box || !teks) return;

    teks.textContent = kode;
    box.style.display = 'block';

    if (_otpCountdownTimer) clearInterval(_otpCountdownTimer);
    const updateTimer = () => {
        const sisaDetik = Math.max(0, Math.floor((expiredAt - Date.now()) / 1000));
        const m = String(Math.floor(sisaDetik / 60)).padStart(2, '0');
        const s = String(sisaDetik % 60).padStart(2, '0');
        if (timerEl) {
            timerEl.innerHTML = sisaDetik > 0
                ? `<i class="far fa-clock"></i> ${m}:${s}`
                : `<i class="fas fa-times-circle"></i> Kedaluwarsa`;
        }
        if (sisaDetik <= 0) {
            clearInterval(_otpCountdownTimer);
            renderRiwayatOtpStok();
        }
    };
    updateTimer();
    _otpCountdownTimer = setInterval(updateTimer, 1000);
}

function salinKodeOtpStok(kodeManual) {
    const kode = kodeManual || (document.getElementById('teks-kode-otp-stok')?.textContent || '').trim();
    if (!kode) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(kode).then(() => {
            showToast('Kode ' + kode + ' disalin!', 'success');
        }).catch(() => {
            showToast('Salin manual: ' + kode, 'accent');
        });
    } else {
        showToast('Salin manual: ' + kode, 'accent');
    }
}

function kirimWaOtpStok(kodeManual) {
    const kode = kodeManual || (document.getElementById('teks-kode-otp-stok')?.textContent || '').trim();
    if (!kode) return;
    const pesan = `Kode izin stok minus Bolu Sakinah: *${kode}* (berlaku 15 menit, 1x pakai).`;
    window.open('https://wa.me/?text=' + encodeURIComponent(pesan), '_blank');
}

function setFilterOtpStok(status, btnEl) {
    _filterOtpAktif = status;
    document.querySelectorAll('#tab-filter-otp .fin-tab-btn').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    tampilkanListRiwayatOtp();
}

async function renderRiwayatOtpStok() {
    const container = document.getElementById('list-riwayat-otp-stok');
    if (!container) return;
    if (typeof db === 'undefined') {
        container.innerHTML = '<div class="stok-empty-msg">Koneksi Cloud belum siap.</div>';
        return;
    }

    container.innerHTML = '<div class="stok-empty-msg"><i class="fas fa-spinner fa-spin"></i> Memuat riwayat...</div>';

    try {
        const snap = await db.collection('otorisasi_stok')
            .orderBy('createdAt', 'desc')
            .limit(30)
            .get();

        _cacheRiwayatOtp = [];
        snap.forEach(doc => _cacheRiwayatOtp.push(doc.data()));
        tampilkanListRiwayatOtp();
    } catch (err) {
        console.error('Gagal memuat riwayat OTP:', err);
        container.innerHTML = '<div class="stok-empty-msg">Gagal memuat riwayat dari Cloud.</div>';
    }
}

function tampilkanListRiwayatOtp() {
    const container = document.getElementById('list-riwayat-otp-stok');
    if (!container) return;

    const now = Date.now();
    const fmtWaktu = (ms) => ms ? new Date(ms).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';

    const filtered = _cacheRiwayatOtp.filter(d => {
        const isUsed = !!d.used;
        const isRevoked = !!d.revoked;
        const isExpired = !isUsed && !isRevoked && (now > (d.expiredAt || 0));
        const isActive = !isUsed && !isRevoked && !isExpired;

        if (_filterOtpAktif === 'aktif') return isActive;
        if (_filterOtpAktif === 'terpakai') return isUsed;
        if (_filterOtpAktif === 'expired') return isExpired || isRevoked;
        return true;
    });

    if (filtered.length === 0) {
        container.innerHTML = '<div class="stok-empty-msg">Belum ada data kode untuk filter ini.</div>';
        return;
    }

    container.innerHTML = filtered.map(d => {
        const isUsed = !!d.used;
        const isRevoked = !!d.revoked;
        const isExpired = !isUsed && !isRevoked && (now > (d.expiredAt || 0));
        const isActive = !isUsed && !isRevoked && !isExpired;

        let badgeHtml = '<span class="otp-badge aktif">Aktif</span>';
        if (isUsed) badgeHtml = '<span class="otp-badge terpakai">Terpakai</span>';
        else if (isRevoked) badgeHtml = '<span class="otp-badge expired">Dibatalkan</span>';
        else if (isExpired) badgeHtml = '<span class="otp-badge expired">Kedaluwarsa</span>';

        let detailPakaiHtml = '';
        if (isUsed) {
            detailPakaiHtml = `
                <div class="otp-used-box">
                    <div><b>Dipakai oleh:</b> ${escapeHTML(d.usedBy || '-')} (${fmtWaktu(d.usedAt)})</div>
                    ${d.alasan ? `<div><b>Alasan:</b> ${escapeHTML(d.alasan)}</div>` : ''}
                    ${d.detail ? `<div style="margin-top: 4px; color: #991b1b;">${d.detail}</div>` : ''}
                </div>`;
        }

        let aksiAktifHtml = '';
        if (isActive) {
            aksiAktifHtml = `
                <div class="otp-card-actions">
                    <button type="button" class="btn btn-gold" style="min-height: 32px; height: 32px; padding: 0 10px; font-size: 11.5px;" onclick="salinKodeOtpStok('${d.kode}')">
                        <i class="fas fa-copy"></i> Salin
                    </button>
                    <button type="button" class="btn btn-success" style="min-height: 32px; height: 32px; padding: 0 10px; font-size: 11.5px;" onclick="kirimWaOtpStok('${d.kode}')">
                        <i class="fab fa-whatsapp"></i> WA
                    </button>
                    <button type="button" class="btn btn-danger" style="min-height: 32px; height: 32px; padding: 0 10px; font-size: 11.5px; margin-left: auto;" onclick="batalkanOtpStok('${d.kode}')">
                        <i class="fas fa-ban"></i> Hanguskan
                    </button>
                </div>`;
        }

        return `
            <div class="otp-history-card">
                <div class="otp-history-head">
                    <span class="otp-code-pill">${escapeHTML(d.kode)}</span>
                    ${badgeHtml}
                </div>
                <div class="otp-meta">
                    Dibuat oleh <b>${escapeHTML(d.createdBy || 'Owner')}</b> &bull; ${fmtWaktu(d.createdAt)}
                </div>
                ${detailPakaiHtml}
                ${aksiAktifHtml}
            </div>`;
    }).join('');
}

async function batalkanOtpStok(kode) {
    if (!confirm(`Hanguskan kode ${kode} agar tidak bisa dipakai lagi?`)) return;
    try {
        await db.collection('otorisasi_stok').doc(kode).update({
            revoked: true,
            expiredAt: Date.now() - 1000
        });
        showToast(`Kode ${kode} berhasil dihanguskan`, 'success');
        renderRiwayatOtpStok();
    } catch (err) {
        console.error('Gagal menghanguskan kode:', err);
        showToast('Gagal menghanguskan kode', 'error');
    }
}
function mintaOtorisasiStokMinus(ringkasanTeks, onApproved) {
    _callbackOtorisasiStok = onApproved;
    _ringkasanItemMinus = ringkasanTeks;

    const infoEl = document.getElementById('info-item-minus');
    const alasanEl = document.getElementById('input-alasan-minus');
    const otpEl = document.getElementById('input-kode-otp-stok');
    const grupOtp = document.getElementById('grup-input-otp-pegawai');
    const btnSubmit = document.getElementById('btn-submit-otp-stok');

    if (infoEl) infoEl.innerHTML = ringkasanTeks;
    if (alasanEl) alasanEl.value = '';
    if (otpEl) otpEl.value = '';

    // Jika yang login adalah Owner, langsung konfirmasi tanpa perlu ketik kode
    const isOwner = (sesiAktif && sesiAktif.role === 'owner');
    if (grupOtp) grupOtp.style.display = isOwner ? 'none' : 'block';
    if (btnSubmit) {
        btnSubmit.innerHTML = isOwner
            ? '<i class="fas fa-check-circle"></i> Lanjut (Otorisasi Owner)'
            : '<i class="fas fa-check-circle"></i> Verifikasi & Lanjut';
    }

    const modal = document.getElementById('modal-verifikasi-otp-stok');
    if (modal) {
        modal.style.display = 'flex';
        setTimeout(() => modal.classList.add('show'), 10);
    }
}

async function prosesVerifikasiOtpStok() {
    const alasan = (document.getElementById('input-alasan-minus')?.value || '').trim();
    if (!alasan) {
        showToast('Wajib isi alasan stok minus!', 'error');
        return;
    }

    const isOwner = (sesiAktif && sesiAktif.role === 'owner');
    const petugas = (sesiAktif && (sesiAktif.user || sesiAktif.username)) || 'User';

    if (isOwner) {
        tutupModal('modal-verifikasi-otp-stok');
        if (typeof catatLogAktivitas === 'function') {
            catatLogAktivitas(`Otorisasi Stok Minus (Owner: ${petugas}) - Alasan: ${alasan}`);
        }
        if (typeof _callbackOtorisasiStok === 'function') _callbackOtorisasiStok();
        return;
    }

    const kodeInput = (document.getElementById('input-kode-otp-stok')?.value || '').trim();
    if (kodeInput.length !== 6) {
        showToast('Masukkan 6 digit kode otorisasi!', 'error');
        return;
    }

    try {
        const docRef = db.collection('otorisasi_stok').doc(kodeInput);
        const snap = await docRef.get();

        if (!snap.exists) {
            showToast('Kode otorisasi tidak valid!', 'error');
            return;
        }

        const data = snap.data();
        if (data.used) {
            showToast('Kode ini sudah pernah digunakan!', 'error');
            return;
        }
        if (Date.now() > data.expiredAt) {
            showToast('Kode sudah kedaluwarsa (lebih dari 15 menit)!', 'error');
            return;
        }

        // Tandai kode sudah terpakai (hangus)
        await docRef.update({
            used: true,
            usedBy: petugas,
            usedAt: Date.now(),
            alasan: alasan,
            detail: _ringkasanItemMinus
        });

        tutupModal('modal-verifikasi-otp-stok');
        showToast('Otorisasi disetujui!', 'success');

        if (typeof catatLogAktivitas === 'function') {
            catatLogAktivitas(`Izin Stok Minus oleh ${data.createdBy} untuk ${petugas} (${alasan})`);
        }
        if (typeof _callbackOtorisasiStok === 'function') _callbackOtorisasiStok();
    } catch (err) {
        console.error('Gagal verifikasi kode:', err);
        showToast('Gagal memverifikasi kode ke Cloud', 'error');
    }
}
// =========================================================
// MODUL BIOMETRIK HP (WEBAUTHN: LOGIN CEPAT & KUNCI LAYAR)
// =========================================================
const BIO_STORAGE_KEY = 'bolu_sakinah_biometric_v1';
let _isBiometricSupported = false;

function _abToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function _base64ToUint8(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function _getBioData() {
    try {
        const raw = localStorage.getItem(BIO_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (e) {
        return null;
    }
}

async function cekDukunganBiometrik() {
    try {
        const host = window.location.hostname || '';
        const isIpRaw = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
        if (window.location.protocol === 'file:' || !window.isSecureContext || !host || isIpRaw) {
            _isBiometricSupported = false;
            return false;
        }
        if (typeof window.PublicKeyCredential === 'undefined' || !navigator.credentials) {
            _isBiometricSupported = false;
            return false;
        }
        _isBiometricSupported = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        return _isBiometricSupported;
    } catch (e) {
        _isBiometricSupported = false;
        return false;
    }
}

let _loginManualForced = false;

window.switchLoginMode = function(mode) {
    _loginManualForced = (mode === 'manual');
    const bioMode = document.getElementById('login-bio-mode');
    const manualMode = document.getElementById('login-manual-mode');
    const backToBio = document.getElementById('bio-back-to-scan');

    if (mode === 'manual') {
        if (bioMode) bioMode.style.display = 'none';
        if (manualMode) manualMode.style.display = 'block';
        if (backToBio) backToBio.style.display = (_isBiometricSupported && _getBioData()) ? 'block' : 'none';
    } else {
        if (bioMode) bioMode.style.display = 'block';
        if (manualMode) manualMode.style.display = 'none';
    }
};

window.syncUiBiometrik = function() {
    const bioData = _getBioData();
    const bioMode = document.getElementById('login-bio-mode');
    const manualMode = document.getElementById('login-manual-mode');
    const bioUserTxt = document.getElementById('bio-login-username');
    const backToBio = document.getElementById('bio-back-to-scan');
    const btnUnlock = document.getElementById('btn-bio-unlock');
    const settingBox = document.getElementById('bio-setting-container');
    const statusBadge = document.getElementById('bio-status-badge');
    const settingDesc = document.getElementById('bio-setting-desc');
    const btnToggle = document.getElementById('btn-toggle-biometrik');

    if (!_isBiometricSupported) {
        if (bioMode) bioMode.style.display = 'none';
        if (manualMode) manualMode.style.display = 'block';
        if (backToBio) backToBio.style.display = 'none';
        if (btnUnlock) btnUnlock.style.display = 'none';
        if (settingBox) settingBox.style.display = 'none';
        return;
    }

    // 1. UI Halaman Login (#auth-screen): Biometric-First jika sudah aktif
    const hasBio = !!(bioData && bioData.credentialId && bioData.username);
    if (hasBio) {
        if (bioUserTxt) bioUserTxt.innerText = bioData.username;
        if (_loginManualForced) {
            if (bioMode) bioMode.style.display = 'none';
            if (manualMode) manualMode.style.display = 'block';
            if (backToBio) backToBio.style.display = 'block';
        } else {
            if (bioMode) bioMode.style.display = 'block';
            if (manualMode) manualMode.style.display = 'none';
        }
    } else {
        if (bioMode) bioMode.style.display = 'none';
        if (manualMode) manualMode.style.display = 'block';
        if (backToBio) backToBio.style.display = 'none';
    }

    // 2. UI Kunci Layar (#lock-screen-modal)
    const currentUsername = (typeof sesiAktif !== 'undefined' && sesiAktif) ? (sesiAktif.username || sesiAktif.user || '') : '';
    const isMatchedUser = !!(hasBio && currentUsername && bioData.username === currentUsername);
    if (btnUnlock) btnUnlock.style.display = isMatchedUser ? 'flex' : 'none';

    // 3. UI Pengaturan Akun (#modal-ganti-pin-user)
    if (settingBox) {
        settingBox.style.display = currentUsername ? 'block' : 'none';
        if (isMatchedUser) {
            if (statusBadge) {
                statusBadge.innerText = 'AKTIF';
                statusBadge.style.background = '#dcfce7';
                statusBadge.style.color = '#15803d';
            }
            if (settingDesc) {
                settingDesc.innerText = `Sidik jari HP aktif untuk akun "${currentUsername}". Bisa dipakai login cepat & buka kunci layar.`;
            }
            if (btnToggle) {
                btnToggle.className = 'btn btn-danger';
                btnToggle.innerHTML = '<i class="fas fa-times-circle"></i> Matikan Sidik Jari HP';
            }
        } else {
            if (statusBadge) {
                statusBadge.innerText = 'NONAKTIF';
                statusBadge.style.background = '#f1f5f9';
                statusBadge.style.color = '#64748b';
            }
            if (settingDesc) {
                settingDesc.innerText = 'Gunakan sidik jari / FaceID HP ini untuk login cepat dan buka kunci layar tanpa ketik PIN.';
            }
            if (btnToggle) {
                btnToggle.className = 'btn btn-success';
                btnToggle.innerHTML = '<i class="fas fa-fingerprint"></i> Aktifkan Sidik Jari HP';
            }
        }
    }
};
window.toggleBiometrikAkun = async function() {
    if (!_isBiometricSupported) {
        await cekDukunganBiometrik();
    }
    if (!_isBiometricSupported) {
        return showToast('Wajib dibuka lewat Chrome/Safari (HTTPS), bukan WebView atau file lokal.', 'error');
    }

    const activeUser = (typeof sesiAktif !== 'undefined' && sesiAktif) ? (sesiAktif.username || sesiAktif.user) : '';
    if (!activeUser) {
        return showToast('Sesi login tidak ditemukan.', 'error');
    }

    const bioData = _getBioData();
    const isAlreadyActive = bioData && bioData.username === activeUser;

    if (isAlreadyActive) {
        if (!confirm('Matikan login & buka kunci dengan sidik jari di HP ini?')) return;
        localStorage.removeItem(BIO_STORAGE_KEY);
        syncUiBiometrik();
        showToast('Sidik jari HP dinonaktifkan.', 'success');
        return;
    }

    try {
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);
        const userIdBytes = new TextEncoder().encode('bs_user_' + activeUser);

        const credential = await navigator.credentials.create({
            publicKey: {
                challenge: challenge,
                rp: {
                    name: 'Bolu Sakinah'
                },
                user: {
                    id: userIdBytes,
                    name: activeUser,
                    displayName: activeUser
                },
                pubKeyCredParams: [
                    { alg: -7, type: 'public-key' },
                    { alg: -257, type: 'public-key' }
                ],
                authenticatorSelection: {
                    authenticatorAttachment: 'platform',
                    userVerification: 'required',
                    residentKey: 'discouraged',
                    requireResidentKey: false
                },
                timeout: 60000,
                attestation: 'none'
            }
        });

        if (!credential || !credential.rawId) {
            return showToast('Gagal mendaftarkan sidik jari.', 'error');
        }

        const payload = {
            credentialId: _abToBase64(credential.rawId),
            username: activeUser,
            enabledAt: Date.now()
        };
        localStorage.setItem(BIO_STORAGE_KEY, JSON.stringify(payload));
        syncUiBiometrik();
        showToast('Sidik jari HP berhasil diaktifkan!', 'success');
    } catch (err) {
        console.error('WebAuthn register error:', err);
        alert('Gagal aktivasi sidik jari:\n' + (err ? `${err.name}: ${err.message}` : 'Unknown error'));
    }
};

async function _verifikasiSensorHp(bioData) {
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);

    const assertion = await navigator.credentials.get({
        publicKey: {
            challenge: challenge,
            allowCredentials: [{
                id: _base64ToUint8(bioData.credentialId),
                type: 'public-key',
                transports: ['internal']
            }],
            userVerification: 'required',
            timeout: 60000
        }
    });
    return !!assertion;
}

async function _verifikasiSensorHp(bioData) {
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);

    const assertion = await navigator.credentials.get({
        publicKey: {
            challenge: challenge,
            rpId: window.location.hostname,
            allowCredentials: [{
                id: _base64ToUint8(bioData.credentialId),
                type: 'public-key',
                transports: ['internal']
            }],
            userVerification: 'required',
            timeout: 60000
        }
    });
    return !!assertion;
}

window.loginDenganBiometrik = async function() {
    if (!_isBiometricSupported) return;
    const bioData = _getBioData();
    if (!bioData || !bioData.credentialId || !bioData.username) {
        syncUiBiometrik();
        return showToast('Sidik jari belum diaktifkan di HP ini.', 'error');
    }

    if (typeof daftarUser === 'undefined' || !Array.isArray(daftarUser) || daftarUser.length === 0) {
        return showToast('Menunggu sinkronisasi data akun, coba sebentar lagi...', 'accent');
    }

    const userObj = daftarUser.find(u => u.username === bioData.username);
    if (!userObj) {
        localStorage.removeItem(BIO_STORAGE_KEY);
        syncUiBiometrik();
        return showToast('Akun sudah tidak terdaftar. Silakan login manual.', 'error');
    }

    try {
        const ok = await _verifikasiSensorHp(bioData);
        if (!ok) return;

        const inputUser = document.getElementById('login-user');
        const inputPin = document.getElementById('login-pin');
        if (inputUser) inputUser.value = userObj.username;
        if (inputPin) inputPin.value = userObj.pin;

        if (typeof prosesLogin === 'function') {
            prosesLogin();
        }
    } catch (err) {
        if (err && err.name === 'NotAllowedError') {
            showToast('Verifikasi sidik jari dibatalkan.', 'accent');
        } else {
            console.error('WebAuthn login error:', err);
            showToast('Sidik jari tidak dikenali. Silakan login pakai PIN.', 'error');
        }
    }
};

window.bukaKunciDenganBiometrik = async function() {
    if (!_isBiometricSupported) return;
    if (typeof sesiAktif === 'undefined' || !sesiAktif) return;

    const bioData = _getBioData();
    if (!bioData || bioData.username !== sesiAktif.username) {
        syncUiBiometrik();
        return;
    }

    const userObj = (typeof daftarUser !== 'undefined' ? daftarUser : []).find(u => u.username === sesiAktif.username);
    const pinUser = (userObj && userObj.pin) ? userObj.pin : sesiAktif.pin;
    if (!pinUser) {
        return showToast('Silakan masukkan PIN secara manual.', 'error');
    }

    try {
        const ok = await _verifikasiSensorHp(bioData);
        if (!ok) return;

        const inputUnlock = document.getElementById('unlock-pin');
        if (inputUnlock) inputUnlock.value = pinUser;

        if (typeof bukaKunciLayar === 'function') {
            bukaKunciLayar();
        }
    } catch (err) {
        if (err && err.name === 'NotAllowedError') {
            showToast('Verifikasi sidik jari dibatalkan.', 'accent');
        } else {
            console.error('WebAuthn unlock error:', err);
            showToast('Gagal verifikasi sidik jari. Gunakan PIN.', 'error');
        }
    }
};

// Inisialisasi otomatis saat halaman siap & pantau saat modal dibuka
document.addEventListener('DOMContentLoaded', async () => {
    await cekDukunganBiometrik();
    syncUiBiometrik();

    // Pantau perubahan visibilitas modal pengaturan, lock screen, dan auth screen
    const targetIds = ['modal-ganti-pin-user', 'lock-screen-modal', 'auth-screen'];
    const observer = new MutationObserver(() => syncUiBiometrik());
    targetIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) observer.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
    });
});