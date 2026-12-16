function updateBahanUnitLabel() {
    const jenisSatuan = document.getElementById('new-b-satuan')?.value || 'kg';
    const labelBaru = (jenisSatuan === 'kg') ? 'kg/adonan' : 'pcs/adonan';
    document.querySelectorAll('#form-bahan-dinamis .input-unit').forEach(span => {
        span.innerText = labelBaru;
    });
}

function renderPelangganList() {
    const tbody = document.getElementById('list-pelanggan-db-body');
    const datalist = document.getElementById('customer-list-datalist');
    if (!tbody || !datalist) return;

    const urutanPelanggan = [...pelanggan].sort((a, b) => (a.nama || "").localeCompare(b.nama || ""));
    const datalistArr = [];

    tbody.innerHTML = urutanPelanggan.map(c => {
        const catColor = c.kategori === 'Agen' ? '#ef4444' : (c.kategori === 'Sub-Agen' ? '#8b5cf6' : (c.kategori === 'Toko' ? '#f59e0b' : '#3b82f6'));
        const namaEsc = escapeHTML(c.nama);
        const alamatEsc = escapeHTML(c.alamat || '-');
        datalistArr.push(`<option value="${namaEsc}">${escapeHTML(c.alamat || '')}</option>`);

        return `
            <tr>
                <td style="padding:10px; font-weight:800;">${namaEsc}</td>
                <td style="padding:10px;"><span style="background: ${catColor}15; color: ${catColor}; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 800; border: 1px solid ${catColor}40;">${escapeHTML(c.kategori || 'Konsumen')}</span></td>
                <td style="padding:10px;">${alamatEsc}</td>
                <td style="padding:10px; text-align:center;">
                    <button class="btn-danger" style="padding:5px 8px; font-size:10px;" onclick="hapusPelangganDariDB('${c.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>`;
    }).join('');

    datalist.innerHTML = datalistArr.join('');
}

