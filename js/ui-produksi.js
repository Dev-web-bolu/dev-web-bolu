function initTabelHPP() {
    const gridStokBahan = document.getElementById('grid-stok-bahan');
    const gridStokBolu = document.getElementById('grid-stok-bolu');
    const tbodyBeli = document.getElementById('tabel-beli-bahan-body');
    
    let targetCabang = "";
    let htmlStokBahan = ''; 
    let htmlStokBolu = '';
    let htmlBeli = '';
    
    if (typeof bahanBaku !== 'undefined') {
        bahanBaku.forEach((b, i) => {
            let unit = typeof unt === 'function' ? unt(b) : (b.unit || "Gram");
            let stok = 0; 
            
            stok = parseFloat(b.stok) || 0;

            let harga = Math.ceil((b.harga || 0) / 50) * 50;
            let stokTampil = Number.isInteger(stok) ? stok : parseFloat(stok).toFixed(2);
            let textWarna = stok <= 0 ? '#ef4444' : '#22c55e';
            
            htmlStokBahan += `
                <div style="background: #ffffff; border: 2px solid #e2e8f0; border-radius: 16px; padding: 20px; box-shadow: 4px 4px 0px rgba(226, 232, 240, 0.6); display: flex; flex-direction: column; gap: 15px;">
                    <div style="text-align: right; font-weight: 900; color: var(--primary); font-size: 16px;">${escapeHTML(b.nama)}</div>
                    <div style="border-top: 1px dashed #cbd5e1;"></div>
                    <div style="display: flex; justify-content: center; align-items: baseline; gap: 6px;">
                        <span style="font-weight: 900; font-size: 26px; color: ${textWarna};">${stokTampil}</span>
                        <span style="font-size: 13px; font-weight: 800; color: var(--text-muted); text-transform: lowercase;">${unit}</span>
                    </div>
                </div>`;
                
            if (tbodyBeli) {
                htmlBeli += `<tr style="background: #fff; border-bottom: 1px solid #e2e8f0;">
                    <td colspan="2" style="border: none; padding: 0;">
                        <div style="padding: 20px 15px;">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; gap: 10px;">
                                <div style="font-weight: 900; color: var(--primary); font-size: 15px;">${escapeHTML(b.nama)}</div>
                                <div style="display: flex; align-items: center; background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; width: 135px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                                    <span style="font-size: 12px; font-weight: 800; color: var(--primary); padding: 0 12px; background: #f8fafc; height: 42px; display: flex; align-items: center; border-right: 1px solid #e2e8f0;">Rp</span>
                                    <input type="number" id="beli-harga-${i}" value="${harga}" oninput="hitungTotalBeliBahan()" style="height: 42px; font-size: 15px; font-weight: 800; width: 100%; border: none; background: transparent; padding: 0 12px; outline: none; color: var(--primary); text-align: right;" onfocus="this.select()">
                                </div>
                            </div>
                            <div style="border-top: 1px dashed #cbd5e1; margin-bottom: 15px;"></div>
                            <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                                <div style="font-size: 14px; font-weight: 900; color: var(--text-muted); white-space: nowrap;" id="subtotal-beli-${i}">Rp 0</div>
                                <div style="display: flex; align-items: center; box-shadow: 0 2px 4px rgba(0,0,0,0.02); border-radius: 8px;">
                                    <input type="number" id="beli-bahan-${i}" class="text-right" value="" placeholder="0" min="0" step="0.01" oninput="hitungTotalBeliBahan()" style="width: 75px; height: 44px; padding: 0 12px; border-radius: 8px 0 0 8px; border: 1px solid #cbd5e1; background: #fff; font-weight: 900; font-size: 18px; outline: none; color: var(--primary);" onfocus="this.select()">
                                    <span style="font-size: 12px; font-weight: 800; color: var(--text-muted); background: #e2e8f0; padding: 0 12px; height: 44px; display: flex; align-items: center; border: 1px solid #cbd5e1; border-left: none; border-radius: 0 8px 8px 0; text-transform: lowercase;">${unit}</span>
                                </div>
                            </div>
                        </div>
                    </td>
                </tr>`;
            }
        });
    }
    
    if (typeof produkBolu !== 'undefined') {
        produkBolu.forEach(p => {
            let rPcs = p.rPcs || 12;
            let stokPcs = 0; 
            stokPcs = parseFloat(p.stokPcs) || 0;
            
            let stokLyg = Math.floor(stokPcs / rPcs);
            let sisaPcs = stokPcs % rPcs;
            let textWarna = stokPcs <= 0 ? '#ef4444' : 'var(--primary)';

            let layoutNilai = `<div style="display: flex; justify-content: space-around; align-items: baseline; width: 100%;">`;
            layoutNilai += `<div><span style="font-weight: 900; font-size: 24px; color: ${textWarna};">${stokLyg}</span> <span style="font-size: 12px; font-weight: 800; color: var(--text-muted);">Lyg</span></div>`;
            
            if (sisaPcs > 0) {
                layoutNilai += `<div style="color: var(--text-muted); font-weight: 900; font-size: 20px;">,</div>`;
                layoutNilai += `<div><span style="font-weight: 900; font-size: 24px; color: ${textWarna};">${sisaPcs}</span> <span style="font-size: 12px; font-weight: 800; color: var(--text-muted);">Pcs</span></div>`;
            }
            layoutNilai += `</div>`;
            
            htmlStokBolu += `
                <div style="background: #ffffff; border: 2px solid #e2e8f0; border-radius: 16px; padding: 20px; box-shadow: 4px 4px 0px rgba(226, 232, 240, 0.6); display: flex; flex-direction: column; gap: 15px;">
                    <div style="text-align: right; font-weight: 900; color: var(--primary); font-size: 16px;">${escapeHTML(p.nama)}</div>
                    <div style="border-top: 1px dashed #cbd5e1;"></div>
                    ${layoutNilai}
                </div>`;
        });
    }

    if (gridStokBahan) gridStokBahan.innerHTML = htmlStokBahan; 
    if (gridStokBolu) gridStokBolu.innerHTML = htmlStokBolu;
    if (tbodyBeli) tbodyBeli.innerHTML = htmlBeli;

    let tglEl = document.getElementById('restock-tanggal');
    let petEl = document.getElementById('restock-petugas');
    if(tglEl && !tglEl.value && typeof getTanggalLokal === 'function') tglEl.value = getTanggalLokal().slice(0,10);
    if(petEl && typeof sesiAktif !== 'undefined' && sesiAktif) petEl.value = sesiAktif.username;
    
    if (typeof hitungTotalBeliBahan === 'function') hitungTotalBeliBahan(); 
    if (typeof renderLaporanPenggunaan === 'function') renderLaporanPenggunaan();
    renderHalamanStokBaru();
}
    function renderHalamanStokBaru() {
    const wrapBolu = document.getElementById('list-stok-bolu-baru');
    const wrapBahan = document.getElementById('list-stok-bahan-baru');
    if (!wrapBolu || !wrapBahan) return;

    const keyword = (document.getElementById('filter-cari-stok')?.value || '').trim().toLowerCase();

    // 1. Render Stok Etalase Bolu
    let htmlBolu = '';
    let boluHabisCount = 0;
    produkBolu.forEach(p => {
        let stokPcs = parseFloat(p.stokPcs) || 0;
        if (stokPcs <= 0) boluHabisCount++;
        if (keyword && !p.nama.toLowerCase().includes(keyword)) return;

        let rPcs = parseFloat(p.rPcs) || 12;
        let stokLyg = Math.floor(stokPcs / rPcs);
        let sisaPcs = Math.round(stokPcs % rPcs);

        let statusCls = 'aman', statusTxt = 'Aman';
        if (stokPcs <= 0) { statusCls = 'habis'; statusTxt = 'Habis'; }
        else if (stokLyg < 2) { statusCls = 'menipis'; statusTxt = 'Menipis'; }

        let teksAngka = `${stokLyg} <span class="stok-unit-muted">Lyg</span>`;
        if (sisaPcs > 0) {
            teksAngka += `<span class="stok-dot-sep">&bull;</span> ${sisaPcs} <span class="stok-unit-muted">Pcs</span>`;
        }

        htmlBolu += `
            <div class="stok-row">
                <div class="stok-row-left">
                    <div class="stok-item-name">${typeof escapeHTML === 'function' ? escapeHTML(p.nama) : p.nama}</div>
                    <span class="stok-badge ${statusCls}">&bull; ${statusTxt}</span>
                </div>
                <div class="stok-row-right ${statusCls}">${teksAngka}</div>
            </div>`;
    });

    wrapBolu.innerHTML = htmlBolu || `<div class="stok-empty-msg">Tidak ada varian bolu yang cocok.</div>`;

    // 2. Render Stok Gudang Bahan Baku
    let htmlBahan = '';
    let bahanHabisCount = 0;
    bahanBaku.forEach(b => {
        let stok = parseFloat(b.stok) || 0;
        if (stok <= 0) bahanHabisCount++;
        if (keyword && !b.nama.toLowerCase().includes(keyword)) return;

        let unitTxt = b.isKg ? 'kg' : (b.unit || 'pcs');
        let angkaFmt = b.isKg ? stok.toFixed(2) : Math.round(stok);

        let statusCls = 'aman', statusTxt = 'Aman';
        if (stok <= 0) { statusCls = 'habis'; statusTxt = 'Habis'; }
        else if ((b.isKg && stok < 1) || (!b.isKg && stok < 5)) { statusCls = 'menipis'; statusTxt = 'Menipis'; }

        htmlBahan += `
            <div class="stok-row">
                <div class="stok-row-left">
                    <div class="stok-item-name">${typeof escapeHTML === 'function' ? escapeHTML(b.nama) : b.nama}</div>
                    <span class="stok-badge ${statusCls}">&bull; ${statusTxt}</span>
                </div>
                <div class="stok-row-right ${statusCls}">${angkaFmt} <span class="stok-unit-muted">${unitTxt}</span></div>
            </div>`;
    });

    wrapBahan.innerHTML = htmlBahan || `<div class="stok-empty-msg">Tidak ada bahan baku yang cocok.</div>`;
    const sumBolu = document.getElementById('stok-sum-bolu');
    const sumBahan = document.getElementById('stok-sum-bahan');
    const alertBolu = document.getElementById('stok-alert-bolu');
    const alertBahan = document.getElementById('stok-alert-bahan');

    if (sumBolu) sumBolu.textContent = produkBolu.length;
    if (sumBahan) sumBahan.textContent = bahanBaku.length;
    if (alertBolu) {
        alertBolu.style.display = boluHabisCount > 0 ? 'inline-block' : 'none';
        alertBolu.textContent = `${boluHabisCount} Habis`;
    }
    if (alertBahan) {
        alertBahan.style.display = bahanHabisCount > 0 ? 'inline-block' : 'none';
        alertBahan.textContent = `${bahanHabisCount} Habis`;
    }
}

