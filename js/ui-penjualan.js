const PENGALI_SATUAN = { PCS_PER_PAK: 6, PAK_PER_KRESEK: 5 };
function getHargaMatriks(pObj, tier, unit) {
    if(!pObj) return 0;
    let t = tier || "Konsumen";
    let u = unit || "Pak";

    if (t === "Agen") {
        if(u === "Lyg") return parseFloat(pObj.hAgnLyg) || 0;
        if(u === "Ksk") return parseFloat(pObj.hAgnKsk) || 0;
        if(u === "Pak") return parseFloat(pObj.hAgnPak) || 0;
        if(u === "Pcs") return parseFloat(pObj.hAgnPcs) || 0;
    } else if (t === "Sub-Agen") {
        if(u === "Lyg") return parseFloat(pObj.hSubLyg) || 0;
        if(u === "Ksk") return parseFloat(pObj.hSubKsk) || 0;
        if(u === "Pak") return parseFloat(pObj.hSubPak) || 0;
        if(u === "Pcs") return parseFloat(pObj.hSubPcs) || 0;
    } else if (t === "Toko") {
        if(u === "Lyg") return parseFloat(pObj.hTokLyg) || 0;
        if(u === "Ksk") return parseFloat(pObj.hTokKsk) || 0;
        if(u === "Pak") return parseFloat(pObj.hTokPak) || 0;
        if(u === "Pcs") return parseFloat(pObj.hTokPcs) || 0;
    } else {
        if(u === "Lyg") return parseFloat(pObj.hKonLyg) || 0;
        if(u === "Ksk") return parseFloat(pObj.hKonKsk) || 0;
        if(u === "Pak") return parseFloat(pObj.hKonPak) || 0;
        if(u === "Pcs") return parseFloat(pObj.hKonPcs) || 0;
    }
    return 0;
}
function getPcsMultiplier(unit, rPcs = 12) {
    if (unit === 'Pcs') return 1;
    if (unit === 'Pak') return PENGALI_SATUAN.PCS_PER_PAK;
    if (unit === 'Lyg') return rPcs; 
    if (unit === 'Ksk') return PENGALI_SATUAN.PCS_PER_PAK * PENGALI_SATUAN.PAK_PER_KRESEK;
    return PENGALI_SATUAN.PCS_PER_PAK; 
}

function tambahPenjualan() {
    let filterDate = document.getElementById('filter-date-penjualan').value || (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10));
    let userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
    let userCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : (typeof daftarCabang !== 'undefined' ? daftarCabang[0] : 'Pusat Tasikmalaya');
    
    let selectOwner = document.getElementById('filter-cabang-penjualan-owner');
    let cabangOwner = selectOwner ? selectOwner.value : "";
    let finalCabang = (userRole === 'owner') ? (cabangOwner === "semua" || cabangOwner === "" ? (typeof daftarCabang !== 'undefined' ? daftarCabang[0] : 'Pusat Tasikmalaya') : cabangOwner) : userCabang;

    let newSale = { 
        id: "pen_" + Date.now(), n: "", tgl: filterDate, tglJatuhTempo: filterDate, cabang: finalCabang, 
        isPpn: false, diskon: 0, ppn: 0, subTotal: 0, total: 0, dibayar: 0, sisaBayar: 0, 
        totalReturUang: 0, riwayat_bayar: [], 
        timestamp: Date.now(), items: [], metode_bayar: "Kas" 
    };
    penjualan.unshift(newSale); 
    saveData(); 
    renderPenjualan(); 
    scrollKeFormBaru('penjualan-aktif-wrapper');
    showToast("Faktur dibuat untuk " + finalCabang, "success");
}

function hapusPenjualan(idx) {
    confirmDelete("Hapus keseluruhan faktur transaksi ini?", () => {
        let deletedId = penjualan[idx].id; 
        if (penjualan[idx].items) {
            penjualan[idx].items.forEach(item => {
                if (item.prodNama) {
                    let pObj = produkBolu.find(x => x.nama === item.prodNama);
                    if (pObj) {
                        let pcsPerLoyang = pObj.rPcs || 12; 
                        let totalPcsBersih = (parseFloat(item.qtyJual) || 0) * getPcsMultiplier(item.unitJual || "Pak", pcsPerLoyang);
                        pObj.stokPcs = (pObj.stokPcs || 0) + totalPcsBersih; 
                    }
                }
            });
        }
        penjualan.splice(idx, 1);
        debouncedRenderPenjualan(); 
        saveData();
        try {
            if(typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') { 
                db.collection('penjualan').doc(deletedId).delete().catch(e => console.warn("Gagal menghapus dari Cloud", e)); 
                if(typeof lastCloudSyncHash !== 'undefined') delete lastCloudSyncHash["penjualan_" + deletedId]; 
            }
        } catch(e) {}
        showToast("Faktur dihapus & Stok Gudang telah dikembalikan!", "success");
    });
}

function tambahItemPenjualan(invIdx) {
    let j = penjualan[invIdx];
    let currentTier = "Konsumen";
    if (j.n) {
        let match = pelanggan.find(c => c.nama.toLowerCase() === j.n.toLowerCase());
        if (match && match.kategori) currentTier = match.kategori;
    }
    j.items.push({ prodNama: "", tier: currentTier, harga: 0, qtyJual: 1, unitJual: "Pak", totalItem: 0, _recordedPcs: 0 });
    recalcPenjualan(invIdx);
    showToast("Baris produk ditambahkan!");
}

function hapusItemPenjualan(invIdx, itemIdx) {
    if(penjualan[invIdx].items.length > 1) {
        let deletedItem = penjualan[invIdx].items[itemIdx];
        if (deletedItem && deletedItem.prodNama) {
            let pObj = produkBolu.find(x => x.nama === deletedItem.prodNama);
            if (pObj) {
                let pcsPerLoyang = pObj.rPcs || 12; 
                let totalPcsBersih = (parseFloat(deletedItem.qtyJual) || 0) * getPcsMultiplier(deletedItem.unitJual || "Pak", pcsPerLoyang);
                pObj.stokPcs = (pObj.stokPcs || 0) + totalPcsBersih;
            }
        }
        penjualan[invIdx].items.splice(itemIdx, 1);
        recalcPenjualan(invIdx);
        showToast("Item dihapus & Stok Gudang telah dikembalikan!", "success");
    } else { 
        showToast("Faktur harus memiliki minimal 1 produk.", "error"); 
    }
}

