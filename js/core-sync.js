let lastCloudSyncHash = {};
let syncTimer = null;
let _localSaveTimer = null;
let _listenersInitialized = false;
let _syncMonitorInitialized = false;

function _canonicalizeData(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(_canonicalizeData);
    const keys = Object.keys(obj).sort();
    const result = {};
    for (let i = 0; i < keys.length; i++) {
        result[keys[i]] = _canonicalizeData(obj[keys[i]]);
    }
    return result;
}

function _isPageActive(pageId) {
    const el = document.getElementById(pageId);
    return !!(el && el.classList.contains('active'));
}

function loadData() {
    const key = typeof STORAGE_KEY !== 'undefined' ? STORAGE_KEY : 'boluSakinahData_CloudV6';
    if (!isFirebaseReady) {
        if (localStorage.getItem(key)) { isSafeToSave = true; fallbackLoadLocal(); }
        else { blockAppKritis(); }
        return;
    }

    showLoading('Menyiapkan Sistem (Menarik Data Atomic)...');
    const BATAS_WAKTU_MS = 60 * 24 * 60 * 60 * 1000;
    const cutoffTimestamp = Date.now() - BATAS_WAKTU_MS;
    const emptySnap = { empty: true, forEach: () => {} };

    Promise.all([
        db.collection('resep_bolu').get().catch(e => { console.warn("Gagal load resep", e); return emptySnap; }),
        db.collection('bahan_baku').get().catch(e => { console.warn("Gagal load bahan", e); return emptySnap; }),
        db.collection('pelanggan').get().catch(e => { console.warn("Gagal load pelanggan", e); return emptySnap; }),
        db.collection('checklist_produksi').where('timestamp', '>=', cutoffTimestamp).get().catch(() => emptySnap),
        db.collection('laporan_bahan').where('timestamp', '>=', cutoffTimestamp).get().catch(() => emptySnap),
        db.collection('buku_keuangan').where('timestamp', '>=', cutoffTimestamp).get().catch(() => emptySnap),
        db.collection('bolu_sakinah').doc('produksi').get().catch(() => ({ exists: false })),
        db.collection('bolu_sakinah').doc('laba').get().catch(() => ({ exists: false })),
        db.collection('bolu_sakinah').doc('auth_data').get().catch(() => ({ exists: false })),
        db.collection('pesanan').where('timestamp', '>=', cutoffTimestamp).get().catch(() => emptySnap),
        db.collection('kas').get().catch(() => emptySnap),
        db.collection('penjualan').where('timestamp', '>=', cutoffTimestamp).get().catch(() => emptySnap)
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
        if (prodDoc.exists) {
            const d = prodDoc.data();
            if (produkBolu.length === 0 && d.produkBolu) { produkBolu = d.produkBolu; needMigration = true; }
            if (bahanBaku.length === 0 && d.bahanBaku) { bahanBaku = d.bahanBaku; needMigration = true; }
            if (pelanggan.length === 0 && d.pelanggan) { pelanggan = d.pelanggan; needMigration = true; }
            if (checklistHistory.length === 0 && d.checklistHistory) { checklistHistory = d.checklistHistory; needMigration = true; }
            if (laporanPenggunaan.length === 0 && d.laporanPenggunaan) { laporanPenggunaan = d.laporanPenggunaan; needMigration = true; }
            if (d.daftarSupplier) window.daftarSupplier = d.daftarSupplier;
            if (pesanan.length === 0 && d.pesanan) { pesanan = d.pesanan; needMigration = true; }
            if (kas.length === 0 && d.kas) { kas = d.kas; needMigration = true; }
            if (penjualan.length === 0 && d.penjualan) { penjualan = d.penjualan; needMigration = true; }
            if (bukuKeuangan.length === 0 && d.bukuKeuangan) { bukuKeuangan = d.bukuKeuangan; needMigration = true; }
        }

        const idSet = new Set();
        let isHealed = false;
        produkBolu.forEach((p, idx) => {
            if (!p.id || idSet.has(p.id)) {
                const oldId = p.id;
                p.id = "p_" + Date.now() + "_" + Math.floor(Math.random() * 1000) + "_" + idx;
                isHealed = true;

                bahanBaku.forEach(b => {
                    if (!b.resep) b.resep = {};
                    b.resep[p.id] = (oldId && typeof b.resep[oldId] !== 'undefined') ? b.resep[oldId] : 0;
                });
            }
            idSet.add(p.id);
        });

        if (labDoc.exists && labDoc.data().ownerBeban) ownerBeban = labDoc.data().ownerBeban;
        if (authDoc.exists) {
            const d = authDoc.data();
            if (d.daftarUser) daftarUser = d.daftarUser;
            if (d.daftarCabang) daftarCabang = d.daftarCabang;
            if (d.daftarToken) daftarToken = d.daftarToken;
        }
        if (daftarUser.length === 0) {
            daftarUser.push({ id: "usr_dev_1", username: "admin", pin: "1234", cabang: "Pusat Tasikmalaya", role: "owner", tgl_daftar: "2026-01-01" });
        }

        // Inisialisasi hash dokumen master agar tidak ditulis ulang jika tidak berubah
        lastCloudSyncHash["_doc_produksi"] = JSON.stringify(_canonicalizeData({ daftarSupplier: window.daftarSupplier || [] }));
        lastCloudSyncHash["_doc_laba"] = JSON.stringify(_canonicalizeData({ ownerBeban: ownerBeban }));
        lastCloudSyncHash["_doc_auth_data"] = JSON.stringify(_canonicalizeData({ daftarUser, daftarCabang, daftarToken }));

        applyLoadedData();
        cekSesiLogin();
        hideLoading();
        initAtomicListeners();

        if (needMigration || isHealed) {
            console.log("Menjalankan Recovery & Healing Data Master...");
            saveData();
            setTimeout(() => { if (typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic(); }, 1500);
        }
    }).catch(e => {
        console.error("Gagal sinkronisasi data dari Cloud:", e);
        if (localStorage.getItem(key)) {
            isSafeToSave = true;
            fallbackLoadLocal();
            hideLoading();
            showToast("Gagal koneksi ke server. Mode Offline Aktif.", "error");
        } else {
            blockAppKritis();
        }
    });
}

function saveToLocal() {
    const sortByNewest = (arr) => [...arr].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    const payload = {
        produkBolu,
        bahanBaku,
        pesanan: sortByNewest(pesanan).slice(0, 150),
        kas: sortByNewest(kas).slice(0, 200),
        ownerBeban,
        laporanPenggunaan: sortByNewest(laporanPenggunaan).slice(0, 100),
        checklistHistory: sortByNewest(checklistHistory).slice(0, 100),
        daftarUser,
        daftarCabang,
        daftarToken,
        pelanggan,
        penjualan: sortByNewest(penjualan).slice(0, 150),
        bukuKeuangan: (typeof bukuKeuangan !== 'undefined') ? sortByNewest(bukuKeuangan).slice(0, 300) : []
    };

    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
        console.warn("Gagal menyimpan ke localStorage (kuota penuh):", e);
    }
}

