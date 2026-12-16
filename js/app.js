
window.tutupModal = function(id) { 
    const modal = document.getElementById(id); 
    if(modal) {
        modal.classList.remove('show'); 
        setTimeout(() => modal.style.display = 'none', 300); 
    }
};

let daftarUser = [];
let daftarCabang = ["Pusat Tasikmalaya"];
let daftarToken = [];
let sesiAktif = null; 
let filterCabangOwnerAktif = "";
let isPdfLoaded = false;
let isModeEditHPP = false;
let isProcessingApp = false;

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
}


async function initPdfModules() {
    if (isPdfLoaded && typeof window.jspdf !== 'undefined') return true;
    
    showLoading("Mengunduh Pustaka PDF...");
    try {
        await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
        await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.28/jspdf.plugin.autotable.min.js");
        isPdfLoaded = true;
        return true;
    } catch (error) {
        hideLoading();
        showToast("Gagal memuat pustaka PDF. Periksa koneksi internet.", "error");
        return false;
    }
}
function toggleMobileMenu() {
    const navMenu = document.getElementById('nav-menu-container');
    const overlay = document.getElementById('mobile-overlay');
    if(navMenu && overlay) {
        navMenu.classList.toggle('open');
        overlay.classList.toggle('open');
    }
}


function showLoading(msg = 'Memproses Data...') { 
    document.getElementById('loading-text').innerText = msg; 
    document.getElementById('loading-overlay').style.display = 'flex'; 
}

function hideLoading() { 
    document.getElementById('loading-overlay').style.display = 'none'; 
}

function blockAppKritis() {
    isSafeToSave = false;
    document.getElementById('loading-text').innerHTML = "KONEKSI TERPUTUS & CACHE KOSONG.<br><br>Sistem dikunci otomatis untuk mencegah database utama terhapus.<br><span style='font-size:13px; font-weight:normal;'>Mohon periksa internet Anda dan Refresh (F5).</span>";
    document.getElementById('loading-overlay').style.display = 'flex';
    const spinner = document.querySelector('.spinner');
    if(spinner) { spinner.style.borderColor = "var(--danger)"; spinner.style.borderTopColor = "transparent"; spinner.style.animation = "none"; }
}
function applyLoadedData() {
    try {
        if(document.getElementById('own-penjualan')) {
            document.getElementById('own-penjualan').value = ownerBeban.jual || 0; 
            document.getElementById('own-gas').value = ownerBeban.gas || 0;
            document.getElementById('own-upah').value = ownerBeban.upah || 0; 
            document.getElementById('own-retur').value = ownerBeban.retur || 0;
        }

        try { populateLogProduk(); } catch(e) {}
        try { if(typeof updateHPPFromLaporan === 'function') updateHPPFromLaporan(); } catch(e) {}
        try { if(typeof renderLaporanPenggunaan === 'function') renderLaporanPenggunaan(); } catch(e) {}
        try { if(typeof renderPesanan === 'function') renderPesanan(); } catch(e) {}
        try { if(typeof renderKas === 'function') renderKas(); } catch(e) {}
        try { if(typeof renderChecklistHistory === 'function') renderChecklistHistory(); } catch(e) {}
        try { renderPelangganList(); } catch(e) {}
        try { if(typeof renderPenjualan === 'function') renderPenjualan(); } catch(e) {}
        try { renderHomeMenu(); } catch(e) {}
        
    } catch (error) {
        console.error("Terjadi bentrokan data lama:", error);
    } finally {
        hideLoading(); monitorSyncStatus();
    }
}

function populateLogProduk() {
    let selectLog = document.getElementById('log-produk');
    let optionsHtml = '<option value="">-- Pilih Produk --</option>';
    produkBolu.forEach(p => { optionsHtml += `<option value="${p.nama}">${p.nama}</option>`; });
    if(selectLog) selectLog.innerHTML = optionsHtml;
    let selectChk = document.getElementById('chk-produk');
    if(selectChk) selectChk.innerHTML = optionsHtml;
    let today = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10); 
    if(document.getElementById('log-tanggal')) document.getElementById('log-tanggal').value = today;
    if(document.getElementById('chk-tanggal')) document.getElementById('chk-tanggal').value = today;
    
    if(typeof updateAutoNoAdonan === 'function') updateAutoNoAdonan(); 
    if(typeof renderHppInput === 'function') renderHppInput();
}

async function cetakLaporanHarianChecklist() {

    let tglEl = document.getElementById('chk-tanggal');
    let targetDate = tglEl && tglEl.value ? tglEl.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10));

    let targetCabang = "";
    let userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
    if (userRole === 'owner') {
        let cbEl = document.getElementById('chk-cabang-owner');
        targetCabang = cbEl ? cbEl.value : "";
        if(targetCabang === 'semua') targetCabang = "";
    } else {
        targetCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "";
    }
    let harianChecklist = (typeof checklistHistory !== 'undefined' ? checklistHistory : []).filter(chk => {
        let matchTgl = chk.tgl === targetDate;
        let matchCabang = true;
        if (targetCabang !== "") matchCabang = (chk.cabang === targetCabang);
        return matchTgl && matchCabang;
    });

    if(harianChecklist.length === 0) return typeof showToast === 'function' ? showToast("Tidak ada data produksi untuk cabang & tanggal tersebut!", "error") : alert("Kosong");

    let ready = typeof initPdfModules === 'function' ? await initPdfModules() : true;
    if (!ready) return;

    if (typeof showLoading === 'function') showLoading('Menyiapkan Struk Kasir 58mm...');

    setTimeout(() => {
        const { jsPDF } = window.jspdf;

  
        let rekapBolu = {};
        harianChecklist.forEach(chk => {
            if(!rekapBolu[chk.prod]) rekapBolu[chk.prod] = 0;
            rekapBolu[chk.prod] += parseFloat(chk.qty) || 0;
        });

        let rekapBahan = {};
        harianChecklist.forEach(chk => {
            if(chk.items) {
                chk.items.forEach(it => {
                    let val = parseFloat(String(it.butuh || it.rawButuh || 0).replace(',', '.')) || 0;
                    let unit = (it.unit || "gram").toLowerCase();
                    let nama = it.nama;

                    if(!rekapBahan[nama]) rekapBahan[nama] = { val: 0, isWeight: false };
                    if (unit === 'kg' || unit === 'kilogram') {
                        rekapBahan[nama].val += (val * 1000);
                        rekapBahan[nama].isWeight = true;
                    } else if (unit === 'gram' || unit === 'g' || unit === 'gr') {
                        rekapBahan[nama].val += val;
                        rekapBahan[nama].isWeight = true;
                    } else {
                        rekapBahan[nama].val += val; 
                    }
                });
            }
        });
        let formattedBahan = [];
        Object.keys(rekapBahan).sort().forEach(nama => {
            let totalVal = rekapBahan[nama].val;
            let finalStr = "";
            const formatAngka = (num) => {
                return parseFloat(num.toFixed(2)).toString().replace('.', ',');
            };

            if (rekapBahan[nama].isWeight) {
                if (totalVal >= 1000) {
                    finalStr = formatAngka(totalVal / 1000) + " Kg";
                } else {
                    finalStr = formatAngka(totalVal) + " Gr";
                }
            } else {
                finalStr = formatAngka(totalVal) + " Pcs";
            }
            formattedBahan.push({ nama: nama, nilai: finalStr });
        });
        let barisAdonan = harianChecklist.length;
        let barisBolu = Object.keys(rekapBolu).length;
        let barisBahan = formattedBahan.length;
        let totalPanjang = 55 + (barisAdonan * 9) + (barisBolu * 5) + (barisBahan * 5) + 30;
        const doc = new jsPDF('p', 'mm', [58, totalPanjang]);
        let currentY = 10;
        doc.setFontSize(11); doc.setFont("helvetica", "bold");
        doc.text("REKAP HARIAN PRODUKSI", 29, currentY, {align: 'center'}); currentY += 5;
        doc.setFontSize(10); doc.text("BOLU SAKINAH", 29, currentY, {align: 'center'}); currentY += 7;
        
        doc.setFontSize(8.5); doc.setFont("helvetica", "normal");
        doc.text(`Tgl Prod: ${targetDate}`, 3, currentY); currentY += 4;
        let tglCetak = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
        doc.text(`Dicetak : ${tglCetak}`, 3, currentY); currentY += 4;
        let cbText = targetCabang || 'Semua Cabang';
        if(cbText.length > 25) cbText = cbText.substring(0, 25) + '..';
        doc.text(`Cabang  : ${cbText}`, 3, currentY); currentY += 4;

        doc.setLineWidth(0.4); doc.line(3, currentY, 55, currentY); currentY += 5;
        doc.setFontSize(9.5); doc.setFont("helvetica", "bold");
        doc.text("1. RINCIAN PER ADONAN", 3, currentY); currentY += 5;
        
        doc.setFontSize(8.5);
        if(harianChecklist.length === 0) {
            doc.setFont("helvetica", "italic"); doc.text("- Kosong", 5, currentY); currentY += 5;
        } else {
            harianChecklist.forEach(chk => {
                let jam = chk.waktu_generate ? chk.waktu_generate.split(' ')[1] || "" : "";
                doc.setFont("helvetica", "bold");
                doc.text(`${chk.no} | ${jam}`, 3, currentY); currentY += 4;
                doc.setFont("helvetica", "normal");
                let nProd = chk.prod || "Bolu";
                if(nProd.length > 22) nProd = nProd.substring(0, 22) + '..';
                doc.text(`  > ${nProd}`, 3, currentY);
                doc.text(`${chk.qty} Lyg`, 55, currentY, {align: 'right'});
                currentY += 5;
            });
        }

        doc.setLineWidth(0.2); doc.setLineDashPattern([1, 1], 0); doc.line(3, currentY, 55, currentY); currentY += 5; doc.setLineDashPattern([], 0);
        doc.setFontSize(9.5); doc.setFont("helvetica", "bold");
        doc.text("2. TOTAL PRODUKSI BOLU", 3, currentY); currentY += 5;

        doc.setFontSize(8.5); doc.setFont("helvetica", "normal");
        let keysBolu = Object.keys(rekapBolu);
        if(keysBolu.length === 0) {
            doc.setFont("helvetica", "italic"); doc.text("- Kosong", 5, currentY); currentY += 5;
        } else {
            keysBolu.forEach(k => {
                let nBolu = k; if(nBolu.length > 22) nBolu = nBolu.substring(0,22) + '..';
                doc.text(nBolu, 3, currentY);
                doc.text(`${rekapBolu[k]} Lyg`, 55, currentY, {align: 'right'});
                currentY += 5;
            });
        }

        doc.setLineWidth(0.2); doc.setLineDashPattern([1, 1], 0); doc.line(3, currentY, 55, currentY); currentY += 5; doc.setLineDashPattern([], 0);
        doc.setFontSize(9.5); doc.setFont("helvetica", "bold");
        doc.text("3. TOTAL GABUNGAN BAHAN", 3, currentY); currentY += 5;

        doc.setFontSize(8.5); doc.setFont("helvetica", "normal");
        if(formattedBahan.length === 0) {
            doc.setFont("helvetica", "italic"); doc.text("- Kosong", 5, currentY); currentY += 5;
        } else {
            formattedBahan.forEach(b => {
                let nBahan = b.nama; if(nBahan.length > 18) nBahan = nBahan.substring(0,18) + '..';
                doc.text(nBahan, 3, currentY);
                doc.setFont("helvetica", "bold");
                doc.text(b.nilai, 55, currentY, {align: 'right'});
                doc.setFont("helvetica", "normal");
                currentY += 5;
            });
        }

        currentY += 2;
        doc.setLineWidth(0.4); doc.line(3, currentY, 55, currentY); currentY += 5;

        doc.setFontSize(8); doc.setFont("helvetica", "italic");
        doc.text("Selesai Rekap Laporan Harian", 29, currentY, {align: 'center'});

        doc.save(`Rekap_Produksi_${targetDate}.pdf`);
        if (typeof hideLoading === 'function') hideLoading();
        if (typeof showToast === 'function') showToast("Struk Laporan Harian Diunduh!", "success");

    }, 800);
}