function filterTampilanStok() {
    renderHalamanStokBaru();
}
    function hitungTotalBeliBahan() {
        let totalKotor = 0;
        if (typeof bahanBaku !== 'undefined') {
            bahanBaku.forEach((b, i) => {
                let inputEl = document.getElementById(`beli-bahan-${i}`);
                let hargaEl = document.getElementById(`beli-harga-${i}`);
                let subEl = document.getElementById(`subtotal-beli-${i}`);

                if (inputEl && hargaEl) {
                    let qty = parseFloat(inputEl.value) || 0;
                    let harga = parseFloat(hargaEl.value) || 0;
                    let sub = qty * harga;
                    totalKotor += sub;
                    
                    if (subEl) {
                        subEl.innerText = rp(sub); 
                        if (qty > 0) {
                            subEl.style.color = '#10b981'; 
                            subEl.style.fontWeight = '900';
                        } else {
                            subEl.style.color = 'var(--text-muted)';
                            subEl.style.fontWeight = '800';
                        }
                    }
                }
            });
        }

        let retur = parseFloat(document.getElementById('restock-retur') ? document.getElementById('restock-retur').value : 0) || 0;
        let diskon = parseFloat(document.getElementById('restock-diskon') ? document.getElementById('restock-diskon').value : 0) || 0;
        
        let totalPotongan = retur + diskon;
        let bersih = totalKotor - totalPotongan;
        if (bersih < 0) bersih = 0; 

        if(document.getElementById('restock-kotor')) document.getElementById('restock-kotor').innerText = rp(totalKotor);
        if(document.getElementById('restock-total-potongan')) document.getElementById('restock-total-potongan').innerText = rp(totalPotongan);
        if(document.getElementById('restock-bersih')) document.getElementById('restock-bersih').innerText = rp(bersih);
    }
    async function simpanPembelianBahan() {
    if (isProcessingApp) return;
    isProcessingApp = true;
    
    let tglEl = document.getElementById('restock-tanggal');
        let tgl = tglEl ? tglEl.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : "");
        let petugas = document.getElementById('restock-petugas').value || "Admin";
        let supplierGlobal = document.getElementById('restock-supplier') ? document.getElementById('restock-supplier').value.trim() : "-";

        let role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        let valOwner = document.getElementById('restock-cabang-owner') ? document.getElementById('restock-cabang-owner').value : "";
        let finalCabang = (role === 'owner') ? valOwner : ((typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya");
        
        if (role === 'owner' && finalCabang === 'semua') {
            isProcessingApp = false;
            return typeof showToast === 'function' ? showToast("Pilih lokasi cabang spesifik sebelum menyimpan!", "error") : alert("Pilih cabang spesifik!");
        }

        let adaPembelian = false; 
        let keranjangBeli = []; 
        let totalKotor = 0;

        bahanBaku.forEach((b, i) => {
            let inputEl = document.getElementById(`beli-bahan-${i}`);
            let hargaEl = document.getElementById(`beli-harga-${i}`);
            if (inputEl && hargaEl) {
                let qty = parseFloat(inputEl.value);
                if (qty > 0) {
                    let hargaBaru = parseFloat(hargaEl.value) || 0;
                    b.harga = hargaBaru;
                    b.stok = (parseFloat(b.stok) || 0) + qty;
                    adaPembelian = true;
                    let sub = qty * hargaBaru;
                    totalKotor += sub;
                    let unit = typeof unt === 'function' ? unt(b) : (b.unit || "Gram");
                    keranjangBeli.push({ nama: b.nama, qty: qty, unit: unit, harga: hargaBaru, subtotal: sub });
                    inputEl.value = ''; 
                }
            }
        });

        let returInput = document.getElementById('restock-retur');
        let diskonInput = document.getElementById('restock-diskon');
        let retur = parseFloat(returInput ? returInput.value : 0) || 0;
        let diskon = parseFloat(diskonInput ? diskonInput.value : 0) || 0;

        if (!adaPembelian && retur === 0 && diskon === 0) {
            isProcessingApp = false;
            return showToast("Isi minimal 1 bahan yang dibeli atau nominal retur.", "warning");
        }
        let totalPotongan = retur + diskon;
        let bersih = totalKotor - totalPotongan;
        if(bersih < 0) bersih = 0;

        if (adaPembelian || retur > 0 || diskon > 0) {
            let itemsMasuk = keranjangBeli.map(k => ({ prod: `${k.nama} (${k.unit})`, qty: k.qty }));
            if(itemsMasuk.length === 0) itemsMasuk.push({ prod: "Potongan / Retur Pembelian", qty: 0 });

            laporanPenggunaan.push({
                id: "lap_" + Date.now(), no: "IN-" + Date.now().toString().slice(-6), tgl: tgl, 
                cabang: finalCabang, 
                prod: "RESTOCK BAHAN", 
                qty: keranjangBeli.length > 0 ? keranjangBeli.length : 1, petugas: petugas, 
                supplier: supplierGlobal, 
                items: itemsMasuk
            });
            if (supplierGlobal && supplierGlobal !== "-" && typeof window.daftarSupplier !== 'undefined') {
                let exist = window.daftarSupplier.some(s => s.nama.toLowerCase() === supplierGlobal.toLowerCase() && (s.cabang || "Pusat Tasikmalaya") === finalCabang);
                if (!exist) {
                    window.daftarSupplier.push({ 
                        id: "supp_" + Date.now(), 
                        nama: supplierGlobal, 
                        alamat: "", 
                        cabang: finalCabang 
                    });
                }
            }
        }

        saveData(); initTabelHPP(); 
        if (typeof renderLaporanPenggunaan === 'function') renderLaporanPenggunaan();

        if(returInput) returInput.value = '0';
        if(diskonInput) diskonInput.value = '0';
        if(document.getElementById('restock-supplier')) document.getElementById('restock-supplier').value = '';
        hitungTotalBeliBahan();
        let ready = await initPdfModules();
        if (!ready) { isProcessingApp = false; return; }

        showLoading('Mencetak Struk Pembelian...');
        setTimeout(() => {
            const { jsPDF } = window.jspdf;
            let baseHeader = 50; 
            let itemHeight = keranjangBeli.length > 0 ? (keranjangBeli.length * 10) : 10;
            let footerHeight = 45; 
            let marginBawah = 25; 
            let totalHeight = baseHeader + itemHeight + footerHeight + marginBawah;

            const doc = new jsPDF('p', 'mm', [58, totalHeight]);
            
            doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.text("BUKTI PEMBELIAN", 29, 10, {align: 'center'});
            doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.text("Bolu Sakinah", 29, 14, {align: 'center'});
            doc.setLineWidth(0.3); doc.setLineDashPattern([1, 1], 0); doc.line(3, 18, 55, 18);

            doc.setFontSize(8.5); 
            doc.text(`Tgl : ${tgl}`, 3, 23); 
            doc.text(`Oleh: ${petugas}`, 3, 27);
            
            let cbText = finalCabang || 'Pusat';
            if(cbText.length > 20) cbText = cbText.substring(0,20)+'.';
            doc.text(`Toko: ${cbText}`, 3, 31);
            
            let currentY = 35;
            if (supplierGlobal && supplierGlobal !== "-") {
                doc.setFont("helvetica", "bold");
                doc.text(`Supl: ${supplierGlobal}`, 3, currentY);
                currentY += 4;
            }
            
            doc.line(3, currentY, 55, currentY); currentY += 5;
            
            if (keranjangBeli.length > 0) {
                keranjangBeli.forEach(item => {
                    doc.setFont("helvetica", "bold");
                    let nm = item.nama; if(nm.length > 20) nm = nm.substring(0,20)+'...';
                    doc.text(nm, 3, currentY); currentY += 4.5;

                    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
                    doc.text(`${item.qty} ${item.unit} x ${rp(item.harga)}`, 3, currentY);
                    doc.text(`${rp(item.subtotal)}`, 55, currentY, {align: 'right'});
                    currentY += 5;
                });
            } else {
                doc.setFont("helvetica", "italic"); doc.text("- Transaksi Retur/Diskon -", 29, currentY, {align: 'center'}); currentY += 5;
            }
            
            doc.setLineWidth(0.2); doc.setLineDashPattern([], 0); doc.line(3, currentY, 55, currentY); currentY += 5;

            doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
            doc.text("Pembelian Kotor", 3, currentY); doc.text(rp(totalKotor), 55, currentY, {align: 'right'}); currentY += 4.5;
            doc.text("Retur Beli", 3, currentY); doc.text("- " + rp(retur), 55, currentY, {align: 'right'}); currentY += 4.5; 
            doc.text("Potongan/Diskon", 3, currentY); doc.text("- " + rp(diskon), 55, currentY, {align: 'right'}); currentY += 5;
            doc.setLineDashPattern([1, 1], 0); doc.line(3, currentY, 55, currentY); currentY += 5;

            doc.setFont("helvetica", "bold"); doc.setFontSize(8);
            doc.text("PEMBELIAN BERSIH", 3, currentY); doc.text(rp(bersih), 55, currentY, {align: 'right'}); 
            
            currentY += 8;
            doc.setFont("helvetica", "italic"); doc.setFontSize(7.5);
            doc.text("Bolu Sakinah - Internal System", 29, currentY, {align: 'center'});

            doc.save(`Pembelian_${tgl}_${Date.now()}.pdf`);
            hideLoading(); showToast("Data Disimpan & Struk Dicetak!", "success");
        }, 800);
        setTimeout(() => { isProcessingApp = false; }, 1500);
    }

    function renderLaporanPenggunaan() {
        let tbody = document.getElementById('tabel-laporan-penggunaan');
        if(!tbody) return;
        
        let filterDateEl = document.getElementById('restock-tanggal');
        let filterDate = filterDateEl && filterDateEl.value ? filterDateEl.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : "");
        let role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        let valOwner = document.getElementById('restock-cabang-owner') ? document.getElementById('restock-cabang-owner').value : "";
        let filterCabang = (role === 'owner') ? valOwner : ((typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "");

        let dataHarian = laporanPenggunaan.filter(l => {
            let passDate = (l.tgl === filterDate && l.prod === "RESTOCK BAHAN");
            let passCabang = (filterCabang === 'semua' || filterCabang === "") ? true : ((l.cabang || "") === filterCabang);
            return passDate && passCabang;
        });
        
        if(dataHarian.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="empty-state"><i class="fas fa-folder-open"></i><br>Belum ada riwayat pembelian bahan di tanggal dan cabang ini.</td></tr>`;
            return;
        }
        
        let htmlContent = ''; 
        let rekapMasuk = {};
        let reversedLaporan = [...dataHarian].reverse();
        
        reversedLaporan.forEach((l) => {
            let realIdx = laporanPenggunaan.findIndex(orig => orig.id === l.id); 
            let qtyText = `<b>${l.qty}</b> Jenis`;
            let suppText = l.supplier && l.supplier !== '-' ? `<div style="margin-top: 6px; color: #16a34a; font-size: 12px; font-weight: 900;"><i class="fas fa-store"></i> DIBELI DARI TOKO: ${escapeHTML(l.supplier)}</div>` : '';

            let detailItemsHtml = '';
            if (l.items && l.items.length > 0) {
                detailItemsHtml = `<div style="margin-top: 10px; font-size: 12px; color: var(--text-muted); display: flex; flex-direction: column; width: 100%;">`;
                l.items.forEach(it => {
                    let displayQty = Number.isInteger(it.qty) ? it.qty : parseFloat(it.qty).toFixed(2);
                    detailItemsHtml += `
                    <div style="display: flex; justify-content: space-between; gap: 8px; border-bottom: 1px dashed #e2e8f0; padding-bottom: 6px; margin-bottom: 6px;">
                        <span style="text-align: left; font-weight: 600;">${it.prod}</span> 
                        <b style="white-space: nowrap; color: var(--primary);">${displayQty}</b>
                    </div>`;

                    let cleanName = it.prod.split(' (')[0]; 
                    if (!rekapMasuk[cleanName]) rekapMasuk[cleanName] = 0;
                    rekapMasuk[cleanName] += parseFloat(it.qty) || 0;
                });
                detailItemsHtml += `</div>`;
            }

            htmlContent += `<tr>
                <td data-label="No. Data" style="font-weight:800;"><i class="fas fa-arrow-down" style="color:#22c55e;"></i> ${escapeHTML(l.no)}</td>
                <td data-label="Tanggal">${escapeHTML(l.tgl)}</td>
                <td data-label="Keterangan & Rincian">
                    <div style="display: flex; flex-direction: column; width: 100%;">
                        <div style="color: var(--success); font-size: 13.5px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid var(--success); padding-bottom: 4px;">
                            <b>PEMBELIAN BAHAN</b>
                        </div>
                        ${suppText}
                        ${detailItemsHtml}
                    </div>
                </td>
                <td data-label="Jumlah" class="text-right">${qtyText}</td>
                <td data-label="Petugas">${escapeHTML(l.petugas)}</td>
                <td style="display: block; text-align: center; border-top: 1px dashed #cbd5e1; padding: 12px!important; position: static!important; width: 100%;">
                    <button type="button" onclick="hapusLaporanPenggunaan(${realIdx})" style="background: #fee2e2; border: 1px solid #fca5a5; color: #ef4444; padding: 8px 15px; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 800; width: auto;" title="Hapus Riwayat">
                        <i class="fas fa-trash-alt"></i> Hapus Struk
                    </button>
                </td>
            </tr>`;
        });

        let totalMasukHtml = Object.keys(rekapMasuk).length > 0 ? Object.keys(rekapMasuk).map(k => `
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; border-bottom: 1px dashed #e2e8f0; padding: 8px 0; font-size: 12px;">
                <span style="flex: 1; text-align: left; font-weight: 700;">${k}</span>
                <b style="white-space: nowrap; text-align: right; color: var(--primary); font-size: 14px;">${Number.isInteger(rekapMasuk[k]) ? rekapMasuk[k] : rekapMasuk[k].toFixed(2)}</b>
            </div>`).join('') : '';

        htmlContent += `
        <tr style="background: transparent; border: none;">
            <td colspan="6" style="padding: 25px 0 0 0;">
                <div style="background: #f8fafc; border-radius: 16px; border: 2px solid var(--primary); padding: 25px 20px; box-shadow: 4px 4px 0 var(--primary);">
                    <div style="text-align: center; margin-bottom: 20px;">
                        <h4 style="margin: 0 0 12px 0; color: var(--primary); font-size: 16px; text-transform: uppercase; letter-spacing: 1px; font-weight: 900;">
                            <i class="fas fa-shopping-basket" style="color: var(--secondary);"></i> Ringkasan Belanja (${filterCabang || 'Semua Cabang'})
                        </h4>
                    </div>
                    <div style="background: #fff; padding: 15px 20px; border-radius: 12px; border: 2px solid #22c55e; box-shadow: 2px 2px 0 #22c55e;">
                        <strong style="color: #22c55e; display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 12px; font-size: 13px; border-bottom: 2px solid #22c55e; padding-bottom: 10px; text-transform: uppercase;">
                            <span>Total Keseluruhan Dibeli</span>
                        </strong>
                        <div>${totalMasukHtml}</div>
                    </div>
                </div>
            </td>
        </tr>`;

        tbody.innerHTML = htmlContent; 
    }
    function hapusLaporanPenggunaan(idx) {
        confirmDelete("Hapus baris laporan penggunaan ini?", () => {
            laporanPenggunaan.splice(idx, 1);
            saveData(); renderLaporanPenggunaan();
        });
    }

    async function cetakLaporanPenggunaanHarian() {
        if (typeof isDownloadingPDF !== 'undefined' && isDownloadingPDF) return;
        window.isDownloadingPDF = true;
        let filterDateEl = document.getElementById('restock-tanggal');
        let tgl = filterDateEl && filterDateEl.value ? filterDateEl.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : "");
        
        let role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        let valOwner = document.getElementById('restock-cabang-owner') ? document.getElementById('restock-cabang-owner').value : "";
        let filterCabang = (role === 'owner') ? valOwner : ((typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "");

        let dataHarian = laporanPenggunaan.filter(l => {
            let passDate = (l.tgl === tgl);
            let passCabang = (filterCabang === 'semua' || filterCabang === "") ? true : ((l.cabang || "") === filterCabang);
            return passDate && passCabang;
        });

        if(dataHarian.length === 0) return showToast("Tidak ada pergerakan bahan tercatat di tanggal & cabang ini.", "error");

        let rekapMasuk = {}; let rekapKeluar = {};
        let pdfLines = [];
        const formatNum = (num) => Number.isInteger(num) ? num.toString() : parseFloat(num).toFixed(2);

        pdfLines.push({ t: "[ BAHAN MASUK / RESTOCK ]", align: 'center', bold: true });
        let adaMasuk = false;
        dataHarian.forEach(lap => {
            if (lap.prod === "RESTOCK BAHAN") {
                adaMasuk = true;
                pdfLines.push({ t: `ID: ${lap.no} (${lap.petugas})`, bold: true });
                if (lap.items) {
                    lap.items.forEach(it => {
                        pdfLines.push({ t: `- ${it.prod}`, val: `+ ${formatNum(it.qty)}` });
                        if (!rekapMasuk[it.prod]) rekapMasuk[it.prod] = 0;
                        rekapMasuk[it.prod] += parseFloat(it.qty) || 0;
                    });
                }
            }
        });
        if (!adaMasuk) pdfLines.push({ t: "- Tidak ada data masuk", italic: true });

        pdfLines.push({ t: "----------------------------------------", align: 'center' });
        
        pdfLines.push({ t: "[ BAHAN KELUAR / PRODUKSI ]", align: 'center', bold: true });
        let adaKeluar = false;
        dataHarian.forEach(lap => {
            if (lap.prod !== "RESTOCK BAHAN") {
                adaKeluar = true;
                pdfLines.push({ t: `${lap.no} - ${lap.prod} (${lap.qty} Lyg)`, bold: true });
                if (lap.items) {
                    lap.items.forEach(it => {
                        pdfLines.push({ t: `  * ${it.prod}`, val: `- ${formatNum(it.qty)}` });
                        if (!rekapKeluar[it.prod]) rekapKeluar[it.prod] = 0;
                        rekapKeluar[it.prod] += parseFloat(it.qty) || 0;
                    });
                }
            }
        });
        if (!adaKeluar) pdfLines.push({ t: "- Tidak ada data keluar", italic: true });

        pdfLines.push({ t: "=======================", align: 'center' });
        pdfLines.push({ t: "GRAND TOTAL HARIAN", align: 'center', bold: true });
        pdfLines.push({ t: "=======================", align: 'center' });

        pdfLines.push({ t: "TOTAL BAHAN MASUK:", bold: true });
        let arrMasuk = Object.keys(rekapMasuk);
        if (arrMasuk.length === 0) pdfLines.push({ t: "- Kosong", italic: true });
        arrMasuk.forEach(k => pdfLines.push({ t: `+ ${k}`, val: formatNum(rekapMasuk[k]) }));

        pdfLines.push({ t: "----------------------------------------", align: 'center' });
        
        pdfLines.push({ t: "TOTAL BAHAN KELUAR:", bold: true });
        let arrKeluar = Object.keys(rekapKeluar);
        if (arrKeluar.length === 0) pdfLines.push({ t: "- Kosong", italic: true });
        arrKeluar.forEach(k => pdfLines.push({ t: `- ${k}`, val: formatNum(rekapKeluar[k]) }));
        let ready = await initPdfModules();
        if (!ready) return;

        showLoading('Menyusun PDF Logistik...');
        setTimeout(() => {
            const { jsPDF } = window.jspdf;
            let totalHeight = 55 + (pdfLines.length * 4.5);
            if (totalHeight < 90) totalHeight = 90;

            const doc = new jsPDF('p', 'mm', [58, totalHeight]);
            doc.setFontSize(11); doc.setFont("helvetica", "bold"); 
            doc.text("LOGISTIK & BAHAN BAKU", 29, 10, {align: 'center'});
            doc.setFontSize(9); doc.setFont("helvetica", "normal"); 
            doc.text("Bolu Sakinah", 29, 14, {align: 'center'});
            
            doc.setLineWidth(0.3); doc.setLineDashPattern([1, 1], 0); doc.line(3, 18, 55, 18);

            doc.setFontSize(8.5); 
            doc.text(`Tgl : ${tgl}`, 3, 23); 
            let cbText = filterCabang || 'Semua Cabang';
            if(cbText.length > 20) cbText = cbText.substring(0,20)+'.';
            doc.text(`Toko: ${cbText}`, 3, 27);
            let waktuCetak = new Date().toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'});
            doc.text(`Jam : ${waktuCetak}`, 3, 31);
            doc.line(3, 34, 55, 34);
            
            let currentY = 39;
            pdfLines.forEach(line => {
                doc.setFontSize(8.5);
                if (line.bold) doc.setFont("helvetica", "bold");
                else if (line.italic) doc.setFont("helvetica", "italic");
                else doc.setFont("helvetica", "normal");

                if (line.align === 'center') {
                    doc.text(line.t, 29, currentY, {align: 'center'});
                } else {
                    let textLeft = line.t;
                    if(textLeft.length > 22) textLeft = textLeft.substring(0,22)+'.';
                    doc.text(textLeft, 3, currentY);
                    if (line.val) {
                        doc.text(line.val, 55, currentY, {align: 'right'});
                    }
                }
                currentY += 4.5;
            });
            
            currentY += 2;
            doc.setLineWidth(0.2); doc.setLineDashPattern([], 0); doc.line(3, currentY, 55, currentY); currentY += 5;
            
            doc.setFontSize(8); doc.setFont("helvetica", "italic");
            doc.text("Sistem Audit - Bolu Sakinah", 29, currentY, {align: 'center'});
            
            doc.save(`AuditBahan_${tgl}.pdf`); 
            hideLoading(); showToast('Laporan Audit Harian Selesai Diunduh!', 'success');
        }, 1000);
        setTimeout(() => { window.isDownloadingPDF = false; }, 1500);
    }
    function updateAutoNoAdonan() {
        let tglChk = document.getElementById('chk-tanggal') ? document.getElementById('chk-tanggal').value : null;
        let inputNo = document.getElementById('chk-no-adonan');
        
        if(tglChk && inputNo) {
            let parts = tglChk.split('-');
            let prefixChk = parts[2] + parts[1] + "-"; 
            let maxUrutan = 0;
            checklistHistory.forEach(item => {
                if (item.tgl === tglChk && item.no && item.no.includes(prefixChk)) {
                    let numPart = parseInt(item.no.split('-')[1]);
                    if (!isNaN(numPart) && numPart > maxUrutan) {
                        maxUrutan = numPart;
                    }
                }
            });

            let nextNum = maxUrutan + 1;
            inputNo.value = prefixChk + (nextNum < 10 ? "0" + nextNum : nextNum);
        }
    }   
    function generateChecklistPreview(bypassOtorisasi = false) {
        updateAutoNoAdonan(); 
        
        let no = document.getElementById('chk-no-adonan').value;
        let tgl = document.getElementById('chk-tanggal').value;
        let petugas = document.getElementById('chk-petugas').value;
        let prodNama = document.getElementById('chk-produk').value;
        let qtyLyg = getVal(document.getElementById('chk-qty').value); 

        if(!no || !tgl || !petugas || !prodNama || qtyLyg <= 0) return showToast("Harap lengkapi semua data dan jumlah loyang!", "error");
        if (checklistHistory.some(chk => chk.no.toLowerCase() === no.toLowerCase())) return showToast("Gagal! No. Adonan sudah digunakan.", "error");

        let prodObj = produkBolu.find(p => p.nama === prodNama);
        if(!prodObj) return showToast("Produk tidak ditemukan!", "error");
        let rasioAdonan = qtyLyg / (prodObj.rAdonan || 1);
        
        let listBahan = [];
        let bahanKurang = [];
        bahanBaku.forEach(b => {
            let need = 0;
            let nilaiResepMaster = b.resep[prodObj.id] || 0;
            let totalHitungGram = rasioAdonan * nilaiResepMaster;
            need = b.isKg ? (totalHitungGram / 1000) : totalHitungGram;

            if (need > 0) {
                let stokTersedia = parseFloat(b.stok) || 0;
                if (stokTersedia <= 0 || stokTersedia < need) {
                    let u = b.isKg ? 'kg' : (b.unit || 'pcs');
                    let sisaFmt = b.isKg ? stokTersedia.toFixed(2) : Math.round(stokTersedia);
                    let butuhFmt = b.isKg ? need.toFixed(2) : Math.ceil(need);
                    bahanKurang.push(`• ${b.nama} (Sisa: ${sisaFmt} ${u}, Butuh: ${butuhFmt} ${u})`);
                }

                let calcNeedVal, calcUnit;
                if (!b.isKg) {
                    calcNeedVal = Math.ceil(need);
                    calcUnit = 'pcs';
                } else {
                    if (need > 0 && need < 1) {
                        calcNeedVal = Math.round(need * 1000);
                        calcUnit = 'gram';
                    } else {
                        calcNeedVal = parseFloat(need.toFixed(3)).toString().replace('.', ',');
                        calcUnit = 'kg';
                    }
                }
                listBahan.push({ nama: b.nama, butuh: calcNeedVal, rawButuh: need, unit: calcUnit });
            }
        });

        if (bahanKurang.length > 0 && !bypassOtorisasi) {
            document.getElementById('preview-checklist-card').style.display = 'none';
            currentChecklistData = null;
            if (typeof mintaOtorisasiStokMinus === 'function') {
                mintaOtorisasiStokMinus(`<b>Produksi ${prodNama} (${qtyLyg} Lyg)</b><br>${bahanKurang.join('<br>')}`, () => {
                    generateChecklistPreview(true);
                });
            } else {
                showToast(`Ditolak! Stok bahan habis/kurang.`, "error");
            }
            return;
        }

        let selectOwner = document.getElementById('chk-cabang-owner');
        let finalCabang;
        if (sesiAktif && sesiAktif.role === 'owner') {
            finalCabang = (typeof filterCabangOwnerAktif !== 'undefined' && filterCabangOwnerAktif !== "") 
                ? filterCabangOwnerAktif 
                : (selectOwner ? selectOwner.value : (typeof daftarCabang !== 'undefined' ? daftarCabang[0] : "Pusat Tasikmalaya"));
        } else {
            finalCabang = sesiAktif ? sesiAktif.cabang : "Pusat Tasikmalaya";
        }

        currentChecklistData = {
            id: "chk_" + Date.now(), tgl: tgl, no: no, petugas: petugas,
            prod: prodNama, qty: qtyLyg, items: listBahan,
            waktu_generate: new Date().toLocaleString('id-ID'),
            cabang: finalCabang,
            authorizedMinus: bypassOtorisasi
        };

        let htmlPreview = `
            <div style="text-align:center; border-bottom: 2px solid var(--primary); padding-bottom:10px; margin-bottom:15px;">
                <h3 style="margin:0;">PENGGUNAAN BAHAN</h3>
                <h4 style="margin:5px 0 0 0;">Bolu Sakinah</h4>
            </div>
            <p><b>No:</b> ${no} | <b>Bolu:</b> ${prodNama} (${qtyLyg} Lyg)</p>
            <div style="border-top: 1px dashed var(--primary); margin:10px 0;"></div>
            <ul style="list-style: none; padding:0;">
        `;
        listBahan.forEach(item => {
            htmlPreview += `<li style="display:flex; align-items:center; gap:10px; margin-bottom:8px; border-bottom:1px dashed #ccc; padding-bottom:5px;">
                <input type="checkbox" style="width:18px; height:18px;">
                <span style="font-weight:700;">${item.nama}</span>
                <span style="margin-left:auto; font-weight:800;">${item.butuh} ${item.unit}</span>
            </li>`;
        });
        htmlPreview += `</ul>`;

        document.getElementById('preview-checklist-content').innerHTML = htmlPreview;
        document.getElementById('preview-checklist-card').style.display = 'block';
    }

    function simpanChecklistData(bypassOtorisasi = false) {
        if (!currentChecklistData || isProcessingApp) return;
        let sudahDiizinkan = bypassOtorisasi || currentChecklistData.authorizedMinus;
        let bahanKurang = [];

        if (!sudahDiizinkan) {
            currentChecklistData.items.forEach(item => {
                let bObj = bahanBaku.find(x => x.nama === item.nama);
                if (bObj) {
                    let nilaiButuh = parseFloat(String(item.rawButuh || item.butuh).replace(',', '.')) || 0;
                    let unitGudang = typeof unt === 'function' ? unt(bObj) : (bObj.unit || "Gram");
                    if (!item.rawButuh) {
                        if ((item.unit.toLowerCase() === 'kg') && (unitGudang.toLowerCase() === 'gram')) nilaiButuh *= 1000;
                        else if ((item.unit.toLowerCase() === 'gram') && (unitGudang.toLowerCase() === 'kg')) nilaiButuh /= 1000;
                    }
                    let stokTersedia = parseFloat(bObj.stok) || 0;
                    if (stokTersedia <= 0 || stokTersedia < nilaiButuh) {
                        bahanKurang.push(`• ${bObj.nama}`);
                    }
                }
            });

            if (bahanKurang.length > 0) {
                if (typeof mintaOtorisasiStokMinus === 'function') {
                    mintaOtorisasiStokMinus(`<b>Simpan Produksi ${currentChecklistData.prod}</b><br>${bahanKurang.join('<br>')}`, () => {
                        simpanChecklistData(true);
                    });
                } else {
                    showToast(`Gagal simpan! Stok bahan habis/kurang.`, "error");
                }
                return;
            }
        }

        showLoading("Mengunci Data Produksi & Memotong Stok...");
        isProcessingApp = true;
        let checkboxes = document.querySelectorAll('#preview-checklist-content input[type="checkbox"]');
        let bahanDigunakan = []; 
        let finalCabang = currentChecklistData.cabang || "Pusat Tasikmalaya"; 

        currentChecklistData.items.forEach((item, index) => {
            if(checkboxes[index]) item.checked = checkboxes[index].checked; 
            
            let bObj = bahanBaku.find(x => x.nama === item.nama);
            if (bObj) {
                let nilaiButuh = parseFloat(item.rawButuh || item.butuh) || 0;
                let unitGudang = typeof unt === 'function' ? unt(bObj) : (bObj.unit || "Gram");
                
                if (!item.rawButuh) {
                    if ((item.unit.toLowerCase() === 'kg') && (unitGudang.toLowerCase() === 'gram')) nilaiButuh *= 1000;
                    else if ((item.unit.toLowerCase() === 'gram') && (unitGudang.toLowerCase() === 'kg')) nilaiButuh /= 1000;
                }
                bObj.stok = (parseFloat(bObj.stok) || 0) - nilaiButuh;

                bahanDigunakan.push({
                    prod: `${bObj.nama} (${unitGudang})`,
                    qty: nilaiButuh
                });
            }
        });

        checklistHistory.push(currentChecklistData);
        
        laporanPenggunaan.push({
            id: "lap_" + Date.now(),
            no: currentChecklistData.no, 
            tgl: currentChecklistData.tgl,
            cabang: finalCabang, 
            prod: currentChecklistData.prod,
            qty: currentChecklistData.qty,
            petugas: currentChecklistData.petugas,
            items: bahanDigunakan.length > 0 ? bahanDigunakan : [{ prod: currentChecklistData.prod, qty: currentChecklistData.qty }]
        });

        saveData();
        renderChecklistHistory();
        renderLaporanPenggunaan(); 
        cetakChecklistStrukPDF(checklistHistory.length - 1, 'download');
        
        if (typeof selesaiProduksiTambahStok === 'function') {
            selesaiProduksiTambahStok(currentChecklistData.prod, currentChecklistData.qty, finalCabang);
        }

        document.getElementById('chk-produk').value = '';
        document.getElementById('chk-qty').value = '';
        document.getElementById('preview-checklist-card').style.display = 'none';
        currentChecklistData = null;
        
        if (typeof updateAutoNoAdonan === 'function') updateAutoNoAdonan();
        if (typeof initTabelHPP === 'function') initTabelHPP(); 

        setTimeout(() => {
            isProcessingApp = false;
            hideLoading();
        }, 1000);
    }
    function selesaiProduksiTambahStok(namaBolu, targetLoyang, cabangDibuat = "Pusat Tasikmalaya") {
        let pObj = produkBolu.find(x => x.nama === namaBolu);
        if (!pObj) return;
        
        let pcsPerLoyang = pObj.rPcs || 12;
        let totalPcsMasuk = parseInt(targetLoyang) * pcsPerLoyang;
        pObj.stokPcs = (parseFloat(pObj.stokPcs) || 0) + totalPcsMasuk;
        saveData(); 
        if (typeof renderPenjualan === 'function') renderPenjualan();
        showToast(`Stok ${namaBolu} bertambah ${targetLoyang} Loyang di ${cabangDibuat}!`, "success");
    }
    function renderChecklistHistory() {
        if (!sesiAktif) { setTimeout(renderChecklistHistory, 500); return; }

        let tbody = document.getElementById('tabel-checklist-history');
        if(!tbody) return;
        let tglEl = document.getElementById('chk-tanggal');
        let targetDate = tglEl && tglEl.value ? tglEl.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10));
        let targetCabang = "";
        let userRole = sesiAktif.role || 'guest';
        if (userRole === 'owner') {
            let cbEl = document.getElementById('chk-cabang-owner'); 
            targetCabang = cbEl ? cbEl.value : "";
            if(targetCabang === 'semua') targetCabang = ""; 
        } else {
            targetCabang = sesiAktif.cabang || "";
        }
        let searchEl = document.getElementById('search-checklist');
        let searchQ = searchEl ? searchEl.value.toLowerCase() : "";
        let filtered = (typeof checklistHistory !== 'undefined' ? checklistHistory : []).filter(chk => {
            let passTgl = (chk.tgl === targetDate);
            
            let passCabang = true;
            if (targetCabang !== "") {
                 passCabang = (chk.cabang === targetCabang);
            }

            let passSearch = true;
            if (searchQ) {
                let sStr = ((chk.no||"") + " " + (chk.petugas||"") + " " + (chk.prod||"")).toLowerCase();
                if (!sStr.includes(searchQ)) passSearch = false;
            }
            return passTgl && passCabang && passSearch;
        });
        let tbodyHtml = '';
        if(filtered.length === 0) {
            tbodyHtml = `<tr><td colspan="6" class="empty-state"><i class="fas fa-folder-open"></i><br>Belum ada history produksi untuk cabang & tanggal tersebut.</td></tr>`;
        } else {
            tbodyHtml = [...filtered].reverse().map(chk => {
                let realIdx = checklistHistory.findIndex(orig => orig.id === chk.id);
                let jam = chk.waktu_generate ? chk.waktu_generate.split(' ')[1] || chk.waktu_generate : '--:--';
                
                return `<tr>
                    <td data-label="Tgl & Waktu" style="padding: 12px 10px; font-size:12.5px;"><strong>${chk.tgl}</strong><br><small style="color: var(--text-muted); font-weight: 600;">${jam}</small></td>
                    <td data-label="No. Adonan" style="padding: 12px 10px;"><span style="background: var(--primary); color: #fff; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 800; letter-spacing: 0.5px;">${chk.no}</span></td>
                    <td data-label="Pegawai" style="padding: 12px 10px; font-weight: 600;">${escapeHTML(chk.petugas)}</td>
                    <td data-label="Varian Bolu" style="padding: 12px 10px; color: var(--primary);"><strong>${escapeHTML(chk.prod)}</strong></td>
                    <td data-label="Jml Loyang" class="text-right" style="padding: 12px 10px; color: var(--primary);"><strong>${chk.qty}</strong> Lyg</td>
                    <td data-label="Aksi" class="text-center" style="padding: 12px 10px; display: flex; gap: 8px; justify-content: flex-end;">
                        <button class="btn" style="background: #e0f2fe; color: #0284c7; border: 1px solid #bae6fd; padding: 6px 12px; font-size: 11px; border-radius: 8px; cursor: pointer;" onclick="cetakChecklistStrukPDF(${realIdx}, 'download')" title="Cetak Ulang"><i class="fas fa-print"></i></button>
                        <button class="btn-danger" style="background: #fee2e2; color: #ef4444; border: 1px solid #fca5a5; padding: 6px 12px; font-size: 11px; border-radius: 8px; cursor: pointer;" onclick="hapusChecklistHistory(${realIdx})" title="Hapus"><i class="fas fa-trash-alt"></i></button>
                    </td>
                </tr>`;
            }).join('');
        }
        
        tbody.innerHTML = tbodyHtml;
        if (typeof updateHeroWidget === 'function') updateHeroWidget();
    }
    function hapusChecklistHistory(idx) {
        confirmDelete("Hapus data history checklist ini?", () => {
            checklistHistory.splice(idx, 1);
            saveData();
            renderChecklistHistory();
        });
    }
    async function cetakChecklistStrukPDF(idx, mode = 'download') { 
        if (typeof isDownloadingPDF !== 'undefined' && isDownloadingPDF) return;
        window.isDownloadingPDF = true;

        let ready = await initPdfModules();
        if (!ready) { window.isDownloadingPDF = false; return; }

        let chk = checklistHistory[idx];
        showLoading('Menyiapkan Struk (Merapikan Margin)...');

        setTimeout(() => {
            try {
                const { jsPDF } = window.jspdf;
                let totalPanjang = 80 + (chk.items.length * 8.5); 
                const doc = new jsPDF('p', 'mm', [58, totalPanjang]);

                doc.setFontSize(14); doc.setFont("helvetica", "bold");
                doc.text("PENGGUNAAN BAHAN", 29, 12, {align: 'center'});
                doc.setFontSize(12); doc.text("BOLU SAKINAH", 29, 17, {align: 'center'});
                
                doc.setFont("helvetica", "normal"); doc.setFontSize(10.5);
                doc.text(`Tgl : ${chk.waktu_generate}`, 3, 27);
                doc.text(`Pegawai: ${chk.petugas}`, 3, 33);
                doc.text(`Adonan : ${chk.no}`, 3, 39);
                doc.text(`Bolu   : ${chk.prod}`, 3, 45);
                doc.text(`Jumlah : ${chk.qty} Loyang`, 3, 51);

                doc.setLineWidth(0.5);
                doc.line(3, 55, 55, 55);

                let currentY = 63;
                doc.setFontSize(10.5); doc.setFont("helvetica", "bold");
                
                chk.items.forEach(item => {
                    let finalButuh = item.butuh;
                    let finalUnit = item.unit;
        
                    let namaBahan = item.nama;
                    if (namaBahan.length > 12) {
                        namaBahan = namaBahan.substring(0, 12) + '..';
                    }

                    doc.rect(3, currentY - 3.5, 4.5, 4.5); 
                    
                    if (item.checked) {
                        doc.setLineWidth(0.8); 
                        doc.line(3.8, currentY - 1.5, 4.8, currentY - 0.2); 
                        doc.line(4.8, currentY - 0.2, 6.8, currentY - 2.8); 
                        doc.setLineWidth(0.5); 
                    }
                    
                    doc.text(`${namaBahan}`, 9, currentY);
                    doc.text(`${finalButuh} ${finalUnit}`, 55, currentY, {align: 'right'});
                    
                    currentY += 8.5; 
                });
                
                if (mode === 'open') {
                    window.open(URL.createObjectURL(doc.output("blob")), "_blank");
                    hideLoading();
                    if(typeof showToast === 'function') showToast('Struk Berhasil Dibuka di Tab Baru!', 'success');
                } else {
                    doc.save(`Struk_${chk.no}.pdf`);
                    hideLoading();
                    if(typeof showToast === 'function') showToast('Struk Berhasil Diunduh!', 'success');
                }
            } catch (e) {
                console.error("Gagal cetak PDF:", e);
                if(typeof showToast === 'function') showToast("Gagal mencetak struk.", "error");
            } finally {
                if(typeof hideLoading === 'function') hideLoading();
                setTimeout(() => { window.isDownloadingPDF = false; }, 1000);
            }
        }, 500);
    }
    function renderHppInput() {
        if (typeof initTabelHPP === 'function') initTabelHPP();
        if (typeof renderLaporanPenggunaan === 'function') renderLaporanPenggunaan();
    }
    function calcHPP() { 
        if (typeof initTabelHPP === 'function') initTabelHPP(); 
    }
    
    function updateHPPFromLaporan() { 
        if (typeof initTabelHPP === 'function') initTabelHPP(); 
    }
    let _produksiInitTimer = setInterval(() => {
        if (!sesiAktif) return;
        
        let petEl = document.getElementById('restock-petugas');
        if(petEl && !petEl.value) petEl.value = sesiAktif.username;
        let chkPetEl = document.getElementById('chk-petugas');
        if(chkPetEl && !chkPetEl.value) chkPetEl.value = sesiAktif.username;

        let userRole = sesiAktif.role || 'guest';
        let userCabang = sesiAktif.cabang || "Pusat Tasikmalaya";
        let selectOwnerChk = document.getElementById('chk-cabang-owner');
        let divPegawaiChk = document.getElementById('chk-cabang-pegawai');
        if (userRole === 'owner') {
            if (divPegawaiChk) divPegawaiChk.style.display = 'none';
            if (selectOwnerChk) {
                selectOwnerChk.style.display = 'block';
                if (selectOwnerChk.options.length === 0 && typeof daftarCabang !== 'undefined') {
                    daftarCabang.forEach(c => selectOwnerChk.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
                }
            }
        } else {
            if (selectOwnerChk) selectOwnerChk.style.display = 'none';
            if (divPegawaiChk) {
                divPegawaiChk.style.display = 'flex';
                divPegawaiChk.innerText = escapeHTML(userCabang);
            }
        }
        let selectOwnerRes = document.getElementById('restock-cabang-owner');
        let divPegawaiRes = document.getElementById('restock-cabang-pegawai');
        if (userRole === 'owner') {
            if (divPegawaiRes) divPegawaiRes.style.display = 'none';
            if (selectOwnerRes) {
                selectOwnerRes.style.display = 'block';
                if (selectOwnerRes.options.length <= 1 && typeof daftarCabang !== 'undefined') {
                    selectOwnerRes.innerHTML = '<option value="semua">-- Semua Cabang --</option>';
                    daftarCabang.forEach(c => selectOwnerRes.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
                }
            }
        } else {
            if (selectOwnerRes) selectOwnerRes.style.display = 'none';
            if (divPegawaiRes) {
                divPegawaiRes.style.display = 'flex';
                divPegawaiRes.innerText = escapeHTML(userCabang);
            }
        }
        if (typeof daftarCabang !== 'undefined' && daftarCabang.length > 0) {
            clearInterval(_produksiInitTimer);
        }
    }, 1000);