function recalcPenjualan(idx, bypassOtorisasi = false) {
    let j = penjualan[idx];
    if (!j) return;

    // 1. Cek apakah ada item yang melebihi stok tersedia
    if (!bypassOtorisasi && !j.authorizedMinus) {
        let itemKurang = [];
        let pendingRestore = [];

        j.items.forEach((item, itemIdx) => {
            if (!item.prodNama) return;
            let pObj = produkBolu.find(x => x.nama === item.prodNama);
            if (!pObj) return;

            let pcsPerLoyang = pObj.rPcs || 12;
            let mult = getPcsMultiplier(item.unitJual || "Pak", pcsPerLoyang);
            let amanQtyJual = parseFloat(item.qtyJual) || 0;
            let totalPcsBersih = amanQtyJual * mult;
            let oldPcs = (item._recordedProd === item.prodNama) ? (parseFloat(item._recordedPcs) || 0) : 0;
            let diff = totalPcsBersih - oldPcs;

            if (diff > 0 && (parseFloat(pObj.stokPcs) || 0) < diff) {
                let sisaLyg = Math.floor((parseFloat(pObj.stokPcs) || 0) / pcsPerLoyang);
                itemKurang.push(`• ${pObj.nama} (Sisa: ${sisaLyg} Lyg, Diminta: ${amanQtyJual} ${item.unitJual || 'Pak'})`);
                pendingRestore.push({ itemIdx: itemIdx, qty: amanQtyJual });

                // Kembalikan sementara ke qty sebelumnya agar aman jika modal dibatalkan
                item.qtyJual = oldPcs > 0 ? Math.floor(oldPcs / mult) : 0;
            }
        });

        if (itemKurang.length > 0 && typeof mintaOtorisasiStokMinus === 'function') {
            mintaOtorisasiStokMinus(`<b>Penjualan (${j.n || 'Walk-in'})</b><br>${itemKurang.join('<br>')}`, () => {
                pendingRestore.forEach(p => {
                    if (j.items[p.itemIdx]) j.items[p.itemIdx].qtyJual = p.qty;
                });
                j.authorizedMinus = true;
                recalcPenjualan(idx, true);
                debouncedRenderPenjualan();
            });
        }
    }

    // 2. Hitung ulang stok & subtotal
    let hitungSubTotal = 0;
    j.items.forEach(item => {
        if (!item.prodNama) return;
        let pObj = produkBolu.find(x => x.nama === item.prodNama);
        if (!pObj) return;
        
        let pcsPerLoyang = pObj.rPcs || 12; 
        let amanQtyJual = parseFloat(item.qtyJual) || 0;
        let totalPcsBersih = amanQtyJual * getPcsMultiplier(item.unitJual || "Pak", pcsPerLoyang);
        
        if (item._recordedProd && item._recordedProd !== item.prodNama) {
            let oldObj = produkBolu.find(x => x.nama === item._recordedProd);
            if (oldObj) oldObj.stokPcs = (oldObj.stokPcs || 0) + (parseFloat(item._recordedPcs) || 0);
            item._recordedPcs = 0; 
        }
        item._recordedProd = item.prodNama; 
        let oldPcs = parseFloat(item._recordedPcs) || 0; 
        let diff = totalPcsBersih - oldPcs;  
        
        if (diff !== 0) {
            pObj.stokPcs = (parseFloat(pObj.stokPcs) || 0) - diff;
            item._recordedPcs = totalPcsBersih;
        }
        
        let hrgJualSatuan = getHargaMatriks(pObj, item.tier, item.unitJual);
        item.harga = hrgJualSatuan; 
        item.totalItem = amanQtyJual * hrgJualSatuan;
        hitungSubTotal += item.totalItem;
    });

    j.subTotal = hitungSubTotal || 0;
    j.diskon = parseFloat(j.diskon) || 0;
    j.totalReturUang = parseFloat(j.totalReturUang) || 0;
    
    let basisPajak = Math.max(0, j.subTotal - j.diskon - j.totalReturUang); 
    j.ppn = j.isPpn ? Math.round(basisPajak * 0.11) : 0;
    j.total = Math.max(0, Math.round(basisPajak + j.ppn)); 
    j.sisaBayar = Math.max(0, Math.round(j.total - (parseFloat(j.dibayar) || 0)));

    saveData();
}

let renderPenjualanTimer;
function debouncedRenderPenjualan() {
    clearTimeout(renderPenjualanTimer);
    renderPenjualanTimer = setTimeout(() => { renderPenjualan(); }, 200); 
}