function tambahPelangganKeDB() {
    const namaEl = document.getElementById('db-cust-nama');
    const alamatEl = document.getElementById('db-cust-alamat');
    const nama = (namaEl?.value || '').trim();
    const kategori = document.getElementById('db-cust-kategori')?.value || 'Konsumen';
    const alamat = (alamatEl?.value || '').trim();
    const cabang = document.getElementById('db-cust-cabang')?.value || "Pusat Tasikmalaya";

    if (!nama) return showToast("Nama pelanggan wajib diisi!", "error");

    const namaLower = nama.toLowerCase();
    for (let i = 0; i < pelanggan.length; i++) {
        if (!pelanggan[i].cabang) pelanggan[i].cabang = "Pusat Tasikmalaya";
        if (pelanggan[i].nama.toLowerCase() === namaLower && pelanggan[i].cabang === cabang) {
            return showToast("Pelanggan ini sudah terdaftar di cabang tersebut!", "error");
        }
    }

    pelanggan.push({
        id: "cust_" + Date.now(),
        nama: nama,
        kategori: kategori,
        alamat: alamat,
        cabang: cabang
    });

    saveData();
    renderListPelangganDB();
    if (namaEl) namaEl.value = '';
    if (alamatEl) alamatEl.value = '';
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

function bukaModalManajemenResep() {
    const selectBolu = document.getElementById('select-edit-bolu');
    if (!selectBolu) return;

    selectBolu.innerHTML = '<option value="">-- Pilih Bolu --</option>' +
        produkBolu.map(p => `<option value="${p.id}">${escapeHTML(p.nama)}</option>`).join('');

    const areaResep = document.getElementById('area-edit-resep');
    if (areaResep) areaResep.style.display = 'none';

    const modal = document.getElementById('manajemen-resep-modal');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

function loadDataResepBolu() {
    const boluId = document.getElementById('select-edit-bolu')?.value || '';
    const areaResep = document.getElementById('area-edit-resep');
    if (!boluId) { if (areaResep) areaResep.style.display = 'none'; return; }

    const p = produkBolu.find(x => x.id === boluId);
    if (!p) return;

    const inputLyg = document.getElementById('edit-r-loyang');
    const inputPcs = document.getElementById('edit-r-pcs');
    if (inputLyg) inputLyg.value = p.rAdonan || 1;
    if (inputPcs) inputPcs.value = p.rPcs || 12;

    const hargaMap = [
        ['edit-kon-lyg', p.hKonLyg], ['edit-kon-ksk', p.hKonKsk], ['edit-kon-pak', p.hKonPak], ['edit-kon-pcs', p.hKonPcs],
        ['edit-tok-lyg', p.hTokLyg], ['edit-tok-ksk', p.hTokKsk], ['edit-tok-pak', p.hTokPak], ['edit-tok-pcs', p.hTokPcs],
        ['edit-sub-lyg', p.hSubLyg], ['edit-sub-ksk', p.hSubKsk], ['edit-sub-pak', p.hSubPak], ['edit-sub-pcs', p.hSubPcs],
        ['edit-agn-lyg', p.hAgnLyg], ['edit-agn-ksk', p.hAgnKsk], ['edit-agn-pak', p.hAgnPak], ['edit-agn-pcs', p.hAgnPcs]
    ];
    hargaMap.forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el) el.value = val || 0;
    });

    const container = document.getElementById('form-edit-resep-dinamis');
    if (!container) return;

    container.innerHTML = bahanBaku.map(b => {
        const nilaiSekarang = parseFloat(b.resep?.[p.id]) || 0;
        const satuanResep = b.isKg ? "gram" : "pcs";
        return `
            <div class="form-group">
                <label>${escapeHTML(b.nama)}</label>
                <div class="input-group full-width">
                    <input type="number" id="edit-bahan-${b.id}" value="${nilaiSekarang}" class="has-unit text-right" style="padding-right: 90px;">
                    <span class="input-unit">${satuanResep}</span>
                </div>
            </div>`;
    }).join('');

    if (areaResep) areaResep.style.display = 'block';
}