function showToast(msg, type='success') {
    const container = document.getElementById('toast-container');
    if(!container) return;
    
    container.style.zIndex = "999999"; 
    
    const toast = document.createElement('div'); 
    toast.className = `toast ${type}`; 
    toast.innerHTML = `<i class="fas ${type==='success'?'fa-check-circle':(type==='accent'?'fa-bell':'fa-exclamation-circle')}"></i> ${msg}`;
    container.appendChild(toast); 
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => { 
        toast.classList.remove('show'); 
        setTimeout(() => toast.remove(), 400); 
    }, 3000);
}

let deleteActionCallback = null;
function confirmDelete(message, callback) {
    let msgEl = document.getElementById('confirm-msg');
    if(msgEl) msgEl.innerText = message; 
    deleteActionCallback = callback;
    const modal = document.getElementById('confirm-modal'); 
    if(modal) { 
        modal.style.zIndex = "99999"; 
        modal.style.display = 'flex'; 
        requestAnimationFrame(()=> modal.classList.add('show')); 
    }
}
document.getElementById('btn-confirm-delete')?.addEventListener('click', () => {
    if(deleteActionCallback) deleteActionCallback(); 
    tutupModal('confirm-modal'); 
});

function validateNumInput(element) { 
    if(element.value === '' || isNaN(element.value)) { 
        element.value = 0; element.classList.add('invalid'); 
    } else { 
        element.classList.remove('invalid'); 
    } 
    return (typeof getVal === 'function') ? getVal(element.value) : parseFloat(element.value) || 0; 
}

function bukaActivityLog() {
    if(!isFirebaseReady) return showToast("Log aktivitas memerlukan koneksi Cloud", "error");
    
    showLoading("Mengunduh Log...");
    db.collection('bolu_sakinah_log').orderBy('timestamp', 'desc').limit(20).get().then(snap => {
        let html = '<ul style="list-style:none; padding:0; margin:0;">';
        if(snap.empty) {
            html += '<li style="text-align:center; color:var(--text-muted); padding: 30px 20px; font-weight: 600;"><i class="fas fa-folder-open" style="font-size: 30px; color: var(--border); margin-bottom: 15px; display: block;"></i>Belum ada data aktivitas.</li>';
        }
        
        snap.forEach(doc => {
            let d = doc.data(); 
            let docId = doc.id; 
            let time = d.timestamp ? new Date(d.timestamp.toDate()).toLocaleString('id-ID') : d.date;
            let bgColor = d.action === 'DELETE' ? 'var(--danger)' : (d.action === 'CREATE' ? 'var(--secondary)' : 'var(--primary)');
            let txtColor = d.action === 'CREATE' ? 'var(--primary)' : 'var(--surface)';
            if (d.action === 'INTEGRATION') txtColor = 'var(--secondary)'; 
            html += `
            <li style="padding: 15px 0; border-bottom: 1px dashed var(--border); display: flex; justify-content: space-between; align-items: center; gap: 15px;">
                <div style="flex: 1; line-height: 1.5;">
                    <strong style="color:${txtColor}; background:${bgColor}; padding:3px 8px; border-radius:6px; font-size:10px; letter-spacing:0.5px;">${d.action}</strong>
                    <span style="font-size: 13px; font-weight: 600; color: var(--primary); margin-left: 8px;">${escapeHTML(d.note || "")}</span>
                    <br>
                    <small style="color:var(--text-muted); display:inline-block; margin-top:6px; font-weight:700;"><i class="far fa-clock"></i> ${time}</small>
                </div>
                <button onclick="hapusLogAktivitas('${docId}')" style="background: #fee2e2; color: #ef4444; border: 1px solid #fca5a5; padding: 10px; border-radius: 8px; cursor: pointer; flex-shrink: 0; transition: 0.2s;" title="Hapus Log Ini">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </li>`;
        }); 
        html += '</ul>';
        
        let logContent = document.getElementById('activity-log-content');
        if(logContent) logContent.innerHTML = html; 
        hideLoading();
        let modalLog = document.getElementById('activity-modal');
        if(modalLog) { modalLog.style.display = 'flex'; requestAnimationFrame(() => modalLog.classList.add('show')); }
    }).catch(e => { 
        hideLoading(); 
        showToast("Gagal memuat log", "error"); 
    });
}

function hapusLogAktivitas(docId) {
    confirmDelete("Hapus baris catatan aktivitas ini secara permanen?", () => {
        if(!isFirebaseReady) return showToast("Penghapusan memerlukan koneksi Cloud", "error");
        
        showLoading("Menghapus log...");
        db.collection('bolu_sakinah_log').doc(docId).delete().then(() => {
            bukaActivityLog(); 
            showToast("Log aktivitas berhasil dibersihkan!", "success");
        }).catch(e => {
            hideLoading();
            showToast("Gagal menghapus log dari server.", "error");
            console.error(e);
        });
    });
}

let pesananDebounceTimer;
function debouncedRenderPesanan() { clearTimeout(pesananDebounceTimer); pesananDebounceTimer = setTimeout(() => { if(typeof renderPesanan === 'function') renderPesanan(); }, 400); }

let checklistDebounceTimer;
function debouncedRenderChecklist() { clearTimeout(checklistDebounceTimer); checklistDebounceTimer = setTimeout(() => { if(typeof renderChecklistHistory === 'function') renderChecklistHistory(); }, 400); }

let bahanDebounceTimer;
function debouncedRenderListManageBahan() { clearTimeout(bahanDebounceTimer); bahanDebounceTimer = setTimeout(renderListManageBahan, 400); }