function logActivity(action, note) {
    if (!isFirebaseReady) return;
    db.collection('bolu_sakinah_log').add({
        action,
        note,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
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
    if (lastVisible) query = query.startAfter(lastVisible);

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
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.produkBolu) produkBolu = parsed.produkBolu;
            if (parsed.bahanBaku) bahanBaku = parsed.bahanBaku;
            if (parsed.pesanan) pesanan = parsed.pesanan;
            if (parsed.kas) kas = parsed.kas;
            if (parsed.ownerBeban) ownerBeban = parsed.ownerBeban;
            if (parsed.laporanPenggunaan) laporanPenggunaan = parsed.laporanPenggunaan;
            if (parsed.checklistHistory) checklistHistory = parsed.checklistHistory;
            if (parsed.daftarUser) daftarUser = parsed.daftarUser;
            if (parsed.daftarCabang) daftarCabang = parsed.daftarCabang;
            if (parsed.daftarToken) daftarToken = parsed.daftarToken;
            if (parsed.pelanggan) pelanggan = parsed.pelanggan;
            if (parsed.penjualan) penjualan = parsed.penjualan;
            if (parsed.bukuKeuangan) bukuKeuangan = parsed.bukuKeuangan;
        } catch (e) {
            console.error("Data load error", e);
        }
    } else {
        const todayStr = new Date().toISOString().slice(0, 10);
        kas = [{ id: "kas_" + Date.now(), t: todayStr, k: "Saldo Awal Sistem", kas: 0, bnk: 0, bol: 0, sis: 0, sel: 0, timestamp: Date.now() }];
    }
    applyLoadedData();
}

