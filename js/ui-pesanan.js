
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
        tbodyHtml = `<tr><td colspan="4" class="empty-state" style="border-radius: 12px;"><i class="fas fa-folder-open"></i><br>Belum ada pesanan di cabang ini pada tanggal/pencarian tersebut.</td></tr>`; 
    } else {
        tbodyHtml = filteredPesanan.map(p => {
            let realIdx = pesanan.findIndex(orig => orig.id === p.id);
            let itemsHtml = `<div style="background: var(--surface); padding: 10px; border-radius: var(--radius-sm); border: 1px dashed var(--border);">`;
            
            if(p.items && Array.isArray(p.items)) {
            
                itemsHtml += p.items.map((item, itemIdx) => {
                    let productOptions = `<option value="">-- Pilih Varian --</option>`;
                    if(typeof produkBolu !== 'undefined') {
                        produkBolu.forEach(prod => { productOptions += `<option value="${escapeHTML(prod.nama)}" ${item.name === prod.nama ? 'selected' : ''}>${escapeHTML(prod.nama)}</option>`; });
                    }
                    return `
                        <div class="pesanan-item-row">
                            <select class="wide" onchange="updatePesananItem(${realIdx}, ${itemIdx}, 'name', this)" style="flex: 1; min-height: 48px; font-weight: 700; border: 1px solid var(--border); border-radius: var(--radius-sm); background-color: white;">${productOptions}</select>
                            <div class="input-group" style="display: flex !important; flex-direction: row !important; gap: 8px !important; width: 100% !important; max-width: 200px !important; margin: 0 !important;">
                               <input type="number" inputmode="numeric" pattern="[0-9]*" class="text-right" value="${item.qty}" onchange="updatePesananItem(${realIdx}, ${itemIdx}, 'qty', this)" onfocus="this.select()" style="width: 50% !important; height: 48px !important; border-radius: 8px !important; border: 1px solid var(--border) !important; font-weight: 800 !important; font-size: 15px !important; background: #ffffff !important; padding: 0 10px !important; box-shadow: none !important;">
                                <select onchange="updatePesananItem(${realIdx}, ${itemIdx}, 'unit', this)" style="width: 50% !important; height: 48px !important; border-radius: 8px !important; border: 1px solid var(--border) !important; background-color: #f8fafc !important; font-weight: 800 !important; font-size: 14px !important; padding: 0 20px 0 10px !important; background-position: right 8px center !important; box-shadow: none !important;">
                                    <option value="Pak" ${(!item.unit || item.unit === 'Pak') ? 'selected' : ''}>Pak</option>
                                    <option value="Lyg" ${item.unit === 'Lyg' ? 'selected' : ''}>Lyg</option>
                                    <option value="Ksk" ${item.unit === 'Ksk' ? 'selected' : ''}>Ksk</option>
                                    <option value="Pcs" ${item.unit === 'Pcs' ? 'selected' : ''}>Pcs</option>
                                </select>
                            </div>
                            <button class="btn-danger" style="padding: 10px; border-radius: 6px;" onclick="hapusPesananItem(${realIdx}, ${itemIdx})" title="Hapus Varian"><i class="fas fa-times"></i></button>
                        </div>`;
                }).join(''); 
            }
            
            itemsHtml += `<button class="btn" style="padding: 8px 12px; font-size: 12px; background: var(--accent); margin-top: 10px; width: 100%; border-style: dashed;" onclick="tambahPesananItem(${realIdx})"><i class="fas fa-plus"></i> Tambah Varian Bolu</button></div>`;
            
            return `<tr>
                <td data-label="Info Pemesan">
                    <div class="autocomplete-wrapper">
                       <input type="text" id="input-nama-pesanan-${realIdx}" class="wide" value="${escapeHTML(p.n)}" placeholder="Ketik/Pilih Nama..." oninput="filterPelanggan(this, ${realIdx}, 'pesanan')" onfocus="filterPelanggan(this, ${realIdx}, 'pesanan')" onblur="setTimeout(() => { let el = document.getElementById('list-pelanggan-pesanan-${realIdx}'); if(el) el.style.display='none'; }, 200)" style="margin-bottom: 0; font-weight: 800; color: var(--primary); background: #ffffff; border: 2px solid var(--border); border-radius: 8px;">
                       <ul id="list-pelanggan-pesanan-${realIdx}" class="autocomplete-list"></ul>
                    </div>
                    <input type="text" class="wide" value="${escapeHTML(p.al || '')}" placeholder="Ketik Alamat Lengkap..." onchange="pesanan[${realIdx}].al=this.value; saveData();" style="font-size: 13.5px; background: ${p.al ? '#f0f9ff' : '#ffffff'}; border: 1px solid #cbd5e1; border-radius: 8px;">
                </td>
                <td data-label="Untuk Tanggal"><input type="date" value="${p.tgl || ''}" onchange="pesanan[${realIdx}].tgl=this.value; saveData(); renderPesanan();"></td>
                <td data-label="Rincian Varian">${itemsHtml}</td>
                <td data-label="Aksi" class="text-center"><button class="btn-danger" style="border:none; border-radius:8px; padding: 15px;" onclick="hapusPesanan(${realIdx})" title="Hapus Pesanan Ini"><i class="fas fa-trash"></i></button></td>
            </tr>`;
        }).join(''); 
    }
    
    if(tbody) tbody.innerHTML = tbodyHtml;
    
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
