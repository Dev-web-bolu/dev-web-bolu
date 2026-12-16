function updateBahanUnitLabel() {
    const jenisSatuan = document.getElementById('new-b-satuan').value;
    const labelBaru = (jenisSatuan === 'kg') ? 'kg/adonan' : 'pcs/adonan';
    
    const unitSpans = document.querySelectorAll('#form-bahan-dinamis .input-unit');
    unitSpans.forEach(span => {
        span.innerText = labelBaru;
    });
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
            if (b.stokCabang) {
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
            if (p.stokCabang) {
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