function renderPenjualan() {
    if (!sesiAktif) { setTimeout(renderPenjualan, 500); return; }
    
    let userRole = sesiAktif.role || 'guest';
    let userCabang = sesiAktif.cabang || (typeof daftarCabang !== 'undefined' ? daftarCabang[0] : 'Pusat Tasikmalaya');
    let filterDate = document.getElementById('filter-date-penjualan') ? document.getElementById('filter-date-penjualan').value : "";
    let selectOwner = document.getElementById('filter-cabang-penjualan-owner');
    let divPegawai = document.getElementById('filter-cabang-penjualan-pegawai');
    let filterCabang = "";

    if (userRole === 'owner') {
        if (divPegawai) divPegawai.style.display = 'none';
        if (selectOwner) {
            selectOwner.style.display = 'block';
            selectOwner.innerHTML = `<option value="semua">-- Semua Cabang --</option>`;
            if (typeof daftarCabang !== 'undefined') daftarCabang.forEach(c => selectOwner.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
            if (typeof filterCabangOwnerAktif !== 'undefined' && filterCabangOwnerAktif !== "") selectOwner.value = filterCabangOwnerAktif;
            else { selectOwner.value = typeof daftarCabang !== 'undefined' ? daftarCabang[0] : "Pusat Tasikmalaya"; filterCabangOwnerAktif = selectOwner.value; }
            filterCabang = selectOwner.value;
        }
    } else {
        if (selectOwner) selectOwner.style.display = 'none';
        if (divPegawai) { divPegawai.style.display = 'flex'; divPegawai.innerText = escapeHTML(userCabang); }
        filterCabang = userCabang;
    }
    
    let filterNamaInput = document.getElementById('filter-nama-penjualan');
    let searchNamaVal = filterNamaInput ? filterNamaInput.value.trim().toLowerCase() : "";

    let filtered = penjualan.filter(j => {
        if (searchNamaVal !== "") {
            let namaPelanggan = (j.n || "").toLowerCase();
            if (!namaPelanggan.includes(searchNamaVal)) return false; 
        }
        let matchDate = searchNamaVal === "" ? (filterDate ? (j.tgl === filterDate) : true) : true;
        let matchCabang = true;
        if (userRole !== 'owner') matchCabang = (j.cabang === userCabang);
        else if (filterCabang !== "semua") matchCabang = (j.cabang === filterCabang);
        
        let matchStatus = true;
        if (window.filterStatusPenjualan === 'Lunas') matchStatus = (j.total > 0 && j.sisaBayar <= 0);
        else if (window.filterStatusPenjualan === 'Belum Lunas') matchStatus = (j.sisaBayar > 0 || j.total === 0);
        return matchDate && matchCabang && matchStatus;
    });
    
    filtered.sort((a,b) => (b.timestamp || 0) - (a.timestamp || 0));
    
    let tbody = document.getElementById('tabel-penjualan-body');
    let totalOmsetEl = document.getElementById('total-omset-penjualan');
    if(!tbody) return;

    let grandTotalOmset = 0;
    let tbodyHtml = ''; 
    
    if(filtered.length === 0) {
        tbodyHtml = `<div class="empty-state" style="background: #fff; border-radius: 16px;"><i class="fas fa-receipt"></i><br>Belum ada faktur transaksi di cabang ini pada pencarian/waktu tersebut.</div>`;
        if(totalOmsetEl) totalOmsetEl.innerText = typeof rp === 'function' ? rp(0) : "Rp 0";
    } else {
        tbodyHtml = filtered.map(j => {
            let realIdx = penjualan.findIndex(orig => orig.id === j.id);
            grandTotalOmset += (j.total || 0);

            let isLunas = j.sisaBayar <= 0 && j.total > 0;
            let statusText = "BELUM LUNAS"; 
            let statusColor = "#ef4444"; 
            let watermarkColor = "rgba(239, 68, 68, 0.06)"; 

            if (isLunas) {
                statusText = "LUNAS (SELESAI)"; statusColor = "#10b981"; watermarkColor = "rgba(16, 185, 129, 0.08)"; 
            } else if (j.dibayar > 0) {
                statusText = "DIBAYAR SEBAGIAN (CICIL)"; statusColor = "#f59e0b"; watermarkColor = "rgba(245, 158, 11, 0.08)"; 
            }

            let statusWatermark = `<div style="position: absolute; top: 40%; left: 50%; transform: translate(-50%, -50%) rotate(-25deg); font-size: 55px; font-weight: 900; color: ${watermarkColor}; pointer-events: none; z-index: 0; white-space: nowrap; border: 8px solid ${watermarkColor}; padding: 15px 30px; border-radius: 20px; letter-spacing: 6px; text-transform: uppercase;">${statusText.split(' ')[0]}</div>`;

            let actionButton = '';
            let btnPrint = `
                <button class="btn btn-primary" style="flex: 1; height: 50px; font-size: 14.5px; border-radius: 12px; font-weight: 900; box-shadow: 0 4px 15px rgba(14, 165, 233, 0.3); background: #0ea5e9; border: none; color: white; letter-spacing: 0.5px;" onclick="cetakStrukPenjualan(${realIdx})">
                    <i class="fas fa-print"></i> Cetak Struk
                </button>`;

            if (isLunas) actionButton = `<div style="display: flex; margin-top: 15px;">${btnPrint}</div>`;
            else {
                actionButton = `
                <div style="display: flex; gap: 10px; margin-top: 15px;">
                    <button class="btn btn-success" style="flex: 1; height: 50px; font-size: 14px; border-radius: 12px; font-weight: 900; box-shadow: 0 4px 15px rgba(34, 197, 94, 0.2); border: none; letter-spacing: 0.5px; background: #22c55e; color: white;" onclick="terimaPembayaranPenjualan(${realIdx})">
                        <i class="fas fa-hand-holding-usd"></i> Pembayaran & Retur
                    </button>
                    ${btnPrint}
                </div>`;
            }
            
            let innerItemsHtml = j.items.map((item, itemIdx) => {
               let selectedProdLabel = "-- Pilih Varian Bolu --";
                let prodMenuHtml = `<div class="bs-dropdown-item ${!item.prodNama ? 'selected' : ''}" onclick="pilihCustomPenjualan(${realIdx}, ${itemIdx}, 'prodNama', '')">-- Pilih Varian Bolu --</div>`;
                produkBolu.forEach((prod, pIdx) => {
                    let sPcs = parseFloat(prod.stokPcs) || 0;
                    let rPcs = prod.rPcs || 12;
                    let sLyg = Math.floor(sPcs / rPcs);
                    let sSisa = sPcs % rPcs;
                    let teksStok = `${sLyg} Lyg${sSisa > 0 ? ' ' + sSisa + ' Pcs' : ''}`;
                    let isSel = item.prodNama === prod.nama;
                    if (isSel) selectedProdLabel = `${escapeHTML(prod.nama)} (${teksStok})`;
                    prodMenuHtml += `
                        <div class="bs-dropdown-item ${isSel ? 'selected' : ''}" onclick="pilihCustomPenjualan(${realIdx}, ${itemIdx}, 'prodNama', produkBolu[${pIdx}].nama)">
                            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHTML(prod.nama)}</span>
                            <span style="font-size:11px; opacity:0.85; white-space:nowrap;">${teksStok}</span>
                        </div>`;
                });

                const tierList = [
                    { val: 'Konsumen', label: '[Konsumen]' },
                    { val: 'Toko', label: '[Mitra Toko]' },
                    { val: 'Sub-Agen', label: '[Sub-Agen]' },
                    { val: 'Agen', label: '[Agen Besar]' }
                ];
                let selectedTierLabel = (tierList.find(t => t.val === item.tier) || tierList[0]).label;
                let tierMenuHtml = tierList.map(t => `
                    <div class="bs-dropdown-item ${item.tier === t.val ? 'selected' : ''}" onclick="pilihCustomPenjualan(${realIdx}, ${itemIdx}, 'tier', '${t.val}')">${t.label}</div>
                `).join('');

                const unitList = ['Lyg', 'Ksk', 'Pak', 'Pcs'];
                let unitMenuHtml = unitList.map(u => `
                    <div class="bs-dropdown-item ${(item.unitJual || 'Pak') === u ? 'selected' : ''}" onclick="pilihCustomPenjualan(${realIdx}, ${itemIdx}, 'unitJual', '${u}')">${u}</div>
                `).join('');

                return `
                    <div style="margin-bottom: 15px; padding: 15px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                        <div class="bs-dropdown" style="margin-bottom: 10px;">
                            <div class="bs-dropdown-trigger" onclick="toggleCustomDropdown(this, event)" style="height: 44px; border: 1.5px solid #cbd5e1; background: #f8fafc; font-weight: 800; font-size: 13.5px; color: var(--primary);">
                                <span>${selectedProdLabel}</span>
                                <i class="fas fa-chevron-down"></i>
                            </div>
                            <div class="bs-dropdown-menu">${prodMenuHtml}</div>
                        </div>
                        <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 12px;">
                            <div class="bs-dropdown" style="flex: 1.2;">
                                <div class="bs-dropdown-trigger" onclick="toggleCustomDropdown(this, event)" style="height: 42px; border: 1.5px solid #cbd5e1; background: var(--accent); color: var(--primary); font-weight: 800; font-size: 13px;">
                                    <span>${selectedTierLabel}</span>
                                    <i class="fas fa-chevron-down"></i>
                                </div>
                                <div class="bs-dropdown-menu">${tierMenuHtml}</div>
                            </div>
                            <div style="flex: 1; min-width: 0; box-sizing: border-box; background: #f1f5f9; border: 1px dashed #cbd5e1; border-radius: 10px; height: 42px; padding: 0 8px; display: flex; align-items: center; justify-content: center; font-weight: 800; color: var(--text-muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${typeof rp === 'function' ? rp(item.harga || 0) : item.harga} / ${item.unitJual || 'Pak'}
                            </div>
                        </div>
                        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 8px;">
                            <label style="font-size: 9.5px; font-weight: 900; color: #16a34a; display: block; margin-bottom: 6px; letter-spacing: 0.3px;">JUMLAH TERJUAL</label>
                            <div style="display: flex; gap: 6px; align-items: center;">
                                <input type="number" value="${item.qtyJual || 0}" onchange="penjualan[${realIdx}].items[${itemIdx}].qtyJual=this.value; recalcPenjualan(${realIdx}); debouncedRenderPenjualan();" onfocus="this.select()" style="flex: 1; min-width: 0; font-weight: 900; font-size: 14.5px; text-align: center; border: 1.5px solid #bbf7d0; border-radius: 8px; height: 38px; padding: 0 8px; outline: none; color: #166534; box-sizing: border-box; background: #ffffff;">
                                <div class="bs-dropdown" style="width: 82px; flex-shrink: 0;">
                                    <div class="bs-dropdown-trigger" onclick="toggleCustomDropdown(this, event)" style="height: 38px; border: 1.5px solid #bbf7d0; background: #ffffff; color: #166534; font-weight: 800; font-size: 13px; border-radius: 8px;">
                                        <span>${item.unitJual || 'Pak'}</span>
                                        <i class="fas fa-chevron-down"></i>
                                    </div>
                                    <div class="bs-dropdown-menu">${unitMenuHtml}</div>
                                </div>
                            </div>
                        </div>
                        <button onclick="hapusItemPenjualan(${realIdx}, ${itemIdx})" style="width: 100%; background: #ffffff; color: #ef4444; border: 1px dashed #fca5a5; border-radius: 8px; padding: 8px; font-size: 11px; font-weight: 800; margin-top: 12px; cursor: pointer; transition: 0.2s;" onmouseover="this.style.background='#fee2e2'" onmouseout="this.style.background='#ffffff'">
                            <i class="fas fa-trash-alt" style="margin-right: 4px;"></i> Hapus Varian Ini
                        </button>
                    </div>`;
            }).join(''); 

            let riwayatHtml = '';
            if (j.riwayat_bayar && j.riwayat_bayar.length > 0) {
                riwayatHtml = `
                <div style="margin-top: 15px; padding-top: 15px; border-top: 1px dashed #cbd5e1;">
                    <div style="font-size: 11px; font-weight: 900; color: var(--text-muted); margin-bottom: 8px;"><i class="fas fa-history"></i> RIWAYAT PEMBAYARAN / RETUR</div>
                    ${j.riwayat_bayar.map(r => `
                        <div style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; padding: 8px 12px; border-radius: 6px; border: 1px solid #e2e8f0; margin-bottom: 6px;">
                            <div>
                                <div style="font-size: 11px; font-weight: 800; color: var(--primary);">${r.tgl}</div>
                                <div style="font-size: 9px; font-weight: 700; color: #64748b; margin-top: 2px;">${r.metode || 'Kas'}</div>
                                ${r.detailRetur ? `<div style="font-size: 9.5px; font-weight: 700; color: #dc2626; margin-top: 2px;">BS: ${escapeHTML(r.detailRetur)}</div>` : ''}
                                ${r.catatanRetur ? `<div style="font-size: 9px; font-weight: 700; color: #b45309; margin-top: 2px;"><i class="fas fa-sticky-note"></i> ${escapeHTML(r.catatanRetur)}</div>` : ''}
                            </div>
                            <div style="text-align: right;">
                                ${r.retur > 0 ? `<div style="font-size: 11px; font-weight: 900; color: #ef4444;">- ${typeof rp === 'function' ? rp(r.retur) : r.retur} (Retur)</div>` : ''}
                                ${r.bayar > 0 ? `<div style="font-size: 11px; font-weight: 900; color: #10b981;">+ ${typeof rp === 'function' ? rp(r.bayar) : r.bayar} (Bayar)</div>` : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>`;
            }

            return `
            <div style="background: #ffffff; border-radius: 18px; border: 1px solid #cbd5e1; box-shadow: 0 6px 20px rgba(0,0,0,0.05); margin-bottom: 20px; position: relative;">
                <div style="position: absolute; inset: 0; border-radius: 18px; overflow: hidden; pointer-events: none; z-index: 0;">${statusWatermark}</div>
                <div style="background: #f8fafc; padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; position: relative; z-index: 2;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <div style="width: 12px; height: 12px; border-radius: 50%; background: ${statusColor}; border: 2px solid #fff; box-shadow: 0 0 0 1px ${statusColor};"></div>
                        <span style="font-size: 12.5px; font-weight: 900; color: var(--primary); letter-spacing: 0.5px;">${statusText}</span>
                    </div>
                    <button onclick="hapusPenjualan(${realIdx})" style="background: transparent; border: none; color: #94a3b8; font-size: 16px; padding: 0; cursor: pointer; transition: 0.2s;"><i class="fas fa-trash-alt"></i></button>
                </div>
                <div style="padding: 20px; position: relative; z-index: 10;">
                    <div style="margin-bottom: 25px;">
                        <div class="autocomplete-wrapper" style="margin-bottom: 12px; width: 100%; box-sizing: border-box;">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; gap: 8px;">
                                <label style="font-size: 10px; color: #64748b; font-weight: 800; text-transform: uppercase; margin: 0; letter-spacing: 0.5px;">Pelanggan / Pemesan</label>
                                <div style="font-size: 9px; font-weight: 800; color: #94a3b8; font-family: monospace; letter-spacing: 0.5px; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; border: 1px solid #e2e8f0; white-space: nowrap;"><i class="fas fa-hashtag"></i> ${j.id}</div>
                            </div>
                            <input type="text" id="input-nama-penjualan-${realIdx}" value="${escapeHTML(j.n)}" placeholder="Ketik nama pelanggan..." oninput="filterPelanggan(this, ${realIdx}, 'penjualan')" onfocus="filterPelanggan(this, ${realIdx}, 'penjualan')" onblur="setTimeout(() => { let el = document.getElementById('list-pelanggan-penjualan-${realIdx}'); if(el) el.style.display='none'; }, 200)" style="width: 100%; max-width: 100%; box-sizing: border-box; display: block; border: 1px solid #cbd5e1; border-radius: 10px; background: #fff; font-weight: 800; font-size: 15px; padding: 0 15px; height: 48px; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);">
                            <ul id="list-pelanggan-penjualan-${realIdx}" class="autocomplete-list"></ul>
                        </div>
                        <div style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; width: 100%; box-sizing: border-box;">
                            <div style="min-width: 0; width: 100%;">
                                <label style="font-size: 10px; color: #64748b; font-weight: 800; text-transform: uppercase; margin-bottom: 6px; display: block;">Nota Dibuat</label>
                                <input type="date" value="${j.tgl}" onchange="penjualan[${realIdx}].tgl=this.value; saveData(); debouncedRenderPenjualan();" style="width: 100%; min-width: 0; max-width: 100%; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; font-weight: 800; font-size: 12.5px; padding: 0 8px; height: 42px;">
                            </div>
                            <div style="min-width: 0; width: 100%;">
                                <label style="font-size: 10px; color: var(--danger); font-weight: 800; text-transform: uppercase; margin-bottom: 6px; display: block;">Jatuh Tempo</label>
                                <input type="date" value="${j.tglJatuhTempo || j.tgl}" onchange="penjualan[${realIdx}].tglJatuhTempo=this.value; saveData();" style="width: 100%; min-width: 0; max-width: 100%; box-sizing: border-box; border: 1px solid #fca5a5; border-radius: 8px; background: #fff5f5; font-weight: 800; font-size: 12.5px; padding: 0 8px; height: 42px; color: var(--danger);">
                            </div>
                        </div>
                    </div>
                    <div style="margin-bottom: 25px;">
                        <div style="display: flex; align-items: center; gap: 8px; font-weight: 800; color: var(--primary); font-size: 14px; margin-bottom: 15px; border-bottom: 2px solid var(--primary); padding-bottom: 8px; display: inline-flex;"><i class="fas fa-boxes" style="color: var(--secondary);"></i> Daftar Produk</div>
                        ${innerItemsHtml}
                        <button class="btn" style="padding: 12px; font-size: 13px; background: #f8fafc; color: var(--text-muted); width: 100%; border: 2px dashed #cbd5e1; font-weight: 800; border-radius: 10px; box-shadow: none; margin-top: 5px;" onclick="tambahItemPenjualan(${realIdx})"><i class="fas fa-plus-circle"></i> Tambah Item / Varian Lain</button>
                    </div>
                    <div style="background: #f8fafc; padding: 18px; border-radius: 12px; border: 1px solid #cbd5e1;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 13.5px; font-weight: 700; color: #475569;"><span>Subtotal</span><span>${rp(j.subTotal || 0)}</span></div>
                        ${(j.totalReturUang > 0) ? `
                        <div style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 13.5px; font-weight: 700; color: #ef4444;"><span>Retur Barang</span><span>- ${rp(j.totalReturUang || 0)}</span></div>` : ''}
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 13.5px; font-weight: 700; color: #475569;">
                            <span>Diskon</span>
                            <div class="input-group" style="width: 110px; margin: 0;"><input type="number" value="${j.diskon || 0}" onchange="penjualan[${realIdx}].diskon=parseFloat(this.value)||0; recalcPenjualan(${realIdx}); debouncedRenderPenjualan();" onfocus="this.select()" style="height: 32px; min-height:auto; font-size: 13px; font-weight: 800; text-align: right; border-radius: 6px; border:1px solid #cbd5e1; background: #fff;"></div>
                        </div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 13.5px; font-weight: 700; color: #475569;">
                            <label style="display:flex; align-items:center; gap: 8px; cursor:pointer;"><input type="checkbox" ${j.isPpn ? 'checked' : ''} onchange="penjualan[${realIdx}].isPpn=this.checked; recalcPenjualan(${realIdx}); debouncedRenderPenjualan();" style="width: 18px; height: 18px; margin:0; min-height:auto;"> PPN (11%)</label>
                            <span style="${j.isPpn ? 'color:var(--danger);' : 'color:#94a3b8;'}">${rp(j.ppn || 0)}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 15px; font-weight: 800; color: var(--primary); border-top: 1px dashed #cbd5e1; padding-top: 10px;"><span>Total Tagihan Akhir</span><span>${rp(j.total || 0)}</span></div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 13.5px; font-weight: 700; color: #10b981;"><span>Sudah Dibayar</span><span>${rp(j.dibayar || 0)}</span></div>
                        
                        ${riwayatHtml}

                        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 15px; padding-top: 15px; border-top: 2px solid #cbd5e1; font-size: 16px;">
                            <span style="font-weight: 800; color: var(--primary);">Sisa Piutang</span>
                            <span style="font-weight: 900; ${j.sisaBayar > 0 ? 'color: var(--danger);' : 'color: #10b981;'}">${rp(j.sisaBayar || 0)}</span>
                        </div>
                    </div>
                    ${actionButton}
                </div>
            </div>`;
        }).join(''); 
    }
    
    tbody.innerHTML = tbodyHtml;
    
    if (totalOmsetEl) {
        totalOmsetEl.innerText = typeof rp === 'function' ? rp(grandTotalOmset) : "Rp " + grandTotalOmset;
        let oldBtn = document.getElementById('btn-dl-laporan-harian');
        if (oldBtn) oldBtn.remove();
        if (userRole === 'owner') {
       let btnLaporan = `
            <button id="btn-dl-laporan-harian" onclick="cetakLaporanPenjualanHarian()" onmousedown="this.style.transform='translateY(3px)';this.style.boxShadow='0 1px 0 #b0b0b0,0 2px 4px rgba(0,0,0,0.25),inset 0 1px 0 rgba(255,255,255,0.8)';" onmouseup="this.style.transform='translateY(0)';this.style.boxShadow='0 4px 0 #b0b0b0,0 5px 8px rgba(0,0,0,0.35),inset 0 1px 0 #fff';"
            style="display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; margin-top: 10px; background: linear-gradient(180deg,#ffffff 0%,#f0f0f0 100%); border: none; border-radius: 100px; cursor: pointer; font-family: inherit; box-shadow: 0 4px 0 #b0b0b0,0 5px 8px rgba(0,0,0,0.35),inset 0 1px 0 #fff; transform: translateY(0); transition: all 0.1s ease; user-select: none;">
            <span style="width:22px;height:22px;background:linear-gradient(145deg,#ff5252,#c0392b);border-radius:6px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 4px rgba(192,57,43,0.4),inset 0 1px 0 rgba(255,255,255,0.2);flex-shrink:0;"><i class="fas fa-file-pdf" style="font-size:11px;color:#fff;"></i></span>
            <span style="font-size:12.5px;font-weight:700;color:#1e293b;">Laporan Harian</span><span style="background:linear-gradient(180deg,#ff6b6b,#e53e3e);color:#fff;font-size:8.5px;font-weight:800;padding:2px 7px;border-radius:100px;letter-spacing:0.6px;text-transform:uppercase;box-shadow:0 2px 0 #9b1c1c,inset 0 1px 0 rgba(255,255,255,0.25);">PDF</span>
            </button>`;
        totalOmsetEl.insertAdjacentHTML('afterend', btnLaporan);
        }
    }
    splitPenjualanView();
    if (typeof updateHeroWidget === 'function') updateHeroWidget();
}

let _idxFakturAktif = null;
let isProcessingBayar = false; 

function hitungSimulasiReturModal() {
    if (_idxFakturAktif === null) return;
    let j = penjualan[_idxFakturAktif];
    if (!j) return;

    const hiddenNominal = document.getElementById('input-nominal-retur');
    const previewEl = document.getElementById('preview-nominal-retur');
    const inputNominalBayar = document.getElementById('input-nominal-bayar');
    const boxKonfirmasi = document.getElementById('box-konfirmasi-bs-lebih');
    const warnTagihan = document.getElementById('warn-bs-lebih-tagihan');

    let totalNilaiRetur = 0;
    let adaBsMelebihiNota = false;

    (j.items || []).forEach((item, i) => {
        if (!item.prodNama) return;
        const qtyEl = document.getElementById(`input-retur-qty-${i}`);
        const unitEl = document.getElementById(`input-retur-unit-${i}`);
        const subEl = document.getElementById(`retur-sub-${i}`);
        const rowEl = document.getElementById(`retur-row-${i}`);
        const warnEl = document.getElementById(`retur-warn-${i}`);
        if (!qtyEl || !unitEl) return;

        let qtyRetur = parseFloat(qtyEl.value) || 0;
        let unitRetur = unitEl.value || item.unitJual || 'Pak';
        let subNominal = 0;
        let isOver = false;

        let pObj = produkBolu.find(x => x.nama === item.prodNama);
        let rPcs = (pObj && pObj.rPcs) ? pObj.rPcs : 12;

        if (qtyRetur > 0 && pObj) {
            let hargaSatuan = getHargaMatriks(pObj, item.tier, unitRetur);
            subNominal = Math.round(qtyRetur * hargaSatuan);

            let returPcs = qtyRetur * getPcsMultiplier(unitRetur, rPcs);
            let jualPcs = (parseFloat(item.qtyJual) || 0) * getPcsMultiplier(item.unitJual || 'Pak', rPcs);
            if (returPcs > jualPcs) {
                isOver = true;
                adaBsMelebihiNota = true;
            }
        }

        if (rowEl) {
            rowEl.style.borderColor = isOver ? '#f59e0b' : '#fecaca';
            rowEl.style.background = isOver ? '#fffbeb' : '#ffffff';
        }
        if (warnEl) warnEl.style.display = isOver ? 'block' : 'none';

        totalNilaiRetur += subNominal;
        if (subEl) {
            subEl.innerText = typeof rp === 'function' ? rp(subNominal) : ("Rp " + subNominal);
            subEl.style.color = subNominal > 0 ? '#dc2626' : '#94a3b8';
        }
    });

    if (boxKonfirmasi) boxKonfirmasi.style.display = adaBsMelebihiNota ? 'block' : 'none';
    if (hiddenNominal) hiddenNominal.value = totalNilaiRetur;
    if (previewEl) previewEl.innerText = typeof rp === 'function' ? rp(totalNilaiRetur) : ("Rp " + totalNilaiRetur);

    let simulasiTotalRetur = (parseFloat(j.totalReturUang) || 0) + totalNilaiRetur;
    let basisPajak = Math.max(0, j.subTotal - j.diskon - simulasiTotalRetur);
    let simulasiPpn = j.isPpn ? Math.round(basisPajak * 0.11) : 0;
    let simulasiTotalTagihan = Math.max(0, Math.round(basisPajak + simulasiPpn));
    let simulasiSisaBayar = Math.max(0, simulasiTotalTagihan - (parseFloat(j.dibayar) || 0));

    if (warnTagihan) {
        warnTagihan.style.display = (totalNilaiRetur > 0 && simulasiTotalRetur > (j.subTotal - j.diskon)) ? 'block' : 'none';
    }

    document.getElementById('bayar-info-sisa').innerText = typeof rp === 'function' ? rp(simulasiSisaBayar) : simulasiSisaBayar;
    if (inputNominalBayar) inputNominalBayar.value = simulasiSisaBayar > 0 ? simulasiSisaBayar : '';
}

function terimaPembayaranPenjualan(idx) {
    let j = penjualan[idx];
    if (!j) return;
    _idxFakturAktif = idx;
    
    document.getElementById('bayar-info-total').innerText = typeof rp === 'function' ? rp(j.total) : j.total;
    document.getElementById('bayar-info-retur').innerText = typeof rp === 'function' ? rp(j.totalReturUang || 0) : (j.totalReturUang || 0);
    document.getElementById('bayar-info-dibayar').innerText = typeof rp === 'function' ? rp(j.dibayar) : j.dibayar;
    document.getElementById('bayar-info-sisa').innerText = typeof rp === 'function' ? rp(j.sisaBayar) : j.sisaBayar;
    
    let tglEl = document.getElementById('input-tgl-bayar');
    if (tglEl) tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);

    // Reset kotak konfirmasi BS gabungan
    const chkGabungan = document.getElementById('chk-bs-gabungan');
    const inputCatatan = document.getElementById('input-catatan-bs');
    const boxKonfirmasi = document.getElementById('box-konfirmasi-bs-lebih');
    if (chkGabungan) chkGabungan.checked = false;
    if (inputCatatan) inputCatatan.value = '';
    if (boxKonfirmasi) boxKonfirmasi.style.display = 'none';

    const listContainer = document.getElementById('container-retur-varian-list');
    const inputNominal = document.getElementById('input-nominal-bayar');

    if (listContainer) {
        let validItems = (j.items || []).map((it, i) => ({ it, i })).filter(x => x.it.prodNama);

        if (validItems.length === 0) {
            listContainer.innerHTML = `<div style="font-size: 12px; color: #94a3b8; text-align: center; padding: 10px; font-weight: 700;">Tidak ada produk di nota ini.</div>`;
        } else {
            listContainer.innerHTML = validItems.map(({ it, i }) => {
                let defUnit = it.unitJual || 'Pak';
                return `
                    <div id="retur-row-${i}" style="background: #ffffff; border: 1.5px solid #fecaca; border-radius: 10px; padding: 10px; transition: 0.2s;">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px;">
                            <div style="font-size: 12.5px; font-weight: 800; color: var(--primary); line-height: 1.3;">
                                ${escapeHTML(it.prodNama)}
                                <span style="font-size: 10.5px; font-weight: 700; color: #64748b;">(${it.qtyJual} ${defUnit})</span>
                            </div>
                            <span id="retur-sub-${i}" style="font-size: 11.5px; font-weight: 800; color: #94a3b8; white-space: nowrap;">Rp 0</span>
                        </div>
                        <div style="display: flex; gap: 6px; align-items: center;">
                            <input type="number" id="input-retur-qty-${i}" inputmode="decimal" min="0" value="0" placeholder="0" oninput="hitungSimulasiReturModal()" onfocus="this.select()" style="flex: 1; min-width: 0; background: #fff; height: 38px; min-height: 38px; border-radius: 8px; border: 1.5px solid #fca5a5; padding: 0 10px; font-weight: 800; font-size: 14px; color: var(--danger); box-sizing: border-box; outline: none; box-shadow: none;">
                            <select id="input-retur-unit-${i}" class="no-custom-dropdown" onchange="hitungSimulasiReturModal()" style="width: 82px; flex-shrink: 0; background: #fff; height: 38px; min-height: 38px; border-radius: 8px; border: 1.5px solid #fca5a5; padding: 0 6px; font-weight: 800; font-size: 12.5px; color: var(--danger); outline: none; box-shadow: none;">
                                <option value="Pcs" ${defUnit === 'Pcs' ? 'selected' : ''}>Pcs</option>
                                <option value="Pak" ${defUnit === 'Pak' ? 'selected' : ''}>Pak</option>
                                <option value="Ksk" ${defUnit === 'Ksk' ? 'selected' : ''}>Ksk</option>
                                <option value="Lyg" ${defUnit === 'Lyg' ? 'selected' : ''}>Lyg</option>
                            </select>
                        </div>
                        <div id="retur-warn-${i}" style="display: none; margin-top: 6px; font-size: 10.5px; font-weight: 800; color: #b45309;">
                            <i class="fas fa-exclamation-circle"></i> Melebihi nota (Maks: ${it.qtyJual} ${defUnit})
                        </div>
                    </div>`;
            }).join('');
        }
    }

    hitungSimulasiReturModal();
    if (inputNominal) inputNominal.value = j.sisaBayar > 0 ? j.sisaBayar : '';

    const modal = document.getElementById('modal-terima-bayar');
    modal.style.display = 'flex';
    requestAnimationFrame(() => {
        modal.classList.add('show');
        setTimeout(() => { if (inputNominal) { inputNominal.focus(); inputNominal.select(); } }, 350);
    });
}

function eksekusiTerimaBayar() {
    if (isProcessingBayar || _idxFakturAktif === null) return; 
    isProcessingBayar = true; 
    let j = penjualan[_idxFakturAktif];
    
    let tglBayar = document.getElementById('input-tgl-bayar').value;
    let nominalRetur = parseFloat(document.getElementById('input-nominal-retur').value) || 0;
    let nominalBayar = parseFloat(document.getElementById('input-nominal-bayar').value) || 0;
    let pilihanMetode = document.getElementById('jual-metode-bayar') ? document.getElementById('jual-metode-bayar').value : "Kas";

    // Kumpulkan detail retur & cek apakah ada yang melebihi jumlah di nota
    let rincianReturArr = [];
    let adaBsMelebihiNota = false;

    (j.items || []).forEach((item, i) => {
        if (!item.prodNama) return;
        let qtyRetur = parseFloat(document.getElementById(`input-retur-qty-${i}`)?.value) || 0;
        let unitRetur = document.getElementById(`input-retur-unit-${i}`)?.value || item.unitJual || 'Pak';
        if (qtyRetur > 0) {
            rincianReturArr.push(`${qtyRetur} ${unitRetur} ${item.prodNama}`);
            let pObj = produkBolu.find(x => x.nama === item.prodNama);
            let rPcs = (pObj && pObj.rPcs) ? pObj.rPcs : 12;
            let returPcs = qtyRetur * getPcsMultiplier(unitRetur, rPcs);
            let jualPcs = (parseFloat(item.qtyJual) || 0) * getPcsMultiplier(item.unitJual || 'Pak', rPcs);
            if (returPcs > jualPcs) adaBsMelebihiNota = true;
        }
    });

    let catatanRetur = "";
    if (adaBsMelebihiNota) {
        let isChecked = document.getElementById('chk-bs-gabungan')?.checked;
        catatanRetur = (document.getElementById('input-catatan-bs')?.value || '').trim();
        if (!isChecked || !catatanRetur) {
            showToast("BS melebihi isi nota! Centang konfirmasi BS gabungan & isi catatannya.", "error");
            isProcessingBayar = false;
            return;
        }
    }

    let detailRetur = rincianReturArr.join(', ');
    
    if (!tglBayar) {
        showToast("Tanggal Realisasi wajib diisi!", "error");
        isProcessingBayar = false; return;
    }
    if (!j.riwayat_bayar) j.riwayat_bayar = [];

    if (nominalRetur > 0 || nominalBayar > 0) {
        if (nominalRetur > 0) j.totalReturUang = (parseFloat(j.totalReturUang) || 0) + nominalRetur;
        if (nominalBayar > 0) j.dibayar = (parseFloat(j.dibayar) || 0) + nominalBayar;

        j.riwayat_bayar.push({
            tgl: tglBayar,
            bayar: nominalBayar,
            retur: nominalRetur,
            detailRetur: detailRetur,
            catatanRetur: catatanRetur,
            metode: pilihanMetode,
            timestamp: Date.now()
        });

        let basisPajak = Math.max(0, j.subTotal - j.diskon - j.totalReturUang);
        j.ppn = j.isPpn ? Math.round(basisPajak * 0.11) : 0;
        j.total = Math.max(0, Math.round(basisPajak + j.ppn));
        j.sisaBayar = Math.max(0, j.total - j.dibayar);
    }
    
    saveData();
    renderPenjualan();
    tutupModal('modal-terima-bayar');
    showToast("Pembayaran/Retur terekam ke Riwayat!", "success");
    if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
    setTimeout(() => { isProcessingBayar = false; }, 1000); 
}

async function cetakStrukPenjualan(idx) {
    if (typeof isDownloadingPDF !== 'undefined' && isDownloadingPDF) return;
    let j = penjualan[idx];
    if (!j || !j.items || j.items.length === 0) {
        return typeof showToast === 'function' ? showToast("Faktur masih kosong!", "error") : alert("Faktur kosong!");
    }

    let varianHabis = [];
    j.items.forEach(item => {
        if (!item.prodNama) return;
        let pObj = produkBolu.find(x => x.nama === item.prodNama);
        if (pObj) {
            let stokSisa = parseFloat(pObj.stokPcs) || 0;
            let qty = parseFloat(item.qtyJual) || 0;
            if (qty <= 0 || (stokSisa < 0 && !j.authorizedMinus)) {
                varianHabis.push(pObj.nama);
            }
        }
    });

    if (varianHabis.length > 0) {
        return typeof showToast === 'function'
            ? showToast(`Cetak ditolak! Varian ${varianHabis.join(', ')} stoknya habis. Tambahkan stok atau hapus dari nota.`, "error")
            : alert(`Stok habis: ${varianHabis.join(', ')}`);
    }

    window.isDownloadingPDF = true;
    let ready = await initPdfModules();
    if (!ready) { window.isDownloadingPDF = false; return; }

    showLoading('Menyiapkan Struk Kasir...');
    setTimeout(() => {
        try {
            const { jsPDF } = window.jspdf;
            let baseHeight = 115; let itemHeight = j.items.length * 15; 
            let totalHeight = Math.max(120, baseHeight + itemHeight);

            const doc = new jsPDF('p', 'mm', [58, totalHeight]);
            doc.setFontSize(12); doc.setFont("helvetica", "bold");
            doc.text("BOLU SAKINAH", 29, 10, {align: 'center'});
            doc.setFontSize(8.5); doc.setFont("helvetica", "normal");
            doc.text("Pusat Bolu & Kue Basah", 29, 14, {align: 'center'});
            doc.setLineWidth(0.3); doc.setLineDashPattern([1, 1], 0);
            doc.line(3, 18, 55, 18);

            doc.setFontSize(8.5);
            doc.text(`Tgl : ${j.tgl}`, 3, 23);
            doc.text(`Plg : ${j.n || 'Umum / Walk-in'}`, 3, 27);
            doc.text(`Ksr : ${sesiAktif ? sesiAktif.username : 'Kasir'}`, 3, 31);
            doc.text(`No  : ${j.id}`, 3, 35);
            doc.line(3, 38, 55, 38);
            
            let currentY = 43; let globalJual = 0;
            doc.setFont("helvetica", "bold"); doc.text("Penjualan", 3, currentY); currentY += 5;

            j.items.forEach(item => {
                let hrgSatuanJual = item.harga || 0; 
                let totJual = hrgSatuanJual * (parseFloat(item.qtyJual) || 0);
                globalJual += totJual;
                if (totJual > 0) { 
                    doc.setFont("helvetica", "bold");
                    let namaBolu = item.prodNama || "Bolu";
                    if(namaBolu.length > 20) namaBolu = namaBolu.substring(0,20)+'...';
                    doc.text(namaBolu, 3, currentY); currentY += 4.5;
                    doc.setFont("helvetica", "normal");
                    doc.text(`${item.qtyJual} ${item.unitJual} x ${typeof rp === 'function' ? rp(hrgSatuanJual) : hrgSatuanJual}`, 3, currentY);
                    doc.text(`${typeof rp === 'function' ? rp(totJual) : totJual}`, 55, currentY, {align: 'right'}); currentY += 5;
                }
            });
            
            doc.setLineWidth(0.2); doc.setLineDashPattern([1, 1], 0);
            doc.line(3, currentY, 55, currentY); currentY += 5;

            doc.setFont("helvetica", "normal");
            doc.text("Sub total", 3, currentY); doc.text(rp(globalJual), 55, currentY, {align: 'right'}); currentY += 5;
            
            if((j.totalReturUang || 0) > 0) {
                doc.text("Retur Barang", 3, currentY); doc.text(`-${rp(j.totalReturUang)}`, 55, currentY, {align: 'right'}); currentY += 5;
            }
            if(j.diskon > 0) { doc.text("Diskon", 3, currentY); doc.text("-" + rp(j.diskon), 55, currentY, {align: 'right'}); currentY += 5; }
            if(j.ppn > 0) { doc.text("PPN 11%", 3, currentY); doc.text(rp(j.ppn), 55, currentY, {align: 'right'}); currentY += 5; }
            
            doc.setLineWidth(0.3); doc.setLineDashPattern([], 0);
            doc.line(3, currentY-2, 55, currentY-2);

            doc.setFont("helvetica", "bold"); doc.setFontSize(10.5);
            doc.text("Total bayar", 3, currentY + 3); doc.text(rp(j.total), 55, currentY + 3, {align: 'right'}); currentY += 9;
            doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
            doc.text("Tunai", 3, currentY); doc.text(rp(j.dibayar), 55, currentY, {align: 'right'}); currentY += 5;
            
            let kembali = j.dibayar - j.total;
            if (kembali >= 0) { doc.text("Kembali", 3, currentY); doc.text(rp(kembali), 55, currentY, {align: 'right'}); } 
            else { doc.setFont("helvetica", "bold"); doc.text("Sisa / Piutang", 3, currentY); doc.text(rp(Math.abs(kembali)), 55, currentY, {align: 'right'}); }
            currentY += 8;

            doc.setFont("helvetica", "italic"); doc.setFontSize(8);
            doc.text("Terima kasih telah berbelanja", 29, currentY, {align: 'center'});
            doc.text("di Bolu Sakinah!", 29, currentY + 4, {align: 'center'});
            
            doc.save(`Struk_${j.tgl}_${j.n || 'Umum'}.pdf`);
            if(typeof showToast === 'function') showToast('Struk Kasir Berhasil Dicetak!', 'success');
        } catch(e) { if(typeof showToast === 'function') showToast("Gagal mencetak struk.", "error"); } 
        finally { if(typeof hideLoading === 'function') hideLoading(); setTimeout(() => { window.isDownloadingPDF = false; }, 1000); }
    }, 800);
}

window.isPenjualanDataHabis = false; 
window.isFetching = false; 
window.addEventListener('scroll', () => {
    if (window.isFetching || window.isPenjualanDataHabis) return;
    let pagePenjualan = document.getElementById('page-penjualan');
    if (pagePenjualan && pagePenjualan.classList.contains('active')) {
        if (Math.ceil(window.innerHeight + window.scrollY) >= document.body.offsetHeight - 250) loadMorePenjualan();
    }
});

async function loadMorePenjualan() {
    if (window.isFetching || window.isPenjualanDataHabis) return; 
    window.isFetching = true;
    let loaderDiv = document.getElementById('scroll-loader-penjualan');
    if (!loaderDiv) {
        const tbody = document.getElementById('tabel-penjualan-body');
        if(!tbody) { window.isFetching = false; return; }
        const tableContainer = tbody.closest('.table-responsive') || tbody.parentElement;
        loaderDiv = document.createElement('div');
        loaderDiv.id = 'scroll-loader-penjualan'; loaderDiv.style.textAlign = 'center'; loaderDiv.style.padding = '15px'; loaderDiv.style.color = 'var(--text-muted)'; loaderDiv.style.fontSize = '13px';
        tableContainer.parentNode.insertBefore(loaderDiv, tableContainer.nextSibling);
    }
    loaderDiv.innerHTML = '<i class="fas fa-circle-notch fa-spin" style="color: var(--secondary); margin-right: 8px;"></i> Menarik riwayat lama...';
    loaderDiv.style.display = 'block';

    if (typeof loadDataPaginated !== 'function') { window.isPenjualanDataHabis = true; window.isFetching = false; loaderDiv.style.display = 'none'; return; }

    try {
        let nextData = await loadDataPaginated('penjualan', false);
        if (nextData && nextData.length > 0) {
            let uniqueData = nextData.filter(nd => !penjualan.some(p => p.id === nd.id));
            if (uniqueData.length > 0) { penjualan = [...penjualan, ...uniqueData]; debouncedRenderPenjualan(); } 
            else { window.isPenjualanDataHabis = true; }
            loaderDiv.style.display = 'none'; 
        } else { window.isPenjualanDataHabis = true; loaderDiv.style.display = 'none'; }
    } catch (e) { loaderDiv.style.display = 'none'; }
    setTimeout(() => { window.isFetching = false; }, 500);
}

function splitPenjualanView() {
    const aktifWrapper = document.getElementById('penjualan-aktif-wrapper');
    const historyBody = document.getElementById('tabel-penjualan-body');
    const historyCard = document.getElementById('card-history-penjualan');
    if (!aktifWrapper || !historyBody) return;
    aktifWrapper.innerHTML = '';
    if (historyBody.children.length === 0) { historyCard.style.display = 'none'; return; }
    const firstForm = historyBody.firstElementChild;
    if (firstForm) aktifWrapper.appendChild(firstForm);
    if (historyBody.children.length > 0) historyCard.style.display = 'block';
    else historyCard.style.display = 'none';
}

function toggleHistoryPenjualan() {
    const area = document.getElementById('area-history-penjualan');
    const icon = document.getElementById('icon-toggle-history-penjualan');
    if (area.style.display === 'none') { area.style.display = 'block'; icon.style.transform = 'rotate(180deg)'; } 
    else { area.style.display = 'none'; icon.style.transform = 'rotate(0deg)'; }
}

window.filterStatusPenjualan = 'Semua';
function setFilterStatusPenjualan(status, btnEl) {
    window.filterStatusPenjualan = status;
    let btns = document.querySelectorAll('#tab-status-penjualan .fin-tab-btn');
    if (btns.length > 0) { btns.forEach(b => b.classList.remove('active')); btnEl.classList.add('active'); }
    debouncedRenderPenjualan();
}

let filterPencarianTimer;
function filterPencarianPelanggan(inputEl) {
    clearTimeout(filterPencarianTimer);
    filterPencarianTimer = setTimeout(() => {
        let val = (inputEl.value || "").toLowerCase();
        let listEl = document.getElementById('list-filter-pelanggan');
        if (!listEl) return;
        let targetCabang = "";
        let userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        if (userRole === 'owner') {
            let selectOwner = document.getElementById('filter-cabang-penjualan-owner');
            if (selectOwner && selectOwner.value !== 'semua') targetCabang = selectOwner.value;
        } else { targetCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya"; }

        listEl.innerHTML = '';
        let matches = pelanggan.filter(c => {
            let cbg = c.cabang || "Pusat Tasikmalaya";
            let matchCabang = targetCabang === "" ? true : (cbg === targetCabang);
            let matchNama = val === '' ? true : (c.nama || "").toLowerCase().includes(val);
            return matchCabang && matchNama;
        });

        matches.sort((a, b) => (a.nama || "").localeCompare(b.nama || ""));
        if (matches.length > 0 && val !== '') {
            matches.forEach(c => {
                let li = document.createElement('li');
                let catBadge = c.kategori ? `[${c.kategori}]` : `[Konsumen]`;
                li.innerHTML = `<strong><i class="fas fa-user-circle" style="color:var(--secondary); margin-right:5px;"></i> ${escapeHTML(c.nama)} <span style="font-size:11px; color:var(--text-muted); font-weight:600; margin-left:4px;">${catBadge}</span></strong> <small><i class="fas fa-store" style="margin-right:5px; color:#16a34a;"></i> ${escapeHTML(c.cabang || 'Pusat Tasikmalaya')}</small>`;
                li.onmousedown = function(e) { e.preventDefault(); inputEl.value = c.nama; listEl.style.display = 'none'; debouncedRenderPenjualan(); };
                listEl.appendChild(li);
            });
            listEl.style.display = 'block';
        } else { listEl.style.display = 'none'; }
    }, 300); 
}

let isDownloadingLaporanPenjualan = false;
async function cetakLaporanPenjualanHarian() {
    if (isDownloadingLaporanPenjualan) return;
    let targetDateEl = document.getElementById('filter-date-penjualan');
    let targetDate = (targetDateEl && targetDateEl.value) ? targetDateEl.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10));
    let userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
    let userCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : 'Pusat Tasikmalaya';
    let filterCabang = "";
    let selectOwner = document.getElementById('filter-cabang-penjualan-owner');
    
    if (userRole === 'owner' && selectOwner && selectOwner.value !== 'semua') filterCabang = selectOwner.value;
    else if (userRole !== 'owner') filterCabang = userCabang;
    
    let dataHariIni = penjualan.filter(j => {
        let matchDate = j.tgl === targetDate;
        let matchCabang = filterCabang === "" ? true : (j.cabang === filterCabang);
        return matchDate && matchCabang;
    });

    if (dataHariIni.length === 0) {
        if(typeof showToast === 'function') showToast("Tidak ada transaksi penjualan pada tanggal tersebut.", "error"); return;
    }

    isDownloadingLaporanPenjualan = true;
    if(typeof showLoading === 'function') showLoading('Menyiapkan Dokumen PDF (A4)...');
    
    setTimeout(async () => {
        if (typeof initPdfModules === 'function') {
            let ready = await initPdfModules();
            if (!ready) { if(typeof hideLoading === 'function') hideLoading(); isDownloadingLaporanPenjualan = false; return; }
        }
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const addHeaderFooter = (docParam, pageNum) => {
                docParam.setFont("helvetica", "bold"); docParam.setFontSize(70); docParam.setTextColor(244, 246, 249); 
                docParam.text("BOLU SAKINAH", 105, 150, { align: "center", angle: 45 });
                docParam.setFont("helvetica", "italic"); docParam.setFontSize(8.5); docParam.setTextColor(148, 163, 184);
                docParam.setLineWidth(0.2); docParam.line(15, 282, 195, 282); 
                let timeStr = new Date().toLocaleTimeString('id-ID');
                docParam.text(`Dicetak otomatis oleh Sistem Kasir / Bolu Sakinah pada: ${targetDate} ${timeStr}`, 15, 287);
                docParam.text(`Halaman ${pageNum}`, 195, 287, { align: "right" });
            };
            
            addHeaderFooter(doc, 1);
            doc.setTextColor(15, 23, 42); doc.setFont("helvetica", "bold"); doc.setFontSize(16);
            doc.text("LAPORAN PENJUALAN HARIAN", 105, 22, { align: "center" });
            doc.setFontSize(10); doc.setFont("helvetica", "normal");
            doc.text(`Tanggal Transaksi : ${targetDate}`, 105, 28, { align: "center" });
            doc.text(`Cabang / Outlet   : ${filterCabang || 'Semua Cabang'}`, 105, 33, { align: "center" });

            let tableData = []; 
            let grandTotal = 0; 
            let totalPiutang = 0;
            let totalRetur = 0;
            let totalMasukTunai = 0;
            let totalMasukTransfer = 0;

            dataHariIni.sort((a,b) => (a.timestamp || 0) - (b.timestamp || 0)).forEach((j, index) => {
                let nom = parseFloat(j.total) || 0;
                let dibayar = parseFloat(j.dibayar) || 0;
                let sisa = parseFloat(j.sisaBayar) || 0;
                let retur = parseFloat(j.totalReturUang) || 0;
                
                grandTotal += nom;
                totalRetur += retur;
                if(sisa > 0) totalPiutang += sisa;
                if (j.riwayat_bayar && j.riwayat_bayar.length > 0) {
                    j.riwayat_bayar.forEach(r => {
                        if (r.tgl === targetDate) {
                            if (r.metode === 'Tunai' || r.metode === 'Kas') totalMasukTunai += (parseFloat(r.bayar) || 0);
                            else totalMasukTransfer += (parseFloat(r.bayar) || 0);
                        }
                    });
                } else {
                    if (j.metode_bayar === 'Tunai' || j.metode_bayar === 'Kas') totalMasukTunai += dibayar;
                    else totalMasukTransfer += dibayar;
                }

                let statusText = (sisa <= 0 && nom > 0) ? "LUNAS" : (dibayar > 0 ? "CICIL" : "PIUTANG");
                let pelangganNama = (j.n && j.n.trim() !== "") ? j.n : "Walk-in";
                let infoMetode = j.metode_bayar;
                if (retur > 0) infoMetode += " (Ada Retur)";

                tableData.push([ index + 1, j.id, pelangganNama, typeof rp === 'function' ? rp(nom) : nom, statusText, infoMetode ]);
            });

            doc.autoTable({
                startY: 42, head: [['No', 'ID Transaksi', 'Nama Pelanggan', 'Tagihan Akhir', 'Status', 'Keterangan']],
                body: tableData, theme: 'grid',
                headStyles: { fillColor: [14, 165, 233], textColor: [255, 255, 255], fontStyle: 'bold' },
                styles: { fontSize: 9, cellPadding: 4, textColor: [51, 65, 85] },
                columnStyles: { 0: { halign: 'center', cellWidth: 10 }, 3: { halign: 'right' }, 4: { halign: 'center' }, 5: { halign: 'center' } },
                didDrawPage: function (data) { if (data.pageNumber > 1) addHeaderFooter(doc, data.pageNumber); }
            });
            
            let finalY = doc.lastAutoTable.finalY + 15;
            if (finalY > 230) { doc.addPage(); addHeaderFooter(doc, doc.internal.getNumberOfPages()); finalY = 25; }
            doc.setFillColor(248, 250, 252); doc.rect(15, finalY, 180, 36, 'F');
            doc.setDrawColor(203, 213, 225); doc.setLineWidth(0.5); doc.rect(15, finalY, 180, 36, 'S');

            doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(15, 23, 42);
            doc.text("RINGKASAN PENDAPATAN HARIAN", 20, finalY + 8);
            
            doc.setFont("helvetica", "normal"); doc.setFontSize(10);
            doc.text("Total Omset Bersih (Tagihan) :", 20, finalY + 16);
            doc.text("Total Piutang (Belum Dibayar):", 20, finalY + 23);
            doc.text("Total Potongan Retur Uang    :", 20, finalY + 30);
            
            doc.text("Uang Masuk ke Laci (Tunai) :", 110, finalY + 16);
            doc.text("Uang Masuk Transfer / QRIS :", 110, finalY + 23);
            doc.setFont("helvetica", "bold"); 
            doc.setTextColor(16, 185, 129); doc.text(typeof rp === 'function' ? rp(grandTotal) : "Rp " + grandTotal, 78, finalY + 16);
            doc.setTextColor(239, 68, 68); doc.text(typeof rp === 'function' ? rp(totalPiutang) : "Rp " + totalPiutang, 78, finalY + 23);
            doc.setTextColor(245, 158, 11); doc.text(typeof rp === 'function' ? rp(totalRetur) : "Rp " + totalRetur, 78, finalY + 30);
            doc.setTextColor(15, 23, 42); 
            doc.text(typeof rp === 'function' ? rp(totalMasukTunai) : "Rp " + totalMasukTunai, 163, finalY + 16);
            doc.text(typeof rp === 'function' ? rp(totalMasukTransfer) : "Rp " + totalMasukTransfer, 163, finalY + 23);

            doc.save(`Laporan_Penjualan_${targetDate}_${filterCabang || 'Semua'}.pdf`);
            if(typeof showToast === 'function') showToast("Laporan PDF berhasil diunduh!", "success");
        } catch (error) { if(typeof showToast === 'function') showToast("Gagal mencetak dokumen PDF", "error"); } 
        finally { if(typeof hideLoading === 'function') hideLoading(); setTimeout(() => { isDownloadingLaporanPenjualan = false; }, 1000); }
    }, 800);
}
function toggleCustomDropdown(el, event) {
    if (event) event.stopPropagation();
    const wrapper = el.closest('.bs-dropdown');
    const isAlreadyOpen = wrapper.classList.contains('open');
    document.querySelectorAll('.bs-dropdown.open').forEach(d => d.classList.remove('open'));
    if (!isAlreadyOpen) wrapper.classList.add('open');
}

function pilihCustomPenjualan(realIdx, itemIdx, field, val) {
    if (!penjualan[realIdx] || !penjualan[realIdx].items[itemIdx]) return;
    penjualan[realIdx].items[itemIdx][field] = val;
    document.querySelectorAll('.bs-dropdown.open').forEach(d => d.classList.remove('open'));
    recalcPenjualan(realIdx);
    debouncedRenderPenjualan();
}

document.addEventListener('click', () => {
    document.querySelectorAll('.bs-dropdown.open').forEach(d => d.classList.remove('open'));
});