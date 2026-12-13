function loadData() {
    if(!isFirebaseReady) { 
        if (localStorage.getItem(typeof STORAGE_KEY !== 'undefined' ? STORAGE_KEY : 'boluSakinahData_CloudV6')) { isSafeToSave = true; fallbackLoadLocal(); } 
        else { blockAppKritis(); }
        return; 
    }
    showLoading('Menyiapkan Sistem (Menarik Data Atomic)...');
    const BATAS_WAKTU_MS = 60 * 24 * 60 * 60 * 1000;
    const cutoffTimestamp = Date.now() - BATAS_WAKTU_MS;
    Promise.all([
        db.collection('resep_bolu').get().catch(e => { console.warn("Gagal load resep", e); return { empty: true, forEach: ()=>{} }; }),
        db.collection('bahan_baku').get().catch(e => { console.warn("Gagal load bahan", e); return { empty: true, forEach: ()=>{} }; }),
        db.collection('pelanggan').get().catch(e => { console.warn("Gagal load pelanggan", e); return { empty: true, forEach: ()=>{} }; }),
        db.collection('checklist_produksi').where('timestamp', '>=', cutoffTimestamp).get().catch(e => { return { empty: true, forEach: ()=>{} }; }),
        db.collection('laporan_bahan').where('timestamp', '>=', cutoffTimestamp).get().catch(e => { return { empty: true, forEach: ()=>{} }; }),
        db.collection('buku_keuangan').where('timestamp', '>=', cutoffTimestamp).get().catch(e => { return { empty: true, forEach: ()=>{} }; }),
        db.collection('bolu_sakinah').doc('produksi').get().catch(e => { return { exists: false }; }), 
        db.collection('bolu_sakinah').doc('laba').get().catch(e => { return { exists: false }; }),
        db.collection('bolu_sakinah').doc('auth_data').get().catch(e => { return { exists: false }; }),
        db.collection('pesanan').where('timestamp', '>=', cutoffTimestamp).get().catch(e => { return { empty: true, forEach: ()=>{} }; }),
        db.collection('kas').get().catch(e => { return { empty: true, forEach: ()=>{} }; }), 
        db.collection('penjualan').where('timestamp', '>=', cutoffTimestamp).get().catch(e => { return { empty: true, forEach: ()=>{} }; }) 
    ]).then(([
        resepSnap, bahanSnap, pelangganSnap, checklistSnap, laporanSnap, keuanganSnap,
        prodDoc, labDoc, authDoc, 
        pesananSnap, kasSnap, penjualanSnap
    ]) => {
        isSafeToSave = true; 
        
        produkBolu = []; resepSnap.forEach(doc => produkBolu.push(doc.data()));
        bahanBaku = []; bahanSnap.forEach(doc => bahanBaku.push(doc.data()));
        pelanggan = []; pelangganSnap.forEach(doc => pelanggan.push(doc.data()));
        checklistHistory = []; checklistSnap.forEach(doc => checklistHistory.push(doc.data()));
        laporanPenggunaan = []; laporanSnap.forEach(doc => laporanPenggunaan.push(doc.data()));
        bukuKeuangan = []; keuanganSnap.forEach(doc => bukuKeuangan.push(doc.data()));

        pesanan = []; pesananSnap.forEach(doc => pesanan.push(doc.data()));
        kas = []; kasSnap.forEach(doc => kas.push(doc.data()));
        penjualan = []; penjualanSnap.forEach(doc => penjualan.push(doc.data()));
        
        let needMigration = false;
        if(prodDoc.exists) { 
            let d = prodDoc.data(); 
            if(produkBolu.length === 0 && d.produkBolu) { produkBolu = d.produkBolu; needMigration = true; }
            if(bahanBaku.length === 0 && d.bahanBaku) { bahanBaku = d.bahanBaku; needMigration = true; }
            if(pelanggan.length === 0 && d.pelanggan) { pelanggan = d.pelanggan; needMigration = true; }
            if(checklistHistory.length === 0 && d.checklistHistory) { checklistHistory = d.checklistHistory; needMigration = true; }
            if(laporanPenggunaan.length === 0 && d.laporanPenggunaan) { laporanPenggunaan = d.laporanPenggunaan; needMigration = true; }
            if(d.daftarSupplier) window.daftarSupplier = d.daftarSupplier;
            
            if(pesanan.length === 0 && d.pesanan) { pesanan = d.pesanan; needMigration = true; }
            if(kas.length === 0 && d.kas) { kas = d.kas; needMigration = true; }
            if(penjualan.length === 0 && d.penjualan) { penjualan = d.penjualan; needMigration = true; }
            if(bukuKeuangan.length === 0 && d.bukuKeuangan) { bukuKeuangan = d.bukuKeuangan; needMigration = true; }
        }

        let idSet = new Set();
        let isHealed = false;
        produkBolu.forEach((p, idx) => {
            if (!p.id || idSet.has(p.id)) {
                let oldId = p.id;
                p.id = "p_" + Date.now() + "_" + Math.floor(Math.random() * 1000) + "_" + idx;
                isHealed = true;
                
                bahanBaku.forEach(b => {
                    if (!b.resep) b.resep = {};
                    if (oldId && typeof b.resep[oldId] !== 'undefined') {
                        b.resep[p.id] = b.resep[oldId]; 
                    } else {
                        b.resep[p.id] = 0;
                    }
                });
            }
            idSet.add(p.id);
        });

        if(labDoc.exists && labDoc.data().ownerBeban) ownerBeban = labDoc.data().ownerBeban;
        if(authDoc.exists) {
            let d = authDoc.data();
            if(d.daftarUser) daftarUser = d.daftarUser;
            if(d.daftarCabang) daftarCabang = d.daftarCabang;
            if(d.daftarToken) daftarToken = d.daftarToken;
        }

        applyLoadedData();
        cekSesiLogin(); 
        hideLoading();
        initAtomicListeners();
        if(needMigration || isHealed) {
            console.log("Menjalankan Recovery & Healing Data Master...");
            saveData();
            setTimeout(() => { if(typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic(); }, 1500); 
        }
        
    }).catch(e => {
        console.error("Gagal sinkronisasi data dari Cloud:", e); 
        if (localStorage.getItem(typeof STORAGE_KEY !== 'undefined' ? STORAGE_KEY : 'boluSakinahData_CloudV6')) {
            isSafeToSave = true; fallbackLoadLocal(); hideLoading(); 
            showToast("Gagal koneksi ke server. Mode Offline Aktif.", "error");
        } else {
            blockAppKritis(); 
        }
    });
}
window.tutupModal = function(id) { 
    const modal = document.getElementById(id); 
    if(modal) {
        modal.classList.remove('show'); 
        setTimeout(() => modal.style.display = 'none', 300); 
    }
};

function tutupWelcomeModal() {
    const modal = document.getElementById('welcome-modal');
    if(modal) { modal.classList.remove('show'); setTimeout(() => modal.style.display = 'none', 300); }
}

let daftarUser = [];
let daftarCabang = ["Pusat Tasikmalaya"];
let daftarToken = [];
let sesiAktif = null; 
let filterCabangOwnerAktif = "";
let isPdfLoaded = false;
let isModeEditHPP = false;
let cashChartInstance = null;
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

function updateBahanUnitLabel() {
    const jenisSatuan = document.getElementById('new-b-satuan').value;
    const labelBaru = (jenisSatuan === 'kg') ? 'kg/adonan' : 'pcs/adonan';
    
    const unitSpans = document.querySelectorAll('#form-bahan-dinamis .input-unit');
    unitSpans.forEach(span => {
        span.innerText = labelBaru;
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
function renderPelangganList() {
    const tbody = document.getElementById('list-pelanggan-db-body');
    const datalist = document.getElementById('customer-list-datalist');
    if(!tbody || !datalist) return;
    let datalistHtml = '';
    
    let urutanPelanggan = [...pelanggan].sort((a,b) => (a.nama || "").localeCompare(b.nama || ""));
    
    tbody.innerHTML = urutanPelanggan.map((c) => {
        let catColor = c.kategori === 'Agen' ? '#ef4444' : (c.kategori === 'Sub-Agen' ? '#8b5cf6' : (c.kategori === 'Toko' ? '#f59e0b' : '#3b82f6'));
        datalistHtml += `<option value="${escapeHTML(c.nama)}">${escapeHTML(c.alamat)}</option>`;
        
        return `
            <tr>
                <td style="padding:10px; font-weight:800;">${escapeHTML(c.nama)}</td>
                <td style="padding:10px;"><span style="background: ${catColor}15; color: ${catColor}; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 800; border: 1px solid ${catColor}40;">${escapeHTML(c.kategori || 'Konsumen')}</span></td>
                <td style="padding:10px;">${escapeHTML(c.alamat || '-')}</td>
                <td style="padding:10px; text-align:center;">
                    <button class="btn-danger" style="padding:5px 8px; font-size:10px;" onclick="hapusPelangganDariDB('${c.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>`;
    }).join('');
    
    datalist.innerHTML = datalistHtml;
}

function tambahPelangganKeDB() {
    let nama = document.getElementById('db-cust-nama').value.trim();
    let kategori = document.getElementById('db-cust-kategori').value;
    let alamat = document.getElementById('db-cust-alamat').value.trim();
    let cabang = document.getElementById('db-cust-cabang') ? document.getElementById('db-cust-cabang').value : "Pusat Tasikmalaya";

    if (!nama) return showToast("Nama pelanggan wajib diisi!", "error");
    pelanggan.forEach(p => { if(!p.cabang) p.cabang = "Pusat Tasikmalaya"; });
    let exist = pelanggan.find(p => p.nama.toLowerCase() === nama.toLowerCase() && p.cabang === cabang);
    if (exist) return showToast("Pelanggan ini sudah terdaftar di cabang tersebut!", "error");

    pelanggan.push({ 
        id: "cust_" + Date.now(), 
        nama: nama, 
        kategori: kategori, 
        alamat: alamat, 
        cabang: cabang 
    });
    
    saveData();
    renderListPelangganDB(); 
    document.getElementById('db-cust-nama').value = '';
    document.getElementById('db-cust-alamat').value = '';
    showToast("Pelanggan berhasil ditambahkan ke " + cabang, "success");
}

function hapusPelangganDB(idx) {
    confirmDelete("Hapus pelanggan ini dari database?", () => {
        pelanggan.splice(idx, 1);
        saveData();
        renderListPelangganDB();
        showToast("Pelanggan dihapus", "success");
    });
}

function toggleMobileMenu() {
    const navMenu = document.getElementById('nav-menu-container');
    const overlay = document.getElementById('mobile-overlay');
    if(navMenu && overlay) {
        navMenu.classList.toggle('open');
        overlay.classList.toggle('open');
    }
}
function saveToLocal() {
    let sortByNewest = (arr) => [...arr].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    let safePesanan = sortByNewest(pesanan).slice(0, 150);
    let safePenjualan = sortByNewest(penjualan).slice(0, 150);
    let safeKas = sortByNewest(kas).slice(0, 200);
    let safeLaporan = sortByNewest(laporanPenggunaan).slice(0, 100);
    let safeChecklist = sortByNewest(checklistHistory).slice(0, 100);
    let safeTransaksiKas = (typeof transaksiKas !== 'undefined') ? sortByNewest(transaksiKas).slice(0, 300) : [];
    let safeBukuKeuangan = (typeof bukuKeuangan !== 'undefined') ? sortByNewest(bukuKeuangan).slice(0, 300) : [];

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ 
        produkBolu, bahanBaku, pesanan: safePesanan, kas: safeKas, ownerBeban, 
        laporanPenggunaan: safeLaporan, checklistHistory: safeChecklist,
        daftarUser, daftarCabang, daftarToken, pelanggan, 
        penjualan: safePenjualan, bukuKeuangan: safeBukuKeuangan
    })); 
}

function logActivity(action, note) {
    if(!isFirebaseReady) return;
    db.collection('bolu_sakinah_log').add({ 
        action, note, timestamp: firebase.firestore.FieldValue.serverTimestamp(), 
        user: (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "System", 
        date: new Date().toISOString() 
    }).catch(e => console.warn(e));
}

let lastVisible = null; 
const LIMIT_DATA = 20;      

async function loadDataPaginated(collectionName, isInitial = true) {
    if (!isFirebaseReady) return [];
    if (isInitial) lastVisible = null;

    let query = db.collection(collectionName).orderBy('timestamp', 'desc').limit(LIMIT_DATA);

    if (lastVisible) {
        query = query.startAfter(lastVisible);
    }

    try {
        const snapshot = await query.get();
        if (snapshot.docs.length > 0) {
            lastVisible = snapshot.docs[snapshot.docs.length - 1];
            return snapshot.docs.map(doc => doc.data());
        }
        return [];
    } catch (e) {
        console.warn("Gagal menarik data pagination:", e);
        return [];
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

function fallbackLoadLocal() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if(saved) {
        try { 
            const parsed = JSON.parse(saved); 
            if(parsed.produkBolu) produkBolu = parsed.produkBolu; 
            if(parsed.bahanBaku) bahanBaku = parsed.bahanBaku; 
            if(parsed.pesanan) pesanan = parsed.pesanan; 
            if(parsed.kas) kas = parsed.kas; 
            if(parsed.ownerBeban) ownerBeban = parsed.ownerBeban;
            if(parsed.laporanPenggunaan) laporanPenggunaan = parsed.laporanPenggunaan;
            if(parsed.checklistHistory) checklistHistory = parsed.checklistHistory;
            if(parsed.daftarUser) daftarUser = parsed.daftarUser;
            if(parsed.daftarCabang) daftarCabang = parsed.daftarCabang;
            if(parsed.daftarToken) daftarToken = parsed.daftarToken;
            if(parsed.pelanggan) pelanggan = parsed.pelanggan;
            if(parsed.penjualan) penjualan = parsed.penjualan;
            if(parsed.bukuKeuangan) bukuKeuangan = parsed.bukuKeuangan;
        } catch(e) { console.error("Data load error", e); }
    } else {
        let todayStr = new Date().toISOString().slice(0,10);
        kas = [ { id: "kas_"+Date.now(), t: todayStr, k: "Saldo Awal Sistem", kas:0, bnk:0, bol:0, sis:0, sel:0, timestamp: Date.now() } ];
    }
    applyLoadedData();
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

function toggleFilterChecklist() {
    const area = document.getElementById('area-filter-checklist');
    const areaHistory = document.getElementById('area-history-checklist');
    const btn = event.currentTarget;
    const icon = document.getElementById('icon-toggle-history');
    
    if (area.style.display === 'none' || area.style.display === '') {
        area.style.display = 'block';
        areaHistory.style.display = 'block'; 
        icon.style.transform = 'rotate(180deg)';
        btn.innerHTML = '<i class="fas fa-times"></i> <span class="hide-mobile">Tutup Filter</span>';
        btn.classList.add('btn-danger');
        btn.classList.remove('btn-primary');
        if(typeof renderChecklistHistory === 'function') renderChecklistHistory();
    } else {
        area.style.display = 'none';
        btn.innerHTML = '<i class="fas fa-filter"></i> <span class="hide-mobile">Laporan Harian</span>';
        btn.classList.remove('btn-danger');
        btn.classList.add('btn-primary');
    }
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

function toggleModeHPP() {
    isModeEditHPP = !isModeEditHPP;
    let btn = document.getElementById('btn-toggle-hpp');
    if(isModeEditHPP) {
        if(btn) {
            btn.innerHTML = '<i class="fas fa-edit"></i> Mode Edit Aktif';
            btn.style.background = 'var(--secondary)';
            btn.style.borderColor = 'var(--primary)';
        }
        showToast("Mode Edit HPP Dibuka", "accent");
    } else {
        if(btn) {
            btn.innerHTML = '<i class="fas fa-lock"></i> Mode Fix Aktif';
            btn.style.background = 'var(--surface)';
            btn.style.borderColor = 'var(--primary)';
        }
        showToast("Mode Fix HPP Terkunci", "success");
    }
    if(typeof initTabelHPP === 'function') initTabelHPP(); 
}

function bukaModalManajemenResep() {
    let selectBolu = document.getElementById('select-edit-bolu');
    if(!selectBolu) return;
    selectBolu.innerHTML = '<option value="">-- Pilih Bolu --</option>';
    produkBolu.forEach(p => {
        selectBolu.innerHTML += `<option value="${p.id}">${escapeHTML(p.nama)}</option>`;
    });
    
    document.getElementById('area-edit-resep').style.display = 'none';
    const modal = document.getElementById('manajemen-resep-modal');
    if(modal) { modal.style.display = 'flex'; requestAnimationFrame(() => modal.classList.add('show')); }
}

function loadDataResepBolu() {
    let boluId = document.getElementById('select-edit-bolu').value;
    let areaResep = document.getElementById('area-edit-resep');
    if(!boluId) { if(areaResep) areaResep.style.display = 'none'; return; }

    let p = produkBolu.find(x => x.id === boluId);
    if(!p) return;
    let inputLyg = document.getElementById('edit-r-loyang');
    let inputPcs = document.getElementById('edit-r-pcs');
    if (inputLyg) inputLyg.value = p.rAdonan || 1;
    if (inputPcs) inputPcs.value = p.rPcs || 12;

    document.getElementById('edit-kon-lyg').value = p.hKonLyg || 0;
    document.getElementById('edit-kon-ksk').value = p.hKonKsk || 0;
    document.getElementById('edit-kon-pak').value = p.hKonPak || 0;
    document.getElementById('edit-kon-pcs').value = p.hKonPcs || 0;
    document.getElementById('edit-tok-lyg').value = p.hTokLyg || 0;
    document.getElementById('edit-tok-ksk').value = p.hTokKsk || 0;
    document.getElementById('edit-tok-pak').value = p.hTokPak || 0;
    document.getElementById('edit-tok-pcs').value = p.hTokPcs || 0;
    document.getElementById('edit-sub-lyg').value = p.hSubLyg || 0;
    document.getElementById('edit-sub-ksk').value = p.hSubKsk || 0;
    document.getElementById('edit-sub-pak').value = p.hSubPak || 0;
    document.getElementById('edit-sub-pcs').value = p.hSubPcs || 0;
    document.getElementById('edit-agn-lyg').value = p.hAgnLyg || 0;
    document.getElementById('edit-agn-ksk').value = p.hAgnKsk || 0;
    document.getElementById('edit-agn-pak').value = p.hAgnPak || 0;
    document.getElementById('edit-agn-pcs').value = p.hAgnPcs || 0;
    
    const container = document.getElementById('form-edit-resep-dinamis');
    if(!container) return;
    container.innerHTML = '';
    
    bahanBaku.forEach(b => {
        let nilaiSekarang = parseFloat(b.resep[p.id]) || 0;
        let satuanResep = b.isKg ? "gram" : "pcs";
        container.innerHTML += `
            <div class="form-group">
                <label>${escapeHTML(b.nama)}</label>
                <div class="input-group full-width">
                    <input type="number" id="edit-bahan-${b.id}" value="${nilaiSekarang}" class="has-unit text-right" style="padding-right: 90px;">
                    <span class="input-unit">${satuanResep}</span>
                </div>
            </div>`;
    });
    
    if(areaResep) areaResep.style.display = 'block';
}
function simpanPerubahanResep() {
    if (isProcessingApp) return;

    let boluId = document.getElementById('select-edit-bolu').value;
    let pIndex = produkBolu.findIndex(x => x.id === boluId);
    if(pIndex === -1) return showToast("Pilih bolu terlebih dahulu!", "error");

    isProcessingApp = true;

    produkBolu[pIndex].rAdonan = parseFloat(document.getElementById('edit-r-loyang').value) || 1;
    produkBolu[pIndex].rPcs = parseFloat(document.getElementById('edit-r-pcs').value) || 1;
        produkBolu[pIndex].hKonLyg = parseFloat(document.getElementById('edit-kon-lyg').value) || 0;
        produkBolu[pIndex].hKonKsk = parseFloat(document.getElementById('edit-kon-ksk').value) || 0;
        produkBolu[pIndex].hKonPak = parseFloat(document.getElementById('edit-kon-pak').value) || 0;
        produkBolu[pIndex].hKonPcs = parseFloat(document.getElementById('edit-kon-pcs').value) || 0;
        produkBolu[pIndex].hTokLyg = parseFloat(document.getElementById('edit-tok-lyg').value) || 0;
        produkBolu[pIndex].hTokKsk = parseFloat(document.getElementById('edit-tok-ksk').value) || 0;
        produkBolu[pIndex].hTokPak = parseFloat(document.getElementById('edit-tok-pak').value) || 0;
        produkBolu[pIndex].hTokPcs = parseFloat(document.getElementById('edit-tok-pcs').value) || 0;
        produkBolu[pIndex].hSubLyg = parseFloat(document.getElementById('edit-sub-lyg').value) || 0;
        produkBolu[pIndex].hSubKsk = parseFloat(document.getElementById('edit-sub-ksk').value) || 0;
        produkBolu[pIndex].hSubPak = parseFloat(document.getElementById('edit-sub-pak').value) || 0;
        produkBolu[pIndex].hSubPcs = parseFloat(document.getElementById('edit-sub-pcs').value) || 0;
        produkBolu[pIndex].hAgnLyg = parseFloat(document.getElementById('edit-agn-lyg').value) || 0;
        produkBolu[pIndex].hAgnKsk = parseFloat(document.getElementById('edit-agn-ksk').value) || 0;
        produkBolu[pIndex].hAgnPak = parseFloat(document.getElementById('edit-agn-pak').value) || 0;
        produkBolu[pIndex].hAgnPcs = parseFloat(document.getElementById('edit-agn-pcs').value) || 0;
    
    bahanBaku.forEach(b => {
        let val = parseFloat(document.getElementById(`edit-bahan-${b.id}`).value) || 0;
        if (!b.resep) b.resep = {};
        b.resep[boluId] = val;
    });

    tutupModal('manajemen-resep-modal');
    if(typeof calcHPP === 'function') calcHPP(); 
    saveData();
    if (typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic(); 
    
    logActivity("UPDATE", `Mengubah resep & takaran untuk ${produkBolu[pIndex].nama}`);
    showToast("Resep & takaran berhasil diperbarui!", "success");

    setTimeout(() => { isProcessingApp = false; }, 1000);
}
let filterPelangganTimer;
function filterPelanggan(inputEl, realIdx, tipe) {
    clearTimeout(filterPelangganTimer);
    
    filterPelangganTimer = setTimeout(() => {
        let val = (inputEl.value || "").toLowerCase();
        let listEl = document.getElementById(`list-pelanggan-${tipe}-${realIdx}`);
        if (!listEl) return;
        
        listEl.innerHTML = '';

        let cabangTransaksi = "Pusat Tasikmalaya";
        if (tipe === 'penjualan' && penjualan[realIdx]) cabangTransaksi = penjualan[realIdx].cabang || "Pusat Tasikmalaya";
        else if (tipe === 'pesanan' && pesanan[realIdx]) cabangTransaksi = pesanan[realIdx].cabang || "Pusat Tasikmalaya";

        let matches = pelanggan.filter(c => {
            let cbg = c.cabang || "Pusat Tasikmalaya"; 
            let namaMatch = val === '' ? true : (c.nama || "").toLowerCase().includes(val);
            return namaMatch && (cbg === cabangTransaksi);
        });

        matches.sort((a, b) => (a.nama || "").localeCompare(b.nama || ""));
        
        if (matches.length > 0) {
            matches.forEach(c => {
                let li = document.createElement('li');
                li.innerHTML = `
                    <strong><i class="fas fa-user-circle" style="color:var(--secondary); margin-right:5px;"></i> ${escapeHTML(c.nama)} 
                    <span style="font-size:11px; color:var(--text-muted); font-weight:600; margin-left:4px;">[${c.kategori || 'Konsumen'}]</span></strong>
                `;
                li.onmousedown = function(e) { 
                    e.preventDefault(); 
                    inputEl.value = c.nama; 
                    listEl.style.display = 'none'; 
                    
                    if (tipe === 'penjualan') {
                        penjualan[realIdx].n = c.nama;
                        saveData();
                        debouncedRenderPenjualan();
                    } else if (tipe === 'pesanan') {
                        pesanan[realIdx].n = c.nama;
                        saveData();
                        debouncedRenderPesanan(); 
                    }
                };
                listEl.appendChild(li);
            });
            listEl.style.display = 'block';
        } else {
            listEl.style.display = 'none';
        }
    }, 300); 
}
function pilihPelanggan(realIdx, nama, alamat, kategori, type) {
    if (type === 'pesanan') {
        pesanan[realIdx].n = nama;
        pesanan[realIdx].al = alamat; 
        if(typeof renderPesanan === 'function') renderPesanan(); 
    } else if (type === 'penjualan') {
        penjualan[realIdx].n = nama;
        
        if(penjualan[realIdx].items) {
            penjualan[realIdx].items.forEach(item => {
                item.tier = kategori;
                let pObj = produkBolu.find(x => x.nama === item.prodNama);
                if(pObj) {
                    item.harga = typeof getHargaMatriks === 'function' ? getHargaMatriks(pObj, kategori, item.unitJual) : 0;
                }
            });
        }
        if(typeof recalcPenjualan === 'function') recalcPenjualan(realIdx);
    }
    saveData();
}

function updateDailySummary() {
    let today = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
    let elDate = document.getElementById('daily-date');
    if(elDate) elDate.innerText = new Date().toLocaleDateString('id-ID', {day:'numeric', month:'long', year:'numeric'});
    
    let todayKas = kas.filter(k => k.t === today);
    let kasMasuk = 0, pengeluaran = 0;
    todayKas.forEach(k => {
        let kasVal = parseFloat(k.kas) || 0;
        let bnkVal = parseFloat(k.bnk) || 0;
        if (kasVal > 0) kasMasuk += kasVal; if (bnkVal > 0) kasMasuk += bnkVal;
        if (kasVal < 0) pengeluaran += Math.abs(kasVal); if (bnkVal < 0) pengeluaran += Math.abs(bnkVal);
    });

    let bUpah = parseFloat(ownerBeban.upah) || 0;
    let bGas = parseFloat(ownerBeban.gas) || 0;
    let bRetur = parseFloat(ownerBeban.retur) || 0;
    let bJual = parseFloat(ownerBeban.jual) || 0;
    let bBelanja = typeof totalBelanjaGlobal !== 'undefined' ? (parseFloat(totalBelanjaGlobal) || 0) : 0;
    
    let beban = bUpah + bGas + bRetur;
    let labaKotor = bJual - bBelanja - beban;

    let elKasD = document.getElementById('daily-kas');
    let elOutD = document.getElementById('daily-out');
    if(elKasD) elKasD.innerText = typeof rp === 'function' ? rp(kasMasuk) : kasMasuk; 
    if(elOutD) elOutD.innerText = typeof rp === 'function' ? rp(pengeluaran) : pengeluaran;
    
    let elDLaba = document.getElementById('daily-laba');
    if(elDLaba) {
        elDLaba.innerText = typeof rp === 'function' ? rp(labaKotor) : labaKotor;
        elDLaba.style.color = labaKotor < 0 ? 'var(--danger)' : 'var(--primary)';
    }
}

function syncLabaToKas() {
    let today = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
    let bUpah = parseFloat(ownerBeban.upah) || 0;
    let bGas = parseFloat(ownerBeban.gas) || 0;
    let bRetur = parseFloat(ownerBeban.retur) || 0;
    let bJual = parseFloat(ownerBeban.jual) || 0;
    let bBelanja = typeof totalBelanjaGlobal !== 'undefined' ? (parseFloat(totalBelanjaGlobal) || 0) : 0;
    
    let beban = bUpah + bGas + bRetur;
    let labaKotor = bJual - bBelanja - beban;

    let exists = kas.find(k => k.t === today && k.k === "Laba Sistem Harian");
    if(exists) return showToast("Laba hari ini sudah ada di Kas!", "error");

    kas.push({ id: "kas_" + Date.now(), t: today, k: "Laba Sistem Harian", kas: labaKotor, bnk: 0, bol: 0, sis: 0, sel: 0, timestamp: Date.now() });
    if(typeof renderKas === 'function') renderKas(); 
    saveData(); 
    showToast("Integrasi Laba ke Kas Sukses", "success"); 
    logActivity("INTEGRATION", "Sinkronisasi laba kotor hari ini ke Buku Kas");
}

function checkSyncStatus() {
    let today = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
    let exists = kas.find(k => k.t === today && k.k === "Laba Sistem Harian");
    const btn = document.getElementById('btn-sync-laba');
    if (!btn) return;
    if(exists) { 
        btn.disabled = true; 
        btn.innerHTML = '<i class="fas fa-check-circle"></i> Sudah di Kas Hari Ini'; 
        btn.classList.add('btn-gold'); 
        btn.classList.remove('btn-primary');
    } else { 
        btn.disabled = false; 
        btn.innerHTML = '<i class="fas fa-exchange-alt"></i> Pindahkan ke Kas'; 
        btn.classList.add('btn-primary'); 
        btn.classList.remove('btn-gold');
    }
}

let kasDebounceTimer;
function debouncedRenderKas() { clearTimeout(kasDebounceTimer); kasDebounceTimer = setTimeout(() => { if(typeof renderKas === 'function') renderKas(); }, 400); }

let pesananDebounceTimer;
function debouncedRenderPesanan() { clearTimeout(pesananDebounceTimer); pesananDebounceTimer = setTimeout(() => { if(typeof renderPesanan === 'function') renderPesanan(); }, 400); }

let checklistDebounceTimer;
function debouncedRenderChecklist() { clearTimeout(checklistDebounceTimer); checklistDebounceTimer = setTimeout(() => { if(typeof renderChecklistHistory === 'function') renderChecklistHistory(); }, 400); }

let bahanDebounceTimer;
function debouncedRenderListManageBahan() { clearTimeout(bahanDebounceTimer); bahanDebounceTimer = setTimeout(renderListManageBahan, 400); }

function clearMonth() { 
    let fM = document.getElementById('filter-bulan');
    if(fM) fM.value = ''; 
}
function resetDateRange() { 
    let fS = document.getElementById('filter-start');
    let fE = document.getElementById('filter-end');
    if(fS) fS.value = ''; 
    if(fE) fE.value = ''; 
}

function tambahKas() {
    let fMonthEl = document.getElementById('filter-bulan');
    let fMonth = fMonthEl ? fMonthEl.value : new Date().toISOString().slice(0,7);
    let newDate = (fMonth === new Date().toISOString().slice(0,7)) ? new Date().toISOString().slice(0,10) : fMonth + "-01";
    
    kas.push({id: "kas_"+Date.now(), t: newDate, k:"", kas:0, bnk:0, bol:0, sis:0, sel:0, timestamp: Date.now()}); 
    if(typeof renderKas === 'function') renderKas(); 
    saveData(); 
    showToast('Baris kas baru ditambahkan'); 
    logActivity("CREATE", "Menambah baris transaksi kas manual");
}

function monitorSyncStatus() {
    if (!isFirebaseReady) return;
    const indicator = document.getElementById('sync-indicator');
    let pendingCount = 0;

    const pantauKoleksi = (ref) => {
        ref.onSnapshot({ includeMetadataChanges: true }, (snapshot) => {
            if (!indicator) return;
            if (snapshot.metadata.hasPendingWrites) {
                pendingCount++;
            } else {
                if (pendingCount > 0) pendingCount--;
            }
            if (pendingCount > 0) {
                indicator.style.color = "var(--danger)";
                indicator.title = "Data Menunggu Sinkronisasi...";
            } else {
                indicator.style.color = "var(--success)";
                indicator.title = "Semua Data Tersinkron ke Cloud";
            }
        });
    };
    pantauKoleksi(db.collection('bolu_sakinah').doc('produksi'));
    pantauKoleksi(db.collection('kas').limit(1));
    pantauKoleksi(db.collection('penjualan').limit(1));
    pantauKoleksi(db.collection('pesanan').limit(1));
    pantauKoleksi(db.collection('buku_keuangan').limit(1));
}


function bukaModalProduk() { 
    const container = document.getElementById('form-resep-dinamis'); 
    if(container) {
        container.innerHTML = ''; 
        bahanBaku.forEach(b => {
            let satuanResep = b.isKg ? "gram" : "pcs";
            container.innerHTML += `
                <div class="form-group" style="margin-bottom: 8px;">
                    <label style="font-size: 10.5px; font-weight: 800; color: var(--text-muted);">${escapeHTML(b.nama)}</label>
                    <div class="input-group full-width" style="margin-top: 4px; display: flex; align-items: center; border: 1px solid var(--border); border-radius: 8px; overflow: hidden;">
                        <input type="number" id="new-p-bahan-${b.id}" value="0" style="flex: 1; border: none; padding: 10px; font-size: 13px; font-weight: 800; text-align: right; outline: none; color: var(--primary);" onfocus="this.select()">
                        <span style="font-size: 10px; font-weight: 800; background: #f8fafc; padding: 0 10px; height: 100%; display: flex; align-items: center; border-left: 1px solid var(--border); color: var(--text-muted);">${satuanResep}</span>
                    </div>
                </div>`;
        });
    }
    const modal = document.getElementById('produk-modal');
    if(modal) { 
        modal.style.display = 'flex'; 
        requestAnimationFrame(() => modal.classList.add('show')); 
    }
}

function bukaModalBahan() { 
    const container = document.getElementById('form-bahan-dinamis'); 
    if(!container) return;
    container.innerHTML = ''; 
    const jenisEl = document.getElementById('new-b-satuan');
    const jenisSatuan = jenisEl ? jenisEl.value : 'kg';
    const labelAwal = (jenisSatuan === 'kg') ? 'kg/adonan' : 'pcs/adonan';

    produkBolu.forEach(p => { 
        container.innerHTML += `
            <div class="form-group">
                <label>${escapeHTML(p.nama)}</label>
                <div class="input-group full-width">
                    <input type="number" id="new-b-res-${p.id}" value="0" class="has-unit text-right" style="padding-right: 95px;">
                    <span class="input-unit">${labelAwal}</span>
                </div>
            </div>`; 
    }); 
    
    const modal = document.getElementById('bahan-modal');
    if(modal) { modal.style.display = 'flex'; requestAnimationFrame(() => modal.classList.add('show')); }
}

function simpanBahanBaru() { 
    if (isProcessingApp) return;

    let namaEl = document.getElementById('new-b-nama');
    let nama = namaEl ? namaEl.value.trim() : ""; 
    if(!nama) return showToast("Nama Bahan kosong!", "error"); 
    
    isProcessingApp = true;

    let resepBaru = {}; 
    produkBolu.forEach(p => { 
        let valEl = document.getElementById(`new-b-res-${p.id}`);
        resepBaru[p.id] = valEl ? (parseFloat(valEl.value) || 0) : 0; 
    }); 
    
    let hrgEl = document.getElementById('new-b-harga');
    let satEl = document.getElementById('new-b-satuan');

    bahanBaku.push({ 
        id: "b_" + Date.now() + "_" + Math.floor(Math.random() * 1000), 
        nama: nama, 
        harga: hrgEl ? (parseFloat(hrgEl.value) || 0) : 0, 
        sedia: 0, 
        isKg: (satEl && satEl.value === 'kg'), 
        manualButuh: null, 
        resep: resepBaru 
    }); 
    
    tutupModal('bahan-modal'); 
    if(namaEl) namaEl.value = ''; 
    if(hrgEl) hrgEl.value = '0';
   
    if(typeof initTabelHPP === 'function') initTabelHPP(); 
    saveData(); 
    if (typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic();
    
    logActivity("CREATE", `Menambah bahan baku baru: ${nama}`); 
    showToast('Bahan berhasil ditambahkan dan disinkronkan'); 

    setTimeout(() => { isProcessingApp = false; }, 1000);
}

function bukaPage(pageId, element) { 
    document.querySelectorAll('.page-container').forEach(p => p.classList.remove('active')); 
    let pIdEl = document.getElementById(pageId);
    if(pIdEl) pIdEl.classList.add('active'); 
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(nav => nav.classList.remove('active')); 
    
    if(element) element.classList.add('active'); 
    
    // --- FITUR AUTO-SYNC: Memaksa Refresh UI Saat Pindah Halaman ---
    if (pageId === 'page-dashboard') {
        if (typeof renderLaporanLabaRugi === 'function') renderLaporanLabaRugi();
        if (typeof renderNeraca === 'function') renderNeraca();
    } else if (pageId === 'page-buku-keuangan') {
        if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
    } else if (pageId === 'page-kas') {
        if (typeof renderKas === 'function') renderKas();
    } else if (pageId === 'page-stok') {
        if (typeof renderListManageBahan === 'function') renderListManageBahan(); // Wajib tarik stok terbaru
    } else if (pageId === 'page-penjualan') {
        if (typeof renderPenjualan === 'function') renderPenjualan(); // Wajib tarik kasir terbaru
    } else if (pageId === 'page-pesanan') {
        if (typeof renderPesanan === 'function') renderPesanan();
    } else if (pageId === 'page-checklist') {
        if (typeof renderChecklistHistory === 'function') renderChecklistHistory();
    }
    // ---------------------------------------------------------------
    
    window.scrollTo(0, 0); 
}
function getFilteredKasForExport() {
    let fMEl = document.getElementById('filter-bulan');
    let fSEl = document.getElementById('filter-start');
    let fEEl = document.getElementById('filter-end');
    let fCEl = document.getElementById('filter-search');

    let fMonth = fMEl ? fMEl.value : ""; 
    let fStart = fSEl ? fSEl.value : ""; 
    let fEnd = fEEl ? fEEl.value : ""; 
    let fSearch = fCEl ? fCEl.value.toLowerCase() : "";

    return kas.filter(k => { 
        let pass = true; 
        if(fMonth && !k.t.startsWith(fMonth)) pass = false; 
        if(fStart && k.t < fStart) pass = false; 
        if(fEnd && k.t > fEnd) pass = false; 
        if(fSearch && !(k.k || "").toLowerCase().includes(fSearch)) pass = false; 
        return pass; 
    }).sort((a, b) => a.t.localeCompare(b.t));
}

function exportCSV() {
    let filteredKas = getFilteredKasForExport(); 
    if(filteredKas.length === 0) return showToast("Tidak ada data untuk diunduh", "error");
    showLoading('Menyiapkan CSV...');
    setTimeout(() => {
        let csv = "Tanggal,Keterangan,Kas(Rp),Bank(Rp),Bolu(Rp),Sisa Bahan(Rp),Jumlah Total(Rp),Selisih(Rp)\n";
        filteredKas.forEach(k => { 
            let jKas = parseFloat(k.kas) || 0; let jBnk = parseFloat(k.bnk) || 0;
            let jBol = parseFloat(k.bol) || 0; let jSis = parseFloat(k.sis) || 0;
            let jumlah = jKas + jBnk + jBol + jSis; 
            csv += `"${k.t}","${escapeHTML(k.k || "")}","${jKas}","${jBnk}","${jBol}","${jSis}","${jumlah}","${parseFloat(k.sel) || 0}"\n`; 
        });
        let encodedUri = encodeURI("data:text/csv;charset=utf-8," + csv); 
        let link = document.createElement("a"); 
        link.setAttribute("href", encodedUri); 
        link.setAttribute("download", `Bolu_Sakinah_Kas_${new Date().getTime()}.csv`); 
        document.body.appendChild(link); link.click(); link.remove(); 
        hideLoading(); showToast('CSV Berhasil diunduh!');
    }, 500);
}

async function exportPDF() {
    let ready = await initPdfModules();
    if (!ready) return;
    let filteredKas = getFilteredKasForExport(); 
    if(filteredKas.length === 0) return showToast("Tidak ada data untuk diunduh", "error");
    showLoading('Men-generate PDF...');
    setTimeout(() => {
        const { jsPDF } = window.jspdf; const doc = new jsPDF('landscape');
        doc.setFontSize(22); doc.setTextColor(25, 26, 35); doc.text("Laporan Keuangan: Buku Kas", 14, 20); doc.setFontSize(11); doc.setTextColor(75, 75, 75); doc.text(`Bolu Sakinah System | Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 14, 28);
        let sumKas=0, sumBnk=0, sumBol=0, sumSis=0, sumJml=0;
        let tableData = filteredKas.map((k, i) => { 
            let jKas = parseFloat(k.kas) || 0; let jBnk = parseFloat(k.bnk) || 0;
            let jBol = parseFloat(k.bol) || 0; let jSis = parseFloat(k.sis) || 0;
            let jumlah = jKas + jBnk + jBol + jSis; 
            sumKas+=jKas; sumBnk+=jBnk; sumBol+=jBol; sumSis+=jSis; sumJml+=jumlah; 
            return [i+1, k.t, k.k || "", typeof rp === 'function' ? rp(jKas) : jKas, typeof rp === 'function' ? rp(jBnk) : jBnk, typeof rp === 'function' ? rp(jBol) : jBol, typeof rp === 'function' ? rp(jSis) : jSis, typeof rp === 'function' ? rp(jumlah) : jumlah, typeof rp === 'function' ? rp(parseFloat(k.sel)||0) : k.sel]; 
        });
        doc.autoTable({ startY: 35, head: [['No', 'Tanggal', 'Keterangan', 'Kas', 'Bank', 'Bolu', 'Sisa', 'Jumlah', 'Selisih']], body: tableData, foot: [['', '', 'TOTAL', typeof rp === 'function' ? rp(sumKas) : sumKas, typeof rp === 'function' ? rp(sumBnk) : sumBnk, typeof rp === 'function' ? rp(sumBol) : sumBol, typeof rp === 'function' ? rp(sumSis) : sumSis, typeof rp === 'function' ? rp(sumJml) : sumJml, '']], theme: 'grid', headStyles: { fillColor: [25, 26, 35], textColor: [255, 255, 255], lineWidth: 0.5, lineColor: [25, 26, 35] }, footStyles: { fillColor: [185, 255, 102], textColor: [25, 26, 35], lineWidth: 0.5, lineColor: [25, 26, 35] }, styles: { fontSize: 9, font: 'helvetica', lineColor: [25, 26, 35], lineWidth: 0.5 } });
        doc.save(`Bolu_Sakinah_Kas_${new Date().getTime()}.pdf`); hideLoading(); showToast('PDF Berhasil diunduh!');
    }, 800);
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
                if (updateModal) { 
                    if(typeof isiReleaseNotes === 'function') isiReleaseNotes();
                    updateModal.style.display = 'flex';
                    setTimeout(() => updateModal.classList.add('show'), 50);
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

function bukaModalManajemenBahan() {
    let sEl = document.getElementById('search-manage-bahan');
    if(sEl) sEl.value = '';
    renderListManageBahan();
    const modal = document.getElementById('manajemen-bahan-modal');
    if(modal) { modal.style.display = 'flex'; requestAnimationFrame(() => modal.classList.add('show')); }
}

function renderListManageBahan() {
    const tbody = document.getElementById('list-manage-bahan-body');
    const searchEl = document.getElementById('search-manage-bahan');
    const searchQ = searchEl ? searchEl.value.toLowerCase() : "";
    if(!tbody) return;
    tbody.innerHTML = '';
    
    let tglEl = document.getElementById('audit-tgl');
    let petEl = document.getElementById('audit-petugas');
    
    if (tglEl && !tglEl.value && typeof getTanggalLokal === 'function') {
        tglEl.value = getTanggalLokal().slice(0, 10);
    }
    if (petEl && (!petEl.value || petEl.value === 'Admin')) {
        petEl.value = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "Admin";
    }

    let htmlBahan = '';
    bahanBaku.forEach((b, i) => {
        if ((b.nama || "").toLowerCase().includes(searchQ)) {
            let unit = b.isKg ? "kg" : "pcs";
            let cleanStok = parseFloat((b.stok || 0).toFixed(3));
            
            htmlBahan += `
                <div style="background: #ffffff; border: 2px solid var(--border); border-radius: 14px; padding: 18px; box-shadow: 4px 4px 0px var(--border); margin-bottom: 15px;">
                    <div style="font-weight: 800; font-size: 15px; color: var(--primary); margin-bottom: 12px; border-bottom: 2px solid #22c55e; display: inline-block; padding-bottom: 2px;">
                        <i class="fas fa-boxes" style="color: #22c55e; margin-right: 5px;"></i> ${escapeHTML(b.nama)}
                    </div>
                    <div style="display: flex; flex-direction: column;">
                        <div style="display: flex; align-items: center; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; background: #fff; margin-bottom: 8px;">
                            <input type="number" id="edit-m-stok-${i}" value="${cleanStok}" step="0.01" style="height: 46px; width: 100%; border: none; text-align: right; padding-right: 15px; font-size: 17px; font-weight: 900; color: var(--primary); outline: none;" onfocus="this.select()">
                            <span style="font-size: 12px; font-weight: 900; background: #f1f5f9; padding: 0 15px; height: 46px; display: flex; align-items: center; border-left: 1px solid #cbd5e1; color: var(--text-muted); text-transform: lowercase;">${unit}</span>
                        </div>
                        <div style="font-size: 11.5px; color: var(--text-muted); font-weight: 600; background: #f8fafc; padding: 8px 10px; border-radius: 6px; border: 1px dashed #cbd5e1;">
                            <i class="fas fa-desktop"></i> Stok sistem: <span style="color: var(--primary); font-weight: 900;">${cleanStok}</span> ${unit}
                        </div>
                    </div>
                </div>
            `;
        }
    });

    let htmlBolu = '';
    produkBolu.forEach((p, i) => {
        if ((p.nama || "").toLowerCase().includes(searchQ)) {
            let rPcs = p.rPcs || 12; 
            let stokPcs = parseFloat(p.stokPcs) || 0;
            let stokLyg = Math.floor(stokPcs / rPcs);
            let sisaPcs = stokPcs % rPcs;

            htmlBolu += `
                <div style="background: #ffffff; border: 2px solid var(--border); border-radius: 14px; padding: 18px; box-shadow: 4px 4px 0px var(--border); margin-bottom: 15px;">
                    <div style="font-weight: 800; font-size: 15px; color: var(--primary); margin-bottom: 12px; border-bottom: 2px solid #f59e0b; display: inline-block; padding-bottom: 2px;">
                        <i class="fas fa-birthday-cake" style="color: #f59e0b; margin-right: 5px;"></i> ${escapeHTML(p.nama)}
                    </div>
                    <div style="display: flex; flex-direction: column;">
                        <div style="display: flex; gap: 10px; margin-bottom: 8px;">
                            <div style="display: flex; flex: 1; align-items: center; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; background: #fff;">
                                <input type="number" id="edit-b-lyg-${i}" value="${stokLyg}" min="0" step="1" style="height: 46px; width: 100%; border: none; text-align: center; font-size: 17px; font-weight: 900; color: var(--primary); outline: none;" onfocus="this.select()">
                                <span style="font-size: 11px; font-weight: 900; background: #f1f5f9; padding: 0 10px; height: 100%; display: flex; align-items: center; border-left: 1px solid #cbd5e1; color: var(--text-muted);">LYG</span>
                            </div>
                            <div style="display: flex; flex: 1; align-items: center; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; background: #fff;">
                                <input type="number" id="edit-b-pcs-${i}" value="${sisaPcs}" min="0" step="1" style="height: 46px; width: 100%; border: none; text-align: center; font-size: 17px; font-weight: 900; color: var(--primary); outline: none;" onfocus="this.select()">
                                <span style="font-size: 11px; font-weight: 900; background: #f1f5f9; padding: 0 10px; height: 100%; display: flex; align-items: center; border-left: 1px solid #cbd5e1; color: var(--text-muted);">PCS</span>
                            </div>
                        </div>
                        <div style="font-size: 11.5px; color: var(--text-muted); font-weight: 600; background: #fffbeb; padding: 8px 10px; border-radius: 6px; border: 1px dashed #fcd34d;">
                            <i class="fas fa-desktop"></i> Stok sistem: <span style="color: var(--primary); font-weight: 900;">${stokLyg}</span> Lyg, <span style="color: var(--primary); font-weight: 900;">${sisaPcs}</span> Pcs
                        </div>
                    </div>
                </div>
            `;
        }
    });

    if (htmlBahan === '' && htmlBolu === '') {
        tbody.innerHTML = '<div style="padding: 40px 20px; text-align: center; color: var(--text-muted); font-weight: 600;">Data tidak ditemukan.</div>';
    } else {
        let finalHtml = '';
        if (htmlBolu !== '') finalHtml += `<div style="margin-bottom: 30px;"><h4 style="font-size: 13px; font-weight: 900; color: var(--text-muted); margin-bottom: 10px; text-transform: uppercase;">Etalase Bolu</h4>${htmlBolu}</div>`;
        if (htmlBahan !== '') finalHtml += `<div><h4 style="font-size: 13px; font-weight: 900; color: var(--text-muted); margin-bottom: 10px; text-transform: uppercase;">Gudang Bahan</h4>${htmlBahan}</div>`;
        tbody.innerHTML = finalHtml;
    }
}

function simpanPerubahanBahan() {
    if (isProcessingApp) return;
    showLoading("Menyimpan Koreksi Stok...");
    isProcessingApp = true;
    
    let tglEl = document.getElementById('audit-tgl');
    let petEl = document.getElementById('audit-petugas');
    let tglAudit = tglEl && tglEl.value ? tglEl.value : "-";
    let petAudit = petEl && petEl.value ? petEl.value : "Admin";
    bahanBaku.forEach((b, i) => {
        const inputStok = document.getElementById(`edit-m-stok-${i}`);
        if (inputStok) {
            let nilaiBaru = parseFloat(inputStok.value) || 0;
            b.stok = nilaiBaru;
            b.timestamp = Date.now();
            if (nilaiBaru === 0 && b.stokCabang) {
                Object.keys(b.stokCabang).forEach(key => {
                    b.stokCabang[key] = 0;
                });
            }
        }
    });
    produkBolu.forEach((p, i) => {
        const inputLyg = document.getElementById(`edit-b-lyg-${i}`);
        const inputPcs = document.getElementById(`edit-b-pcs-${i}`);
        if (inputLyg && inputPcs) {
            let rPcs = parseFloat(p.rPcs) || 12; 
            let totalPcsBaru = ((parseFloat(inputLyg.value) || 0) * rPcs) + (parseFloat(inputPcs.value) || 0);
            
            p.stokPcs = totalPcsBaru;
            p.timestamp = Date.now();
            if (totalPcsBaru === 0 && p.stokCabang) {
                Object.keys(p.stokCabang).forEach(key => {
                    p.stokCabang[key] = 0;
                });
            }
        }
    });

    saveData();
    if (typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic();
    if(typeof initTabelHPP === 'function') initTabelHPP(); 
    if(typeof renderPenjualan === 'function') renderPenjualan();
    
    setTimeout(() => {
        hideLoading();
        tutupModal('manajemen-bahan-modal');
        showToast("Stok Fisik & Cabang berhasil dikoreksi!", "success");
        logActivity("UPDATE", `Koreksi Audit Stok pada ${tglAudit}. Dilakukan oleh petugas: ${petAudit}`);
        isProcessingApp = false;
    }, 500);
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

function toggleInputKeuangan() {
    const area = document.getElementById('area-input-keuangan');
    const btn = event.currentTarget;
    
    if (area.style.display === 'none' || area.style.display === '') {
        area.style.display = 'block';
        btn.innerHTML = '<i class="fas fa-times"></i> <span class="hide-mobile">Tutup</span>';
        btn.classList.add('btn-danger');
        btn.classList.remove('btn-primary');
    } else {
        area.style.display = 'none';
        btn.innerHTML = '<i class="fas fa-edit"></i> <span class="hide-mobile">Isi Data</span>';
        btn.classList.remove('btn-danger');
        btn.classList.add('btn-primary');
    }
}

function toggleFilterPesanan() {
    const area = document.getElementById('area-filter-pesanan');
    const btn = event.currentTarget;
    
    if (area.style.display === 'none' || area.style.display === '') {
        area.style.display = 'block';
        btn.innerHTML = '<i class="fas fa-times"></i> <span class="hide-mobile">Tutup Pencarian</span>';
        btn.classList.add('btn-danger');
        btn.classList.remove('btn-primary');
    } else {
        area.style.display = 'none';
        btn.innerHTML = '<i class="fas fa-search"></i> <span class="hide-mobile">Cari & Sortir</span>';
        btn.classList.remove('btn-danger');
        btn.classList.add('btn-primary');
    }
}

function syncPenjualanToKas() {
    let tDateEl = document.getElementById('filter-date-penjualan');
    let targetDate = (tDateEl && tDateEl.value) ? tDateEl.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10));
    let filtered = penjualan.filter(j => j.tgl === targetDate);
    
    if(filtered.length === 0) return showToast("Tidak ada data omset untuk dipindahkan pada tanggal ini!", "error");
    
    let totalOmset = filtered.reduce((sum, j) => sum + (parseFloat(j.total) || 0), 0);
    let namaTransaksiKunci = "Omset Penjualan Kasir (" + targetDate.split('-').reverse().join('/') + ")";
    let indexKasAda = kas.findIndex(k => k.t === targetDate && k.k === namaTransaksiKunci);

    if(indexKasAda !== -1) {
        kas[indexKasAda].bol = totalOmset;
        showToast("Nilai omset di Buku Kas berhasil diperbarui!", "success");
    } else {
        kas.push({
            id: "kas_" + Date.now(), t: targetDate, k: namaTransaksiKunci,
            kas: 0, bnk: 0, bol: totalOmset, sis: 0, sel: 0, timestamp: Date.now()
        });
        showToast("Sukses menyuntikkan omset penjualan ke Buku Kas!", "success");
    }
    
    saveData();
    let pKasEl = document.getElementById('page-kas');
    if (pKasEl && pKasEl.classList.contains('active')) { if(typeof renderKas === 'function') renderKas(); }
    logActivity("INTEGRATION", `Sinkronisasi omset harian kasir senilai ${typeof rp === 'function' ? rp(totalOmset) : totalOmset} ke Buku Kas`);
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

if (typeof window.daftarSupplier === 'undefined') window.daftarSupplier = [];

setTimeout(() => {
    let saved = localStorage.getItem('bolu_sakinah_data');
    if (saved) {
        try {
            let parsed = JSON.parse(saved);
            if (parsed.daftarSupplier) window.daftarSupplier = parsed.daftarSupplier;
        } catch(e){}
    }
}, 1000);

const originalSaveToLocalSys = saveToLocal;
saveToLocal = function() {
    originalSaveToLocalSys();
    let saved = JSON.parse(localStorage.getItem('bolu_sakinah_data') || '{}');
    saved.daftarSupplier = window.daftarSupplier;
    localStorage.setItem('bolu_sakinah_data', JSON.stringify(saved));
};
function bukaModalManajemenSupplier() {
    let selectCbg = document.getElementById('db-supp-cabang');
    if (selectCbg && typeof daftarCabang !== 'undefined') {
        selectCbg.innerHTML = '';
        daftarCabang.forEach(c => {
            selectCbg.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`;
        });
    }
    renderListSupplierDB();
    let modal = document.getElementById('modal-manajemen-supplier');
    modal.style.display = 'flex';
    requestAnimationFrame(() => modal.classList.add('show'));
}

function renderSupplierList() {
    const tbody = document.getElementById('list-supplier-db-body');
    if(!tbody) return;
    let urutanSupplier = [...window.daftarSupplier].sort((a,b) => (a.nama || "").localeCompare(b.nama || ""));
    
    if (urutanSupplier.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="text-center">Belum ada data toko/supplier</td></tr>';
        return;
    }

    tbody.innerHTML = urutanSupplier.map(s => `
        <tr>
            <td style="padding:12px; font-weight:900; color: var(--primary);">${escapeHTML(s.nama)}</td>
            <td style="padding:12px; color: var(--text-muted);">${escapeHTML(s.alamat || '-')}</td>
            <td style="padding:12px; text-align:center;">
                <button class="btn-danger" style="padding:8px 12px; border-radius: 8px;" onclick="hapusSupplierDariDB('${s.id}')"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

function tambahSupplierKeDB() {
    let nama = document.getElementById('db-supp-nama').value.trim();
    let alamat = document.getElementById('db-supp-alamat').value.trim();
    let cabang = document.getElementById('db-supp-cabang') ? document.getElementById('db-supp-cabang').value : "Pusat Tasikmalaya";

    if (!nama) return showToast("Nama Toko/Supplier wajib diisi!", "error");

    if (typeof window.daftarSupplier === 'undefined') window.daftarSupplier = [];
    window.daftarSupplier.forEach(s => { if(!s.cabang) s.cabang = "Pusat Tasikmalaya"; });

    let exist = window.daftarSupplier.find(s => s.nama.toLowerCase() === nama.toLowerCase() && s.cabang === cabang);
    if (exist) return showToast("Toko ini sudah terdaftar di cabang tersebut!", "error");

    window.daftarSupplier.push({
        id: "supp_" + Date.now(),
        nama: nama,
        alamat: alamat,
        cabang: cabang 
    });

    if(typeof saveData === 'function') saveData(); 
    renderListSupplierDB();
    document.getElementById('db-supp-nama').value = '';
    document.getElementById('db-supp-alamat').value = '';
    showToast("Toko berhasil didaftarkan ke " + cabang, "success");
}

function hapusSupplierDariDB(id) {
    confirmDelete("Hapus toko/supplier ini dari database secara permanen?", () => {
        window.daftarSupplier = window.daftarSupplier.filter(s => s.id !== id);
        saveData(); renderSupplierList();
    });
}
let filterSupplierTimer;
function filterSupplier(inputEl) {
    clearTimeout(filterSupplierTimer);
    filterSupplierTimer = setTimeout(() => {
        let val = (inputEl.value || "").toLowerCase();
        let listEl = document.getElementById('list-supplier-restock');
        if (!listEl) return;
        let targetCabang = "Pusat Tasikmalaya";
        let role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        
        if (role === 'owner') {
            let valOwner = document.getElementById('restock-cabang-owner') ? document.getElementById('restock-cabang-owner').value : "";
            targetCabang = (valOwner === "semua" || valOwner === "") ? "Pusat Tasikmalaya" : valOwner;
        } else {
            targetCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
        }

        listEl.innerHTML = '';
        if (typeof window.daftarSupplier === 'undefined') window.daftarSupplier = [];
        let matches = window.daftarSupplier.filter(s => {
            let cbg = s.cabang || "Pusat Tasikmalaya"; 
            let matchCabang = (cbg === targetCabang);
            let matchNama = val === '' ? true : (s.nama || "").toLowerCase().includes(val);
            return matchCabang && matchNama;
        });

        matches.sort((a, b) => (a.nama || "").localeCompare(b.nama || ""));
        
        if (matches.length > 0 && val !== '') {
            matches.forEach(s => {
                let li = document.createElement('li');
                li.innerHTML = `<strong><i class="fas fa-store" style="color:#16a34a; margin-right:5px;"></i> ${escapeHTML(s.nama)}</strong>`;
                li.onmousedown = function(e) {
                    e.preventDefault();
                    inputEl.value = s.nama;
                    listEl.style.display = 'none';
                };
                listEl.appendChild(li);
            });
            listEl.style.display = 'block';
        } else {
            listEl.style.display = 'none';
        }
    }, 200);
}

setTimeout(() => {
    if (typeof db !== 'undefined' && isFirebaseReady) {
        db.collection('bolu_sakinah').doc('produksi').onSnapshot((doc) => {
            if (doc.exists) {
                let data = doc.data();
                if (data.daftarSupplier && Array.isArray(data.daftarSupplier)) {
                    window.daftarSupplier = data.daftarSupplier;
                    let modalSupp = document.getElementById('modal-manajemen-supplier');
                    if (modalSupp && modalSupp.classList.contains('show')) {
                        if (typeof renderSupplierList === 'function') renderSupplierList();
                    }
                }
            }
        });
    }
}, 3000);
window.renderHomeMenu = function() {
    if(!sesiAktif) return;
    
    let uTxt = document.getElementById("home-user-text");
    let cTxt = document.getElementById("home-cabang-text");
    if(uTxt) uTxt.innerText = sesiAktif.username;
    if(cTxt) cTxt.innerText = sesiAktif.cabang;
    if (typeof updateHeroWidget === 'function') updateHeroWidget();
    let omsetCard = document.getElementById("omset-global-card");
    if(omsetCard) {
        if(sesiAktif.role === 'owner') {
            omsetCard.style.display = 'flex'; 
        } else {
            omsetCard.style.display = 'none'; 
        }
    }
    
    let e = document.getElementById("home-grid-menu");
    if(!e) return;
    e.innerHTML = "";
    let a = [
        { id: 'page-absensi', name: 'Absensi Harian', icon: 'fa-fingerprint', bg: '#bae6fd', ownerOnly: false }, 
        { id: 'page-penjualan', name: 'Kasir Penjualan', icon: 'fa-cash-register', bg: '#b9ff66', ownerOnly: false },
        { id: 'page-stok', name: 'Pemantauan Stok', icon: 'fa-boxes', bg: '#fef08a', ownerOnly: false }, 
        { id: 'page-pesanan', name: 'Rekap Pesanan', icon: 'fa-clipboard-list', bg: '#e0f2fe', ownerOnly: false },
        { id: 'page-checklist', name: 'Checklist Bahan', icon: 'fa-clipboard-check', bg: '#f3e8ff', ownerOnly: false },
        { id: 'page-upah', name: 'Bagi Hasil Upah', icon: 'fa-coins', bg: '#fef3c7', ownerOnly: true },
        { id: 'page-hpp', name: 'Pembelian Bahan', icon: 'fa-shopping-cart', bg: '#ffedd5', ownerOnly: true },
        { id: 'page-buku-keuangan', name: 'Buku Keuangan', icon: 'fa-wallet', bg: '#fee2e2', ownerOnly: true },
        { id: 'page-dashboard', name: 'Dashboard Laba', icon: 'fa-chart-pie', bg: '#ccfbf1', ownerOnly: true },
        { id: 'page-pengaturan', name: 'Database Master', icon: 'fa-tools', bg: '#f1f5f9', ownerOnly: true }
    ];
    
    a.forEach(item => {
        if(item.ownerOnly && sesiAktif.role !== "owner") return;
        let actionClick = `bukaPage('${item.id}', null)`;
        if (item.id === 'page-absensi') {
            actionClick = `bukaPage('page-absensi', null); if(typeof renderAbsensi === 'function') renderAbsensi();`;
        } else if (item.id === 'page-upah') {
            actionClick = `bukaPage('page-upah', null); persiapanHalamanUpah();`;
        }
        
        e.innerHTML += `
            <div class="accurate-menu-btn" onclick="${actionClick}">
                <div class="icon-wrapper" style="background: ${item.bg}; color: var(--primary);">
                    <i class="fas ${item.icon}"></i>
                </div>
                <span>${item.name}</span>
            </div>`;
    });
};

window.updateHeroWidget = function() {
    if (!sesiAktif) return;
    let todayStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
    let userRole = sesiAktif.role || 'guest';
    let userCabang = sesiAktif.cabang || "Pusat Tasikmalaya";

    let widgetPesanan = 0;
    let widgetAdonan = 0;
    let rekapPesananHariIni = {};
    if (typeof pesanan !== 'undefined') {
        pesanan.forEach(p => {
            let matchCabang = (userRole === 'owner') ? true : (p.cabang === userCabang);
            if (p.tgl === todayStr && matchCabang) {
                widgetPesanan++; 
                if (p.items && Array.isArray(p.items)) {
                    p.items.forEach(item => {
                        let namaProd = item.name || "Bolu Lainnya";
                        let shortName = namaProd.replace(/Bolu\s/i, "B. ");

                        let qty = parseFloat(item.qty) || 0;
                        let unit = item.unit || "Pak";
                        let pcsPerLoyang = 12; 
                        
                        if (typeof produkBolu !== 'undefined') {
                            let pObj = produkBolu.find(x => x.nama === namaProd);
                            if (pObj && pObj.rPcs) pcsPerLoyang = parseFloat(pObj.rPcs) || 12;
                        }
                        
                        let lygAmount = 0;
                        if (unit === 'Lyg') lygAmount = qty;
                        else if (unit === 'Pak') lygAmount = (qty * 6) / pcsPerLoyang;
                        else if (unit === 'Ksk') lygAmount = (qty * 30) / pcsPerLoyang;
                        else if (unit === 'Pcs') lygAmount = qty / pcsPerLoyang;
                        
                        if (!rekapPesananHariIni[shortName]) rekapPesananHariIni[shortName] = 0;
                        rekapPesananHariIni[shortName] += lygAmount;
                    });
                }
            }
        });
    }
    if (typeof checklistHistory !== 'undefined') {
        checklistHistory.forEach(chk => {
            let matchCabang = (userRole === 'owner') ? true : (chk.cabang === userCabang);
            if (chk.tgl === todayStr && matchCabang) {
                widgetAdonan += parseFloat(chk.qty) || 0;
            }
        });
    }
    let htmlRincian = "";
    let keys = Object.keys(rekapPesananHariIni);
    if (keys.length === 0) {
        htmlRincian = `<div style="font-size:10px; color:rgba(255,255,255,0.6); font-weight:600; text-align:center; padding-top:8px;">Belum ada pesanan.</div>`;
    } else {
        keys.forEach(k => {
            let val = rekapPesananHariIni[k];
            let formattedVal = (val % 1 !== 0) ? val.toFixed(1) : val; 
            htmlRincian += `
                <div style="display:flex; justify-content:space-between; border-bottom:1px dashed rgba(255,255,255,0.15); padding-bottom:3px; margin-bottom:3px; align-items:center;">
                    <span style="font-size:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:65%; font-weight:600;">${escapeHTML(k)}</span>
                    <span style="font-size:9px; font-weight:900; color:var(--secondary); background:rgba(0,0,0,0.25); padding:1.5px 5px; border-radius:4px;">${formattedVal} Lyg</span>
                </div>`;
        });
    }
    let widgetHero = document.getElementById('hero-summary-cards');
    if (!widgetHero) return;
    
    widgetHero.innerHTML = `
        <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 10px 12px; border-radius: 12px; display: flex; flex-direction: column; backdrop-filter: blur(5px);">
            <div style="font-size: 8.5px; font-weight: 800; color: rgba(255,255,255,0.6); text-transform: uppercase; margin-bottom: 5px; letter-spacing: 0.5px;"><i class="fas fa-list-ul"></i> Rincian Pesanan Hari Ini</div>
            <div style="color: white; max-height: 48px; overflow-y: auto; padding-right: 4px; scrollbar-width: thin;">
                ${htmlRincian}
            </div>
        </div>
        <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 10px 12px; border-radius: 12px; display: flex; flex-direction: column; justify-content: center; backdrop-filter: blur(5px);">
            <div style="font-size: 8.5px; font-weight: 800; color: rgba(255,255,255,0.6); text-transform: uppercase; margin-bottom: 2px; letter-spacing: 0.5px;">Antrean Nota</div>
            <div style="font-size: 15px; font-weight: 900; color: white;">${widgetPesanan} <span style="font-size: 9px; font-weight: 600; color: rgba(255,255,255,0.6);">Pemesan</span></div>
        </div>
        <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); padding: 10px 12px; border-radius: 12px; display: flex; flex-direction: column; justify-content: center; backdrop-filter: blur(5px);">
            <div style="font-size: 8.5px; font-weight: 800; color: rgba(255,255,255,0.6); text-transform: uppercase; margin-bottom: 2px; letter-spacing: 0.5px;">Adonan Dibuat</div>
            <div style="font-size: 15px; font-weight: 900; color: white;">${widgetAdonan} <span style="font-size: 9px; font-weight: 600; color: rgba(255,255,255,0.6);">Loyang</span></div>
        </div>
    `;
}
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

function toggleKalkulasiHPP() {
    const area = document.getElementById('area-kalkulasi-detail');
    const icon = document.getElementById('icon-toggle-kalkulasi');
    
    if (area.style.display === 'none' || area.style.display === '') {
        area.style.display = 'block';
        icon.style.transform = 'rotate(180deg)';
    } else {
        area.style.display = 'none';
        icon.style.transform = 'rotate(0deg)';
    }
}

function toggleFilterKas() {
    const area = document.getElementById('area-filter-kas');
    const btn = event.currentTarget;
    
    if (area.style.display === 'none' || area.style.display === '') {
        area.style.display = 'block';
        btn.innerHTML = '<i class="fas fa-times"></i> <span class="hide-mobile">Tutup Filter</span>';
        btn.classList.add('btn-danger');
        btn.classList.remove('btn-primary');
    } else {
        area.style.display = 'none';
        btn.innerHTML = '<i class="fas fa-filter"></i> <span class="hide-mobile">Filter & Laporan</span>';
        btn.classList.remove('btn-danger');
        btn.classList.add('btn-primary');
    }
}

function bukaModalManajemenPelanggan() {
    let selectCbg = document.getElementById('db-cust-cabang');
    if (selectCbg && typeof daftarCabang !== 'undefined') {
        selectCbg.innerHTML = '';
        daftarCabang.forEach(c => {
            selectCbg.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`;
        });
    }
    renderListPelangganDB();
    let modal = document.getElementById('modal-manajemen-pelanggan');
    modal.style.display = 'flex';
    requestAnimationFrame(() => modal.classList.add('show'));
}

function initModalAwalUI() {
    if (!document.getElementById('modal-saldo-awal')) {
        let modalHTML = `
        <div id="modal-saldo-awal" class="modal-overlay" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.75); z-index: 9999; align-items: center; justify-content: center; backdrop-filter: blur(5px);">
            <div class="modal-content" style="background: #ffffff; width: 92%; max-width: 420px; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.3); animation: slideUp 0.3s ease; box-sizing: border-box; display: flex; flex-direction: column; max-height: 90vh;">
                
                <div style="background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); padding: 20px 24px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">
                    <div style="display: flex; align-items: center; gap: 14px;">
                        <div style="background: #fef3c7; width: 38px; height: 38px; border-radius: 12px; display: flex; align-items: center; justify-content: center; box-shadow: inset 0 2px 4px rgba(255,255,255,0.5);">
                            <i class="fas fa-vault" style="color: #d97706; font-size: 18px;"></i>
                        </div>
                        <h2 style="margin: 0; font-size: 16px; color: #0f172a; font-weight: 900; letter-spacing: 0.3px;">Input Modal Awal</h2>
                    </div>
                    <button onclick="document.getElementById('modal-saldo-awal').style.display='none'" style="background: #fee2e2; border: none; width: 32px; height: 32px; border-radius: 50%; color: #ef4444; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: 0.2s;"><i class="fas fa-times"></i></button>
                </div>

                <div style="padding: 24px; overflow-y: auto; box-sizing: border-box;">
                    
                    <div style="display: flex; gap: 12px; margin-bottom: 16px;">
                        <div style="flex: 1;">
                            <label style="display: block; font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; margin-bottom: 6px;">Tanggal</label>
                            <input type="date" id="input-modal-tgl" style="width: 100%; box-sizing: border-box; border: 1.5px solid #cbd5e1; padding: 10px; border-radius: 10px; font-weight: 800; color: #0f172a; outline: none;">
                        </div>
                        <div style="flex: 1;">
                            <label style="display: block; font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; margin-bottom: 6px;">Petugas</label>
                            <input type="text" id="input-modal-petugas" readonly style="width: 100%; box-sizing: border-box; border: 1.5px solid #e2e8f0; padding: 10px; border-radius: 10px; font-weight: 800; background: #f8fafc; color: #94a3b8; outline: none; text-align: center;">
                        </div>
                    </div>
                    
                    <div style="margin-bottom: 12px; border: 2px solid #e2e8f0; border-radius: 12px; padding: 4px; display: flex; flex-direction: column; transition: 0.2s;" onfocusin="this.style.borderColor='#10b981'" onfocusout="this.style.borderColor='#e2e8f0'">
                        <label style="padding: 8px 14px 0 14px; font-size: 11px; font-weight: 900; color: #0f172a; text-transform: uppercase;"><i class="fas fa-money-bill-wave" style="color: #10b981;"></i> Suntik Kas Tunai</label>
                        <div style="display: flex; align-items: center; width: 100%; box-sizing: border-box;">
                            <span style="padding: 8px 0 8px 14px; font-weight: 800; color: #94a3b8;">Rp</span>
                            <input type="number" id="input-modal-kas" placeholder="0" style="flex: 1; border: none; padding: 8px 14px 8px 8px; font-weight: 900; font-size: 20px; outline: none; text-align: right; color: #0f172a;">
                        </div>
                    </div>

                    <div style="margin-bottom: 16px; border: 2px solid #e2e8f0; border-radius: 12px; padding: 4px; display: flex; flex-direction: column; transition: 0.2s;" onfocusin="this.style.borderColor='#3b82f6'" onfocusout="this.style.borderColor='#e2e8f0'">
                        <label style="padding: 8px 14px 0 14px; font-size: 11px; font-weight: 900; color: #0f172a; text-transform: uppercase;"><i class="fas fa-university" style="color: #3b82f6;"></i> Suntik Bank/Rek</label>
                        <div style="display: flex; align-items: center; width: 100%; box-sizing: border-box;">
                            <span style="padding: 8px 0 8px 14px; font-weight: 800; color: #94a3b8;">Rp</span>
                            <input type="number" id="input-modal-bank" placeholder="0" style="flex: 1; border: none; padding: 8px 14px 8px 8px; font-weight: 900; font-size: 20px; outline: none; text-align: right; color: #0f172a;">
                        </div>
                    </div>

                    <button onclick="simpanModalAwal()" style="width: 100%; background: #0f172a; color: #ffffff; padding: 14px; border: none; border-radius: 12px; font-weight: 900; font-size: 13px; text-transform: uppercase; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 24px; transition: 0.2s;" onmousedown="this.style.transform='scale(0.96)'" onmouseup="this.style.transform='scale(1)'">
                        <i class="fas fa-plus-circle" style="color: #b9ff66; font-size: 16px;"></i> Tambahkan Modal
                    </button>

                    <h3 style="font-size: 11px; color: #64748b; text-transform: uppercase; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 12px; letter-spacing: 0.5px;"><i class="fas fa-history"></i> Riwayat Input Modal</h3>
                    <div id="list-riwayat-modal" style="display: flex; flex-direction: column; gap: 10px;">
                        </div>
                </div>
            </div>
        </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }
}

function bukaModalSaldoAwal() {
    let tglEl = document.getElementById('form-saldo-tgl');
    if (tglEl) tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
    if (document.getElementById('form-saldo-nominal')) document.getElementById('form-saldo-nominal').value = '';
    if (document.getElementById('form-saldo-akun')) document.getElementById('form-saldo-akun').value = 'Kas';
    
    let elPetugas = document.getElementById('form-saldo-petugas');
    if (elPetugas) elPetugas.value = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : 'Sistem';

    let selectCb = document.getElementById('form-saldo-cabang');
    if (selectCb) {
        selectCb.innerHTML = '';
        let role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        if (role === 'owner') {
            if (typeof daftarCabang !== 'undefined') daftarCabang.forEach(c => selectCb.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
            selectCb.disabled = false;
        } else {
            let cbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
            selectCb.innerHTML = `<option value="${escapeHTML(cbg)}">${escapeHTML(cbg)}</option>`;
            selectCb.disabled = true;
        }
    }
    
    renderHistorySaldoAwal(); 
    let modal = document.getElementById('modal-saldo-awal');
    if(modal) { modal.style.display = 'flex'; requestAnimationFrame(() => modal.classList.add('show')); }
}

function renderRiwayatModal() {
    let listEl = document.getElementById('list-riwayat-modal');
    if (!listEl) return;
    let histori = (typeof bukuKeuangan !== 'undefined' ? bukuKeuangan : []).filter(bk => bk.kategori === 'Modal Awal Usaha');
    histori.sort((a,b) => b.timestamp - a.timestamp); 
    if (histori.length === 0) {
        listEl.innerHTML = `<div style="text-align: center; color: #94a3b8; font-size: 11px; padding: 15px; font-style: italic; background: #f8fafc; border-radius: 10px;">Belum ada riwayat penambahan modal.</div>`;
        return;
    }
    
    let html = '';
    histori.forEach(bk => {
        let icon = bk.akun === 'Kas' ? '<i class="fas fa-money-bill-wave" style="color: #10b981; font-size: 14px;"></i>' : '<i class="fas fa-university" style="color: #3b82f6; font-size: 14px;"></i>';
        let nomHtml = typeof rp === 'function' ? rp(bk.nominal) : "Rp " + bk.nominal;
        html += `
        <div style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; padding: 12px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
            <div style="display: flex; align-items: center; gap: 12px;">
                <div style="background: #f1f5f9; width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center;">
                    ${icon}
                </div>
                <div>
                    <div style="font-size: 12px; font-weight: 800; color: #0f172a; margin-bottom: 2px;">Masuk ke ${bk.akun}</div>
                    <div style="font-size: 9.5px; color: #64748b; font-weight: 600;">${bk.tanggal} • ${bk.user_input}</div>
                </div>
            </div>
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 6px;">
                <div style="font-size: 13.5px; font-weight: 900; color: #10b981;">+ ${nomHtml}</div>
                <button onclick="hapusRiwayatModal('${bk.id}')" style="background: transparent; color: #ef4444; border: 1px solid #fee2e2; padding: 4px 8px; border-radius: 6px; font-size: 10px; font-weight: 800; cursor: pointer; transition: 0.2s;" onmouseover="this.style.background='#fee2e2'">HAPUS</button>
            </div>
        </div>`;
    });
    listEl.innerHTML = html;
}

function simpanModalAwal() {
    if (isProcessingApp) return;
    
    let inputKas = parseFloat(document.getElementById('input-modal-kas').value) || 0;
    let inputBank = parseFloat(document.getElementById('input-modal-bank').value) || 0;
    let tgl = document.getElementById('input-modal-tgl').value;
    let petugas = document.getElementById('input-modal-petugas').value;

    if (inputKas <= 0 && inputBank <= 0) {
        return (typeof showToast === 'function') && showToast("Masukkan nominal minimal di salah satu form!", "error");
    }
    isProcessingApp = true;
    showLoading("Menyuntikkan Modal ke Sistem...");

    let newEntries = [];
    let now = Date.now();
    if (inputKas > 0) {
        newEntries.push({
            id: "fin_modal_" + now + "_kas",
            tanggal: tgl,
            jenis_transaksi: "Pemasukan",
            kategori: "Modal Awal Usaha",
            akun: "Kas",
            akun_tujuan: "",
            nominal: inputKas,
            keterangan: "Suntikan Modal Awal Tunai",
            user_input: petugas,
            timestamp: now
        });
    }
    
    if (inputBank > 0) {
        newEntries.push({
            id: "fin_modal_" + (now + 1) + "_bank",
            tanggal: tgl,
            jenis_transaksi: "Pemasukan",
            kategori: "Modal Awal Usaha",
            akun: "Bank",
            akun_tujuan: "",
            nominal: inputBank,
            keterangan: "Suntikan Modal Awal Rekening",
            user_input: petugas,
            timestamp: now + 1
        });
    }

    if (typeof bukuKeuangan !== 'undefined') {
        bukuKeuangan.push(...newEntries);
        if (typeof saveData === 'function') saveData(); 
    }
    
    try {
        if (typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
            let batch = db.batch();
            newEntries.forEach(entry => {
                let docRef = db.collection('buku_keuangan').doc(entry.id);
                batch.set(docRef, entry);
            });
            batch.commit();
        }
    } catch (e) { console.log("Cloud err:", e); }

    if (typeof logActivity === 'function') logActivity("UPDATE", "Menambahkan Modal Awal Usaha Baru");
    if (typeof showToast === 'function') showToast("Modal Awal berhasil ditambahkan!", "success");
    
    document.getElementById('input-modal-kas').value = '';
    document.getElementById('input-modal-bank').value = '';
    
    setTimeout(() => {
        renderRiwayatModal();
        if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
        hideLoading();
        isProcessingApp = false; 
    }, 1000);
}

function hapusRiwayatModal(id) {
    confirmDelete("Hapus riwayat modal ini? Saldo Buku Keuangan akan otomatis terpotong.", () => {
        let idx = bukuKeuangan.findIndex(bk => bk.id === id);
        if (idx !== -1) {
            bukuKeuangan.splice(idx, 1);
            if (typeof saveData === 'function') saveData();
            
            try {
                if (typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
                    db.collection('buku_keuangan').doc(id).delete();
                }
            } catch (e) { console.log(e); }
            
            if (typeof logActivity === 'function') logActivity("DELETE", "Menghapus sebagian riwayat Modal Awal");
            renderRiwayatModal();
            if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
            if (typeof showToast === 'function') showToast("Riwayat modal berhasil dihapus!", "success");
        }
    });
}

initModalAwalUI();
window.simpanProdukBaru = function() {
    let n = document.getElementById('new-p-nama').value.trim();
    let rAdonan = parseFloat(document.getElementById('new-p-loyang').value) || 1;
    let rPcs = parseFloat(document.getElementById('new-p-pcs').value) || 12;

    if (!n) return showToast("Nama Bolu wajib diisi!", "error");

    let newProdId = "p_" + Date.now() + "_" + Math.floor(Math.random() * 1000); 
    
    let newProd = {
        id: newProdId,
        nama: n,
        loyang: 0,
        rAdonan: rAdonan,
        rPcs: rPcs,
        stokPcs: 0,
        hKonLyg: parseFloat(document.getElementById('new-kon-lyg').value) || 0,
        hKonKsk: parseFloat(document.getElementById('new-kon-ksk').value) || 0,
        hKonPak: parseFloat(document.getElementById('new-kon-pak').value) || 0,
        hKonPcs: parseFloat(document.getElementById('new-kon-pcs').value) || 0,
        hTokLyg: parseFloat(document.getElementById('new-tok-lyg').value) || 0,
        hTokKsk: parseFloat(document.getElementById('new-tok-ksk').value) || 0,
        hTokPak: parseFloat(document.getElementById('new-tok-pak').value) || 0,
        hTokPcs: parseFloat(document.getElementById('new-tok-pcs').value) || 0,
        hSubLyg: parseFloat(document.getElementById('new-sub-lyg').value) || 0,
        hSubKsk: parseFloat(document.getElementById('new-sub-ksk').value) || 0,
        hSubPak: parseFloat(document.getElementById('new-sub-pak').value) || 0,
        hSubPcs: parseFloat(document.getElementById('new-sub-pcs').value) || 0,
        hAgnLyg: parseFloat(document.getElementById('new-agn-lyg').value) || 0,
        hAgnKsk: parseFloat(document.getElementById('new-agn-ksk').value) || 0,
        hAgnPak: parseFloat(document.getElementById('new-agn-pak').value) || 0,
        hAgnPcs: parseFloat(document.getElementById('new-agn-pcs').value) || 0
    };
    produkBolu.push(newProd);
    bahanBaku.forEach(b => {
        let inputEl = document.getElementById(`new-p-bahan-${b.id}`);
        let val = inputEl ? (parseFloat(inputEl.value) || 0) : 0;
        if (!b.resep) b.resep = {};
        b.resep[newProdId] = val;
    });

    saveData(); 
    if (typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic(); 
    showToast("Varian Bolu Baru & Resep Tersimpan!", "success");
    tutupModal('produk-modal');
    document.getElementById('new-p-nama').value = '';
    if (typeof populateLogProduk === 'function') populateLogProduk();
};

let lastCloudSyncHash = {};
let syncTimer = null;
let _localSaveTimer = null; 

window.saveData = function() {
    if (!isSafeToSave) {
        console.warn("DANGER: Blokir penyimpanan aktif karena data lokal rusak.");
        return; 
    }
    clearTimeout(_localSaveTimer);
    _localSaveTimer = setTimeout(() => { saveToLocal(); }, 300);

    if (!navigator.onLine) {
        let indicator = document.getElementById('sync-indicator');
        if(indicator) { indicator.style.color = "var(--danger)"; indicator.title = "Offline (Tersimpan Lokal)"; }
    }
    
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
        if (typeof isFirebaseReady !== 'undefined' && isFirebaseReady) {
            syncKeCloudSecaraAtomic();
        }
    }, 2000);
};


async function syncKeCloudSecaraAtomic() {
    try {
        let batch = db.batch();
        let writeCount = 0;
        let prodDocRef = db.collection('bolu_sakinah').doc('produksi');
        batch.set(prodDocRef, { daftarSupplier: window.daftarSupplier || [] }, { merge: true });
        
        let labaDocRef = db.collection('bolu_sakinah').doc('laba');
        batch.set(labaDocRef, { ownerBeban: ownerBeban }, { merge: true });
        
        let authDocRef = db.collection('bolu_sakinah').doc('auth_data');
        batch.set(authDocRef, { daftarUser: daftarUser, daftarCabang: daftarCabang, daftarToken: daftarToken }, { merge: true });

        writeCount += 3;
        const hashData = (obj) => {
            if (obj === null || typeof obj !== 'object') return obj;
            if (Array.isArray(obj)) return obj.map(hashData);
            let keys = Object.keys(obj).sort();
            let result = {};
            keys.forEach(k => { result[k] = hashData(obj[k]); });
            return result;
        };

        const prosesBatch = (koleksi, dataArray) => {
            if(!dataArray || !Array.isArray(dataArray)) return;
            
            let cleanArr = typeof cleanData === 'function' ? cleanData({[koleksi]: dataArray})[koleksi] : dataArray;
            if(!cleanArr) cleanArr = dataArray; 

            let currentIds = new Set(); 
            cleanArr.forEach(item => {
                if (!item.id) item.id = "doc_" + Date.now() + Math.random().toString(36).substring(2,6);
                if (!item.timestamp) item.timestamp = Date.now();

                currentIds.add(item.id); 
                let strData = JSON.stringify(hashData(item));
                let trackerKey = koleksi + "_" + item.id;
                if (lastCloudSyncHash[trackerKey] !== strData) {
                    if (writeCount < 450) { 
                        let ref = db.collection(koleksi).doc(item.id);
                        batch.set(ref, item, {merge: true}); 
                        lastCloudSyncHash[trackerKey] = strData; 
                        writeCount++;
                    }
                }
            });

            Object.keys(lastCloudSyncHash).forEach(trackerKey => {
                if (trackerKey.startsWith(koleksi + "_")) {
                    let docId = trackerKey.substring(koleksi.length + 1);
                    if (!currentIds.has(docId)) {
                        let hashVal = lastCloudSyncHash[trackerKey];
                        if (hashVal && hashVal !== "__not_loaded__") {
                            if (writeCount < 450) {
                                let ref = db.collection(koleksi).doc(docId);
                                batch.delete(ref);
                                delete lastCloudSyncHash[trackerKey];
                                writeCount++;
                            }
                        }
                    }
                }
            });
        };

        prosesBatch('resep_bolu', produkBolu);
        prosesBatch('checklist_produksi', checklistHistory);
        prosesBatch('bahan_baku', bahanBaku);
        prosesBatch('laporan_bahan', laporanPenggunaan);
        prosesBatch('pelanggan', pelanggan);
        prosesBatch('pesanan', pesanan);
        prosesBatch('kas', kas);
        prosesBatch('penjualan', penjualan);
        prosesBatch('buku_keuangan', bukuKeuangan);

        if (writeCount > 0) {
            await batch.commit();
            console.log(`[Sync Pintar] ${writeCount} Operasi (Tambah/Ubah/Hapus) berhasil dieksekusi di Cloud.`);
        }

    } catch (error) {
        console.error("Gagal Sinkronisasi Atomic:", error);
    }
}

function initAtomicListeners() {
    if (typeof isFirebaseReady === 'undefined' || !isFirebaseReady || typeof db === 'undefined') return;
    const hashData = (obj) => {
        if (obj === null || typeof obj !== 'object') return obj;
        if (Array.isArray(obj)) return obj.map(hashData);
        let keys = Object.keys(obj).sort();
        let result = {};
        keys.forEach(k => { result[k] = hashData(obj[k]); });
        return result;
    };

    const listenKoleksi = (koleksi, arrayLokal, triggerRender, isMasterData = false) => {
        let query = db.collection(koleksi);
        if (!isMasterData) {
            let batasWaktu = Date.now() - (60 * 24 * 60 * 60 * 1000); 
            query = query.where('timestamp', '>=', batasWaktu);
        }
        
        query.onSnapshot((snapshot) => {
            let adaPerubahan = false;
            snapshot.docChanges().forEach((change) => {
                let dataAwan = change.doc.data();
                let idx = arrayLokal.findIndex(item => item.id === dataAwan.id);
                
                if (typeof lastCloudSyncHash !== 'undefined') {
                    let key = koleksi + "_" + dataAwan.id;
                    if (change.type === "removed") {
                        delete lastCloudSyncHash[key];
                    } else {
                        lastCloudSyncHash[key] = JSON.stringify(hashData(dataAwan));
                    }
                }

                if (change.type === "added" || change.type === "modified") {
                    if (idx !== -1) arrayLokal[idx] = dataAwan;
                    else arrayLokal.push(dataAwan);
                    adaPerubahan = true;
                } else if (change.type === "removed" && idx !== -1) {
                    arrayLokal.splice(idx, 1);
                    adaPerubahan = true;
                }
            });
            if (adaPerubahan && typeof triggerRender === 'function') {
                triggerRender();
            }
        });
    };

    listenKoleksi('resep_bolu', produkBolu, () => { if(typeof renderPenjualan === 'function') renderPenjualan(); }, true);
    listenKoleksi('bahan_baku', bahanBaku, () => { if(typeof initTabelHPP === 'function') initTabelHPP(); }, true);
    listenKoleksi('pelanggan', pelanggan, () => { if(typeof renderPelangganList === 'function') renderPelangganList(); }, true);
    listenKoleksi('checklist_produksi', checklistHistory, () => { if(typeof renderChecklistHistory === 'function') renderChecklistHistory(); }, false);
    listenKoleksi('laporan_bahan', laporanPenggunaan, () => { if(typeof renderLaporanPenggunaan === 'function') renderLaporanPenggunaan(); }, false);
    listenKoleksi('buku_keuangan', bukuKeuangan, () => { 
        if(typeof renderBukuKeuangan === 'function') renderBukuKeuangan(); 
        if(typeof renderRiwayatPiutang === 'function') renderRiwayatPiutang(); 
    }, false);
    listenKoleksi('penjualan', penjualan, () => { if(typeof renderPenjualan === 'function') renderPenjualan(); }, false);
    listenKoleksi('pesanan', pesanan, () => { if(typeof renderPesanan === 'function') renderPesanan(); }, false);
    listenKoleksi('kas', kas, () => { if(typeof renderKas === 'function') renderKas(); }, false);

    db.collection('bolu_sakinah').doc('produksi').onSnapshot((doc) => {
        if (doc.exists && !doc.metadata.hasPendingWrites) {
            let d = doc.data();
            if(d.daftarSupplier) window.daftarSupplier = d.daftarSupplier;
            let modalPelanggan = document.getElementById('modal-manajemen-pelanggan');
            if (modalPelanggan && modalPelanggan.classList.contains('show') && typeof renderPelangganList === 'function') renderPelangganList();
        }
    });

    db.collection('bolu_sakinah').doc('auth_data').onSnapshot((doc) => {
        if (doc.exists && !doc.metadata.hasPendingWrites) {
            let d = doc.data();
            if(d.daftarUser) daftarUser = d.daftarUser;
            if(d.daftarCabang) daftarCabang = d.daftarCabang;
            if(d.daftarToken) daftarToken = d.daftarToken;
            let modalAdmin = document.getElementById('admin-auth-modal');
            if (modalAdmin && modalAdmin.classList.contains('show') && typeof bukaModalAdminAuth === 'function') {
                bukaModalAdminAuth(); 
            }
        }
    });
}


function initModalPiutangUI() {
    if (!document.getElementById('modal-piutang-manual')) {
        let modalHTML = `
        <div id="modal-piutang-manual" class="modal-overlay" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.75); z-index: 9999; align-items: center; justify-content: center; backdrop-filter: blur(5px);">
            <div class="modal-content" style="background: #ffffff; width: 92%; max-width: 420px; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.3); animation: slideUp 0.3s ease; box-sizing: border-box; display: flex; flex-direction: column; max-height: 90vh;">
                
                <div style="background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); padding: 20px 24px; border-bottom: 1px solid #fca5a5; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0;">
                    <div style="display: flex; align-items: center; gap: 14px;">
                        <div style="background: #ffffff; width: 38px; height: 38px; border-radius: 12px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(239,68,68,0.2);">
                            <i class="fas fa-hand-holding-usd" style="color: #ef4444; font-size: 18px;"></i>
                        </div>
                        <h2 style="margin: 0; font-size: 16px; color: #7f1d1d; font-weight: 900; letter-spacing: 0.3px;">Catat Piutang (Kas Keluar)</h2>
                    </div>
                    <button onclick="document.getElementById('modal-piutang-manual').style.display='none'" style="background: #ffffff; border: none; width: 32px; height: 32px; border-radius: 50%; color: #ef4444; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: 0.2s;"><i class="fas fa-times"></i></button>
                </div>

                <div style="padding: 24px; overflow-y: auto; box-sizing: border-box;">
                    
                    <div style="display: flex; gap: 12px; margin-bottom: 16px;">
                        <div style="flex: 1;">
                            <label style="display: block; font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; margin-bottom: 6px;">Tanggal</label>
                            <input type="date" id="input-piutang-tgl" style="width: 100%; box-sizing: border-box; border: 1.5px solid #cbd5e1; padding: 10px; border-radius: 10px; font-weight: 800; color: #0f172a; outline: none;">
                        </div>
                        <div style="flex: 1;">
                            <label style="display: block; font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; margin-bottom: 6px;">Petugas Input</label>
                            <input type="text" id="input-piutang-petugas" readonly style="width: 100%; box-sizing: border-box; border: 1.5px solid #e2e8f0; padding: 10px; border-radius: 10px; font-weight: 800; background: #f8fafc; color: #94a3b8; outline: none; text-align: center;">
                        </div>
                    </div>

                    <div style="margin-bottom: 16px;">
                        <label style="display: block; font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; margin-bottom: 6px;">Keterangan / Nama Peminjam</label>
                        <input type="text" id="input-piutang-ket" placeholder="Catatan...." style="width: 100%; box-sizing: border-box; border: 1.5px solid #cbd5e1; padding: 12px; border-radius: 10px; font-weight: 800; color: #0f172a; outline: none;">
                    </div>
                    
                    <div style="margin-bottom: 16px; border: 2px solid #fca5a5; border-radius: 12px; padding: 4px; display: flex; flex-direction: column; transition: 0.2s;" onfocusin="this.style.borderColor='#ef4444'" onfocusout="this.style.borderColor='#fca5a5'">
                        <label style="padding: 8px 14px 0 14px; font-size: 11px; font-weight: 900; color: #7f1d1d; text-transform: uppercase;"><i class="fas fa-money-bill-wave" style="color: #ef4444;"></i> Nominal Piutang</label>
                        <div style="display: flex; align-items: center; width: 100%; box-sizing: border-box;">
                            <span style="padding: 8px 0 8px 14px; font-weight: 800; color: #ef4444;">Rp</span>
                            <input type="number" id="input-piutang-nom" placeholder="0" style="flex: 1; border: none; padding: 8px 14px 8px 8px; font-weight: 900; font-size: 20px; outline: none; text-align: right; color: #7f1d1d;">
                        </div>
                    </div>

                    <button onclick="simpanPiutangManual()" style="width: 100%; background: #ef4444; color: #ffffff; padding: 14px; border: none; border-radius: 12px; font-weight: 900; font-size: 13px; text-transform: uppercase; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 24px; transition: 0.2s; box-shadow: 0 4px 10px rgba(239,68,68,0.3);" onmousedown="this.style.transform='scale(0.96)'" onmouseup="this.style.transform='scale(1)'">
                        <i class="fas fa-save" style="font-size: 16px;"></i> Catat Piutang Keluar
                    </button>

                    <h3 style="font-size: 11px; color: #64748b; text-transform: uppercase; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 12px; letter-spacing: 0.5px;"><i class="fas fa-history"></i> Riwayat Piutang Belum Lunas</h3>
                    <div id="list-riwayat-piutang" style="display: flex; flex-direction: column; gap: 10px;">
                        </div>
                </div>
            </div>
        </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }
}

function bukaModalPiutang() {
    let tglEl = document.getElementById('form-piutang-tgl');
    if (tglEl) tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
    if (document.getElementById('form-piutang-nama')) document.getElementById('form-piutang-nama').value = '';
    if (document.getElementById('form-piutang-nominal')) document.getElementById('form-piutang-nominal').value = '';
    if (document.getElementById('form-piutang-akun')) document.getElementById('form-piutang-akun').value = 'Kas';
    
    let elPetugas = document.getElementById('form-piutang-petugas');
    if (elPetugas) elPetugas.value = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : 'Sistem';

    let selectCb = document.getElementById('form-piutang-cabang');
    if (selectCb) {
        selectCb.innerHTML = '';
        let role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        if (role === 'owner') {
            if (typeof daftarCabang !== 'undefined') daftarCabang.forEach(c => selectCb.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
            selectCb.disabled = false;
        } else {
            let cbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
            selectCb.innerHTML = `<option value="${escapeHTML(cbg)}">${escapeHTML(cbg)}</option>`;
            selectCb.disabled = true;
        }
    }

    renderHistoryPiutang(); 
    let modal = document.getElementById('modal-piutang');
    if(modal) { modal.style.display = 'flex'; requestAnimationFrame(() => modal.classList.add('show')); }
}

function renderRiwayatPiutang() {
    let listEl = document.getElementById('list-riwayat-piutang');
    if (!listEl) return;
    let histori = (typeof bukuKeuangan !== 'undefined' ? bukuKeuangan : []).filter(bk => bk.kategori === 'Piutang Manual');
    histori.sort((a,b) => b.timestamp - a.timestamp); 
    
    if (histori.length === 0) {
        listEl.innerHTML = `<div style="text-align: center; color: #94a3b8; font-size: 11px; padding: 15px; font-style: italic; background: #f8fafc; border-radius: 10px;">Belum ada piutang aktif yang tercatat.</div>`;
        return;
    }
    
    let html = '';
    histori.forEach(bk => {
        let nomHtml = typeof rp === 'function' ? rp(bk.nominal) : "Rp " + bk.nominal;
        html += `
        <div style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; padding: 12px; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
            <div style="display: flex; align-items: center; gap: 12px;">
                <div style="background: #fee2e2; width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center;">
                    <i class="fas fa-hand-holding-usd" style="color: #ef4444; font-size: 14px;"></i>
                </div>
                <div>
                    <div style="font-size: 12px; font-weight: 800; color: #0f172a; margin-bottom: 2px; line-height: 1.3;">${escapeHTML(bk.keterangan)}</div>
                    <div style="font-size: 9.5px; color: #64748b; font-weight: 600;">${bk.tanggal} • Oleh: ${bk.user_input}</div>
                </div>
            </div>
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 6px;">
                <div style="font-size: 13.5px; font-weight: 900; color: #ef4444;">- ${nomHtml}</div>
                <button onclick="hapusRiwayatPiutang('${bk.id}')" style="background: #10b981; color: #ffffff; border: none; padding: 5px 10px; border-radius: 6px; font-size: 10px; font-weight: 800; cursor: pointer; transition: 0.2s;" onmouseover="this.style.background='#059669'" onmouseout="this.style.background='#10b981'"><i class="fas fa-check"></i> LUNAS (HAPUS)</button>
            </div>
        </div>`;
    });
    listEl.innerHTML = html;
}

function simpanPiutangManual() {
    let nom = parseFloat(document.getElementById('input-piutang-nom').value) || 0;
    let ket = document.getElementById('input-piutang-ket').value.trim();
    let tgl = document.getElementById('input-piutang-tgl').value;
    let petugas = document.getElementById('input-piutang-petugas').value;

    if (nom <= 0) return (typeof showToast === 'function') && showToast("Masukkan nominal piutang!", "error");
    if (!ket) return (typeof showToast === 'function') && showToast("Keterangan wajib diisi!", "error");

    let entry = {
        id: "fin_piutang_" + Date.now(),
        tanggal: tgl,
        jenis_transaksi: "Pengeluaran",
        kategori: "Piutang Manual",
        akun: "Kas", 
        akun_tujuan: "",
        nominal: nom,
        keterangan: "Piutang: " + ket,
        user_input: petugas,
        timestamp: Date.now()
    };

    if (typeof bukuKeuangan !== 'undefined') {
        bukuKeuangan.push(entry);
        if (typeof saveData === 'function') saveData(); 
    }

    if (typeof logActivity === 'function') logActivity("CREATE", "Mencatat Piutang Keluar: " + ket);
    if (typeof showToast === 'function') showToast("Piutang berhasil dicatat!", "success");
    
    document.getElementById('input-piutang-ket').value = '';
    document.getElementById('input-piutang-nom').value = '';
    renderRiwayatPiutang();
    if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
}

function hapusRiwayatPiutang(id) {
    confirmDelete("Tandai piutang ini LUNAS? (Sistem akan menghapus piutang dan mengembalikan saldo Kas menjadi utuh kembali)", () => {
        let idx = bukuKeuangan.findIndex(bk => bk.id === id);
        if (idx !== -1) {
            bukuKeuangan.splice(idx, 1);
            if (typeof saveData === 'function') saveData();
            
            if (typeof logActivity === 'function') logActivity("DELETE", "Menghapus/Melunasi catatan Piutang Manual");
            renderRiwayatPiutang();
            if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
            if (typeof showToast === 'function') showToast("Piutang telah dilunasi!", "success");
        }
    });
}
setTimeout(initModalPiutangUI, 1500);
function renderListPelangganDB() {
    let tbody = document.getElementById('list-pelanggan-db-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    pelanggan.forEach(p => { if(!p.cabang) p.cabang = "Pusat Tasikmalaya"; });
    let sortedPelanggan = [...pelanggan].sort((a, b) => {
        if (a.cabang === b.cabang) return a.nama.localeCompare(b.nama);
        return (a.cabang || "").localeCompare(b.cabang || "");
    });

    sortedPelanggan.forEach((p) => {
        let originalIdx = pelanggan.findIndex(orig => orig.id === p.id);
        
        tbody.innerHTML += `
            <tr style="border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 8px 4px; font-weight: 800; color: var(--primary); font-size: 11.5px; line-height: 1.2;">
                    ${escapeHTML(p.nama)}
                    <br><small style="color: var(--text-muted); font-weight: 600; font-size: 9.5px;">${escapeHTML(p.alamat || '-')}</small>
                </td>
                <td style="padding: 8px 4px;">
                    <span style="background: #e0f2fe; color: #0284c7; padding: 3px 6px; border-radius: 4px; font-size: 9.5px; font-weight: 800; white-space: nowrap;">${escapeHTML(p.kategori)}</span>
                </td>
                <td style="padding: 8px 4px; color: #16a34a; font-weight: 800; font-size: 10.5px; line-height: 1.2;">
                    <i class="fas fa-store"></i> ${escapeHTML(p.cabang)}
                </td>
                <td style="padding: 8px 4px; text-align: center;">
                    <div style="display: flex; gap: 4px; justify-content: center;">
                        <button onclick="bukaEditPelanggan('${p.id}')" style="background: #fef3c7; color: #d97706; border: none; width: 26px; height: 26px; border-radius: 6px; cursor: pointer; font-size: 11px; padding: 0;"><i class="fas fa-edit"></i></button>
                        <button onclick="hapusPelangganDB(${originalIdx})" style="background: #fee2e2; color: #ef4444; border: none; width: 26px; height: 26px; border-radius: 6px; cursor: pointer; font-size: 11px; padding: 0;"><i class="fas fa-trash-alt"></i></button>
                    </div>
                </td>
            </tr>
        `;
    });
}
function renderListSupplierDB() {
    let tbody = document.getElementById('list-supplier-db-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (typeof window.daftarSupplier === 'undefined') window.daftarSupplier = [];
    window.daftarSupplier.forEach(s => { if(!s.cabang) s.cabang = "Pusat Tasikmalaya"; });
    let sortedSuppliers = [...window.daftarSupplier].sort((a, b) => {
        if (a.cabang === b.cabang) return (a.nama||"").localeCompare(b.nama||"");
        return (a.cabang || "").localeCompare(b.cabang || "");
    });

    sortedSuppliers.forEach(s => {
        let originalIdx = window.daftarSupplier.findIndex(orig => orig.id === s.id);
        tbody.innerHTML += `
            <tr style="border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 8px 4px; font-weight: 800; color: var(--primary); font-size: 11.5px; line-height: 1.2;">${escapeHTML(s.nama)}</td>
                <td style="padding: 8px 4px; color: var(--text-muted); font-size: 10.5px; line-height: 1.2;">${escapeHTML(s.alamat || '-')}</td>
                <td style="padding: 8px 4px; color: #16a34a; font-weight: 800; font-size: 10.5px; line-height: 1.2;"><i class="fas fa-store"></i> ${escapeHTML(s.cabang)}</td>
                <td style="padding: 8px 4px; text-align: center;">
                    <div style="display: flex; gap: 4px; justify-content: center;">
                        <button onclick="bukaEditSupplier('${s.id}')" style="background: #fef3c7; color: #d97706; border: none; width: 26px; height: 26px; border-radius: 6px; cursor: pointer; font-size: 11px; padding: 0;"><i class="fas fa-edit"></i></button>
                        <button onclick="hapusSupplierDB(${originalIdx})" style="background: #fee2e2; color: #ef4444; border: none; width: 26px; height: 26px; border-radius: 6px; cursor: pointer; font-size: 11px; padding: 0;"><i class="fas fa-trash-alt"></i></button>
                    </div>
                </td>
            </tr>
        `;
    });
}
function hapusSupplierDB(idx) {
    confirmDelete("Hapus supplier ini dari database permanen?", () => {
        if (typeof window.daftarSupplier !== 'undefined') {
            window.daftarSupplier.splice(idx, 1);
            if(typeof saveData === 'function') saveData();
            renderListSupplierDB();
            showToast("Supplier berhasil dihapus", "success");
        }
    });
}
function simpanSaldoAwal() {
    if (typeof isProcessingFin !== 'undefined' && isProcessingFin) return;
    
    let tgl = document.getElementById('form-saldo-tgl') ? document.getElementById('form-saldo-tgl').value : "";
    let nominal = parseFloat(document.getElementById('form-saldo-nominal') ? document.getElementById('form-saldo-nominal').value : 0);
    let cabang = document.getElementById('form-saldo-cabang') ? document.getElementById('form-saldo-cabang').value : "Pusat Tasikmalaya";
    let akunTujuan = document.getElementById('form-saldo-akun') ? document.getElementById('form-saldo-akun').value : "Kas";
    let userName = document.getElementById('form-saldo-petugas') ? document.getElementById('form-saldo-petugas').value : "System";

    if (!tgl || isNaN(nominal) || nominal <= 0) return showToast("Nominal atau tanggal tidak valid!", "error");

    let isDuplicate = bukuKeuangan.some(bk => bk.kategori === "Modal Awal Usaha" && bk.nominal === nominal && (Date.now() - bk.timestamp < 2000));
    if (isDuplicate) return showToast("Transaksi diproses, tunggu...", "warning");

    if (typeof isProcessingFin !== 'undefined') isProcessingFin = true;

    bukuKeuangan.unshift({
        id: "fin_" + Date.now(), tanggal: tgl, cabang: cabang, jenis_transaksi: "Pemasukan", kategori: "Modal Awal Usaha",
        akun: akunTujuan, nominal: nominal, keterangan: "Set Saldo Awal", user_input: userName, timestamp: Date.now()
    });

    saveData();
    if(typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
    if(typeof renderNeraca === 'function') renderNeraca();
    document.getElementById('form-saldo-nominal').value = '';
    renderHistorySaldoAwal(); 
    showToast(`Saldo diset ke ${akunTujuan} di ${cabang}!`, "success");
    setTimeout(() => { if (typeof isProcessingFin !== 'undefined') isProcessingFin = false; }, 1000);
}
function simpanPiutang() {
    if (typeof isProcessingFin !== 'undefined' && isProcessingFin) return;
    
    let tgl = document.getElementById('form-piutang-tgl') ? document.getElementById('form-piutang-tgl').value : "";
    let nama = document.getElementById('form-piutang-nama') ? document.getElementById('form-piutang-nama').value.trim() : "";
    let nominal = parseFloat(document.getElementById('form-piutang-nominal') ? document.getElementById('form-piutang-nominal').value : 0);
    let cabang = document.getElementById('form-piutang-cabang') ? document.getElementById('form-piutang-cabang').value : "Pusat Tasikmalaya";
    let akunSumber = document.getElementById('form-piutang-akun') ? document.getElementById('form-piutang-akun').value : "Kas";
    let userName = document.getElementById('form-piutang-petugas') ? document.getElementById('form-piutang-petugas').value : "System";
    
    if (!tgl || !nama || isNaN(nominal) || nominal <= 0) return showToast("Data piutang tidak lengkap!", "error");

    let isDuplicate = bukuKeuangan.some(bk => bk.kategori === "Piutang Manual" && bk.nominal === nominal && (bk.keterangan||"").includes(nama) && (Date.now() - bk.timestamp < 2000));
    if (isDuplicate) return showToast("Transaksi diproses, tunggu...", "warning");

    if (typeof isProcessingFin !== 'undefined') isProcessingFin = true;

    bukuKeuangan.unshift({
        id: "fin_" + Date.now(), tanggal: tgl, cabang: cabang, 
        jenis_transaksi: "Pengeluaran", 
        kategori: "Piutang Manual", akun: akunSumber, nominal: nominal,
        keterangan: "Piutang: " + nama, user_input: userName, timestamp: Date.now()
    });

    saveData();
    if(typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
    if(typeof renderNeraca === 'function') renderNeraca();
    document.getElementById('form-piutang-nama').value = '';
    document.getElementById('form-piutang-nominal').value = '';
    renderHistoryPiutang(); 
    showToast(`Uang pinjaman dikeluarkan dari ${akunSumber}!`, "success");
    setTimeout(() => { if (typeof isProcessingFin !== 'undefined') isProcessingFin = false; }, 1000);
}
function renderHistorySaldoAwal() {
    let tbody = document.getElementById('list-history-saldo');
    if (!tbody) return;
    
    let history = bukuKeuangan.filter(bk => bk.kategori === 'Modal Awal Usaha').sort((a, b) => b.timestamp - a.timestamp);
    if (history.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color: var(--text-muted);">Belum ada penambahan modal.</td></tr>`;
        return;
    }

    let html = '';
    history.forEach(bk => {
        html += `
            <tr style="border-bottom: 1px solid #e2e8f0;">
                <td><b>${bk.tanggal}</b><br><small style="color:#64748b;"><i class="fas fa-user"></i> ${bk.user_input || '-'}</small></td>
                <td><b style="color:#16a34a;">${bk.akun}</b><br><small><i class="fas fa-store"></i> ${bk.cabang}</small></td>
                <td class="text-right" style="color: var(--primary); font-weight: 800;">${rp(bk.nominal)}</td>
                <td class="text-center"><button onclick="hapusHistoryFin('${bk.id}', 'saldo')" style="background: #fee2e2; color: #ef4444; border: none; padding: 5px 8px; border-radius: 6px; cursor: pointer;"><i class="fas fa-trash-alt"></i></button></td>
            </tr>`;
    });
    tbody.innerHTML = html;
}
function renderHistoryPiutang() {
    let tbody = document.getElementById('list-history-piutang');
    if (!tbody) return;
    
    let history = bukuKeuangan.filter(bk => bk.kategori === 'Piutang Manual').sort((a, b) => b.timestamp - a.timestamp);
    if (history.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color: var(--text-muted);">Tidak ada catatan piutang.</td></tr>`;
        return;
    }

    let html = '';
    history.forEach(bk => {
        let namaPeminjam = (bk.keterangan || "").replace("Piutang: ", "");
        html += `
            <tr style="border-bottom: 1px solid #e2e8f0;">
                <td><b>${escapeHTML(namaPeminjam)}</b><br><small style="color:#64748b;"><i class="fas fa-calendar"></i> ${bk.tanggal}</small></td>
                <td><b style="color:#ef4444;">Ditarik dari ${bk.akun}</b><br><small><i class="fas fa-store"></i> ${bk.cabang}</small></td>
                <td class="text-right" style="color: var(--danger); font-weight: 800;">${rp(bk.nominal)}</td>
                <td class="text-center"><button onclick="hapusHistoryFin('${bk.id}', 'piutang')" class="btn btn-success" style="padding: 5px 8px; font-size: 11px; height: auto;" title="Hapus Data (Dianggap Lunas)"><i class="fas fa-check-circle"></i> Lunas/Hapus</button></td>
            </tr>`;
    });
    tbody.innerHTML = html;
}
function hapusHistoryFin(idFin, tipeModal) {
    let pesan = tipeModal === 'piutang' 
        ? "Apakah hutang ini sudah dilunasi? Jika dihapus, uang di catatan Kas/Bank akan dikembalikan (bertambah)." 
        : "Hapus riwayat penambahan modal ini? Uang di catatan Kas/Bank Anda akan dikurangi.";

    confirmDelete(pesan, () => {
        bukuKeuangan = bukuKeuangan.filter(bk => bk.id !== idFin);
        saveData();
        try {
            if (typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
                db.collection('buku_keuangan').doc(idFin).delete().then(() => {
                    console.log("Data berhasil dimusnahkan dari Cloud Firebase.");
                }).catch(e => {
                    console.warn("Gagal menghapus dari Cloud:", e);
                });
            }
        } catch (e) { console.log(e); }
        if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
        if (typeof renderNeraca === 'function') renderNeraca();
        
        if (tipeModal === 'saldo') renderHistorySaldoAwal();
        else if (tipeModal === 'piutang') renderHistoryPiutang();
        
        showToast("Riwayat berhasil dihapus permanen dari Cloud!", "success");
    });
}

function bukaEditPelanggan(id) {
    let p = pelanggan.find(x => x.id === id);
    if (!p) return;
    
    document.getElementById('edit-cust-id').value = p.id;
    document.getElementById('edit-cust-nama').value = p.nama;
    document.getElementById('edit-cust-kategori').value = p.kategori || "Konsumen";
    document.getElementById('edit-cust-alamat').value = p.alamat || "";
    
    let selectCbg = document.getElementById('edit-cust-cabang');
    if (selectCbg && typeof daftarCabang !== 'undefined') {
        selectCbg.innerHTML = '';
        daftarCabang.forEach(c => {
            selectCbg.innerHTML += `<option value="${escapeHTML(c)}" ${p.cabang === c ? 'selected' : ''}>${escapeHTML(c)}</option>`;
        });
    }

    let modal = document.getElementById('modal-edit-pelanggan');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

function simpanEditPelanggan() {
    let id = document.getElementById('edit-cust-id').value;
    let nama = document.getElementById('edit-cust-nama').value.trim();
    let kategori = document.getElementById('edit-cust-kategori').value;
    let alamat = document.getElementById('edit-cust-alamat').value.trim();
    let cabang = document.getElementById('edit-cust-cabang').value;

    if (!nama) return showToast("Nama pelanggan wajib diisi!", "error");

    let pIndex = pelanggan.findIndex(x => x.id === id);
    if (pIndex === -1) return showToast("Data tidak ditemukan!", "error");
    let exist = pelanggan.find(p => p.id !== id && p.nama.toLowerCase() === nama.toLowerCase() && p.cabang === cabang);
    if (exist) return showToast("Nama ini sudah dipakai di cabang tersebut!", "error");

    pelanggan[pIndex].nama = nama;
    pelanggan[pIndex].kategori = kategori;
    pelanggan[pIndex].alamat = alamat;
    pelanggan[pIndex].cabang = cabang;

    saveData(); 
    renderListPelangganDB(); 
    if(typeof renderPelangganList === 'function') renderPelangganList(); 
    
    tutupModal('modal-edit-pelanggan');
    showToast("Data pelanggan berhasil diperbarui!", "success");
}

function bukaEditSupplier(id) {
    let s = window.daftarSupplier.find(x => x.id === id);
    if (!s) return;
    
    document.getElementById('edit-supp-id').value = s.id;
    document.getElementById('edit-supp-nama').value = s.nama;
    document.getElementById('edit-supp-alamat').value = s.alamat || "";
    
    let selectCbg = document.getElementById('edit-supp-cabang');
    if (selectCbg && typeof daftarCabang !== 'undefined') {
        selectCbg.innerHTML = '';
        daftarCabang.forEach(c => {
            selectCbg.innerHTML += `<option value="${escapeHTML(c)}" ${s.cabang === c ? 'selected' : ''}>${escapeHTML(c)}</option>`;
        });
    }

    let modal = document.getElementById('modal-edit-supplier');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

function simpanEditSupplier() {
    let id = document.getElementById('edit-supp-id').value;
    let nama = document.getElementById('edit-supp-nama').value.trim();
    let alamat = document.getElementById('edit-supp-alamat').value.trim();
    let cabang = document.getElementById('edit-supp-cabang').value;

    if (!nama) return showToast("Nama supplier wajib diisi!", "error");

    let sIndex = window.daftarSupplier.findIndex(x => x.id === id);
    if (sIndex === -1) return showToast("Data tidak ditemukan!", "error");
    let exist = window.daftarSupplier.find(s => s.id !== id && s.nama.toLowerCase() === nama.toLowerCase() && s.cabang === cabang);
    if (exist) return showToast("Nama toko sudah dipakai di cabang tersebut!", "error");

    window.daftarSupplier[sIndex].nama = nama;
    window.daftarSupplier[sIndex].alamat = alamat;
    window.daftarSupplier[sIndex].cabang = cabang;

    saveData(); 
    renderListSupplierDB();
    if(typeof renderSupplierList === 'function') renderSupplierList(); 

    tutupModal('modal-edit-supplier');
    showToast("Data supplier berhasil diperbarui!", "success");
}
let dataAbsensi = []; 

window.renderAbsensi = async function() {
    const listBody = document.getElementById('tabel-absensi-body');
    if (!listBody) return;

    // 1. Tarik Konfigurasi Jam Kerja dari Cloud secara Real-Time
    let config = {};
    if (typeof db !== 'undefined' && isFirebaseReady) {
        try {
            let doc = await db.collection('pengaturan').doc('jam_kerja').get();
            if (doc.exists) config = doc.data();
        } catch (e) { console.warn("Gagal menarik config jam kerja", e); }
    }

    // 2. Deklarasi Parameter Waktu & Toleransi
    let jMasuk = config.jam_masuk || "08:00";
    let toleransi = parseInt(config.toleransi) || 15;
    let jIsMulai = config.ist_mulai || "12:00";
    let jIsSelesai = config.ist_selesai || "13:00";
    let jPulang = config.jam_pulang || "17:00";
    let statusHariIni = config.status_hari || "aktif";

    const toMins = (t) => { let [h,m] = t.split(':'); return parseInt(h)*60 + parseInt(m); };
    let mMasuk = toMins(jMasuk);
    let mIsMulai = toMins(jIsMulai);
    let mIsSelesai = toMins(jIsSelesai);
    let mPulang = toMins(jPulang);

    let userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
    let userCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
    let username = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "";
    
    let tglFilterEl = document.getElementById('filter-tgl-absensi');
    let targetDate = (tglFilterEl && tglFilterEl.value) ? tglFilterEl.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10));
    if(tglFilterEl && !tglFilterEl.value) tglFilterEl.value = targetDate;
    
    let headerDateEl = document.getElementById('header-date-absensi');
    if(headerDateEl) {
        let optionsDate = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        headerDateEl.innerText = "Periode: " + new Date(targetDate).toLocaleDateString('id-ID', optionsDate);
    }

    // 3. UI Kontrol Filter
    let selectOwner = document.getElementById('filter-cabang-owner-absensi');
    let selectStatus = document.getElementById('filter-status-absensi');
    let filterCabang = "";
    let filterStatus = selectStatus ? selectStatus.value : "semua";
    let wrapTgl = document.getElementById('filter-box-tgl');
    let wrapCabang = document.getElementById('wrapper-cabang-absensi');
    let divPegawai = document.getElementById('filter-cabang-pegawai-absensi');
    let cardBelum = document.getElementById('card-sum-belum');
    let panelAdmin = document.getElementById('panel-aksi-absensi-admin');
    let panelPegawai = document.getElementById('panel-aksi-absensi-pegawai');

    if (userRole === 'owner') {
        if (divPegawai) divPegawai.style.display = 'none';
        if (selectOwner) {
            selectOwner.style.display = 'block';
            if (selectOwner.options.length === 0 && typeof daftarCabang !== 'undefined') {
                selectOwner.innerHTML = `<option value="semua">-- Semua Cabang --</option>`;
                daftarCabang.forEach(c => selectOwner.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
            }
            filterCabang = selectOwner.value;
        }
        if(wrapTgl) wrapTgl.style.display = "block";
        if(wrapCabang) wrapCabang.style.display = "block";
        if(cardBelum) cardBelum.style.display = "flex";
        if(panelAdmin) panelAdmin.style.display = "block";
        if(panelPegawai) panelPegawai.style.display = "none";
    } else {
        if (selectOwner) selectOwner.style.display = 'none';
        if (divPegawai) {
            divPegawai.style.display = 'flex';
            divPegawai.innerHTML = `<i class="fas fa-store" style="margin-right:8px; color:var(--text-muted);"></i> ${escapeHTML(userCabang)}`;
        }
        filterCabang = userCabang;
        if(wrapTgl) wrapTgl.style.display = "none";
        if(wrapCabang) wrapCabang.style.display = "block";
        if(cardBelum) cardBelum.style.display = "none";
        if(panelAdmin) panelAdmin.style.display = "none";
        if(panelPegawai) panelPegawai.style.display = "block";
    }

    // 4. ALGORITMA KALKULATOR STATUS (OTAK UTAMA)
    function hitungStatusAbsen(userScans, tglDiperiksa) {
        let waktuMasuk = null, waktuKembali = null, waktuPulang = null;
        
        // Memecah scan ke dalam 3 Gate
        userScans.sort().forEach(jam => {
            let m = toMins(jam);
            if (m >= mMasuk - 60 && m < mIsMulai) { if (!waktuMasuk) waktuMasuk = jam; }
            else if (m >= mIsMulai && m < mPulang - 60) { if (!waktuKembali) waktuKembali = jam; }
            else if (m >= mPulang - 60) { waktuPulang = jam; } // Ambil yang paling terakhir untuk pulang
        });

        let nowStr = new Date().toLocaleTimeString('id-ID', {hour12:false}).slice(0,5);
        let hariIniStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
        let isPastDay = tglDiperiksa < hariIniStr;
        let nowMins = isPastDay ? 1440 : toMins(nowStr); // Jika hari sudah lewat, anggap jam 23:59

        let statusBadge = "BELUM HADIR";
        let theme = { bg: '#f1f5f9', color: '#64748b', border: '#cbd5e1', icon: 'fa-clock', text: 'BELUM SCAN' };

        if (statusHariIni === 'libur') {
            statusBadge = "LIBUR";
            theme = { bg: '#fef2f2', color: '#dc2626', border: '#fca5a5', icon: 'fa-calendar-times', text: 'LIBUR' };
        } else if (!waktuMasuk) {
            if (nowMins > mMasuk + 60) {
                statusBadge = "ALPA";
                theme = { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5', icon: 'fa-times-circle', text: 'ALPA' };
            }
        } else {
            let isTelatPagi = toMins(waktuMasuk) > mMasuk + toleransi;

            if (nowMins >= mIsMulai && nowMins < mIsSelesai) {
                statusBadge = "SEDANG ISTIRAHAT";
                theme = { bg: '#fef3c7', color: '#d97706', border: '#fcd34d', icon: 'fa-utensils', text: 'ISTIRAHAT' };
            } else if (nowMins >= mIsSelesai && nowMins < mPulang) {
                if (!waktuKembali) {
                    statusBadge = "BELUM KEMBALI";
                    theme = { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5', icon: 'fa-user-clock', text: 'BLM KEMBALI' };
                } else {
                    let isTelatSiang = toMins(waktuKembali) > mIsSelesai + toleransi;
                    if (isTelatSiang) {
                        statusBadge = "KEMBALI TELAT";
                        theme = { bg: '#ffedd5', color: '#ea580c', border: '#fdba74', icon: 'fa-exclamation-triangle', text: 'KEMBALI TELAT' };
                    } else {
                        statusBadge = isTelatPagi ? "TERLAMBAT PAGI" : "HADIR AKTIF";
                        theme = isTelatPagi ? { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5', icon: 'fa-exclamation-circle', text: 'TELAT PAGI' } : { bg: '#dcfce7', color: '#16a34a', border: '#86efac', icon: 'fa-user-check', text: 'HADIR' };
                    }
                }
            } else if (nowMins >= mPulang) {
                if (!waktuPulang) {
                    if (nowMins > mPulang + 180) { // Toleransi 3 Jam setelah jam pulang
                        if (!waktuKembali) {
                            statusBadge = "SETENGAH HARI";
                            theme = { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5', icon: 'fa-user-alt-slash', text: '1/2 HARI' };
                        } else {
                            statusBadge = "LUPA ABSEN PULANG";
                            theme = { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5', icon: 'fa-question-circle', text: 'LUPA PULANG' };
                        }
                    } else {
                        statusBadge = "BELUM PULANG";
                        theme = { bg: '#fef3c7', color: '#d97706', border: '#fcd34d', icon: 'fa-door-open', text: 'BLM PULANG' };
                    }
                } else {
                    if (toMins(waktuPulang) < mPulang) {
                        statusBadge = "PULANG CEPAT";
                        theme = { bg: '#ffedd5', color: '#ea580c', border: '#fdba74', icon: 'fa-running', text: 'PLG CEPAT' };
                    } else {
                        statusBadge = "SELESAI TUNTAS";
                        theme = { bg: '#dcfce7', color: '#16a34a', border: '#86efac', icon: 'fa-check-double', text: 'SELESAI' };
                    }
                }
            } else {
                statusBadge = isTelatPagi ? "TERLAMBAT PAGI" : "HADIR AKTIF";
                theme = isTelatPagi ? { bg: '#fee2e2', color: '#dc2626', border: '#fca5a5', icon: 'fa-exclamation-circle', text: 'TELAT PAGI' } : { bg: '#dcfce7', color: '#16a34a', border: '#86efac', icon: 'fa-user-check', text: 'HADIR' };
            }
        }
        return { wMasuk: waktuMasuk, wKembali: waktuKembali, wPulang: waktuPulang, status: statusBadge, theme: theme };
    }

    let totalHadir = 0; let totalTelat = 0; let totalBelum = 0;
    let cardsHtml = '';
    let renderedData = [];

    // 5. Eksekusi Render berdasarkan Role
    if (userRole === 'owner') {
        let listPegawai = (typeof daftarUser !== 'undefined' ? daftarUser : []).filter(u => u.role === 'pegawai');
        if (filterCabang !== 'semua' && filterCabang !== '') listPegawai = listPegawai.filter(u => u.cabang === filterCabang);

        listPegawai.forEach(pegawai => {
            let userScans = dataAbsensi.filter(a => a.user === pegawai.username && a.tgl === targetDate).map(a => a.jam_masuk);
            let res = hitungStatusAbsen(userScans, targetDate);

            if (filterStatus === "semua" ||
               (filterStatus === "Hadir" && (res.status.includes("HADIR") || res.status.includes("SELESAI") || res.status.includes("ISTIRAHAT"))) ||
               (filterStatus === "Terlambat" && res.status.includes("TELAT")) ||
               (filterStatus === "Belum" && (res.status.includes("BELUM") || res.status.includes("ALPA") || res.status.includes("LUPA") || res.status.includes("HARI")))
            ) {
                renderedData.push({ nama: pegawai.username, cabang: pegawai.cabang, res: res });
            }

            // Hitung Rekap Global
            if (res.status.includes("ALPA") || res.status.includes("BELUM HADIR") || res.status.includes("SETENGAH HARI") || res.status.includes("LUPA")) totalBelum++;
            else if (res.status.includes("TELAT") || res.status.includes("TERLAMBAT")) totalTelat++;
            else if (res.status !== "LIBUR") totalHadir++;
        });
        renderedData.sort((a,b) => a.nama.localeCompare(b.nama));
    } 
    else {
        let inputBulanPegawai = document.getElementById('filter-bulan-pegawai-absensi');
        let isBulanLama = inputBulanPegawai && inputBulanPegawai.value !== "";
        let hariIniStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
        
        let prosesLoopTgl = (iterDate) => {
            let offset = iterDate.getTimezoneOffset() * 60000;
            let tglStr = (new Date(iterDate - offset)).toISOString().slice(0, 10);
            if (tglStr > hariIniStr) return;

            let userScans = dataAbsensi.filter(a => a.user === username && a.tgl === tglStr).map(a => a.jam_masuk);
            let res = hitungStatusAbsen(userScans, tglStr);

            if (filterStatus === "semua" ||
               (filterStatus === "Hadir" && (res.status.includes("HADIR") || res.status.includes("SELESAI") || res.status.includes("ISTIRAHAT"))) ||
               (filterStatus === "Terlambat" && res.status.includes("TELAT")) ||
               (filterStatus === "Belum" && (res.status.includes("BELUM") || res.status.includes("ALPA") || res.status.includes("LUPA") || res.status.includes("HARI")))
            ) {
                let displayTgl = new Date(tglStr).toLocaleDateString('id-ID', {weekday:'short', day:'numeric', month:'short', year:'numeric'});
                renderedData.push({ tgl_display: displayTgl, res: res });
            }
            if (res.status.includes("ALPA") || res.status.includes("BELUM HADIR") || res.status.includes("SETENGAH HARI") || res.status.includes("LUPA")) totalBelum++;
            else if (res.status.includes("TELAT") || res.status.includes("TERLAMBAT")) totalTelat++;
            else if (res.status !== "LIBUR") totalHadir++;
        };

        if (isBulanLama) {
            let thn = parseInt(inputBulanPegawai.value.split('-')[0]);
            let bln = parseInt(inputBulanPegawai.value.split('-')[1]) - 1;
            let jmlHari = new Date(thn, bln + 1, 0).getDate();
            for (let i = jmlHari; i >= 1; i--) prosesLoopTgl(new Date(thn, bln, i));
        } else {
            let dObj = new Date();
            for (let i = 0; i < 7; i++) {
                let iterDate = new Date(dObj);
                iterDate.setDate(dObj.getDate() - i);
                prosesLoopTgl(iterDate);
            }
        }
    }

    // 6. Cetak UI ke Layar
    if (renderedData.length === 0) {
        cardsHtml = `<div style="text-align:center; padding:40px 20px; font-weight:700; color:var(--text-muted); font-size:13px; background:#ffffff; border-radius:12px; border:2px dashed var(--border);"><i class="fas fa-folder-open" style="font-size:24px; margin-bottom:10px; color:var(--border);"></i><br>Tidak ada data absensi untuk filter ini.</div>`;
    } else {
        cardsHtml = renderedData.map((d) => {
            let { res } = d;
            let sTheme = res.theme;
            return `
            <div style="background: #ffffff; border: 1px solid var(--border); border-radius: 12px; padding: 15px; box-shadow: 2px 2px 0 var(--border); display: flex; align-items: center; justify-content: space-between;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="width: 42px; height: 42px; border-radius: 10px; background: ${sTheme.bg}; color: ${sTheme.color}; display: flex; align-items: center; justify-content: center; font-size: 18px; border: 1px solid ${sTheme.border};">
                        <i class="fas ${sTheme.icon}"></i>
                    </div>
                    <div>
                        <div style="font-size: 14px; font-weight: 900; color: var(--primary); margin-bottom: 2px;">${escapeHTML(d.nama || d.tgl_display)}</div>
                        <div style="font-size: 11px; color: var(--text-muted); font-weight: 700;"><i class="fas ${d.nama ? 'fa-store' : 'fa-calendar'}" style="margin-right: 4px;"></i>${escapeHTML(d.cabang || 'Riwayat Harian')}</div>
                        <div style="font-size: 10.5px; font-weight: 800; color: var(--text-muted); margin-top: 6px; display: flex; gap: 10px;">
                            <span title="Jam Masuk" style="color: ${res.wMasuk ? 'var(--primary)' : 'var(--text-muted)'}"><i class="fas fa-sign-in-alt"></i> ${res.wMasuk || '--:--'}</span>
                            <span title="Kembali Istirahat" style="color: ${res.wKembali ? 'var(--primary)' : 'var(--text-muted)'}"><i class="fas fa-utensils"></i> ${res.wKembali || '--:--'}</span>
                            <span title="Jam Pulang" style="color: ${res.wPulang ? 'var(--primary)' : 'var(--text-muted)'}"><i class="fas fa-sign-out-alt"></i> ${res.wPulang || '--:--'}</span>
                        </div>
                    </div>
                </div>
                <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 6px;">
                    <span style="background: ${sTheme.bg}; color: ${sTheme.color}; border: 1px solid ${sTheme.border}; padding: 4px 8px; border-radius: 6px; font-size: 10px; font-weight: 900; letter-spacing: 0.5px;">${sTheme.text}</span>
                </div>
            </div>`;
        }).join('');
    }

    listBody.innerHTML = cardsHtml;
    let elHadir = document.getElementById('sum-absen-hadir');
    let elTelat = document.getElementById('sum-absen-telat');
    let elBelum = document.getElementById('sum-absen-belum'); 
    if(elHadir) elHadir.innerText = totalHadir;
    if(elTelat) elTelat.innerText = totalTelat;
    if(elBelum) elBelum.innerText = totalBelum;
}

async function cetakPDFAbsensi() {
    let ready = typeof initPdfModules === 'function' ? await initPdfModules() : true;
    if (!ready) return;

    let tglFilterEl = document.getElementById('filter-tgl-absensi');
    let targetDate = (tglFilterEl && tglFilterEl.value) ? tglFilterEl.value : new Date().toISOString().slice(0,10);
    let thn = targetDate.split('-')[0];
    let bln = targetDate.split('-')[1];
    let periodeStr = thn + "-" + bln; 
    
    let selectOwner = document.getElementById('filter-cabang-owner-absensi');
    let targetCabang = selectOwner ? selectOwner.value : "semua";
    
    if (typeof showLoading === 'function') showLoading('Menyiapkan Laporan PDF...');

    setTimeout(() => {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        
        let listPegawai = (typeof daftarUser !== 'undefined' ? daftarUser : []).filter(u => u.role === 'pegawai');
        if (targetCabang !== 'semua' && targetCabang !== '') {
            listPegawai = listPegawai.filter(u => u.cabang === targetCabang);
        }
        listPegawai.sort((a,b) => a.username.localeCompare(b.username));

        doc.setFontSize(18); doc.setTextColor(25, 26, 35);
        doc.text("Laporan Absensi Bulanan", 14, 20);
        doc.setFontSize(11); doc.setTextColor(75, 75, 75);
        let namaBulan = new Date(thn, parseInt(bln)-1, 1).toLocaleDateString('id-ID', {month:'long', year:'numeric'});
        doc.text(`Periode: ${namaBulan} | Cabang: ${targetCabang === 'semua' ? 'Semua Cabang' : targetCabang}`, 14, 28);
        
        let tableData = [];
        let no = 1;
        
        let jmlHariBulan = new Date(thn, parseInt(bln), 0).getDate();
        let hariIniStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
        
        listPegawai.forEach(pegawai => {
            let hadir = 0, telat = 0, alpa = 0;
            
            for(let i=1; i<=jmlHariBulan; i++) {
                let iterDate = new Date(thn, parseInt(bln)-1, i);
                let offset = iterDate.getTimezoneOffset() * 60000;
                let tglStr = (new Date(iterDate - offset)).toISOString().slice(0, 10);
                if (tglStr > hariIniStr) continue; 

                let absenRecord = dataAbsensi.find(a => a.user === pegawai.username && a.tgl === tglStr);
                if(absenRecord) {
                    if(absenRecord.jam_masuk > "08:15") telat++;
                    else hadir++;
                } else {
                    alpa++;
                }
            }
            
            tableData.push([
                no++,
                pegawai.username,
                pegawai.cabang,
                hadir + " Hari",
                telat + " Hari",
                alpa + " Hari"
            ]);
        });

        if(tableData.length === 0) {
            tableData.push(["-", "Tidak ada data pegawai", "-", "-", "-", "-"]);
        }

        doc.autoTable({ 
            startY: 35, 
            head: [['No', 'Nama Pegawai', 'Cabang', 'Tepat Waktu', 'Terlambat', 'Belum/Alpa']], 
            body: tableData, 
            theme: 'grid', 
            headStyles: { fillColor: [25, 26, 35], textColor: [255, 255, 255] },
            styles: { fontSize: 9, font: 'helvetica' } 
        });
        
        doc.save(`Absensi_${targetCabang}_${periodeStr}.pdf`);
        if (typeof hideLoading === 'function') hideLoading();
        if (typeof showToast === 'function') showToast("Laporan Absensi Diunduh!", "success");
    }, 800);
}
window.tempFingerprintId = null; 

function mulaiDaftarJari() {
    let username = document.getElementById('new-pegawai-user').value.trim();
    if (!username) {
        return typeof showToast === 'function' ? showToast("Isi Username Pegawai terlebih dahulu!", "error") : alert("Isi Username!");
    }
    
    let statusDiv = document.getElementById('status-enroll-sensor');
    let btnDaftar = document.getElementById('btn-daftar-jari-pegawai');
    
    if(statusDiv) {
        statusDiv.style.display = 'block';
        statusDiv.style.color = "#d97706";
        statusDiv.style.background = "#fef3c7";
        statusDiv.style.borderColor = "#f59e0b";
        statusDiv.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menunggu jari <b>' + escapeHTML(username) + '</b> ditempel ke alat...';
    }
    if(btnDaftar) btnDaftar.disabled = true;

    if (typeof db !== 'undefined' && typeof isFirebaseReady !== 'undefined' && isFirebaseReady) {
        let hardwareRef = db.collection('hardware_control').doc('fingerprint');
        
        hardwareRef.set({
            mode: "ENROLL",
            target_user: username,
            status: "WAITING",
            timestamp: Date.now()
        }, { merge: true }).then(() => {
            console.log("[IoT Sinyal] Perintah ENROLL dikirim ke ESP32");
            
            let unsubscribeIoT = hardwareRef.onSnapshot((doc) => {
                let data = doc.data();
                if (data && data.status === "SUCCESS" && data.target_user === username) {
                    if(statusDiv) {
                        statusDiv.style.color = "#16a34a";
                        statusDiv.style.background = "#dcfce7";
                        statusDiv.style.borderColor = "#86efac";
                        statusDiv.innerHTML = '<i class="fas fa-check-circle"></i> Sidik Jari direkam! Silakan klik Buat Akun.';
                    }
                    if(typeof showToast === 'function') showToast("Sidik Jari terekam di Mesin!", "success");
                    window.tempFingerprintId = data.registered_id || 0;
                    if(btnDaftar) btnDaftar.style.display = 'none';
                    let btnBuat = document.getElementById('btn-buat-akun-pegawai');
                    if(btnBuat) btnBuat.style.display = 'block';
                    hardwareRef.update({
                        status: 'WAITING',
                        mode: 'SCAN'
                    }).catch(e => console.warn(e));
                    
                    unsubscribeIoT(); 
                } 
           
                else if (data && data.status === "FAILED") {
                    if(statusDiv) {
                        statusDiv.style.color = "#dc2626";
                        statusDiv.style.background = "#fee2e2";
                        statusDiv.style.borderColor = "#fca5a5";
                        statusDiv.innerHTML = '<i class="fas fa-times-circle"></i> Alat gagal membaca/Memori penuh. Coba lagi.';
                    }
                    if(btnDaftar) btnDaftar.disabled = false; 
                    
                    unsubscribeIoT();
                    setTimeout(() => { if(statusDiv) statusDiv.style.display = 'none'; }, 4000);
                }
            });
        }).catch(e => {
            console.error("Gagal mengirim perintah IoT ke Cloud:", e);
            if(statusDiv) statusDiv.style.display = 'none';
            if(btnDaftar) btnDaftar.disabled = false;
        });
    }
}
function eksekusiBuatAkun() {
    let username = document.getElementById('new-pegawai-user').value.trim();
    if(!username || window.tempFingerprintId === null) {
        return typeof showToast === 'function' ? showToast("Selesaikan rekam sidik jari terlebih dahulu!", "error") : alert("Error");
    }
    if(typeof tambahPegawaiBaru === 'function') {
        tambahPegawaiBaru(); 
        setTimeout(() => {
            let userIndex = daftarUser.findIndex(u => u.username === username);
            if (userIndex !== -1) {
                daftarUser[userIndex].fingerprint_id = window.tempFingerprintId;
                saveData(); 
                console.log("ID Fingerprint " + window.tempFingerprintId + " diikat ke " + username);
            }
            window.tempFingerprintId = null;
            document.getElementById('btn-buat-akun-pegawai').style.display = 'none';
            
            let btnDaftar = document.getElementById('btn-daftar-jari-pegawai');
            if(btnDaftar) {
                btnDaftar.style.display = 'block';
                btnDaftar.disabled = false;
            }
            
            let statusDiv = document.getElementById('status-enroll-sensor');
            if(statusDiv) statusDiv.style.display = 'none';
            
        }, 800);
    } else {
        console.error("Fungsi tambahPegawaiBaru() tidak ditemukan di sistem!");
    }
}
setTimeout(() => {
    if(typeof db !== 'undefined') {
        db.collection('absensi').onSnapshot(snap => {
            if (typeof dataAbsensi !== 'undefined') {
                dataAbsensi.length = 0; 
                snap.forEach(doc => {
                    dataAbsensi.push(doc.data());
                });
                if(typeof renderAbsensi === 'function') renderAbsensi();
            }
        });
    }
}, 3000);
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
            if(el) { 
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
            if(el) { 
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
        if(modal) { 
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
    if(statusHari === 'aktif' && (!jMasuk || !jIsMulai || !jIsSelesai || !jPulang)) {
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
        logActivity("UPDATE", "Memperbarui Master Konfigurasi Absensi");
    }).catch(e => {
        hideLoading();
        showToast("Gagal menyimpan ke Cloud", "error");
        console.error(e);
    });
}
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
        tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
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
        } catch(e) {}
    }
    let mMasuk = config.jam_masuk || "08:00";
    let mIstMulai = config.ist_mulai || "12:00";
    let mIstSelesai = config.ist_selesai || "13:00";
    let mPulang = config.jam_pulang || "17:00";

    const toMins = (t) => { let [h,m] = t.split(':'); return parseInt(h)*60 + parseInt(m); };
    let stdHrs = (toMins(mPulang) - toMins(mMasuk) - (toMins(mIstSelesai) - toMins(mIstMulai))) / 60;
    document.getElementById('upah-jam-standar').value = stdHrs > 0 ? stdHrs : 8;

    let listPegawai = (typeof daftarUser !== 'undefined' ? daftarUser : []).filter(u => u.role === 'pegawai');
    if (filterCabang !== "Semua") listPegawai = listPegawai.filter(u => u.cabang === filterCabang);
    listPegawai.sort((a,b) => a.username.localeCompare(b.username));

    let container = document.getElementById('upah-list-pegawai');
    if (listPegawai.length === 0) {
        container.innerHTML = `<div style="text-align:center; padding:20px; font-size:12px; color:var(--text-muted); font-weight:700; border: 1px dashed var(--border); border-radius: 8px;">Tidak ada data pegawai.</div>`;
        return;
    }

    let htmlPegawai = '';
    listPegawai.forEach((p, idx) => {
        let userScans = dataAbsensi.filter(a => a.user === p.username && a.tgl === targetDate).map(a => a.jam_masuk);
        
        let wMasuk = null, wKembali = null, wPulang = null;
        userScans.sort().forEach(jam => {
            let m = toMins(jam);
            if (m < toMins(mIstMulai)) { if(!wMasuk) wMasuk = jam; }
            else if (m >= toMins(mIstMulai) && m < toMins(mPulang) - 60) { if(!wKembali) wKembali = jam; }
            else { wPulang = jam; }
        });

        let jamPagi = 0, jamSiang = 0;
        if (wMasuk) jamPagi = Math.max(0, (toMins(mIstMulai) - toMins(wMasuk)) / 60);
        if (wKembali && wPulang) jamSiang = Math.max(0, (toMins(wPulang) - toMins(wKembali)) / 60);
        
        let totalJam = Math.round(jamPagi + jamSiang);
        if (totalJam > stdHrs) totalJam = stdHrs;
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
    
    if(typeof showToast === 'function') showToast("Kalkulasi Selesai!", "success");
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
        } catch(e) { console.warn("Firebase upah error: ", e); }
    }

    if (typeof logActivity === 'function') logActivity("INTEGRATION", "Pencatatan beban upah harian otomatis ke Buku Kas");
    if (typeof showToast === 'function') showToast(`Kas Tunai berhasil dipotong sebesar ${typeof rp==='function'?rp(total):total} untuk Upah!`, "success");
    
    window.tempDataUpahFin = null; 
    
    setTimeout(() => { 
        isProcessingApp = false; 
        hideLoading();
        goHome(); 
    }, 1500); 
};
