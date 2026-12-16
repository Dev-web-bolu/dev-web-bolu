
let isProcessingPesanan = false;

function handleNameInput(realIdx, element) {
    let nameVal = element.value;
    pesanan[realIdx].n = nameVal; 
    let match = pelanggan.find(c => c.nama.toLowerCase() === nameVal.toLowerCase());
    if (match) {
        pesanan[realIdx].al = match.alamat;
        renderPesanan(); 
        showToast("Alamat " + match.nama + " terisi otomatis!", "success");
    }
    saveData();
}

function tambahPesananItem(pesIdx) {
    if (!pesanan[pesIdx].items) pesanan[pesIdx].items = [];
    pesanan[pesIdx].items.push({ name: "", qty: 1, unit: "Pak" }); 
    saveData(); 
    renderPesanan();
}

function hapusPesananItem(pesIdx, itemIdx) {
    if (pesanan[pesIdx].items && pesanan[pesIdx].items.length > 0) {
        pesanan[pesIdx].items.splice(itemIdx, 1);
        saveData(); 
        renderPesanan();
    }
}
function updatePesananItem(pesIdx, itemIdx, field, element) {
    if (!pesanan[pesIdx] || !pesanan[pesIdx].items[itemIdx]) return;

    if (field === 'qty') {
        let val = parseFloat(element.value) || 0;
        pesanan[pesIdx].items[itemIdx].qty = val < 0 ? 0 : val; 
    } else if (field === 'unit') {
        pesanan[pesIdx].items[itemIdx].unit = element.value; 
    } else {
        pesanan[pesIdx].items[itemIdx].name = element.value;
    }
    
    saveData(); 
    if (field !== 'qty') {
        renderPesanan(); 
    }
}