function monitorSyncStatus() {
    if (!isFirebaseReady || _syncMonitorInitialized) return;
    _syncMonitorInitialized = true;

    const indicator = document.getElementById('sync-indicator');
    const pendingRefs = new Set();

    const pantauKoleksi = (key, ref) => {
        ref.onSnapshot({ includeMetadataChanges: true }, (snapshot) => {
            if (!indicator) return;
            if (snapshot.metadata.hasPendingWrites) pendingRefs.add(key);
            else pendingRefs.delete(key);

            if (pendingRefs.size > 0) {
                indicator.style.color = "var(--danger)";
                indicator.title = "Data Menunggu Sinkronisasi...";
            } else {
                indicator.style.color = "var(--success)";
                indicator.title = "Semua Data Tersinkron ke Cloud";
            }
        });
    };

    pantauKoleksi('produksi', db.collection('bolu_sakinah').doc('produksi'));
    pantauKoleksi('kas', db.collection('kas').limit(1));
    pantauKoleksi('penjualan', db.collection('penjualan').limit(1));
    pantauKoleksi('pesanan', db.collection('pesanan').limit(1));
    pantauKoleksi('buku_keuangan', db.collection('buku_keuangan').limit(1));
}

window.saveData = function() {
    if (!isSafeToSave) {
        console.warn("DANGER: Blokir penyimpanan aktif karena data lokal rusak.");
        return;
    }
    clearTimeout(_localSaveTimer);
    _localSaveTimer = setTimeout(saveToLocal, 300);

    if (!navigator.onLine) {
        const indicator = document.getElementById('sync-indicator');
        if (indicator) {
            indicator.style.color = "var(--danger)";
            indicator.title = "Offline (Tersimpan Lokal)";
        }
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
        const batch = db.batch();
        let writeCount = 0;

        // Hanya tulis dokumen master jika isinya benar-benar berubah
        const syncMasterDoc = (hashKey, docRef, payload) => {
            const str = JSON.stringify(_canonicalizeData(payload));
            if (lastCloudSyncHash[hashKey] !== str && writeCount < 450) {
                batch.set(docRef, payload, { merge: true });
                lastCloudSyncHash[hashKey] = str;
                writeCount++;
            }
        };

        syncMasterDoc("_doc_produksi", db.collection('bolu_sakinah').doc('produksi'), { daftarSupplier: window.daftarSupplier || [] });
        syncMasterDoc("_doc_laba", db.collection('bolu_sakinah').doc('laba'), { ownerBeban: ownerBeban });
        syncMasterDoc("_doc_auth_data", db.collection('bolu_sakinah').doc('auth_data'), { daftarUser, daftarCabang, daftarToken });

        const prosesBatch = (koleksi, dataArray) => {
            if (!dataArray || !Array.isArray(dataArray)) return;

            let cleanArr = typeof cleanData === 'function' ? cleanData({ [koleksi]: dataArray })[koleksi] : dataArray;
            if (!cleanArr) cleanArr = dataArray;

            const currentIds = new Set();
            const prefix = koleksi + "_";

            for (let i = 0; i < cleanArr.length; i++) {
                const item = cleanArr[i];
                if (!item.id) item.id = "doc_" + Date.now() + Math.random().toString(36).substring(2, 6);
                if (!item.timestamp) item.timestamp = Date.now();

                currentIds.add(item.id);
                const strData = JSON.stringify(_canonicalizeData(item));
                const trackerKey = prefix + item.id;

                if (lastCloudSyncHash[trackerKey] !== strData && writeCount < 450) {
                    batch.set(db.collection(koleksi).doc(item.id), item, { merge: true });
                    lastCloudSyncHash[trackerKey] = strData;
                    writeCount++;
                }
            }

            const keys = Object.keys(lastCloudSyncHash);
            for (let i = 0; i < keys.length; i++) {
                const trackerKey = keys[i];
                if (!trackerKey.startsWith(prefix)) continue;

                const docId = trackerKey.substring(prefix.length);
                if (!currentIds.has(docId)) {
                    const hashVal = lastCloudSyncHash[trackerKey];
                    if (hashVal && hashVal !== "__not_loaded__" && writeCount < 450) {
                        batch.delete(db.collection(koleksi).doc(docId));
                        delete lastCloudSyncHash[trackerKey];
                        writeCount++;
                    }
                }
            }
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
    if (_listenersInitialized || typeof isFirebaseReady === 'undefined' || !isFirebaseReady || typeof db === 'undefined') return;
    _listenersInitialized = true;

    const listenKoleksi = (koleksi, arrayLokal, triggerRender, isMasterData = false) => {
        let query = db.collection(koleksi);
        if (!isMasterData) {
            const batasWaktu = Date.now() - (60 * 24 * 60 * 60 * 1000);
            query = query.where('timestamp', '>=', batasWaktu);
        }

        let isFirstSnapshot = true;
        query.onSnapshot((snapshot) => {
            const changes = snapshot.docChanges();
            let adaPerubahan = false;

            // Buat index map O(1) jika jumlah perubahan banyak (terutama snapshot awal)
            let idToIdx = null;
            if (changes.length > 8) {
                idToIdx = new Map();
                for (let i = 0; i < arrayLokal.length; i++) {
                    idToIdx.set(arrayLokal[i].id, i);
                }
            }

            for (let i = 0; i < changes.length; i++) {
                const change = changes[i];
                const dataAwan = change.doc.data();
                const key = koleksi + "_" + dataAwan.id;

                if (change.type === "removed") {
                    delete lastCloudSyncHash[key];
                } else {
                    lastCloudSyncHash[key] = JSON.stringify(_canonicalizeData(dataAwan));
                }

                const idx = idToIdx ? (idToIdx.has(dataAwan.id) ? idToIdx.get(dataAwan.id) : -1) : arrayLokal.findIndex(item => item.id === dataAwan.id);

                if (change.type === "added" || change.type === "modified") {
                    if (idx !== -1) {
                        arrayLokal[idx] = dataAwan;
                    } else {
                        arrayLokal.push(dataAwan);
                        if (idToIdx) idToIdx.set(dataAwan.id, arrayLokal.length - 1);
                    }
                    adaPerubahan = true;
                } else if (change.type === "removed" && idx !== -1) {
                    arrayLokal.splice(idx, 1);
                    if (idToIdx) idToIdx = null; // Rebuild tidak perlu jika jarang remove massal
                    adaPerubahan = true;
                }
            }

            if (isFirstSnapshot) {
                isFirstSnapshot = false;
                return;
            }

            if (adaPerubahan && typeof triggerRender === 'function') {
                triggerRender();
            }
        });
    };

    listenKoleksi('resep_bolu', produkBolu, () => {
        if (_isPageActive('page-penjualan') && typeof renderPenjualan === 'function') renderPenjualan();
        if (_isPageActive('page-stok') && typeof renderHalamanStokBaru === 'function') renderHalamanStokBaru();
        if (_isPageActive('page-home') && typeof updateHeroWidget === 'function') updateHeroWidget();
    }, true);

    listenKoleksi('bahan_baku', bahanBaku, () => {
        if (_isPageActive('page-hpp') && typeof initTabelHPP === 'function') initTabelHPP();
        if (_isPageActive('page-stok') && typeof renderHalamanStokBaru === 'function') renderHalamanStokBaru();
        if (_isPageActive('page-home') && typeof updateHeroWidget === 'function') updateHeroWidget();
    }, true);

    listenKoleksi('pelanggan', pelanggan, () => {
        const modalPlg = document.getElementById('modal-manajemen-pelanggan');
        if (modalPlg && modalPlg.classList.contains('show') && typeof renderListPelangganDB === 'function') renderListPelangganDB();
    }, true);

    listenKoleksi('checklist_produksi', checklistHistory, () => {
        if (_isPageActive('page-checklist') && typeof renderChecklistHistory === 'function') renderChecklistHistory();
        if (_isPageActive('page-home') && typeof updateHeroWidget === 'function') updateHeroWidget();
    }, false);

    listenKoleksi('laporan_bahan', laporanPenggunaan, () => {
        if (_isPageActive('page-hpp') && typeof renderLaporanPenggunaan === 'function') renderLaporanPenggunaan();
    }, false);

    listenKoleksi('buku_keuangan', bukuKeuangan, () => {
        if (_isPageActive('page-buku-keuangan') && typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
        if (_isPageActive('page-home') && typeof updateHeroWidget === 'function') updateHeroWidget();
        const modalPiutang = document.getElementById('modal-piutang');
        if (modalPiutang && modalPiutang.classList.contains('show') && typeof renderHistoryPiutang === 'function') renderHistoryPiutang();
    }, false);

    listenKoleksi('penjualan', penjualan, () => {
        if (_isPageActive('page-penjualan') && typeof renderPenjualan === 'function') renderPenjualan();
        if (_isPageActive('page-home') && typeof updateHeroWidget === 'function') updateHeroWidget();
    }, false);

    listenKoleksi('pesanan', pesanan, () => {
        if (_isPageActive('page-pesanan') && typeof renderPesanan === 'function') renderPesanan();
        if (_isPageActive('page-home') && typeof updateHeroWidget === 'function') updateHeroWidget();
    }, false);

    listenKoleksi('kas', kas, () => {
        if (typeof renderKas === 'function') renderKas();
    }, false);

    db.collection('bolu_sakinah').doc('produksi').onSnapshot((doc) => {
        if (doc.exists && !doc.metadata.hasPendingWrites) {
            const d = doc.data();
            if (d.daftarSupplier) window.daftarSupplier = d.daftarSupplier;
            lastCloudSyncHash["_doc_produksi"] = JSON.stringify(_canonicalizeData({ daftarSupplier: window.daftarSupplier || [] }));
        }
    });

    db.collection('bolu_sakinah').doc('auth_data').onSnapshot((doc) => {
        if (doc.exists && !doc.metadata.hasPendingWrites) {
            const d = doc.data();
            if (d.daftarUser) daftarUser = d.daftarUser;
            if (d.daftarCabang) daftarCabang = d.daftarCabang;
            if (d.daftarToken) daftarToken = d.daftarToken;
            lastCloudSyncHash["_doc_auth_data"] = JSON.stringify(_canonicalizeData({ daftarUser, daftarCabang, daftarToken }));

            if (_isPageActive('page-admin') && typeof bukaHalamanAdmin === 'function') {
                bukaHalamanAdmin();
            }
        }
    });
}