function bukaPage(pageId, element) { 
    document.querySelectorAll('.page-container').forEach(p => p.classList.remove('active')); 
    let pIdEl = document.getElementById(pageId);
    if(pIdEl) pIdEl.classList.add('active'); 
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(nav => nav.classList.remove('active')); 
    
    if(element) element.classList.add('active'); 

    if (pageId === 'page-dashboard') {
        if (typeof renderLaporanLabaRugi === 'function') renderLaporanLabaRugi();
        if (typeof renderNeraca === 'function') renderNeraca();
    } else if (pageId === 'page-buku-keuangan') {
        if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
    } else if (pageId === 'page-stok') {
        if (typeof renderListManageBahan === 'function') renderListManageBahan(); 
    } else if (pageId === 'page-penjualan') {
        if (typeof renderPenjualan === 'function') renderPenjualan(); 
    } else if (pageId === 'page-pesanan') {
        if (typeof renderPesanan === 'function') renderPesanan();
    } else if (pageId === 'page-checklist') {
        if (typeof renderChecklistHistory === 'function') renderChecklistHistory();
    }else if (pageId === 'page-otorisasi-stok') {
        if (typeof renderRiwayatOtpStok === 'function') renderRiwayatOtpStok();
    }
    window.scrollTo(0, 0); 
}
window.onload = () => { 
    let waktuLokal = typeof getTanggalLokal === 'function' ? getTanggalLokal() : new Date().toISOString();
    let currentMonthStr = waktuLokal.slice(0,7); 
    let todayStrObj = waktuLokal.slice(0,10);
    
    if(document.getElementById('filter-bulan')) document.getElementById('filter-bulan').value = currentMonthStr; 
    if(document.getElementById('filter-date-pesanan')) document.getElementById('filter-date-pesanan').value = todayStrObj;
    if(document.getElementById('filter-date-penjualan')) document.getElementById('filter-date-penjualan').value = todayStrObj;
    if(document.getElementById('filter-date-checklist')) document.getElementById('filter-date-checklist').value = todayStrObj;
    if(document.getElementById('log-tanggal')) document.getElementById('log-tanggal').value = todayStrObj;
    if(document.getElementById('chk-tanggal')) document.getElementById('chk-tanggal').value = todayStrObj;

    document.querySelectorAll('input[type="number"]').forEach(input => {
        input.setAttribute('inputmode', 'numeric');
        input.setAttribute('pattern', '[0-9]*');
    });
    
    loadData(); 
    if(typeof setupActivityListeners === 'function') setupActivityListeners();
};

let deferredPrompt;
let newWorker;
let swRegistration;
let isAppInstalled = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;

function updatePwaUI() {
    const mainContainer = document.getElementById('pwa-manager-container');
    const installView = document.getElementById('pwa-install-view');
    const updateView = document.getElementById('pwa-update-view');
    const btnUpdate = document.getElementById('btn-check-update');
    const updateModal = document.getElementById('pwa-update-modal');
    if (newWorker && newWorker.state === 'installed' && updateModal) {
        if (typeof isiReleaseNotes === 'function') isiReleaseNotes();
        updateModal.style.display = 'flex';
        setTimeout(() => updateModal.classList.add('show'), 50);
    }

    if (mainContainer && installView && updateView) {
        mainContainer.style.display = 'block';

        if (!isAppInstalled && deferredPrompt) {
            installView.style.display = 'block';
            updateView.style.display = 'none';
        } else {
            installView.style.display = 'none';
            updateView.style.display = 'block';

            if (newWorker && newWorker.state === 'installed') {
                if (btnUpdate) {
                    btnUpdate.innerHTML = '<i class="fas fa-download"></i> Install Pembaruan';
                    btnUpdate.className = 'btn btn-primary';
                    btnUpdate.onclick = applyPwaUpdate;
                }
            } else {
                if (btnUpdate) {
                    btnUpdate.innerHTML = '<i class="fas fa-search"></i> Periksa Pembaruan';
                    btnUpdate.className = 'btn btn-success';
                    btnUpdate.onclick = checkForPwaUpdate;
                }
            }
        }
    }
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    updatePwaUI();
});

function installPWA() {
    if (!deferredPrompt) return showToast("Sistem tidak mendukung install.", "error");
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') showToast("Mengunduh aplikasi...", "success");
        deferredPrompt = null;
        updatePwaUI();
    });
}

window.addEventListener('appinstalled', (evt) => {
    isAppInstalled = true;
    deferredPrompt = null;
    updatePwaUI();
    showToast("Aplikasi berhasil dipasang di HP!", "success");
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').then(reg => {
            swRegistration = reg;
            reg.update();

            if (reg.waiting) { newWorker = reg.waiting; updatePwaUI(); }
            
            reg.addEventListener('updatefound', () => {
                const installingWorker = reg.installing;
                installingWorker.addEventListener('statechange', () => {
                    if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        newWorker = installingWorker;
                        updatePwaUI(); 
                    }
                });
            });
        }).catch(err => console.warn('PWA Gagal:', err));
    });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) { window.location.reload(); refreshing = true; }
    });
}

function checkForPwaUpdate() {
    const btnUpdate = document.getElementById('btn-check-update');
    if(btnUpdate) {
        btnUpdate.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Memeriksa...';
        btnUpdate.disabled = true;
    }

    if (!navigator.onLine) {
        showToast("Koneksi internet terputus!", "error");
        if(btnUpdate) {
            btnUpdate.innerHTML = '<i class="fas fa-wifi"></i> Offline';
            setTimeout(() => { btnUpdate.disabled = false; updatePwaUI(); }, 2500);
        }
        return;
    }

    if ('serviceWorker' in navigator) {
        fetch('./sw.js', { cache: 'no-store' }).then(() => {
            return navigator.serviceWorker.register('./sw.js');
        }).then(reg => {
            swRegistration = reg;
            return reg.update(); 
        }).then(() => {
            setTimeout(() => { 
                if (newWorker && newWorker.state === 'installed') {
                    updatePwaUI();
                    showToast("Pembaruan ditemukan! Silakan install.", "success");
                } else {
                    if(btnUpdate) {
                        btnUpdate.innerHTML = '<i class="fas fa-check-circle"></i> Sudah Versi Terbaru';
                        btnUpdate.className = 'btn';
                        btnUpdate.style.cssText = 'width: 100%; height: 45px; font-size: 14px; background: var(--surface); color: var(--primary); border: 2px solid var(--border); box-shadow: none;';
                        
                        setTimeout(() => {
                            btnUpdate.disabled = false;
                            btnUpdate.style.cssText = 'width: 100%; height: 45px; font-size: 14px; box-shadow: 0 4px 15px rgba(185,255,102,0.4);';
                            updatePwaUI(); 
                        }, 3000);
                    }
                }
            }, 1500);
        }).catch((err) => {
            console.warn("Pengecekan update diblokir Android:", err);
            if(btnUpdate) {
                btnUpdate.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Gagal Memeriksa';
                setTimeout(() => { btnUpdate.disabled = false; updatePwaUI(); }, 2000);
            }
        });
    } else {
        showToast("Mode Aplikasi tidak aktif", "error");
        if(btnUpdate) btnUpdate.disabled = false;
        updatePwaUI();
    }
}

function applyPwaUpdate() {
    const btnUpdate = document.getElementById('btn-check-update');
    const btnForceUpdate = document.getElementById('btn-force-update');
    
    if(btnUpdate) {
        btnUpdate.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menginstall...';
        btnUpdate.disabled = true;
    }
    if(btnForceUpdate) {
        btnForceUpdate.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sedang Memperbarui...';
        btnForceUpdate.disabled = true;
    }
    
    if (newWorker) {
        newWorker.postMessage({ type: 'SKIP_WAITING' });
    }
    setTimeout(() => {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistrations().then(function(registrations) {
                for(let registration of registrations) {
                    registration.unregister();
                }
                window.location.replace(window.location.pathname + '?v=' + new Date().getTime());
            });
        } else {
            window.location.replace(window.location.pathname + '?v=' + new Date().getTime());
        }
    }, 1500);
}

function goHome() {
    if (!sesiAktif) return;
    let targetPage = sesiAktif.role === 'owner' ? 'page-home' : 'page-home';
    let targetBtn = null;
    document.querySelectorAll('.nav-item').forEach(btn => {
        if (btn.getAttribute('onclick') && btn.getAttribute('onclick').includes(targetPage)) {
            targetBtn = btn;
        }
    });
    bukaPage(targetPage, targetBtn);
}

async function isiReleaseNotes() {
    const ul = document.getElementById('release-notes-list');
    if (!ul) return;
    ul.innerHTML = '<li style="list-style: none; color: var(--text-muted);"><i class="fas fa-spinner fa-spin"></i> Mengecek catatan update terbaru...</li>';

    try {
        const respon = await fetch('./version.json?t=' + new Date().getTime());
        if (respon.ok) {
            const data = await respon.json();
            let htmlNotes = `<li style="color: var(--primary); font-weight: 900; list-style: none; margin-left: -20px; margin-bottom: 10px; border-bottom: 2px dashed var(--border); padding-bottom: 5px;">Update ${escapeHTML(data.versi || "")} (${escapeHTML(data.tanggal || "")})</li>`;
            if(data.fitur && Array.isArray(data.fitur)) {
                data.fitur.forEach(note => { htmlNotes += `<li style="margin-bottom: 6px;">${escapeHTML(note)}</li>`; });
            }
            ul.innerHTML = htmlNotes;
        } else {
            ul.innerHTML = '<li>Pembaruan sistem minor untuk stabilitas dan keamanan.</li>';
        }
    } catch (error) {
        ul.innerHTML = '<li>Pembaruan sistem minor untuk performa. (Gagal memuat catatan detail)</li>';
    }
}