function tambahPesanan() { 
    if (isProcessingPesanan) return;
    isProcessingPesanan = true;

    let filterDateEl = document.getElementById('filter-date-pesanan');
    let targetDate = (filterDateEl && filterDateEl.value) ? filterDateEl.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10));
    let userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
    let userCabang = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : (typeof daftarCabang !== 'undefined' ? daftarCabang[0] : 'Pusat Tasikmalaya');
    
    let selectOwner = document.getElementById('filter-cabang-pesanan-owner');
    let cabangOwner = selectOwner ? selectOwner.value : "";
    let finalCabang = (userRole === 'owner') 
        ? (cabangOwner === "semua" || cabangOwner === "" ? (typeof daftarCabang !== 'undefined' ? daftarCabang[0] : 'Pusat Tasikmalaya') : cabangOwner) 
        : userCabang;

    let newPes = { id: "pes_" + Date.now(), n: "", al: "", tgl: targetDate, cabang: finalCabang, items: [], timestamp: Date.now() };
    pesanan.unshift(newPes); 
    
    saveData(); 
    renderPesanan(); 
    scrollKeFormBaru('tabel-pesanan-body'); 
    showToast('Pesanan baru di ' + finalCabang, 'success'); 
    setTimeout(() => { isProcessingPesanan = false; }, 800);
}
function hapusPesanan(index) { 
    confirmDelete("Hapus data pesanan ini?", () => { 
        let idPesananYangDihapus = pesanan[index].id; 
        pesanan.splice(index, 1); 
        renderPesanan(); 
        saveData(); 
        
        try {
            if(typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
                db.collection('pesanan').doc(idPesananYangDihapus).delete().catch(e => console.warn("Gagal hapus dari Cloud:", e));
                if (typeof lastPesananHash !== 'undefined') delete lastPesananHash[idPesananYangDihapus];
            }
        } catch (e) {
            console.error("Gagal menghapus dari Cloud, akan disinkronisasi nanti:", e);
        }
    }); 
}
function renderPesanan() {
    if (!sesiAktif) { setTimeout(renderPesanan, 500); return; }
    
    let userRole = sesiAktif.role || 'guest';
    let userCabang = sesiAktif.cabang || (typeof daftarCabang !== 'undefined' ? daftarCabang[0] : 'Pusat Tasikmalaya');
    let searchQ = document.getElementById('search-pesanan') ? document.getElementById('search-pesanan').value.toLowerCase() : "";
    let filterDate = document.getElementById('filter-date-pesanan') ? document.getElementById('filter-date-pesanan').value : "";
    let selectOwner = document.getElementById('filter-cabang-pesanan-owner');
    let divPegawai = document.getElementById('filter-cabang-pesanan-pegawai');
    let filterCabang = "";

    if (userRole === 'owner') {
        if (divPegawai) divPegawai.style.display = 'none';
        if (selectOwner) {
            selectOwner.style.display = 'block';
            if (selectOwner.options.length <= 1) {
                selectOwner.innerHTML = `<option value="semua">-- Semua Cabang --</option>`;
                if (typeof daftarCabang !== 'undefined') daftarCabang.forEach(c => selectOwner.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
            }
            if (typeof filterCabangOwnerAktif !== 'undefined' && filterCabangOwnerAktif !== "") {
                selectOwner.value = filterCabangOwnerAktif;
            } else if (!selectOwner.value || selectOwner.value === "") {
                selectOwner.value = typeof daftarCabang !== 'undefined' ? daftarCabang[0] : "Pusat Tasikmalaya";
                filterCabangOwnerAktif = selectOwner.value;
            }
            filterCabang = selectOwner.value;
        }
    } else {
        if (selectOwner) selectOwner.style.display = 'none';
        if (divPegawai) {
            divPegawai.style.display = 'flex';
            divPegawai.innerText = escapeHTML(userCabang);
        }
        filterCabang = userCabang;
    }

    let totals = {}; 
    if (typeof produkBolu !== 'undefined') {
        produkBolu.forEach(p => totals[p.id] = { pcs: 0, pak: 0 }); 
    }

    let filteredPesanan = pesanan.filter(p => {
        let matchName = (p.n || "").toLowerCase().includes(searchQ);
        let matchDate = filterDate ? (p.tgl === filterDate) : true;
        let matchCabang = true;
        
        if (userRole !== 'owner') matchCabang = (p.cabang === userCabang);
        else if (filterCabang !== "semua") matchCabang = (p.cabang === filterCabang);
        
        if (matchName && matchDate && matchCabang && p.items && Array.isArray(p.items)) {
            p.items.forEach(item => {
                if (typeof produkBolu !== 'undefined') {
                    let knownProd = produkBolu.find(x => (x.nama || "").toLowerCase() === (item.name || "").toLowerCase());
                    if (knownProd) {
                        let qty = parseFloat(item.qty) || 0; 
                        let unit = item.unit || "Pak"; 
                        let pcsPerLoyang = parseFloat(knownProd.rPcs) || 12; 
                        let pcsAmount = 0;
                        
                        if (unit === 'Pcs') pcsAmount = qty;
                        else if (unit === 'Pak') pcsAmount = qty * 6;
                        else if (unit === 'Lyg') pcsAmount = qty * pcsPerLoyang;
                        else if (unit === 'Ksk') pcsAmount = qty * 30;
                        
                        totals[knownProd.id].pcs += pcsAmount;
                    }
                }
            });
        }
        return matchName && matchDate && matchCabang;
    });

    filteredPesanan.sort((a,b) => (b.timestamp || 0) - (a.timestamp || 0));
    let tbodyHtml = '';
    const tbody = document.getElementById('tabel-pesanan-body');
    
    if (filteredPesanan.length === 0) {
        tbodyHtml = `
            <tr class="pesanan-empty-row">
                <td colspan="4">
                    <div class="pesanan-empty-card">
                        <div class="pesanan-empty-icon"><i class="fas fa-folder-open"></i></div>
                        <p class="pesanan-empty-text">Belum ada pesanan di cabang ini pada tanggal/pencarian tersebut.</p>
                    </div>
                </td>
            </tr>`;
    } else {
        tbodyHtml = filteredPesanan.map(p => {
            let realIdx = pesanan.findIndex(orig => orig.id === p.id);
            let itemsHtml = '';

            if (p.items && Array.isArray(p.items) && p.items.length > 0) {
                itemsHtml += p.items.map((item, itemIdx) => {
                    let productOptions = `<option value="">-- Pilih Varian --</option>`;
                    if (typeof produkBolu !== 'undefined') {
                        produkBolu.forEach(prod => {
                            productOptions += `<option value="${escapeHTML(prod.nama)}" ${item.name === prod.nama ? 'selected' : ''}>${escapeHTML(prod.nama)}</option>`;
                        });
                    }
                    return `
                        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; margin-bottom: 8px; display: flex; flex-direction: column; gap: 8px;">
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <select onchange="updatePesananItem(${realIdx}, ${itemIdx}, 'name', this)" style="flex: 1; min-width: 0; width: 100%; height: 42px; font-weight: 700; border: 1.5px solid #cbd5e1; border-radius: 8px; background-color: #ffffff;">${productOptions}</select>
                                <button class="btn-danger" style="width: 38px; height: 38px; padding: 0; border-radius: 8px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;" onclick="hapusPesananItem(${realIdx}, ${itemIdx})" title="Hapus Varian"><i class="fas fa-times"></i></button>
                            </div>
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <input type="number" inputmode="numeric" pattern="[0-9]*" value="${item.qty}" onchange="updatePesananItem(${realIdx}, ${itemIdx}, 'qty', this)" onfocus="this.select()" style="flex: 1; min-width: 0; height: 40px; border-radius: 8px; border: 1.5px solid #cbd5e1; font-weight: 800; font-size: 14.5px; text-align: center; background: #f8fafc; padding: 0 10px; box-sizing: border-box;">
                                <select onchange="updatePesananItem(${realIdx}, ${itemIdx}, 'unit', this)" style="width: 96px; flex-shrink: 0; height: 40px; border-radius: 8px; border: 1.5px solid #cbd5e1; background-color: #ffffff; font-weight: 800; font-size: 13.5px;">
                                    <option value="Pak" ${(!item.unit || item.unit === 'Pak') ? 'selected' : ''}>Pak</option>
                                    <option value="Lyg" ${item.unit === 'Lyg' ? 'selected' : ''}>Lyg</option>
                                    <option value="Ksk" ${item.unit === 'Ksk' ? 'selected' : ''}>Ksk</option>
                                    <option value="Pcs" ${item.unit === 'Pcs' ? 'selected' : ''}>Pcs</option>
                                </select>
                            </div>
                        </div>`;
                }).join('');
            }

            return `
                <tr>
                    <td colspan="4">
                        <div class="pesanan-card-clean">
                            <div class="pesanan-card-head">
                                <div class="pesanan-card-title">
                                    <span style="width: 8px; height: 8px; border-radius: 50%; background: var(--secondary); border: 1.5px solid var(--primary); display: inline-block;"></span>
                                    <span>Info Pemesan</span>
                                </div>
                                <button class="btn-danger" style="width: 34px; height: 34px; padding: 0; border: none; border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer;" onclick="hapusPesanan(${realIdx})" title="Hapus Pesanan Ini">
                                    <i class="fas fa-trash-alt"></i>
                                </button>
                            </div>
                            <div class="pesanan-card-body">
                                <div class="autocomplete-wrapper" style="width: 100%; margin: 0;">
                                    <input type="text" id="input-nama-pesanan-${realIdx}" class="pesanan-input-full" value="${escapeHTML(p.n)}" placeholder="Ketik/Pilih Nama..." oninput="filterPelanggan(this, ${realIdx}, 'pesanan')" onfocus="filterPelanggan(this, ${realIdx}, 'pesanan')" onblur="setTimeout(() => { let el = document.getElementById('list-pelanggan-pesanan-${realIdx}'); if(el) el.style.display='none'; }, 200)" style="font-weight: 800;">
                                    <ul id="list-pelanggan-pesanan-${realIdx}" class="autocomplete-list"></ul>
                                </div>
                                <input type="text" class="pesanan-input-full" value="${escapeHTML(p.al || '')}" placeholder="Ketik Alamat Lengkap..." onchange="pesanan[${realIdx}].al=this.value; saveData();" style="font-size: 13.5px; background: ${p.al ? '#f0f9ff' : '#ffffff'};">
                                <div>
                                    <label style="font-size: 10px; color: #64748b; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 6px;">Untuk Tanggal</label>
                                    <input type="date" class="pesanan-input-full" value="${p.tgl || ''}" onchange="pesanan[${realIdx}].tgl=this.value; saveData(); renderPesanan();">
                                </div>
                                <div style="background: #f8fafc; padding: 12px; border-radius: 12px; border: 1.5px dashed #cbd5e1;">
                                    <label style="font-size: 10px; color: var(--primary); font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 10px;">Rincian Varian</label>
                                    ${itemsHtml}
                                    <button class="btn" style="padding: 10px 12px; font-size: 12.5px; background: var(--accent); color: var(--primary); width: 100%; border: 1.5px dashed #94a3b8; border-radius: 10px; font-weight: 800; box-shadow: none; margin-top: 2px;" onclick="tambahPesananItem(${realIdx})">
                                        <i class="fas fa-plus"></i> Tambah Varian Bolu
                                    </button>
                                </div>
                            </div>
                        </div>
                    </td>
                </tr>`;
        }).join('');
    }

    if (tbody) tbody.innerHTML = tbodyHtml;
    
    let summaryPak = [], summaryLoyang = [], summaryKresek = [];
    if (typeof produkBolu !== 'undefined') {
        produkBolu.forEach(prod => {
            let totalPcs = totals[prod.id].pcs;
            if (totalPcs > 0) {
                let namaBolu = escapeHTML(prod.nama); 
                let pcsPerLoyang = parseFloat(prod.rPcs) || 12;
                
                let totalPak = Math.floor(totalPcs / 6); let sisaPcs = totalPcs % 6;
                let textPak = (totalPak > 0 ? `${totalPak} Pak ` : '') + (sisaPcs > 0 ? `${sisaPcs} Pcs` : '');
                summaryPak.push(`<div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>${namaBolu}</span> <b>${textPak}</b></div>`);

                let totalLoyang = (totalPcs / pcsPerLoyang).toFixed(1);
                if (totalLoyang.endsWith('.0')) totalLoyang = totalLoyang.slice(0, -2);
                summaryLoyang.push(`<div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>${namaBolu}</span> <b>${totalLoyang} Loyang</b></div>`);

                let totalKsk = Math.floor(totalPcs / 30); let sisaPcsKsk = totalPcs % 30;
                let sisaPakKsk = Math.floor(sisaPcsKsk / 6); let sisaPcsAkhir = sisaPcsKsk % 6;
                let textKsk = (totalKsk > 0 ? `${totalKsk} Ksk ` : '') + (sisaPakKsk > 0 ? `${sisaPakKsk} Pak ` : '') + (sisaPcsAkhir > 0 ? `${sisaPcsAkhir} Pcs` : '');
                summaryKresek.push(`<div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>${namaBolu}</span> <b>${textKsk}</b></div>`);
            }
        });
    }
    
    let panelRekap = '';
    if (summaryPak.length > 0) {
        panelRekap += `<div style="background: var(--surface); padding: 15px; border-radius: 12px; border: 2px solid var(--border); box-shadow: 4px 4px 0 var(--border);"><h3 style="margin: 0 0 12px 0; font-size: 13.5px; color: var(--primary); text-transform: uppercase;"><i class="fas fa-box" style="color:var(--secondary); margin-right: 5px; background: var(--primary); padding: 5px; border-radius: 6px;"></i> Total Pak</h3><div style="font-size: 13px; color: var(--text-muted);">${summaryPak.join('')}</div></div>`;
        panelRekap += `<div style="background: var(--accent); padding: 15px; border-radius: 12px; border: 2px solid var(--border); box-shadow: 4px 4px 0 var(--border);"><h3 style="margin: 0 0 12px 0; font-size: 13.5px; color: var(--primary); text-transform: uppercase;"><i class="fas fa-layer-group" style="color:var(--primary); margin-right: 5px;"></i> Total Loyang</h3><div style="font-size: 13px; color: var(--primary);">${summaryLoyang.join('')}</div></div>`;
        panelRekap += `<div style="background: var(--secondary); padding: 15px; border-radius: 12px; border: 2px solid var(--border); box-shadow: 4px 4px 0 var(--border);"><h3 style="margin: 0 0 12px 0; font-size: 13.5px; color: var(--primary); text-transform: uppercase;"><i class="fas fa-shopping-bag" style="color:var(--primary); margin-right: 5px;"></i> Total Kresek</h3><div style="font-size: 13px; color: var(--primary);">${summaryKresek.join('')}</div></div>`;
    }

    let panelEl = document.getElementById('panel-rekap-pesanan');
    if(panelEl) panelEl.innerHTML = panelRekap;
    
    if (typeof updateHeroWidget === 'function') updateHeroWidget();
}
