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
        if (daftarUser.length === 0) {
            daftarUser.push({ id: "usr_dev_1", username: "admin", pin: "1234", cabang: "Pusat Tasikmalaya", role: "owner", tgl_daftar: "2026-01-01" });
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
        if(typeof renderHistoryPiutang === 'function') renderHistoryPiutang();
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