function scrollKeFormBaru(idContainer) {
    setTimeout(() => {
        const container = document.getElementById(idContainer);
        if (container && container.firstElementChild) {
            container.firstElementChild.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, 100);
}

const offlineBanner = document.createElement('div');
offlineBanner.id = 'offline-banner';
offlineBanner.innerHTML = '<i class="fas fa-wifi" style="text-decoration: line-through; margin-right: 8px;"></i> Tidak ada koneksi internet. Mode offline aktif.';
offlineBanner.style.display = 'none'; 
document.body.appendChild(offlineBanner);

window.addEventListener('online', () => {
    offlineBanner.classList.remove('show');
    setTimeout(() => offlineBanner.style.display = 'none', 300);
    document.body.classList.remove('is-offline');
    showToast("Internet kembali terhubung. Sinkronisasi berjalan...", "success");
});

window.addEventListener('offline', () => {
    offlineBanner.style.display = 'block';
    setTimeout(() => offlineBanner.classList.add('show'), 50);
    document.body.classList.add('is-offline');
});

if (!navigator.onLine) {
    offlineBanner.style.display = 'block';
    setTimeout(() => offlineBanner.classList.add('show'), 50);
    document.body.classList.add('is-offline');
}

let _tabBerandaAktif = 'dashboard';
let _dashCabangAktif = 'semua';
let _dashPeriodeTop = 'bulan';
let _carouselTimers = {};

window.bukaTabBeranda = function(tabName) {
    _tabBerandaAktif = tabName || 'dashboard';
    if (typeof bukaPage === 'function') bukaPage('page-home', null);

    const tabDash = document.getElementById('home-tab-dashboard');
    const tabMenu = document.getElementById('home-tab-menu');
    const btnDash = document.getElementById('btn-pill-dashboard');
    const btnMenu = document.getElementById('btn-pill-menu');

    if (tabDash) tabDash.style.display = (_tabBerandaAktif === 'dashboard') ? 'block' : 'none';
    if (tabMenu) tabMenu.style.display = (_tabBerandaAktif === 'menu') ? 'block' : 'none';
    if (btnDash) btnDash.classList.toggle('active', _tabBerandaAktif === 'dashboard');
    if (btnMenu) btnMenu.classList.toggle('active', _tabBerandaAktif === 'menu');

    if (_tabBerandaAktif === 'dashboard') {
        renderDashboardAnalitik();
    } else {
        hentikanAutoSlideCarousel();
    }
};

window.ubahCabangDashboard = function(val) {
    _dashCabangAktif = val || 'semua';
    filterCabangOwnerAktif = (_dashCabangAktif === 'semua') ? '' : _dashCabangAktif;
    let cTxt = document.getElementById('home-cabang-text');
    if (cTxt) cTxt.innerText = (_dashCabangAktif === 'semua') ? 'Semua Cabang' : _dashCabangAktif;
    renderDashboardAnalitik();
};

window.setPeriodeTopProduk = function(val) {
    _dashPeriodeTop = val || 'bulan';
    renderDashboardAnalitik();
};

function hentikanAutoSlideCarousel() {
    Object.keys(_carouselTimers).forEach(k => {
        clearInterval(_carouselTimers[k]);
        delete _carouselTimers[k];
    });
}

window.geserCarouselKe = function(trackId, idx) {
    const track = document.getElementById(trackId);
    if (!track) return;
    const w = track.clientWidth + 12;
    track.scrollTo({ left: idx * w, behavior: 'smooth' });
};

function pasangControllerCarousel(trackId, dotsId, intervalMs) {
    const track = document.getElementById(trackId);
    const dotsWrap = document.getElementById(dotsId);
    if (!track || !dotsWrap) return;

    const slides = track.querySelectorAll('.bs-slide-card');
    const total = slides.length;
    if (total <= 1) {
        dotsWrap.innerHTML = '';
        return;
    }

    dotsWrap.innerHTML = Array.from({ length: total }).map((_, i) =>
        `<button type="button" class="bs-dot ${i === 0 ? 'active' : ''}" onclick="geserCarouselKe('${trackId}', ${i})" aria-label="Slide ${i + 1}"></button>`
    ).join('');

    let pausedUntil = 0;
    const syncDots = () => {
        const w = track.clientWidth + 12;
        if (w <= 0) return;
        const activeIdx = Math.max(0, Math.min(total - 1, Math.round(track.scrollLeft / w)));
        dotsWrap.querySelectorAll('.bs-dot').forEach((d, i) => d.classList.toggle('active', i === activeIdx));
    };

    track.onscroll = () => syncDots();
    track.ontouchstart = () => { pausedUntil = Date.now() + 10000; };
    track.onpointerdown = () => { pausedUntil = Date.now() + 10000; };

    if (_carouselTimers[trackId]) clearInterval(_carouselTimers[trackId]);
    _carouselTimers[trackId] = setInterval(() => {
        const homeEl = document.getElementById('page-home');
        if (!homeEl || !homeEl.classList.contains('active') || _tabBerandaAktif !== 'dashboard') return;
        if (Date.now() < pausedUntil) return;

        const w = track.clientWidth + 12;
        if (w <= 0) return;
        const curr = Math.round(track.scrollLeft / w);
        const next = (curr + 1) % total;
        track.scrollTo({ left: next * w, behavior: 'smooth' });
    }, intervalMs);
}

function formatRingkasRp(num) {
    const abs = Math.abs(num || 0);
    if (abs >= 1000000000) return (num / 1000000000).toFixed(1).replace('.0', '') + 'M';
    if (abs >= 1000000) return (num / 1000000).toFixed(1).replace('.0', '') + 'jt';
    if (abs >= 1000) return Math.round(num / 1000) + 'rb';
    return String(Math.round(num || 0));
}

function buatSvgLineChart(labels, values) {
    const maxVal = Math.max(...values, 1);
    const width = 320;
    const height = 120;
    const padX = 20;
    const padTop = 22;
    const padBottom = 26;
    const usableW = width - padX * 2;
    const usableH = height - padTop - padBottom;
    const stepX = values.length > 1 ? usableW / (values.length - 1) : 0;

    const pts = values.map((v, i) => {
        const x = padX + i * stepX;
        const y = padTop + usableH - ((v / maxVal) * usableH);
        return { x, y, v, lbl: labels[i] };
    });

    const polyPoints = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPoints = `${padX},${padTop + usableH} ${polyPoints} ${padX + usableW},${padTop + usableH}`;

    const dotsSvg = pts.map((p, i) => {
        const isLast = i === pts.length - 1;
        return `
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isLast ? 5.5 : 4}" fill="${isLast ? '#B9FF66' : '#191A23'}" stroke="#191A23" stroke-width="2" />
            <text x="${p.x.toFixed(1)}" y="${Math.max(11, p.y - 8).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="800" fill="#475569">${p.v > 0 ? formatRingkasRp(p.v) : ''}</text>
            <text x="${p.x.toFixed(1)}" y="${height - 6}" text-anchor="middle" font-size="9.5" font-weight="${isLast ? '900' : '700'}" fill="${isLast ? '#191A23' : '#64748b'}">${p.lbl}</text>
        `;
    }).join('');

    return `
        <svg viewBox="0 0 ${width} ${height}" style="width: 100%; height: 145px; display: block;">
            <defs>
                <linearGradient id="bsLimeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#B9FF66" stop-opacity="0.55" />
                    <stop offset="100%" stop-color="#B9FF66" stop-opacity="0.02" />
                </linearGradient>
            </defs>
            <polygon points="${areaPoints}" fill="url(#bsLimeGrad)" />
            <polyline fill="none" stroke="#191A23" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}" />
            ${dotsSvg}
        </svg>
    `;
}

function buatBarChartHtml(labels, values) {
    const maxVal = Math.max(...values, 1);
    return `
        <div class="bs-bar-chart">
            ${values.map((v, i) => {
                const pct = Math.max(v > 0 ? 10 : 3, Math.round((v / maxVal) * 100));
                const isLast = i === values.length - 1;
                return `
                    <div class="bs-bar-col ${isLast ? 'highlight' : ''}">
                        <span class="bs-bar-val">${v > 0 ? formatRingkasRp(v) : '0'}</span>
                        <div class="bs-bar-track">
                            <div class="bs-bar-fill" style="height: ${pct}%;"></div>
                        </div>
                        <span class="bs-bar-lbl">${labels[i]}</span>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

function ambilStokAman(item, targetCabang) {
    if (!item) return 0;
    if (item.stokPerCabang && typeof item.stokPerCabang === 'object') {
        if (targetCabang === 'semua') {
            return Object.values(item.stokPerCabang).reduce((s, v) => s + (parseFloat(v) || 0), 0);
        }
        return parseFloat(item.stokPerCabang[targetCabang]) || 0;
    }
    if (item.stokCabang && typeof item.stokCabang === 'object') {
        if (targetCabang === 'semua') {
            return Object.values(item.stokCabang).reduce((s, v) => s + (parseFloat(v) || 0), 0);
        }
        return parseFloat(item.stokCabang[targetCabang]) || 0;
    }
    return parseFloat(item.stok) || 0;
}

window.renderHomeMenu = function() {
    if (!sesiAktif) return;

    const isOwner = sesiAktif.role === 'owner';
    let uTxt = document.getElementById('home-user-text');
    let cTxt = document.getElementById('home-cabang-text');
    let selCabang = document.getElementById('dash-filter-cabang');
    let lockedCabang = document.getElementById('dash-cabang-locked');

    if (uTxt) uTxt.innerText = sesiAktif.username;

    if (isOwner) {
        if (selCabang) {
            selCabang.style.display = 'block';
            const opts = ['<option value="semua">Semua Cabang</option>']
                .concat((typeof daftarCabang !== 'undefined' ? daftarCabang : []).map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`));
            selCabang.innerHTML = opts.join('');
            selCabang.value = _dashCabangAktif;
        }
        if (lockedCabang) lockedCabang.style.display = 'none';
        if (cTxt) cTxt.innerText = (_dashCabangAktif === 'semua') ? 'Semua Cabang' : _dashCabangAktif;
    } else {
        _dashCabangAktif = sesiAktif.cabang || 'Pusat Tasikmalaya';
        if (selCabang) selCabang.style.display = 'none';
        if (lockedCabang) {
            lockedCabang.style.display = 'block';
            lockedCabang.innerText = _dashCabangAktif;
        }
        if (cTxt) cTxt.innerText = _dashCabangAktif;
    }

    // Pastikan omset card di halaman penjualan sesuai role
    let omsetCard = document.getElementById('omset-global-card');
    if (omsetCard) omsetCard.style.display = isOwner ? 'flex' : 'none';

    // Render Tab Menu Terkelompok (Grid 4 Kolom)
    const menuContainer = document.getElementById('home-menu-sections');
    if (menuContainer) {
        const kategoriMenu = [
            {
                judul: 'Operasional Harian',
                icon: 'fa-store',
                ownerOnly: false,
                items: [
                    { name: 'Kasir Jual', icon: 'fa-cash-register', bg: '#b9ff66', onclick: "bukaPage('page-penjualan', null)" },
                    { name: 'Pesanan', icon: 'fa-clipboard-list', bg: '#e0f2fe', onclick: "bukaPage('page-pesanan', null)" },
                    { name: 'Cek Stok', icon: 'fa-boxes', bg: '#fef08a', onclick: "bukaPage('page-stok', null)" },
                    { name: 'Checklist', icon: 'fa-clipboard-check', bg: '#f3e8ff', onclick: "bukaPage('page-checklist', null)" },
                    { name: 'Absensi', icon: 'fa-fingerprint', bg: '#bae6fd', onclick: "bukaPage('page-absensi', null); if(typeof renderAbsensi==='function') renderAbsensi();" }
                ]
            },
            {
                judul: 'Keuangan & Laporan',
                icon: 'fa-wallet',
                ownerOnly: true,
                items: [
                    { name: 'Buku Kas', icon: 'fa-wallet', bg: '#fee2e2', onclick: "bukaPage('page-buku-keuangan', null)" },
                    { name: 'Laba & Aset', icon: 'fa-chart-pie', bg: '#ccfbf1', onclick: "bukaPage('page-dashboard', null)" },
                    { name: 'Beli Bahan', icon: 'fa-shopping-cart', bg: '#ffedd5', onclick: "bukaPage('page-hpp', null)" },
                    { name: 'Bagi Upah', icon: 'fa-coins', bg: '#fef3c7', onclick: "bukaPage('page-upah', null); if(typeof persiapanHalamanUpah==='function') persiapanHalamanUpah();" }
                ]
            },
            {
                judul: 'Kontrol & Master Data',
                icon: 'fa-sliders-h',
                ownerOnly: true,
                items: [
                    { name: 'Izin Stok', icon: 'fa-key', bg: '#fecaca', onclick: "bukaPage('page-otorisasi-stok', null)" },
                    { name: 'Pegawai', icon: 'fa-user-shield', bg: '#e9d5ff', onclick: "if(typeof bukaHalamanAdmin==='function') bukaHalamanAdmin();" },
                    { name: 'Master Data', icon: 'fa-database', bg: '#e2e8f0', onclick: "bukaPage('page-pengaturan', null)" },
                    { name: 'Jam Kerja', icon: 'fa-business-time', bg: '#bae6fd', onclick: "if(typeof bukaModalPengaturanAbsen==='function') bukaModalPengaturanAbsen();" }
                ]
            }
        ];

        menuContainer.innerHTML = kategoriMenu
            .filter(kat => !kat.ownerOnly || isOwner)
            .map(kat => `
                <div class="bs-menu-card">
                    <div class="bs-menu-section-title">
                        <i class="fas ${kat.icon}"></i> ${kat.judul}
                    </div>
                    <div class="bs-menu-grid-4">
                        ${kat.items.map(it => `
                            <div class="bs-menu-tile" onclick="${it.onclick}">
                                <div class="bs-tile-icon" style="background: ${it.bg}; color: var(--primary);">
                                    <i class="fas ${it.icon}"></i>
                                </div>
                                <span>${it.name}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `).join('');
    }

    // Render Aksi Cepat ("Buat Transaksi Baru")
    const quickWrap = document.getElementById('home-quick-actions');
    if (quickWrap) {
        const quickItems = [
            { name: 'Penjualan', icon: 'fa-plus-circle', bg: '#dcfce7', color: '#15803d', onclick: "bukaPage('page-penjualan', null); if(typeof tambahPenjualan==='function') tambahPenjualan();" },
            { name: 'Pesanan', icon: 'fa-calendar-plus', bg: '#e0f2fe', color: '#0369a1', onclick: "bukaPage('page-pesanan', null); if(typeof tambahPesanan==='function') tambahPesanan();" },
            { name: 'Produksi', icon: 'fa-blender', bg: '#f3e8ff', color: '#7e22ce', onclick: "bukaPage('page-checklist', null);" },
            isOwner
                ? { name: 'Catat Kas', icon: 'fa-money-bill-wave', bg: '#fef3c7', color: '#b45309', onclick: "if(typeof bukaHalamanCatatTransaksi==='function') bukaHalamanCatatTransaksi('Pengeluaran');" }
                : { name: 'Absen Saya', icon: 'fa-fingerprint', bg: '#bae6fd', color: '#0369a1', onclick: "bukaPage('page-absensi', null); if(typeof renderAbsensi==='function') renderAbsensi();" }
        ];

        quickWrap.innerHTML = quickItems.map(q => `
            <div class="bs-menu-tile" onclick="${q.onclick}">
                <div class="bs-tile-icon" style="background: ${q.bg}; color: ${q.color};">
                    <i class="fas ${q.icon}"></i>
                </div>
                <span>${q.name}</span>
            </div>
        `).join('');
    }

    // Sinkronkan tampilan tab aktif
    const tabDash = document.getElementById('home-tab-dashboard');
    const tabMenu = document.getElementById('home-tab-menu');
    const btnDash = document.getElementById('btn-pill-dashboard');
    const btnMenu = document.getElementById('btn-pill-menu');
    if (tabDash) tabDash.style.display = (_tabBerandaAktif === 'dashboard') ? 'block' : 'none';
    if (tabMenu) tabMenu.style.display = (_tabBerandaAktif === 'menu') ? 'block' : 'none';
    if (btnDash) btnDash.classList.toggle('active', _tabBerandaAktif === 'dashboard');
    if (btnMenu) btnMenu.classList.toggle('active', _tabBerandaAktif === 'menu');

    renderDashboardAnalitik();
};

window.updateHeroWidget = function() {
    renderDashboardAnalitik();
};

window.renderDashboardAnalitik = function() {
    if (!sesiAktif) return;
    const kpiTrack = document.getElementById('carousel-kpi-track');
    const chartTrack = document.getElementById('carousel-chart-track');
    const radarWrap = document.getElementById('dash-radar-wrapper');
    if (!kpiTrack || !chartTrack) return;

    const isOwner = sesiAktif.role === 'owner';
    const targetCabang = isOwner ? _dashCabangAktif : (sesiAktif.cabang || 'Pusat Tasikmalaya');
    const matchCabang = (c) => (targetCabang === 'semua' || !targetCabang) ? true : (c === targetCabang);
    const fmtRp = (v) => (typeof rp === 'function') ? rp(Math.round(v || 0)) : ('Rp ' + Math.round(v || 0).toLocaleString('id-ID'));

    const todayIso = (typeof getTanggalLokal === 'function') ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const todayDateObj = new Date(todayIso + 'T00:00:00');
    const getOffsetIso = (deltaDays) => {
        const d = new Date(todayDateObj);
        d.setDate(d.getDate() + deltaDays);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    };
    const yesterdayIso = getOffsetIso(-1);
    const bulanIniStr = todayIso.slice(0, 7);

    const listJual = (typeof penjualan !== 'undefined' ? penjualan : []).filter(j => matchCabang(j.cabang));
    const listPesan = (typeof pesanan !== 'undefined' ? pesanan : []).filter(p => matchCabang(p.cabang));
    const listChk = (typeof checklistHistory !== 'undefined' ? checklistHistory : []).filter(c => matchCabang(c.cabang));

    // Operasional hari ini (dipakai Owner & Pegawai)
    const antreanHariIni = listPesan.filter(p => p.tgl === todayIso).length;
    const loyangHariIni = listChk.filter(c => c.tgl === todayIso).reduce((s, c) => s + (parseFloat(c.qty) || 0), 0);

    // ==================================================
    // 1. CAROUSEL KPI ATAS
    // ==================================================
    if (isOwner) {
        // Refresh saldo Buku Keuangan secara senyap agar angka Kas/Bank 100% sinkron
        try { if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan(); } catch (e) {}
        const saldoKasTxt = document.getElementById('fin-saldo-kas')?.innerText || 'Rp 0';
        const saldoBankTxt = document.getElementById('fin-saldo-bank')?.innerText || 'Rp 0';

        // Slide 1: Penjualan Hari Ini vs Kemarin + Kas/Bank
        const omsetHariIni = listJual.filter(j => j.tgl === todayIso).reduce((s, j) => s + (parseFloat(j.total) || 0), 0);
        const omsetKemarin = listJual.filter(j => j.tgl === yesterdayIso).reduce((s, j) => s + (parseFloat(j.total) || 0), 0);
        let pctBadge = '<span class="bs-slide-badge lime">Hari Ini</span>';
        if (omsetKemarin > 0) {
            const diffPct = Math.round(((omsetHariIni - omsetKemarin) / omsetKemarin) * 100);
            pctBadge = `<span class="bs-slide-badge ${diffPct >= 0 ? 'up' : 'down'}">${diffPct >= 0 ? '+' : ''}${diffPct}% vs Kemarin</span>`;
        }

        // Slide 2: Pantauan Piutang (Baru <= 7 hari vs Lewat 7 hari)
        let piutangTotal = 0, piutangBaru = 0, piutangLewat = 0, notaBelumLunas = 0, totalTagihanAll = 0;
        listJual.forEach(j => {
            totalTagihanAll += (parseFloat(j.total) || 0);
            const sisa = parseFloat(j.sisaBayar) || 0;
            if (sisa > 0) {
                piutangTotal += sisa;
                notaBelumLunas++;
                const tglJual = new Date((j.tgl || todayIso) + 'T00:00:00');
                const umurHari = Math.floor((todayDateObj - tglJual) / 86400000);
                if (umurHari > 7) piutangLewat += sisa;
                else piutangBaru += sisa;
            }
        });
        const rasioLunas = totalTagihanAll > 0 ? Math.max(0, Math.min(100, Math.round(((totalTagihanAll - piutangTotal) / totalTagihanAll) * 100))) : 100;

        // Slide 3: Operasional & Kehadiran Hari Ini
        const pegawaiCabang = (typeof daftarUser !== 'undefined' ? daftarUser : []).filter(u => u.role === 'pegawai' && matchCabang(u.cabang));
        const absenHariIniSet = new Set(
            (typeof dataAbsensi !== 'undefined' ? dataAbsensi : [])
                .filter(a => a.tgl === todayIso && (!a.is_manual || a.status_manual === 'Hadir' || a.status_manual === 'Terlambat'))
                .map(a => a.user)
        );
        const jumlahHadir = pegawaiCabang.filter(p => absenHariIniSet.has(p.username)).length;

        kpiTrack.innerHTML = `
            <div class="bs-slide-card">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-coins"></i> Omset & Saldo Kas</span>
                    ${pctBadge}
                </div>
                <div class="bs-kpi-big">${fmtRp(omsetHariIni)}</div>
                <div class="bs-kpi-split">
                    <div>
                        <div class="bs-kpi-mini-lbl">Kas Tunai</div>
                        <div class="bs-kpi-mini-val">${escapeHTML(saldoKasTxt)}</div>
                    </div>
                    <div>
                        <div class="bs-kpi-mini-lbl">Bank / Transfer</div>
                        <div class="bs-kpi-mini-val">${escapeHTML(saldoBankTxt)}</div>
                    </div>
                </div>
            </div>

            <div class="bs-slide-card" onclick="bukaPage('page-penjualan', null)" style="cursor: pointer;">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-hand-holding-usd"></i> Piutang Usaha</span>
                    <span class="bs-slide-badge ${notaBelumLunas > 0 ? 'down' : 'up'}">${notaBelumLunas} Nota</span>
                </div>
                <div class="bs-kpi-big" style="color: ${piutangTotal > 0 ? '#dc2626' : '#16a34a'};">${fmtRp(piutangTotal)}</div>
                <div class="bs-kpi-split">
                    <div>
                        <div class="bs-kpi-mini-lbl">Aktif (1–7 Hari)</div>
                        <div class="bs-kpi-mini-val">${fmtRp(piutangBaru)}</div>
                    </div>
                    <div>
                        <div class="bs-kpi-mini-lbl" style="color:#dc2626;">Lewat 7 Hari</div>
                        <div class="bs-kpi-mini-val" style="color:#dc2626;">${fmtRp(piutangLewat)}</div>
                    </div>
                </div>
                <div class="bs-progress-bar">
                    <div class="bs-progress-fill" style="width: ${rasioLunas}%; background: ${rasioLunas >= 80 ? '#16a34a' : '#f59e0b'};"></div>
                </div>
            </div>

            <div class="bs-slide-card">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-industry"></i> Operasional Hari Ini</span>
                    <span class="bs-slide-badge lime">Real-Time</span>
                </div>
                <div class="bs-kpi-big">${loyangHariIni} <span style="font-size: 13px; color: #64748b;">Loyang Diproduksi</span></div>
                <div class="bs-kpi-split">
                    <div>
                        <div class="bs-kpi-mini-lbl">Antrean Pesanan</div>
                        <div class="bs-kpi-mini-val">${antreanHariIni} Nota</div>
                    </div>
                    <div>
                        <div class="bs-kpi-mini-lbl">Pegawai Hadir</div>
                        <div class="bs-kpi-mini-val">${jumlahHadir} / ${pegawaiCabang.length} Org</div>
                    </div>
                </div>
            </div>
        `;
    } else {
        // Pegawai: Slide 1 Operasional, Slide 2 Status Absen Pribadi Hari Ini
        const myScans = (typeof dataAbsensi !== 'undefined' ? dataAbsensi : [])
            .filter(a => a.user === sesiAktif.username && a.tgl === todayIso);
        const myManual = myScans.find(r => r.is_manual);
        const scanTimes = myScans.map(r => r.jam_masuk).filter(Boolean).sort();
        const jamMasuk = myManual ? (myManual.jam_masuk || '-') : (scanTimes[0] || '--:--');
        const jamPulang = myManual ? (myManual.jam_pulang || '-') : (scanTimes.length > 1 ? scanTimes[scanTimes.length - 1] : '--:--');
        const statusAbs = myManual ? myManual.status_manual : (scanTimes.length > 0 ? 'Sudah Absen' : 'Belum Absen');

        kpiTrack.innerHTML = `
            <div class="bs-slide-card">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-industry"></i> Operasional Cabang</span>
                    <span class="bs-slide-badge lime">Hari Ini</span>
                </div>
                <div class="bs-kpi-big">${loyangHariIni} <span style="font-size: 13px; color: #64748b;">Loyang Adonan</span></div>
                <div class="bs-kpi-split">
                    <div>
                        <div class="bs-kpi-mini-lbl">Antrean Pesanan</div>
                        <div class="bs-kpi-mini-val">${antreanHariIni} Pemesan</div>
                    </div>
                    <div>
                        <div class="bs-kpi-mini-lbl">Lokasi Cabang</div>
                        <div class="bs-kpi-mini-val" style="font-size:12px;">${escapeHTML(targetCabang)}</div>
                    </div>
                </div>
            </div>

            <div class="bs-slide-card" onclick="bukaPage('page-absensi', null); if(typeof renderAbsensi==='function') renderAbsensi();" style="cursor:pointer;">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-fingerprint"></i> Absensi Saya Hari Ini</span>
                    <span class="bs-slide-badge ${scanTimes.length > 0 || myManual ? 'up' : 'down'}">${escapeHTML(statusAbs)}</span>
                </div>
                <div class="bs-kpi-split" style="border-top: none; padding-top: 4px;">
                    <div>
                        <div class="bs-kpi-mini-lbl">Jam Masuk</div>
                        <div class="bs-kpi-big" style="font-size: 22px; margin: 0;">${jamMasuk}</div>
                    </div>
                    <div>
                        <div class="bs-kpi-mini-lbl">Jam Pulang</div>
                        <div class="bs-kpi-big" style="font-size: 22px; margin: 0;">${jamPulang}</div>
                    </div>
                </div>
            </div>
        `;
    }

    // ==================================================
    // 2. CAROUSEL GRAFIK TREN & PRODUK TERLARIS
    // ==================================================
    const namaHariShort = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const namaBulanShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    // Data 7 Hari Terakhir
    const label7Hari = [];
    const nilaiJual7Hari = [];
    const nilaiProd7Hari = [];
    for (let i = -6; i <= 0; i++) {
        const iso = getOffsetIso(i);
        const dObj = new Date(iso + 'T00:00:00');
        label7Hari.push(i === 0 ? 'Hari ini' : namaHariShort[dObj.getDay()]);
        nilaiJual7Hari.push(listJual.filter(j => j.tgl === iso).reduce((s, j) => s + (parseFloat(j.total) || 0), 0));
        nilaiProd7Hari.push(listChk.filter(c => c.tgl === iso).reduce((s, c) => s + (parseFloat(c.qty) || 0), 0));
    }

    if (isOwner) {
        // Data Mingguan (4 Pekan Bulan Ini)
        const labelMinggu = ['Pekan 1', 'Pekan 2', 'Pekan 3', 'Pekan 4'];
        const nilaiMinggu = [0, 0, 0, 0];
        listJual.forEach(j => {
            if ((j.tgl || '').startsWith(bulanIniStr)) {
                const tglNum = parseInt(j.tgl.slice(8, 10)) || 1;
                const wIdx = Math.min(3, Math.floor((tglNum - 1) / 7));
                nilaiMinggu[wIdx] += (parseFloat(j.total) || 0);
            }
        });

        // Data Bulanan (6 Bulan Terakhir)
        const labelBulan = [];
        const nilaiBulan = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date(todayDateObj.getFullYear(), todayDateObj.getMonth() - i, 1);
            const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            labelBulan.push(namaBulanShort[d.getMonth()]);
            nilaiBulan.push(listJual.filter(j => (j.tgl || '').startsWith(ym)).reduce((s, j) => s + (parseFloat(j.total) || 0), 0));
        }

        // Produk Terlaris
        const batas7Hari = getOffsetIso(-6);
        const rekapTop = {};
        listJual.forEach(j => {
            const t = j.tgl || '';
            const masukPeriode = (_dashPeriodeTop === 'hari') ? (t === todayIso)
                : (_dashPeriodeTop === 'minggu') ? (t >= batas7Hari && t <= todayIso)
                : t.startsWith(bulanIniStr);
            if (!masukPeriode) return;

            (j.items || []).forEach(it => {
                if (!it.prodNama) return;
                if (!rekapTop[it.prodNama]) rekapTop[it.prodNama] = { qtyPcs: 0, omset: 0 };
                const pObj = (typeof produkBolu !== 'undefined' ? produkBolu : []).find(x => x.nama === it.prodNama);
                const rPcs = (pObj && pObj.rPcs) ? pObj.rPcs : 12;
                const mult = (typeof getPcsMultiplier === 'function') ? getPcsMultiplier(it.unitJual || 'Pak', rPcs) : 6;
                rekapTop[it.prodNama].qtyPcs += (parseFloat(it.qtyJual) || 0) * mult;
                rekapTop[it.prodNama].omset += (parseFloat(it.subTotalItem) || parseFloat(it.total) || 0);
            });
        });

        const topArr = Object.entries(rekapTop)
            .sort((a, b) => b[1].qtyPcs - a[1].qtyPcs)
            .slice(0, 5);
        const maxTopPcs = topArr.length > 0 ? Math.max(topArr[0][1].qtyPcs, 1) : 1;

        const topHtml = topArr.length === 0
            ? `<div style="text-align:center; padding: 38px 10px; font-size: 12px; color: #94a3b8; font-weight: 700;">Belum ada data produk terjual pada periode ini.</div>`
            : `<div class="bs-top-list">${topArr.map(([nama, val], idx) => {
                const pObj = (typeof produkBolu !== 'undefined' ? produkBolu : []).find(x => x.nama === nama);
                const rPcs = (pObj && pObj.rPcs) ? pObj.rPcs : 12;
                const lyg = (val.qtyPcs / rPcs).toFixed(1).replace('.0', '');
                const pct = Math.max(8, Math.round((val.qtyPcs / maxTopPcs) * 100));
                return `
                    <div class="bs-top-row">
                        <div class="bs-top-row-head">
                            <span>${idx + 1}. ${escapeHTML(nama)}</span>
                            <span style="color: #16a34a;">${lyg} Lyg</span>
                        </div>
                        <div class="bs-progress-bar" style="margin-top: 2px; height: 6px;">
                            <div class="bs-progress-fill" style="width: ${pct}%; background: ${idx === 0 ? '#191A23' : '#64748b'};"></div>
                        </div>
                    </div>
                `;
            }).join('')}</div>`;

        chartTrack.innerHTML = `
            <div class="bs-slide-card">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-chart-line"></i> Penjualan Harian</span>
                    <span class="bs-slide-badge">7 Hari</span>
                </div>
                <div class="bs-chart-box">${buatSvgLineChart(label7Hari, nilaiJual7Hari)}</div>
            </div>

            <div class="bs-slide-card">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-chart-bar"></i> Penjualan Mingguan</span>
                    <span class="bs-slide-badge">Bulan Ini</span>
                </div>
                <div class="bs-chart-box">${buatBarChartHtml(labelMinggu, nilaiMinggu)}</div>
            </div>

            <div class="bs-slide-card">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-calendar-alt"></i> Penjualan Bulanan</span>
                    <span class="bs-slide-badge">6 Bulan</span>
                </div>
                <div class="bs-chart-box">${buatBarChartHtml(labelBulan, nilaiBulan)}</div>
            </div>

            <div class="bs-slide-card">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-trophy" style="color: #f59e0b;"></i> Produk Terlaris</span>
                    <select class="no-custom-dropdown bs-top-select" onchange="setPeriodeTopProduk(this.value)">
                        <option value="hari" ${_dashPeriodeTop === 'hari' ? 'selected' : ''}>Hari ini</option>
                        <option value="minggu" ${_dashPeriodeTop === 'minggu' ? 'selected' : ''}>7 Hari</option>
                        <option value="bulan" ${_dashPeriodeTop === 'bulan' ? 'selected' : ''}>Bulan ini</option>
                    </select>
                </div>
                ${topHtml}
            </div>
        `;
    } else {
        // Pegawai: Tren Produksi 7 Hari & Rincian Pesanan Hari Ini
        const rekapPesanHariIni = {};
        listPesan.filter(p => p.tgl === todayIso).forEach(p => {
            (p.items || []).forEach(it => {
                const nm = it.name || 'Bolu';
                if (!rekapPesanHariIni[nm]) rekapPesanHariIni[nm] = 0;
                rekapPesanHariIni[nm] += (parseFloat(it.qty) || 0);
            });
        });
        const pesanEntries = Object.entries(rekapPesanHariIni).sort((a, b) => b[1] - a[1]).slice(0, 5);
        const pesanHtml = pesanEntries.length === 0
            ? `<div style="text-align:center; padding: 38px 10px; font-size: 12px; color: #94a3b8; font-weight: 700;">Belum ada pesanan untuk hari ini.</div>`
            : `<div class="bs-top-list">${pesanEntries.map(([nm, q], i) => `
                <div class="bs-radar-item">
                    <span>${i + 1}. ${escapeHTML(nm)}</span>
                    <span class="bs-slide-badge lime">${q}</span>
                </div>
            `).join('')}</div>`;

        chartTrack.innerHTML = `
            <div class="bs-slide-card">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-fire"></i> Tren Produksi (Loyang)</span>
                    <span class="bs-slide-badge">7 Hari</span>
                </div>
                <div class="bs-chart-box">${buatSvgLineChart(label7Hari, nilaiProd7Hari)}</div>
            </div>
            <div class="bs-slide-card">
                <div class="bs-slide-head">
                    <span class="bs-slide-title"><i class="fas fa-clipboard-list"></i> Pesanan Hari Ini</span>
                    <span class="bs-slide-badge lime">${antreanHariIni} Nota</span>
                </div>
                ${pesanHtml}
            </div>
        `;
    }

    // ==================================================
    // 3. RADAR KHUSUS BOLU SAKINAH (BS & STOK KRITIS)
    // ==================================================
    if (radarWrap) {
        let radarHtml = '';

        // Radar BS / Retur (Khusus Owner)
        if (isOwner) {
            let totalBsBulan = 0;
            let omsetBulan = 0;
            const bsPerVarian = {};

            listJual.forEach(j => {
                if ((j.tgl || '').startsWith(bulanIniStr)) {
                    omsetBulan += (parseFloat(j.total) || 0);
                }
                (j.riwayat_bayar || []).forEach(r => {
                    if ((r.tgl || '').startsWith(bulanIniStr) && (parseFloat(r.retur) || 0) > 0) {
                        totalBsBulan += (parseFloat(r.retur) || 0);
                        if (r.detailRetur) {
                            r.detailRetur.split(',').forEach(seg => {
                                const parts = seg.trim().split(' ');
                                if (parts.length >= 3) {
                                    const namaVar = parts.slice(2).join(' ');
                                    if (!bsPerVarian[namaVar]) bsPerVarian[namaVar] = 0;
                                    bsPerVarian[namaVar] += 1;
                                }
                            });
                        }
                    }
                });
            });

            const pctBs = omsetBulan > 0 ? ((totalBsBulan / (omsetBulan + totalBsBulan)) * 100).toFixed(1) : '0.0';
            const topBs = Object.entries(bsPerVarian).sort((a, b) => b[1] - a[1]).slice(0, 3);

            radarHtml += `
                <div class="bs-radar-card">
                    <div class="bs-slide-head" style="margin-bottom: 8px;">
                        <span class="bs-slide-title"><i class="fas fa-undo-alt" style="color:#dc2626;"></i> Barang sisa / Retur</span>
                        <span class="bs-slide-badge ${parseFloat(pctBs) > 5 ? 'down' : 'up'}">${pctBs}% Omset</span>
                    </div>
                    <div style="font-size: 18px; font-weight: 900; color: #dc2626; margin-bottom: 8px;">${fmtRp(totalBsBulan)} <span style="font-size:10.5px; color:#64748b; font-weight:700;">bulan ini</span></div>
                    ${topBs.length > 0 ? topBs.map(([nm, cnt]) => `
                        <div class="bs-radar-item">
                            <span>${escapeHTML(nm)}</span>
                            <span style="color:#dc2626; font-weight:800;">${cnt}x retur</span>
                        </div>
                    `).join('') : '<div style="font-size:11.5px; color:#16a34a; font-weight:700;"><i class="fas fa-check-circle"></i> Belum ada retur BS tercatat bulan ini.</div>'}
                </div>
            `;
        }

        // Peringatan Stok Kritis (Bolu & Bahan Baku <= 0)
        const stokKritis = [];
        (typeof produkBolu !== 'undefined' ? produkBolu : []).forEach(p => {
            const s = ambilStokAman(p, targetCabang);
            if (s <= 0) stokKritis.push({ nama: p.nama, stok: s, satuan: 'Lyg', jenis: 'Bolu' });
        });
        (typeof bahanBaku !== 'undefined' ? bahanBaku : []).forEach(b => {
            const s = ambilStokAman(b, targetCabang);
            if (s <= 0) stokKritis.push({ nama: b.nama, stok: s, satuan: b.satuan || 'kg', jenis: 'Bahan' });
        });

        radarHtml += `
            <div class="bs-radar-card">
                <div class="bs-slide-head" style="margin-bottom: 8px;">
                    <span class="bs-slide-title"><i class="fas fa-exclamation-triangle" style="color:#f59e0b;"></i> Peringatan Stok</span>
                    <span class="bs-slide-badge ${stokKritis.length > 0 ? 'down' : 'up'}">${stokKritis.length} Kritis</span>
                </div>
                ${stokKritis.length === 0
                    ? '<div style="font-size:12px; color:#16a34a; font-weight:700;"><i class="fas fa-check-circle"></i> Semua stok bolu dan bahan baku aman.</div>'
                    : stokKritis.slice(0, 4).map(it => `
                        <div class="bs-radar-item">
                            <span>${escapeHTML(it.nama)} <small style="color:#94a3b8;">(${it.jenis})</small></span>
                            <span style="color:#dc2626; font-weight:900;">${it.stok} ${escapeHTML(it.satuan)}</span>
                        </div>
                    `).join('')
                }
                <button type="button" class="btn btn-gold" style="width: 100%; min-height: 36px; height: 36px; font-size: 12px; margin-top: 10px;" onclick="bukaPage('${isOwner && stokKritis.some(x => x.jenis === 'Bahan') ? 'page-hpp' : 'page-stok'}', null)">
                    <i class="fas fa-boxes"></i> Lihat Semua Stok
                </button>
            </div>
        `;

        radarWrap.innerHTML = radarHtml;
    }

    // Aktifkan Auto-Slide + Sinkron Dots
    pasangControllerCarousel('carousel-kpi-track', 'dots-kpi', 5500);
    pasangControllerCarousel('carousel-chart-track', 'dots-chart', 7000);
};
setInterval(() => {
    let clockEl = document.getElementById('hero-clock');
    let dateEl = document.getElementById('hero-date');
    if(clockEl && dateEl && clockEl.offsetParent !== null) {
        let now = new Date();
        clockEl.innerText = now.toLocaleTimeString('id-ID', {hour12: false});
        dateEl.innerText = now.toLocaleDateString('id-ID', {weekday: 'long', day: 'numeric', month: 'long'});
    }
}, 1000);

function toggleHistoryChecklist() {
    const area = document.getElementById('area-history-checklist');
    const icon = document.getElementById('icon-toggle-history');
    
    if (area.style.display === 'none' || area.style.display === '') {
        area.style.display = 'block';
        icon.style.transform = 'rotate(180deg)';
        if(typeof renderChecklistHistory === 'function') renderChecklistHistory();
    } else {
        area.style.display = 'none';
        icon.style.transform = 'rotate(0deg)';
    }
}

function toggleHistoryHPP() {
    const area = document.getElementById('area-history-hpp');
    const icon = document.getElementById('icon-toggle-hpp');
    
    if (area.style.display === 'none' || area.style.display === '') {
        area.style.display = 'block';
        icon.style.transform = 'rotate(180deg)';
        if(typeof renderLaporanPenggunaan === 'function') renderLaporanPenggunaan();
    } else {
        area.style.display = 'none';
        icon.style.transform = 'rotate(0deg)';
    }
}
/* === GLOBAL AUTO-WRAPPER CUSTOM DROPDOWN (TEMA BOLU SAKINAH) === */
(function initGlobalCustomDropdown() {
    function syncCustomSelect(select) {
        const wrapper = select._bsWrapper;
        if (!wrapper) return;

        // Ikuti visibilitas select asli jika disembunyikan oleh JS
        wrapper.style.display = (select.style.display === 'none') ? 'none' : '';

        const triggerText = wrapper.querySelector('.bs-dropdown-trigger span');
        const menu = wrapper.querySelector('.bs-dropdown-menu');
        const selectedOpt = select.options[select.selectedIndex];

        if (triggerText) {
            triggerText.textContent = selectedOpt ? selectedOpt.textContent.trim() : '-- Pilih --';
        }

        if (menu) {
            menu.innerHTML = '';
            Array.from(select.options).forEach((opt) => {
                const item = document.createElement('div');
                item.className = 'bs-dropdown-item'
                    + (opt.selected ? ' selected' : '')
                    + (opt.disabled ? ' disabled' : '');
                item.textContent = opt.textContent.trim();
                item.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (opt.disabled) return;
                    select.value = opt.value;
                    wrapper.classList.remove('open');
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                    syncCustomSelect(select);
                });
                menu.appendChild(item);
            });
        }
    }

    function upgradeSelectElement(select) {
        if (!select || select.dataset.bsUpgraded === '1' || select.classList.contains('no-custom-dropdown')) return;
        select.dataset.bsUpgraded = '1';

        const wrapper = document.createElement('div');
        wrapper.className = 'bs-dropdown bs-dropdown-auto';
        if (select.style.marginBottom) wrapper.style.marginBottom = select.style.marginBottom;
        if (select.style.flex) wrapper.style.flex = select.style.flex;
        if (select.style.width && select.style.width !== '100%') wrapper.style.width = select.style.width;

        wrapper.innerHTML = `
            <div class="bs-dropdown-trigger">
                <span>-- Pilih --</span>
                <i class="fas fa-chevron-down"></i>
            </div>
            <div class="bs-dropdown-menu"></div>
        `;

        const trigger = wrapper.querySelector('.bs-dropdown-trigger');
        const origPadLeft = parseFloat(window.getComputedStyle(select).paddingLeft) || 0;
        const hasLeftIcon = select.parentNode && Array.from(select.parentNode.children).some(
            el => el !== select && el.tagName === 'I' && window.getComputedStyle(el).position === 'absolute'
        );
        if (origPadLeft > 16) {
            trigger.style.paddingLeft = origPadLeft + 'px';
        } else if (hasLeftIcon) {
            trigger.style.paddingLeft = '38px';
        }

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (select.disabled) return;
            const isOpen = wrapper.classList.contains('open');
            document.querySelectorAll('.bs-dropdown.open').forEach(d => d.classList.remove('open'));
            if (!isOpen) {
                syncCustomSelect(select);
                wrapper.classList.add('open');
            }
        });

        select.classList.add('bs-select-hidden');
        select.parentNode.insertBefore(wrapper, select.nextSibling);
        select._bsWrapper = wrapper;

        syncCustomSelect(select);

        select.addEventListener('change', () => syncCustomSelect(select));

        // Pantau jika daftar <option> diisi ulang secara dinamis oleh JS
        const optObserver = new MutationObserver(() => syncCustomSelect(select));
        optObserver.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'disabled'] });
    }

    function scanAllSelects() {
        document.querySelectorAll('select:not([data-bs-upgraded="1"])').forEach(upgradeSelectElement);
    }

    // Sinkron otomatis jika JS mengubah nilai lewat el.value = "..."
    const valDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    if (valDesc && valDesc.set) {
        Object.defineProperty(HTMLSelectElement.prototype, 'value', {
            get() { return valDesc.get.call(this); },
            set(v) {
                valDesc.set.call(this, v);
                if (this._bsWrapper) syncCustomSelect(this);
            }
        });
    }

    // Pantau halaman/modal baru yang dirender dinamis (hemat RAM dengan rAF)
    let scanScheduled = false;
    const domObserver = new MutationObserver(() => {
        if (scanScheduled) return;
        scanScheduled = true;
        requestAnimationFrame(() => {
            scanScheduled = false;
            scanAllSelects();
        });
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            scanAllSelects();
            domObserver.observe(document.body, { childList: true, subtree: true });
        });
    } else {
        scanAllSelects();
        domObserver.observe(document.body, { childList: true, subtree: true });
    }
})();