function simpanPerubahanResep() {
    if (isProcessingApp) return;

    const boluId = document.getElementById('select-edit-bolu')?.value || '';
    const pIndex = produkBolu.findIndex(x => x.id === boluId);
    if (pIndex === -1) return showToast("Pilih bolu terlebih dahulu!", "error");

    isProcessingApp = true;
    const prod = produkBolu[pIndex];
    const numVal = (id, def = 0) => parseFloat(document.getElementById(id)?.value) || def;

    prod.rAdonan = numVal('edit-r-loyang', 1);
    prod.rPcs = numVal('edit-r-pcs', 1);
    prod.hKonLyg = numVal('edit-kon-lyg');
    prod.hKonKsk = numVal('edit-kon-ksk');
    prod.hKonPak = numVal('edit-kon-pak');
    prod.hKonPcs = numVal('edit-kon-pcs');
    prod.hTokLyg = numVal('edit-tok-lyg');
    prod.hTokKsk = numVal('edit-tok-ksk');
    prod.hTokPak = numVal('edit-tok-pak');
    prod.hTokPcs = numVal('edit-tok-pcs');
    prod.hSubLyg = numVal('edit-sub-lyg');
    prod.hSubKsk = numVal('edit-sub-ksk');
    prod.hSubPak = numVal('edit-sub-pak');
    prod.hSubPcs = numVal('edit-sub-pcs');
    prod.hAgnLyg = numVal('edit-agn-lyg');
    prod.hAgnKsk = numVal('edit-agn-ksk');
    prod.hAgnPak = numVal('edit-agn-pak');
    prod.hAgnPcs = numVal('edit-agn-pcs');

    bahanBaku.forEach(b => {
        const val = numVal(`edit-bahan-${b.id}`);
        if (!b.resep) b.resep = {};
        b.resep[boluId] = val;
    });

    tutupModal('manajemen-resep-modal');
    if (typeof calcHPP === 'function') calcHPP();
    saveData();
    if (typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic();

    logActivity("UPDATE", `Mengubah resep & takaran untuk ${prod.nama}`);
    showToast("Resep & takaran berhasil diperbarui!", "success");

    setTimeout(() => { isProcessingApp = false; }, 1000);
}

let filterPelangganTimer;
function filterPelanggan(inputEl, realIdx, tipe) {
    clearTimeout(filterPelangganTimer);

    filterPelangganTimer = setTimeout(() => {
        const val = (inputEl.value || "").toLowerCase();
        const listEl = document.getElementById(`list-pelanggan-${tipe}-${realIdx}`);
        if (!listEl) return;

        let cabangTransaksi = "Pusat Tasikmalaya";
        if (tipe === 'penjualan' && penjualan[realIdx]) cabangTransaksi = penjualan[realIdx].cabang || "Pusat Tasikmalaya";
        else if (tipe === 'pesanan' && pesanan[realIdx]) cabangTransaksi = pesanan[realIdx].cabang || "Pusat Tasikmalaya";

        const matches = pelanggan.filter(c => {
            const cbg = c.cabang || "Pusat Tasikmalaya";
            if (cbg !== cabangTransaksi) return false;
            return val === '' || (c.nama || "").toLowerCase().includes(val);
        }).sort((a, b) => (a.nama || "").localeCompare(b.nama || ""));

        if (matches.length > 0) {
            const frag = document.createDocumentFragment();
            matches.forEach(c => {
                const li = document.createElement('li');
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
                frag.appendChild(li);
            });
            listEl.innerHTML = '';
            listEl.appendChild(frag);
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
        if (typeof renderPesanan === 'function') renderPesanan();
    } else if (type === 'penjualan') {
        penjualan[realIdx].n = nama;

        if (penjualan[realIdx].items) {
            const produkMap = new Map();
            produkBolu.forEach(p => produkMap.set(p.nama, p));

            penjualan[realIdx].items.forEach(item => {
                item.tier = kategori;
                const pObj = produkMap.get(item.prodNama);
                if (pObj) {
                    item.harga = typeof getHargaMatriks === 'function' ? getHargaMatriks(pObj, kategori, item.unitJual) : 0;
                }
            });
        }
        if (typeof recalcPenjualan === 'function') recalcPenjualan(realIdx);
    }
    saveData();
}

function bukaModalProduk() {
    const container = document.getElementById('form-resep-dinamis');
    if (container) {
        container.innerHTML = bahanBaku.map(b => {
            const satuanResep = b.isKg ? "gram" : "pcs";
            return `
                <div class="form-group" style="margin-bottom: 8px;">
                    <label style="font-size: 10.5px; font-weight: 800; color: var(--text-muted);">${escapeHTML(b.nama)}</label>
                    <div class="input-group full-width" style="margin-top: 4px; display: flex; align-items: center; border: 1px solid var(--border); border-radius: 8px; overflow: hidden;">
                        <input type="number" id="new-p-bahan-${b.id}" value="0" style="flex: 1; border: none; padding: 10px; font-size: 13px; font-weight: 800; text-align: right; outline: none; color: var(--primary);" onfocus="this.select()">
                        <span style="font-size: 10px; font-weight: 800; background: #f8fafc; padding: 0 10px; height: 100%; display: flex; align-items: center; border-left: 1px solid var(--border); color: var(--text-muted);">${satuanResep}</span>
                    </div>
                </div>`;
        }).join('');
    }
    const modal = document.getElementById('produk-modal');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

function bukaModalBahan() {
    const container = document.getElementById('form-bahan-dinamis');
    if (!container) return;

    const jenisSatuan = document.getElementById('new-b-satuan')?.value || 'kg';
    const labelAwal = (jenisSatuan === 'kg') ? 'kg/adonan' : 'pcs/adonan';

    container.innerHTML = produkBolu.map(p => `
        <div class="form-group">
            <label>${escapeHTML(p.nama)}</label>
            <div class="input-group full-width">
                <input type="number" id="new-b-res-${p.id}" value="0" class="has-unit text-right" style="padding-right: 95px;">
                <span class="input-unit">${labelAwal}</span>
            </div>
        </div>`).join('');

    const modal = document.getElementById('bahan-modal');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

function simpanBahanBaru() {
    if (isProcessingApp) return;

    const namaEl = document.getElementById('new-b-nama');
    const nama = (namaEl?.value || '').trim();
    if (!nama) return showToast("Nama Bahan kosong!", "error");

    isProcessingApp = true;

    const resepBaru = {};
    produkBolu.forEach(p => {
        const valEl = document.getElementById(`new-b-res-${p.id}`);
        resepBaru[p.id] = valEl ? (parseFloat(valEl.value) || 0) : 0;
    });

    const hrgEl = document.getElementById('new-b-harga');
    const satEl = document.getElementById('new-b-satuan');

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
    if (namaEl) namaEl.value = '';
    if (hrgEl) hrgEl.value = '0';

    if (typeof initTabelHPP === 'function') initTabelHPP();
    saveData();
    if (typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic();

    logActivity("CREATE", `Menambah bahan baku baru: ${nama}`);
    showToast('Bahan berhasil ditambahkan dan disinkronkan');

    setTimeout(() => { isProcessingApp = false; }, 1000);
}

function bukaModalManajemenBahan() {
    const sEl = document.getElementById('search-manage-bahan');
    if (sEl) sEl.value = '';
    renderListManageBahan();
    const modal = document.getElementById('manajemen-bahan-modal');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

function renderListManageBahan() {
    const tbody = document.getElementById('list-manage-bahan-body');
    if (!tbody) return;
    const searchQ = (document.getElementById('search-manage-bahan')?.value || "").toLowerCase();

    const tglEl = document.getElementById('audit-tgl');
    const petEl = document.getElementById('audit-petugas');
    if (tglEl && !tglEl.value && typeof getTanggalLokal === 'function') {
        tglEl.value = getTanggalLokal().slice(0, 10);
    }
    if (petEl && (!petEl.value || petEl.value === 'Admin')) {
        petEl.value = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "Admin";
    }

    const rowsBahan = [];
    for (let i = 0; i < bahanBaku.length; i++) {
        const b = bahanBaku[i];
        if (!(b.nama || "").toLowerCase().includes(searchQ)) continue;
        const unit = b.isKg ? "kg" : "pcs";
        const cleanStok = parseFloat((b.stok || 0).toFixed(3));

        rowsBahan.push(`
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
            </div>`);
    }

    const rowsBolu = [];
    for (let i = 0; i < produkBolu.length; i++) {
        const p = produkBolu[i];
        if (!(p.nama || "").toLowerCase().includes(searchQ)) continue;
        const rPcs = p.rPcs || 12;
        const stokPcs = parseFloat(p.stokPcs) || 0;
        const stokLyg = Math.floor(stokPcs / rPcs);
        const sisaPcs = stokPcs % rPcs;

        rowsBolu.push(`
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
            </div>`);
    }

    if (rowsBahan.length === 0 && rowsBolu.length === 0) {
        tbody.innerHTML = '<div style="padding: 40px 20px; text-align: center; color: var(--text-muted); font-weight: 600;">Data tidak ditemukan.</div>';
    } else {
        let finalHtml = '';
        if (rowsBolu.length > 0) finalHtml += `<div style="margin-bottom: 30px;"><h4 style="font-size: 13px; font-weight: 900; color: var(--text-muted); margin-bottom: 10px; text-transform: uppercase;">Etalase Bolu</h4>${rowsBolu.join('')}</div>`;
        if (rowsBahan.length > 0) finalHtml += `<div><h4 style="font-size: 13px; font-weight: 900; color: var(--text-muted); margin-bottom: 10px; text-transform: uppercase;">Gudang Bahan</h4>${rowsBahan.join('')}</div>`;
        tbody.innerHTML = finalHtml;
    }
}

function simpanPerubahanBahan() {
    if (isProcessingApp) return;
    showLoading("Menyimpan Koreksi Stok...");
    isProcessingApp = true;

    const tglAudit = document.getElementById('audit-tgl')?.value || "-";
    const petAudit = document.getElementById('audit-petugas')?.value || "Admin";
    const now = Date.now();

    bahanBaku.forEach((b, i) => {
        const inputStok = document.getElementById(`edit-m-stok-${i}`);
        if (inputStok) {
            b.stok = parseFloat(inputStok.value) || 0;
            b.timestamp = now;
            if (b.stokCabang) {
                Object.keys(b.stokCabang).forEach(key => { b.stokCabang[key] = 0; });
            }
        }
    });

    produkBolu.forEach((p, i) => {
        const inputLyg = document.getElementById(`edit-b-lyg-${i}`);
        const inputPcs = document.getElementById(`edit-b-pcs-${i}`);
        if (inputLyg && inputPcs) {
            const rPcs = parseFloat(p.rPcs) || 12;
            p.stokPcs = ((parseFloat(inputLyg.value) || 0) * rPcs) + (parseFloat(inputPcs.value) || 0);
            p.timestamp = now;
            if (p.stokCabang) {
                Object.keys(p.stokCabang).forEach(key => { p.stokCabang[key] = 0; });
            }
        }
    });

    saveData();
    if (typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic();
    if (typeof initTabelHPP === 'function') initTabelHPP();

    const pagePenj = document.getElementById('page-penjualan');
    if (pagePenj && pagePenj.classList.contains('active') && typeof renderPenjualan === 'function') {
        renderPenjualan();
    }

    setTimeout(() => {
        hideLoading();
        tutupModal('manajemen-bahan-modal');
        showToast("Stok Fisik & Cabang berhasil dikoreksi!", "success");
        logActivity("UPDATE", `Koreksi Audit Stok pada ${tglAudit}. Dilakukan oleh petugas: ${petAudit}`);
        isProcessingApp = false;
    }, 500);
}

if (typeof window.daftarSupplier === 'undefined') window.daftarSupplier = [];

setTimeout(() => {
    const saved = localStorage.getItem('bolu_sakinah_data');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.daftarSupplier) window.daftarSupplier = parsed.daftarSupplier;
        } catch (e) {}
    }
}, 1000);

const originalSaveToLocalSys = saveToLocal;
saveToLocal = function() {
    originalSaveToLocalSys();
    const saved = JSON.parse(localStorage.getItem('bolu_sakinah_data') || '{}');
    saved.daftarSupplier = window.daftarSupplier;
    localStorage.setItem('bolu_sakinah_data', JSON.stringify(saved));
};

function bukaModalManajemenSupplier() {
    const selectCbg = document.getElementById('db-supp-cabang');
    if (selectCbg && typeof daftarCabang !== 'undefined') {
        selectCbg.innerHTML = daftarCabang.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
    }
    renderListSupplierDB();
    const modal = document.getElementById('modal-manajemen-supplier');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

function renderSupplierList() {
    const tbody = document.getElementById('list-supplier-db-body');
    if (!tbody) return;
    const urutanSupplier = [...window.daftarSupplier].sort((a, b) => (a.nama || "").localeCompare(b.nama || ""));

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
        </tr>`).join('');
}

function tambahSupplierKeDB() {
    const namaEl = document.getElementById('db-supp-nama');
    const alamatEl = document.getElementById('db-supp-alamat');
    const nama = (namaEl?.value || '').trim();
    const alamat = (alamatEl?.value || '').trim();
    const cabang = document.getElementById('db-supp-cabang')?.value || "Pusat Tasikmalaya";

    if (!nama) return showToast("Nama Toko/Supplier wajib diisi!", "error");

    if (typeof window.daftarSupplier === 'undefined') window.daftarSupplier = [];
    const namaLower = nama.toLowerCase();
    for (let i = 0; i < window.daftarSupplier.length; i++) {
        if (!window.daftarSupplier[i].cabang) window.daftarSupplier[i].cabang = "Pusat Tasikmalaya";
        if (window.daftarSupplier[i].nama.toLowerCase() === namaLower && window.daftarSupplier[i].cabang === cabang) {
            return showToast("Toko ini sudah terdaftar di cabang tersebut!", "error");
        }
    }

    window.daftarSupplier.push({
        id: "supp_" + Date.now(),
        nama: nama,
        alamat: alamat,
        cabang: cabang
    });

    if (typeof saveData === 'function') saveData();
    renderListSupplierDB();
    if (namaEl) namaEl.value = '';
    if (alamatEl) alamatEl.value = '';
    showToast("Toko berhasil didaftarkan ke " + cabang, "success");
}

function hapusSupplierDariDB(id) {
    confirmDelete("Hapus toko/supplier ini dari database secara permanen?", () => {
        window.daftarSupplier = window.daftarSupplier.filter(s => s.id !== id);
        saveData();
        renderSupplierList();
    });
}

let filterSupplierTimer;
function filterSupplier(inputEl) {
    clearTimeout(filterSupplierTimer);
    filterSupplierTimer = setTimeout(() => {
        const val = (inputEl.value || "").toLowerCase();
        const listEl = document.getElementById('list-supplier-restock');
        if (!listEl) return;

        if (val === '') {
            listEl.style.display = 'none';
            return;
        }

        let targetCabang = "Pusat Tasikmalaya";
        const role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        if (role === 'owner') {
            const valOwner = document.getElementById('restock-cabang-owner')?.value || "";
            targetCabang = (valOwner === "semua" || valOwner === "") ? "Pusat Tasikmalaya" : valOwner;
        } else {
            targetCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
        }

        if (typeof window.daftarSupplier === 'undefined') window.daftarSupplier = [];
        const matches = window.daftarSupplier.filter(s => {
            const cbg = s.cabang || "Pusat Tasikmalaya";
            return cbg === targetCabang && (s.nama || "").toLowerCase().includes(val);
        }).sort((a, b) => (a.nama || "").localeCompare(b.nama || ""));

        if (matches.length > 0) {
            const frag = document.createDocumentFragment();
            matches.forEach(s => {
                const li = document.createElement('li');
                li.innerHTML = `<strong><i class="fas fa-store" style="color:#16a34a; margin-right:5px;"></i> ${escapeHTML(s.nama)}</strong>`;
                li.onmousedown = function(e) {
                    e.preventDefault();
                    inputEl.value = s.nama;
                    listEl.style.display = 'none';
                };
                frag.appendChild(li);
            });
            listEl.innerHTML = '';
            listEl.appendChild(frag);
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
                const data = doc.data();
                if (data.daftarSupplier && Array.isArray(data.daftarSupplier)) {
                    window.daftarSupplier = data.daftarSupplier;
                    const modalSupp = document.getElementById('modal-manajemen-supplier');
                    if (modalSupp && modalSupp.classList.contains('show')) {
                        if (typeof renderListSupplierDB === 'function') renderListSupplierDB();
                    }
                }
            }
        });
    }
}, 3000);

function bukaModalManajemenPelanggan() {
    const selectCbg = document.getElementById('db-cust-cabang');
    if (selectCbg && typeof daftarCabang !== 'undefined') {
        selectCbg.innerHTML = daftarCabang.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
    }
    renderListPelangganDB();
    const modal = document.getElementById('modal-manajemen-pelanggan');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

window.simpanProdukBaru = function() {
    const namaEl = document.getElementById('new-p-nama');
    const n = (namaEl?.value || '').trim();
    if (!n) return showToast("Nama Bolu wajib diisi!", "error");

    const numVal = (id, def = 0) => parseFloat(document.getElementById(id)?.value) || def;
    const newProdId = "p_" + Date.now() + "_" + Math.floor(Math.random() * 1000);

    produkBolu.push({
        id: newProdId,
        nama: n,
        loyang: 0,
        rAdonan: numVal('new-p-loyang', 1),
        rPcs: numVal('new-p-pcs', 12),
        stokPcs: 0,
        hKonLyg: numVal('new-kon-lyg'),
        hKonKsk: numVal('new-kon-ksk'),
        hKonPak: numVal('new-kon-pak'),
        hKonPcs: numVal('new-kon-pcs'),
        hTokLyg: numVal('new-tok-lyg'),
        hTokKsk: numVal('new-tok-ksk'),
        hTokPak: numVal('new-tok-pak'),
        hTokPcs: numVal('new-tok-pcs'),
        hSubLyg: numVal('new-sub-lyg'),
        hSubKsk: numVal('new-sub-ksk'),
        hSubPak: numVal('new-sub-pak'),
        hSubPcs: numVal('new-sub-pcs'),
        hAgnLyg: numVal('new-agn-lyg'),
        hAgnKsk: numVal('new-agn-ksk'),
        hAgnPak: numVal('new-agn-pak'),
        hAgnPcs: numVal('new-agn-pcs')
    });

    bahanBaku.forEach(b => {
        const val = numVal(`new-p-bahan-${b.id}`);
        if (!b.resep) b.resep = {};
        b.resep[newProdId] = val;
    });

    saveData();
    if (typeof syncKeCloudSecaraAtomic === 'function') syncKeCloudSecaraAtomic();
    showToast("Varian Bolu Baru & Resep Tersimpan!", "success");
    tutupModal('produk-modal');
    if (namaEl) namaEl.value = '';
    if (typeof populateLogProduk === 'function') populateLogProduk();
};

function renderListPelangganDB() {
    const tbody = document.getElementById('list-pelanggan-db-body');
    if (!tbody) return;

    const indexed = pelanggan.map((p, originalIdx) => {
        if (!p.cabang) p.cabang = "Pusat Tasikmalaya";
        return { p, originalIdx };
    }).sort((a, b) => {
        if (a.p.cabang === b.p.cabang) return (a.p.nama || "").localeCompare(b.p.nama || "");
        return (a.p.cabang || "").localeCompare(b.p.cabang || "");
    });

    tbody.innerHTML = indexed.map(({ p, originalIdx }) => `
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
        </tr>`).join('');
}

function renderListSupplierDB() {
    const tbody = document.getElementById('list-supplier-db-body');
    if (!tbody) return;

    if (typeof window.daftarSupplier === 'undefined') window.daftarSupplier = [];
    const indexed = window.daftarSupplier.map((s, originalIdx) => {
        if (!s.cabang) s.cabang = "Pusat Tasikmalaya";
        return { s, originalIdx };
    }).sort((a, b) => {
        if (a.s.cabang === b.s.cabang) return (a.s.nama || "").localeCompare(b.s.nama || "");
        return (a.s.cabang || "").localeCompare(b.s.cabang || "");
    });

    tbody.innerHTML = indexed.map(({ s, originalIdx }) => `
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
        </tr>`).join('');
}

function hapusSupplierDB(idx) {
    confirmDelete("Hapus supplier ini dari database permanen?", () => {
        if (typeof window.daftarSupplier !== 'undefined') {
            window.daftarSupplier.splice(idx, 1);
            if (typeof saveData === 'function') saveData();
            renderListSupplierDB();
            showToast("Supplier berhasil dihapus", "success");
        }
    });
}

function bukaEditPelanggan(id) {
    const p = pelanggan.find(x => x.id === id);
    if (!p) return;

    document.getElementById('edit-cust-id').value = p.id;
    document.getElementById('edit-cust-nama').value = p.nama;
    document.getElementById('edit-cust-kategori').value = p.kategori || "Konsumen";
    document.getElementById('edit-cust-alamat').value = p.alamat || "";

    const selectCbg = document.getElementById('edit-cust-cabang');
    if (selectCbg && typeof daftarCabang !== 'undefined') {
        selectCbg.innerHTML = daftarCabang.map(c => `<option value="${escapeHTML(c)}" ${p.cabang === c ? 'selected' : ''}>${escapeHTML(c)}</option>`).join('');
    }

    const modal = document.getElementById('modal-edit-pelanggan');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

function simpanEditPelanggan() {
    const id = document.getElementById('edit-cust-id').value;
    const nama = document.getElementById('edit-cust-nama').value.trim();
    const kategori = document.getElementById('edit-cust-kategori').value;
    const alamat = document.getElementById('edit-cust-alamat').value.trim();
    const cabang = document.getElementById('edit-cust-cabang').value;

    if (!nama) return showToast("Nama pelanggan wajib diisi!", "error");

    const pIndex = pelanggan.findIndex(x => x.id === id);
    if (pIndex === -1) return showToast("Data tidak ditemukan!", "error");

    const namaLower = nama.toLowerCase();
    const exist = pelanggan.some(p => p.id !== id && p.nama.toLowerCase() === namaLower && p.cabang === cabang);
    if (exist) return showToast("Nama ini sudah dipakai di cabang tersebut!", "error");

    pelanggan[pIndex].nama = nama;
    pelanggan[pIndex].kategori = kategori;
    pelanggan[pIndex].alamat = alamat;
    pelanggan[pIndex].cabang = cabang;

    saveData();
    renderListPelangganDB();
    if (typeof renderPelangganList === 'function') renderPelangganList();

    tutupModal('modal-edit-pelanggan');
    showToast("Data pelanggan berhasil diperbarui!", "success");
}

function bukaEditSupplier(id) {
    const s = window.daftarSupplier.find(x => x.id === id);
    if (!s) return;

    document.getElementById('edit-supp-id').value = s.id;
    document.getElementById('edit-supp-nama').value = s.nama;
    document.getElementById('edit-supp-alamat').value = s.alamat || "";

    const selectCbg = document.getElementById('edit-supp-cabang');
    if (selectCbg && typeof daftarCabang !== 'undefined') {
        selectCbg.innerHTML = daftarCabang.map(c => `<option value="${escapeHTML(c)}" ${s.cabang === c ? 'selected' : ''}>${escapeHTML(c)}</option>`).join('');
    }

    const modal = document.getElementById('modal-edit-supplier');
    if (modal) {
        modal.style.display = 'flex';
        requestAnimationFrame(() => modal.classList.add('show'));
    }
}

function simpanEditSupplier() {
    const id = document.getElementById('edit-supp-id').value;
    const nama = document.getElementById('edit-supp-nama').value.trim();
    const alamat = document.getElementById('edit-supp-alamat').value.trim();
    const cabang = document.getElementById('edit-supp-cabang').value;

    if (!nama) return showToast("Nama supplier wajib diisi!", "error");

    const sIndex = window.daftarSupplier.findIndex(x => x.id === id);
    if (sIndex === -1) return showToast("Data tidak ditemukan!", "error");

    const namaLower = nama.toLowerCase();
    const exist = window.daftarSupplier.some(s => s.id !== id && s.nama.toLowerCase() === namaLower && s.cabang === cabang);
    if (exist) return showToast("Nama toko sudah dipakai di cabang tersebut!", "error");

    window.daftarSupplier[sIndex].nama = nama;
    window.daftarSupplier[sIndex].alamat = alamat;
    window.daftarSupplier[sIndex].cabang = cabang;

    saveData();
    renderListSupplierDB();
    if (typeof renderSupplierList === 'function') renderSupplierList();

    tutupModal('modal-edit-supplier');
    showToast("Data supplier berhasil diperbarui!", "success");
}