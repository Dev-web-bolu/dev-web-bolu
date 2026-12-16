function getFinCabang() {
    return "";
}

const KAT_PEMASUKAN = ["Penjualan Tunai", "Pelunasan Piutang", "Pendapatan Lain-lain"];
const KAT_PENGELUARAN_HPP = [
    "Upah Produksi", "Biaya Bahan Bakar / Gas", "Biaya Listrik Pabrik/Produksi",
    "Transport Pembelian Bahan", "Jasa Lipat Dus", "Biaya Produksi Lainnya"
];
const KAT_PENGELUARAN_OPEX = [
    "Biaya Listrik Toko/Operasional", "Biaya Pengiriman", "Upah Pengiriman / Kurir",
    "Biaya Gaji Pegawai", "Biaya Penyusutan", "Biaya Operasional Lainnya", "Prive Owner (Tarik Laba)"
];
const KAT_PENGELUARAN = [...KAT_PENGELUARAN_HPP, ...KAT_PENGELUARAN_OPEX];

let _ctJenisAktif = 'Pengeluaran';
let _ctAkunAktif = 'Kas';
let _ctKategoriAktif = KAT_PENGELUARAN_HPP[0];

function hitungSaldoPerCabang(targetCabang) {
    let saldoKas = 0;
    let saldoBank = 0;

    (typeof bukuKeuangan !== 'undefined' ? bukuKeuangan : []).forEach(bk => {
        let cbg = bk.cabang || "Pusat Tasikmalaya";
        if (targetCabang && targetCabang !== 'semua' && cbg !== targetCabang) return;

        let nom = parseFloat(bk.nominal) || 0;
        if (bk.jenis_transaksi === 'Pemasukan') {
            if (bk.akun === 'Kas') saldoKas += nom;
            else if (bk.akun === 'Bank') saldoBank += nom;
        } else if (bk.jenis_transaksi === 'Pengeluaran') {
            if (bk.akun === 'Kas') saldoKas -= nom;
            else if (bk.akun === 'Bank') saldoBank -= nom;
        } else if (bk.jenis_transaksi === 'Mutasi') {
            if (bk.akun === 'Kas') saldoKas -= nom;
            else if (bk.akun === 'Bank') saldoBank -= nom;
            if (bk.akun_tujuan === 'Kas') saldoKas += nom;
            else if (bk.akun_tujuan === 'Bank') saldoBank += nom;
        }
    });

    (typeof penjualan !== 'undefined' ? penjualan : []).forEach(j => {
        let cbg = j.cabang || "Pusat Tasikmalaya";
        if (targetCabang && targetCabang !== 'semua' && cbg !== targetCabang) return;

        let dibayar = parseFloat(j.dibayar) || 0;
        if (dibayar > 0) {
            let metode = j.metode_bayar || 'Kas';
            if (metode === 'Kas') saldoKas += dibayar;
            else if (metode === 'Bank') saldoBank += dibayar;
        }
    });

    return { saldoKas, saldoBank };
}

function bukaHalamanCatatTransaksi(modeDefault = 'Pengeluaran') {
    if (typeof bukaPage === 'function') bukaPage('page-catat-transaksi', null);

    let todayStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const elTgl = document.getElementById('ct-tanggal');
    const elNom = document.getElementById('ct-nominal');
    const elKet = document.getElementById('ct-keterangan');
    const selCb = document.getElementById('ct-cabang');

    if (elTgl) elTgl.value = todayStr;
    if (elNom) elNom.value = '';
    if (elKet) elKet.value = '';

    if (selCb) {
        selCb.innerHTML = '';
        let role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        if (role === 'owner') {
            if (typeof daftarCabang !== 'undefined') {
                daftarCabang.forEach(c => selCb.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
            }
            selCb.disabled = false;
            if (typeof _dashCabangAktif !== 'undefined' && _dashCabangAktif && _dashCabangAktif !== 'semua') {
                selCb.value = _dashCabangAktif;
            }
        } else {
            let cbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
            selCb.innerHTML = `<option value="${escapeHTML(cbg)}">${escapeHTML(cbg)}</option>`;
            selCb.disabled = true;
        }
    }

    pilihAkunCatatTransaksi('Kas');
    setModeCatatTransaksi(modeDefault);
    updateInfoSaldoCatatTransaksi();
}

// Kompatibilitas otomatis jika ada tombol lama memanggil modal
function bukaModalTransaksiFin() {
    bukaHalamanCatatTransaksi('Pengeluaran');
}
function bukaModalMutasiFin() {
    bukaHalamanCatatTransaksi('Mutasi');
}

function setModeCatatTransaksi(mode) {
    _ctJenisAktif = mode || 'Pengeluaran';

    document.querySelectorAll('#ct-mode-tabs .ct-mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-mode') === _ctJenisAktif);
    });

    const akunWrap = document.getElementById('ct-akun-wrap');
    const mutasiWrap = document.getElementById('ct-mutasi-wrap');
    const katWrap = document.getElementById('ct-kategori-wrap');
    const akunLbl = document.getElementById('ct-akun-label');

    if (_ctJenisAktif === 'Mutasi') {
        if (akunWrap) akunWrap.style.display = 'none';
        if (mutasiWrap) mutasiWrap.style.display = 'block';
        if (katWrap) katWrap.style.display = 'none';
    } else {
        if (akunWrap) akunWrap.style.display = 'block';
        if (mutasiWrap) mutasiWrap.style.display = 'none';
        if (katWrap) katWrap.style.display = 'block';
        if (akunLbl) {
            akunLbl.innerHTML = _ctJenisAktif === 'Pemasukan'
                ? '<i class="fas fa-wallet"></i> Masuk Ke Akun'
                : '<i class="fas fa-wallet"></i> Sumber Dana Keluar';
        }
        renderPillKategoriCatat();
    }
    updateInfoSaldoCatatTransaksi();
}

function renderPillKategoriCatat() {
    const container = document.getElementById('ct-kategori-list');
    if (!container) return;

    if (_ctJenisAktif === 'Pemasukan') {
        if (!KAT_PEMASUKAN.includes(_ctKategoriAktif)) _ctKategoriAktif = KAT_PEMASUKAN[0];
        container.innerHTML = `
            <div class="ct-kat-grid">
                ${KAT_PEMASUKAN.map(k => `
                    <button type="button" class="ct-kat-pill ${_ctKategoriAktif === k ? 'active' : ''}" onclick="pilihKategoriCatat('${escapeHTML(k)}')">
                        ${escapeHTML(k)}
                    </button>
                `).join('')}
            </div>`;
    } else {
        if (!KAT_PENGELUARAN.includes(_ctKategoriAktif)) _ctKategoriAktif = KAT_PENGELUARAN_HPP[0];
        container.innerHTML = `
            <div class="ct-kat-group-lbl"><i class="fas fa-industry"></i> Biaya Produksi (HPP)</div>
            <div class="ct-kat-grid">
                ${KAT_PENGELUARAN_HPP.map(k => `
                    <button type="button" class="ct-kat-pill ${_ctKategoriAktif === k ? 'active' : ''}" onclick="pilihKategoriCatat('${escapeHTML(k)}')">
                        ${escapeHTML(k)}
                    </button>
                `).join('')}
            </div>
            <div class="ct-kat-group-lbl" style="margin-top: 12px;"><i class="fas fa-store"></i> Biaya Operasional Toko</div>
            <div class="ct-kat-grid">
                ${KAT_PENGELUARAN_OPEX.map(k => `
                    <button type="button" class="ct-kat-pill ${_ctKategoriAktif === k ? 'active' : ''}" onclick="pilihKategoriCatat('${escapeHTML(k)}')">
                        ${escapeHTML(k)}
                    </button>
                `).join('')}
            </div>`;
    }
}

function pilihKategoriCatat(kat) {
    _ctKategoriAktif = kat;
    renderPillKategoriCatat();
}

function pilihAkunCatatTransaksi(akun) {
    _ctAkunAktif = akun;
    const cardKas = document.getElementById('ct-card-kas');
    const cardBank = document.getElementById('ct-card-bank');
    if (cardKas) cardKas.classList.toggle('active', akun === 'Kas');
    if (cardBank) cardBank.classList.toggle('active', akun === 'Bank');
}

function tambahNominalCepat(nilaiTambah) {
    const el = document.getElementById('ct-nominal');
    if (!el) return;
    let curr = parseFloat(el.value) || 0;
    el.value = curr + nilaiTambah;
}

function setTanggalCatatCepat(offsetHari) {
    const el = document.getElementById('ct-tanggal');
    if (!el) return;
    let baseStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    let d = new Date(baseStr + 'T00:00:00');
    d.setDate(d.getDate() + offsetHari);
    let y = d.getFullYear();
    let m = String(d.getMonth() + 1).padStart(2, '0');
    let day = String(d.getDate()).padStart(2, '0');
    el.value = `${y}-${m}-${day}`;
}

function sinkronMutasiCatat(changedSide) {
    const asal = document.getElementById('ct-mutasi-asal');
    const tujuan = document.getElementById('ct-mutasi-tujuan');
    if (!asal || !tujuan) return;
    if (asal.value === tujuan.value) {
        if (changedSide === 'asal') tujuan.value = (asal.value === 'Kas') ? 'Bank' : 'Kas';
        else asal.value = (tujuan.value === 'Kas') ? 'Bank' : 'Kas';
    }
    updateInfoSaldoCatatTransaksi();
}

function tukarArahMutasi() {
    const asal = document.getElementById('ct-mutasi-asal');
    const tujuan = document.getElementById('ct-mutasi-tujuan');
    if (!asal || !tujuan) return;
    let tmp = asal.value;
    asal.value = tujuan.value;
    tujuan.value = tmp;
    updateInfoSaldoCatatTransaksi();
}

function updateInfoSaldoCatatTransaksi() {
    const cbg = document.getElementById('ct-cabang')?.value || '';
    const { saldoKas, saldoBank } = hitungSaldoPerCabang(cbg);
    const fmt = (v) => (typeof rp === 'function') ? rp(v) : ('Rp ' + v.toLocaleString('id-ID'));

    const elKas = document.getElementById('ct-saldo-kas-info');
    const elBank = document.getElementById('ct-saldo-bank-info');
    if (elKas) elKas.innerText = 'Saldo: ' + fmt(saldoKas);
    if (elBank) elBank.innerText = 'Saldo: ' + fmt(saldoBank);

    const asalVal = document.getElementById('ct-mutasi-asal')?.value || 'Kas';
    const tujuanVal = document.getElementById('ct-mutasi-tujuan')?.value || 'Bank';
    const elMutAsal = document.getElementById('ct-mutasi-saldo-asal');
    const elMutTujuan = document.getElementById('ct-mutasi-saldo-tujuan');
    if (elMutAsal) elMutAsal.innerText = 'Saldo: ' + fmt(asalVal === 'Kas' ? saldoKas : saldoBank);
    if (elMutTujuan) elMutTujuan.innerText = 'Saldo: ' + fmt(tujuanVal === 'Kas' ? saldoKas : saldoBank);
}

let isProcessingFin = false;

function simpanCatatTransaksi(tambahLagi = false) {
    if (isProcessingFin) return;

    const tgl = document.getElementById('ct-tanggal')?.value || '';
    const nominal = parseFloat(document.getElementById('ct-nominal')?.value);
    const keterangan = (document.getElementById('ct-keterangan')?.value || '').trim();
    const cabang = document.getElementById('ct-cabang')?.value || 'Pusat Tasikmalaya';

    if (!tgl || isNaN(nominal) || nominal <= 0) {
        return showToast("Nominal dan tanggal wajib diisi!", "error");
    }
    if (!keterangan) {
        return showToast("Isi catatan singkat transaksi!", "error");
    }

    isProcessingFin = true;
    let userName = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "System";

    if (_ctJenisAktif === 'Mutasi') {
        const asal = document.getElementById('ct-mutasi-asal')?.value || 'Kas';
        const tujuan = document.getElementById('ct-mutasi-tujuan')?.value || 'Bank';
        if (asal === tujuan) {
            isProcessingFin = false;
            return showToast("Akun asal dan tujuan tidak boleh sama!", "error");
        }

        bukuKeuangan.unshift({
            id: "fin_" + Date.now(),
            tanggal: tgl,
            cabang: cabang,
            jenis_transaksi: "Mutasi",
            kategori: "Pindah Buku",
            akun: asal,
            akun_tujuan: tujuan,
            nominal: nominal,
            keterangan: keterangan,
            user_input: userName,
            timestamp: Date.now()
        });
        showToast(`Mutasi ${asal} ➔ ${tujuan} berhasil dicatat!`, "success");
    } else {
        bukuKeuangan.unshift({
            id: "fin_" + Date.now(),
            tanggal: tgl,
            cabang: cabang,
            jenis_transaksi: _ctJenisAktif,
            kategori: _ctKategoriAktif,
            akun: _ctAkunAktif,
            nominal: nominal,
            keterangan: keterangan,
            user_input: userName,
            timestamp: Date.now()
        });
        showToast(`${_ctJenisAktif} via ${_ctAkunAktif} berhasil dicatat!`, "success");
    }

    saveData();
    renderBukuKeuangan();
    updateInfoSaldoCatatTransaksi();

    if (tambahLagi) {
        document.getElementById('ct-nominal').value = '';
        document.getElementById('ct-keterangan').value = '';
        document.getElementById('ct-nominal').focus();
    } else {
        if (typeof bukaPage === 'function') bukaPage('page-buku-keuangan', null);
    }

    setTimeout(() => { isProcessingFin = false; }, 800);
}

function hapusTransaksiFin(idFin) {
    confirmDelete("Hapus baris catatan keuangan ini secara permanen?", () => {
        bukuKeuangan = bukuKeuangan.filter(bk => bk.id !== idFin);
        saveData();
        renderBukuKeuangan();
        
        try {
            if(typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
                db.collection('buku_keuangan').doc(idFin).delete().catch(e => console.warn("Gagal hapus di Cloud:", e));
            }
        } catch(e) {
            console.error("Gagal mengeksekusi Firebase delete:", e);
        }
    });
}
window.finTabAktif = 'Semua';
window.finTampilSemua = false;

function setFinTab(tabName, btnEl) {
    window.finTabAktif = tabName;
    window.finTampilSemua = false; 
    let btns = document.querySelectorAll('#fin-tabs .fin-tab-btn');
    if (btns.length > 0) {
        btns.forEach(b => b.classList.remove('active'));
        btnEl.classList.add('active');
    }
    renderBukuKeuangan();
}

function toggleFinRiwayat() {
    window.finTampilSemua = !window.finTampilSemua;
    renderBukuKeuangan();
}

let _renderKeuanganTimer;
function renderBukuKeuangan() {
    clearTimeout(_renderKeuanganTimer);
    _renderKeuanganTimer = setTimeout(() => {
        _executeRenderBukuKeuangan();
    }, 150);
}

function _executeRenderBukuKeuangan() {
    let listContainer = document.getElementById('list-buku-keuangan');
    if (!listContainer) return;

    let targetCabang = getFinCabang(); // FILTER AKTIF

    let saldoKas = 0; let saldoBank = 0;
    let gabunganRiwayat = []; 
    bukuKeuangan.forEach(bk => {
        // PERBAIKAN: Masukkan data lama ke Pusat Tasikmalaya
        let cbg = bk.cabang || "Pusat Tasikmalaya";
        if (targetCabang !== "" && cbg !== targetCabang) return;

        let nom = parseFloat(bk.nominal) || 0;
        if (bk.jenis_transaksi === 'Pemasukan') {
            if (bk.akun === 'Kas') saldoKas += nom;
            else if (bk.akun === 'Bank') saldoBank += nom;
        } else if (bk.jenis_transaksi === 'Pengeluaran') {
            if (bk.akun === 'Kas') saldoKas -= nom;
            else if (bk.akun === 'Bank') saldoBank -= nom;
        } else if (bk.jenis_transaksi === 'Mutasi') {
            if (bk.akun === 'Kas') saldoKas -= nom; else if (bk.akun === 'Bank') saldoBank -= nom;
            if (bk.akun_tujuan === 'Kas') saldoKas += nom; else if (bk.akun_tujuan === 'Bank') saldoBank += nom;
        }
        gabunganRiwayat.push(bk);
    });
    
    let totalPiutang = 0;
    if (typeof penjualan !== 'undefined') {
        penjualan.forEach(j => {
            let cbg = j.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) return; 

            let sisa = parseFloat(j.sisaBayar) || 0;
            if (sisa > 0) totalPiutang += sisa;

            let dibayar = parseFloat(j.dibayar) || 0;
            if (dibayar > 0) {
                let metode = j.metode_bayar || 'Kas';
                if (metode === 'Kas') saldoKas += dibayar; else if (metode === 'Bank') saldoBank += dibayar;

                gabunganRiwayat.push({
                    id: j.id, tanggal: j.tgl || j.tanggal || "-", jenis_transaksi: 'Pemasukan', kategori: 'Penjualan Kasir',
                    akun: metode, nominal: dibayar, keterangan: `Nota: ${j.id} (${j.n || 'Umum'})`,
                    timestamp: j.timestamp || 0, is_auto: true 
                });
            }
        }); 
    }
    if (typeof bukuKeuangan !== 'undefined') {
        bukuKeuangan.forEach(bk => {
            if (targetCabang !== "" && (bk.cabang || "") !== targetCabang) return; 
            if (bk.kategori === 'Piutang Manual') {
                totalPiutang += parseFloat(bk.nominal) || 0;
            }
        });
    }
        
    
    let elKas = document.getElementById('fin-saldo-kas');
    let elBank = document.getElementById('fin-saldo-bank');
    let elPiutang = document.getElementById('fin-total-piutang');
    
    if(elKas) elKas.innerText = typeof rp === 'function' ? rp(saldoKas) : "Rp " + saldoKas;
    if(elBank) elBank.innerText = typeof rp === 'function' ? rp(saldoBank) : "Rp " + saldoBank;
    if(elPiutang) elPiutang.innerText = typeof rp === 'function' ? rp(totalPiutang) : "Rp " + totalPiutang;
    
    let filterBulanEl = document.getElementById('fin-filter-bulan');
    if (filterBulanEl && !filterBulanEl.value) {
        filterBulanEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,7) : new Date().toISOString().slice(0,7);
    }
    let filterBulan = filterBulanEl ? filterBulanEl.value : "";

    let filteredData = gabunganRiwayat.filter(bk => bk.tanggal && bk.tanggal.startsWith(filterBulan));
    if (window.finTabAktif !== 'Semua') {
        filteredData = filteredData.filter(bk => bk.jenis_transaksi === window.finTabAktif);
    }
    
    filteredData.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    let listHtml = '';
    let batasTampil = window.finTampilSemua ? filteredData.length : 2;
    let dataYangDitampilkan = filteredData.slice(0, batasTampil);

    if (filteredData.length === 0) {
        listContainer.innerHTML = `<div style="text-align: center; padding: 30px 10px; color: var(--text-muted); font-weight: 700; font-size: 13px; background: #f8fafc; border-radius: 12px; border: 1px dashed #cbd5e1;"><i class="fas fa-folder-open" style="font-size: 24px; margin-bottom: 10px; color: #cbd5e1;"></i><br>Belum ada transaksi di tab ini pada bulan tersebut.</div>`;
    } else {
        listContainer.innerHTML = dataYangDitampilkan.map(bk => {
            let symbol = ''; let valColor = ''; let iconClass = ''; let iconHtml = ''; let textAkun = '';
            
            if (bk.jenis_transaksi === 'Pemasukan') {
                symbol = '+'; valColor = '#16a34a'; iconClass = 'in'; iconHtml = '<i class="fas fa-arrow-down"></i>';
                textAkun = bk.akun;
            } else if (bk.jenis_transaksi === 'Pengeluaran') {
                symbol = '-'; valColor = '#dc2626'; iconClass = 'out'; iconHtml = '<i class="fas fa-arrow-up"></i>';
                textAkun = bk.akun;
            } else if (bk.jenis_transaksi === 'Mutasi') {
                symbol = ''; valColor = '#0284c7'; iconClass = 'mut'; iconHtml = '<i class="fas fa-exchange-alt"></i>';
                textAkun = `${bk.akun} ➔ ${bk.akun_tujuan}`;
            }
            
            let btnHapus = "";
            if (bk.is_auto) {
                btnHapus = `<div style="font-size: 8.5px; font-weight: 800; color: #94a3b8; background: #f1f5f9; padding: 3px 6px; border-radius: 4px;"><i class="fas fa-lock"></i> Auto</div>`;
            } else if (bk.kategori === 'Modal Awal Usaha') {
                btnHapus = `<div style="font-size: 8.5px; font-weight: 800; color: #d97706; background: #fef3c7; padding: 3px 6px; border-radius: 4px;"><i class="fas fa-lock"></i> Modal</div>`;
            } else {
                btnHapus = `<button onclick="hapusTransaksiFin('${bk.id}')" style="background: transparent; border: none; color: #fca5a5; cursor: pointer; padding: 2px 4px; font-size: 11px;"><i class="fas fa-trash-alt"></i></button>`;
            }

            return `
            <div class="fin-list-item">
                <div class="fin-icon-box ${iconClass}">${iconHtml}</div>
                <div class="fin-item-body">
                    <div class="fin-item-title">${escapeHTML(bk.keterangan || "-")}</div>
                    <div class="fin-item-subtitle">
                        <span style="color: var(--primary); font-weight: 800;">${(bk.tanggal||"").slice(8,10)}/${(bk.tanggal||"").slice(5,7)}</span> &bull; 
                        <span>${escapeHTML(bk.kategori || "-")}</span>
                    </div>
                    <div style="font-size: 8.5px; font-weight: 700; color: #94a3b8; font-family: monospace; margin-top: 3px; letter-spacing: 0.5px;"><i class="fas fa-receipt"></i> ${bk.id}</div>
                </div>
                <div class="fin-item-right">
                    <div class="fin-item-nominal" style="color: ${valColor};">${symbol} ${typeof rp === 'function' ? rp(bk.nominal) : bk.nominal}</div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span class="fin-badge-akun">${textAkun}</span>
                        ${btnHapus}
                    </div>
                </div>
            </div>`;
        }).join('');
    }

    if (filteredData.length > 2) {
        let btnText = window.finTampilSemua ? `<i class="fas fa-chevron-up"></i> Sembunyikan` : `<i class="fas fa-chevron-down"></i> Tampilkan Semua (${filteredData.length} Transaksi)`;
        listContainer.innerHTML += `<button class="fin-btn-more" onclick="toggleFinRiwayat()">${btnText}</button>`;
    }
    let panelHpp = document.getElementById('panel-kalkulasi-hpp');
    if (panelHpp && panelHpp.style.display === 'block') {
        kalkulasiHPP();
    }
}
setTimeout(() => { if (document.getElementById('page-buku-keuangan')) renderBukuKeuangan(); }, 1500);

function togglePanelHPP() {
    let panel = document.getElementById('panel-kalkulasi-hpp');
    let btn = document.querySelector('button[onclick="togglePanelHPP()"]'); 

    if (panel.style.display === 'none' || panel.style.display === '') {
        panel.style.display = 'block';
        if (btn) {
            btn.innerHTML = '<i class="fas fa-times-circle" style="font-size: 16px;"></i> Tutup Analisis HPP';
        }

        let todayStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,7) : new Date().toISOString().slice(0,7);
        let tglInput = document.getElementById('hpp-filter-tgl');
        if(tglInput) tglInput.value = todayStr;
        
        kalkulasiHPP(); 
    } else {
        panel.style.display = 'none';
        if (btn) {
            btn.innerHTML = '<i class="fas fa-calculator" style="font-size: 16px;"></i> Buka Analisis HPP';
        }
    }
}

function kalkulasiHPP() {
    let tglInput = document.getElementById('hpp-filter-tgl');
    if (!tglInput || !tglInput.value) return;
    let tglFilter = tglInput.value; 
    
    let targetCabang = getFinCabang(); 

    let totalBiayaBahan = 0;
    let totalProduksiLoyang = 0;
    let totalOverhead = 0;

    if (typeof checklistHistory !== 'undefined') {
        checklistHistory.forEach(chk => {
            if (targetCabang !== "" && (chk.cabang || "") !== targetCabang) return; 

            let tglProd = chk.tgl || chk.tanggal || chk.timestamp_str || "";
            if (tglProd.substring(0, 7) === tglFilter.substring(0, 7)) {
                
                totalProduksiLoyang += (parseFloat(chk.qty) || parseFloat(chk.hasil_loyang) || parseFloat(chk.totalLoyang) || 0);
                let preCalcBahan = parseFloat(chk.total_biaya_bahan) || parseFloat(chk.biayaBahan) || parseFloat(chk.totalModal) || 0;
                
                if (preCalcBahan > 0) {
                    totalBiayaBahan += preCalcBahan;
                } else if (chk.items && Array.isArray(chk.items)) {
                    chk.items.forEach(item => {
                        let namaBahan = item.nama || item.prod || "";
                        let qtyButuh = parseFloat(item.butuh || item.qty) || 0;
                        
                        if (typeof bahanBaku !== 'undefined' && namaBahan) {
                            let masterBahan = bahanBaku.find(b => b.nama === namaBahan);
                            if (masterBahan) {
                                let hargaMaster = parseFloat(masterBahan.harga) || 0;
                                let unitBahan = (item.unit || "").toLowerCase();
                                if (unitBahan === 'g' || unitBahan === 'gr' || unitBahan === 'gram' || unitBahan === 'ml') {
                                    qtyButuh = qtyButuh / 1000;
                                } 
                                else if (unitBahan === '') {
                                    if (qtyButuh >= 100 && hargaMaster >= 4000) {
                                        qtyButuh = qtyButuh / 1000;
                                    }
                                }
                                
                                totalBiayaBahan += (hargaMaster * qtyButuh);
                            }
                        }
                    });
                }
            }
        });
    }

    if (typeof bukuKeuangan !== 'undefined') {
        let kategoriOverheadHPP = ["Upah Produksi", "Biaya Bahan Bakar / Gas", "Biaya Listrik Pabrik/Produksi", "Transport Pembelian Bahan", "Jasa Lipat Dus", "Biaya Produksi Lainnya"];
        bukuKeuangan.forEach(bk => {
            if (targetCabang !== "" && (bk.cabang || "") !== targetCabang) return; 

            let bkTgl = bk.tanggal || bk.tgl || "";
            if (bkTgl.substring(0, 7) === tglFilter.substring(0, 7) && bk.jenis_transaksi === 'Pengeluaran') {
                if (kategoriOverheadHPP.includes(bk.kategori || "")) {
                    totalOverhead += parseFloat(bk.nominal) || 0;
                }
            }
        });
    }

    let totalBiayaKeseluruhan = totalBiayaBahan + totalOverhead;
    let hppPerLoyang = totalProduksiLoyang > 0 ? (totalBiayaKeseluruhan / totalProduksiLoyang) : 0;

    let elBahan = document.getElementById('hpp-val-bahan');
    let elOverhead = document.getElementById('hpp-val-overhead');
    let elLoyang = document.getElementById('hpp-val-loyang');
    let elFinal = document.getElementById('hpp-val-final');

    if(elBahan) elBahan.innerText = typeof rp === 'function' ? rp(totalBiayaBahan) : "Rp " + Math.round(totalBiayaBahan);
    if(elOverhead) elOverhead.innerText = typeof rp === 'function' ? rp(totalOverhead) : "Rp " + Math.round(totalOverhead);
    if(elLoyang) elLoyang.innerText = totalProduksiLoyang + " Lyg";
    if(elFinal) elFinal.innerText = typeof rp === 'function' ? rp(hppPerLoyang) : "Rp " + Math.round(hppPerLoyang);
}

function renderLaporanLabaRugi() {
    let elBulan = document.getElementById('filter-bulan-laba');
    if (!elBulan || !elBulan.value) {
        if(elBulan) elBulan.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,7) : new Date().toISOString().slice(0,7);
    }
    let filterBulan = elBulan ? elBulan.value : "";
    let targetCabang = "";
    let filterLabaUI = document.getElementById('filter-cabang-laba-ui');
    let userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';

    if (filterLabaUI) {
        if (userRole === 'owner') {
            if (filterLabaUI.options.length <= 1 && typeof daftarCabang !== 'undefined' && daftarCabang.length > 0) {
                filterLabaUI.innerHTML = '<option value="semua">-- Semua Cabang --</option>';
                daftarCabang.forEach(c => filterLabaUI.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
            }
        } else {
            let userCbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "";
            filterLabaUI.innerHTML = `<option value="${escapeHTML(userCbg)}">${escapeHTML(userCbg)}</option>`;
            filterLabaUI.disabled = true;
        }
        targetCabang = filterLabaUI.value === 'semua' ? "" : filterLabaUI.value;
    } else {
        targetCabang = getFinCabang(); 
    }
    
    let printPeriode = document.getElementById('print-periode');
    if(printPeriode && filterBulan) {
        let [thn, bln] = filterBulan.split('-');
        const namaBulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
        let namaCbgPrint = targetCabang === "" ? "Semua Cabang" : targetCabang;
        printPeriode.innerText = "Periode: " + namaBulan[parseInt(bln)-1] + " " + thn + ` (${namaCbgPrint})`;
    }

    let penjualanKotor = 0;
    let returPenjualan = 0;
    
    if (typeof penjualan !== 'undefined') {
        penjualan.forEach(j => {
            let cbg = j.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) return; 

            let jTgl = j.tgl || j.tanggal || "";
            if (jTgl.substring(0,7) === filterBulan) {
                let netTransaksi = parseFloat(j.total) || 0; 
                let nilaiReturDiskon = parseFloat(j.diskon) || 0;
                
                if (j.items && Array.isArray(j.items)) {
                    j.items.forEach(item => {
                        let qtyRetur = parseFloat(item.qtyRetur) || 0;
                        if (qtyRetur > 0) {
                            let pObj = typeof produkBolu !== 'undefined' ? produkBolu.find(x => x.nama === item.prodNama) : null;
                            let rPcs = pObj ? (pObj.rPcs || 12) : 12;
                            let getMult = (u) => {
                                if (u === 'Lyg') return rPcs / 6;
                                if (u === 'Ksk') return 5;
                                if (u === 'Pcs') return 1 / 6;
                                return 1; 
                            };
                            let multRetur = getMult(item.unitRetur || "Pcs");
                            nilaiReturDiskon += ((parseFloat(item.harga) || 0) * qtyRetur * multRetur);
                        }
                    });
                }
                
                returPenjualan += nilaiReturDiskon;
                penjualanKotor += (netTransaksi + nilaiReturDiskon); 
            }
        });
    }

    let bahanBakuLR = 0;
    if (typeof checklistHistory !== 'undefined') {
        checklistHistory.forEach(chk => {
            let cbg = chk.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) return; 

            let tglProd = chk.tgl || chk.tanggal || chk.timestamp_str || "";
            if (tglProd.substring(0, 7) === filterBulan) {
                let preCalcBahan = parseFloat(chk.total_biaya_bahan) || parseFloat(chk.biayaBahan) || parseFloat(chk.totalModal) || 0;
                if (preCalcBahan > 0) {
                    bahanBakuLR += preCalcBahan;
                } else if (chk.items && Array.isArray(chk.items)) {
                    chk.items.forEach(item => {
                        let namaBahan = item.nama || item.prod || "";
                        let qtyButuh = parseFloat(item.butuh || item.qty) || 0;
                        let unitBahan = (item.unit || "").toLowerCase();
                        if (typeof bahanBaku !== 'undefined' && namaBahan) {
                            let masterBahan = bahanBaku.find(x => x.nama === namaBahan);
                            if (masterBahan) {
                                let hargaMaster = parseFloat(masterBahan.harga) || 0;
                                if (unitBahan === 'g' || unitBahan === 'gr' || unitBahan === 'gram' || unitBahan === 'ml') qtyButuh = qtyButuh / 1000;
                                else if (unitBahan === '') if (qtyButuh >= 100 && hargaMaster >= 4000) qtyButuh = qtyButuh / 1000;
                                bahanBakuLR += (hargaMaster * qtyButuh);
                            }
                        }
                    });
                }
            }
        });
    }

    let mapPengeluaran = {
        "Upah Produksi": 0, "Biaya Bahan Bakar / Gas": 0, "Biaya Listrik Pabrik/Produksi": 0, 
        "Transport Pembelian Bahan": 0, "Jasa Lipat Dus": 0, "Biaya Produksi Lainnya": 0,
        "Biaya Listrik Toko/Operasional": 0, "Biaya Pengiriman": 0, "Upah Pengiriman / Kurir": 0,
        "Biaya Gaji Pegawai": 0, "Biaya Penyusutan": 0, "Biaya Operasional Lainnya": 0
    };

    let pemasukanLain = 0;
    if (typeof bukuKeuangan !== 'undefined') {
        bukuKeuangan.forEach(bk => {
            let cbg = bk.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) return; 

            let bkTgl = bk.tanggal || bk.tgl || "";
            if (bkTgl.substring(0, 7) === filterBulan) {
                if (bk.jenis_transaksi === 'Pengeluaran' && mapPengeluaran[bk.kategori] !== undefined) {
                    mapPengeluaran[bk.kategori] += parseFloat(bk.nominal) || 0;
                } else if (bk.jenis_transaksi === 'Pemasukan' && bk.kategori !== 'Penjualan Tunai' && bk.kategori !== 'Pelunasan Piutang') {
                     pemasukanLain += parseFloat(bk.nominal) || 0;
                }
            }
        });
    }

    let pendapatanBersih = penjualanKotor - returPenjualan;
    let hppUpah = mapPengeluaran["Upah Produksi"];
    let hppGas = mapPengeluaran["Biaya Bahan Bakar / Gas"];
    let hppListrik = mapPengeluaran["Biaya Listrik Pabrik/Produksi"];
    let hppTransport = mapPengeluaran["Transport Pembelian Bahan"];
    let hppLipat = mapPengeluaran["Jasa Lipat Dus"];
    let hppLain = mapPengeluaran["Biaya Produksi Lainnya"];
    
    let totalHPP = bahanBakuLR + hppUpah + hppGas + hppListrik + hppTransport + hppLipat + hppLain;
    let labaKotor = pendapatanBersih - totalHPP;
    
    let opListrik = mapPengeluaran["Biaya Listrik Toko/Operasional"];
    let opKirim = mapPengeluaran["Biaya Pengiriman"];
    let opUpahKirim = mapPengeluaran["Upah Pengiriman / Kurir"];
    let opGaji = mapPengeluaran["Biaya Gaji Pegawai"];
    let opSusut = mapPengeluaran["Biaya Penyusutan"];
    let opLain = mapPengeluaran["Biaya Operasional Lainnya"];
    
    let totalOpex = opListrik + opKirim + opUpahKirim + opGaji + opSusut + opLain;
    let labaBersih = labaKotor - totalOpex + pemasukanLain;

    const setRp = (id, val) => { let el = document.getElementById(id); if(el) el.innerText = typeof rp === 'function' ? rp(val) : "Rp " + Math.round(val); };
    
    setRp('lr-penjualan', penjualanKotor);
    setRp('lr-retur', returPenjualan);
    setRp('lr-pendapatan-bersih', pendapatanBersih);
    
    setRp('lr-bahan-baku', bahanBakuLR); 
    setRp('lr-upah-prod', hppUpah);
    setRp('lr-gas', hppGas);
    setRp('lr-listrik-prod', hppListrik);
    setRp('lr-transport', hppTransport);
    setRp('lr-lipat-dus', hppLipat);
    setRp('lr-lain-prod', hppLain);
    
    setRp('lr-total-hpp', totalHPP);
    setRp('lr-laba-kotor', labaKotor);
    
    setRp('lr-listrik-ops', opListrik);
    setRp('lr-pengiriman', opKirim);
    setRp('lr-upah-kirim', opUpahKirim);
    setRp('lr-gaji-pegawai', opGaji);
    setRp('lr-penyusutan', opSusut);
    setRp('lr-lain-ops', opLain);
    
    setRp('lr-total-opex', totalOpex);
    setRp('lr-laba-bersih', labaBersih);
}

function switchLaporanTab(tabId) {
    const btnLr = document.getElementById('btn-tab-lr');
    const btnNeraca = document.getElementById('btn-tab-neraca');
    const contentLr = document.getElementById('tab-laba-rugi-content');
    const contentNeraca = document.getElementById('tab-neraca-content');

    if (tabId === 'lr') {
        btnLr.style.background = '#ffffff'; 
        btnLr.style.color = 'var(--primary)'; 
        btnLr.style.boxShadow = '0 4px 10px rgba(0,0,0,0.08)';
        btnNeraca.style.background = 'transparent'; 
        btnNeraca.style.color = '#64748b'; 
        btnNeraca.style.boxShadow = 'none';
        contentLr.style.display = 'block';
        contentNeraca.style.display = 'none';
        renderLaporanLabaRugi();
    } else {
        btnNeraca.style.background = '#ffffff'; 
        btnNeraca.style.color = 'var(--primary)'; 
        btnNeraca.style.boxShadow = '0 4px 10px rgba(0,0,0,0.08)';
        btnLr.style.background = 'transparent'; 
        btnLr.style.color = '#64748b'; 
        btnLr.style.boxShadow = 'none';
        contentLr.style.display = 'none';
        contentNeraca.style.display = 'block';
        renderNeraca();
    }
}

function renderNeraca() {
    let tglEl = document.getElementById('filter-tgl-neraca');
    if (!tglEl || !tglEl.value) {
        if(tglEl) tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
    }
    let tglFilter = tglEl ? tglEl.value : "";
    
    // PERBAIKAN: Isi otomatis Dropdown Cabang Neraca Aset dengan Javascript
    let targetCabang = "";
    let filterNeracaUI = document.getElementById('filter-cabang-neraca-ui');
    let userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';

    if (filterNeracaUI) {
        if (userRole === 'owner') {
            if (filterNeracaUI.options.length <= 1 && typeof daftarCabang !== 'undefined' && daftarCabang.length > 0) {
                filterNeracaUI.innerHTML = '<option value="semua">-- Semua Cabang --</option>';
                daftarCabang.forEach(c => filterNeracaUI.innerHTML += `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`);
            }
        } else {
            let userCbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "";
            filterNeracaUI.innerHTML = `<option value="${escapeHTML(userCbg)}">${escapeHTML(userCbg)}</option>`;
            filterNeracaUI.disabled = true;
        }
        targetCabang = filterNeracaUI.value === 'semua' ? "" : filterNeracaUI.value;
    } else {
        targetCabang = getFinCabang(); 
    }
    
    let totalUang = 0;
    let piutang = 0; 
    let totalAsetBahan = 0;
    let totalAsetBolu = 0;
    
    if (typeof bukuKeuangan !== 'undefined') {
        bukuKeuangan.forEach(bk => {
            let cbg = bk.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) return; 
            
            let bkTgl = bk.tanggal || bk.tgl || "";
            if (bkTgl.substring(0, 10) <= tglFilter.substring(0, 10)) {
                if (bk.jenis_transaksi === 'Pemasukan') {
                    totalUang += parseFloat(bk.nominal) || 0;
                } else if (bk.jenis_transaksi === 'Pengeluaran') {
                    totalUang -= parseFloat(bk.nominal) || 0;
                }
                if (bk.kategori === 'Piutang Manual') {
                    piutang += parseFloat(bk.nominal) || 0;
                }
            }
        });
    }

    if (typeof penjualan !== 'undefined') {
        penjualan.forEach(j => {
            let cbg = j.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) return; 

            let jTgl = j.tgl || j.tanggal || "";
            if (jTgl.substring(0, 10) <= tglFilter.substring(0, 10)) {
                let sisa = parseFloat(j.sisaBayar) || 0;
                if (sisa > 0) piutang += sisa;

                let dibayar = parseFloat(j.dibayar) || 0;
                if (dibayar > 0) {
                    totalUang += dibayar;
                }
            }
        });
    }

    let nilaiBahan = 0;
    if (typeof bahanBaku !== 'undefined') {
        bahanBaku.forEach(b => {
            let stokBahanAct = parseFloat(b.stok) || 0;
            nilaiBahan += (stokBahanAct * (parseFloat(b.harga) || 0));
        });
    }

    let nilaiBolu = 0;
    let globalBiayaBahan = 0;
    let globalProduksiLoyang = 0;
    let globalOverhead = 0;
    
    if (typeof checklistHistory !== 'undefined') {
        checklistHistory.forEach(chk => {
            let cbg = chk.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) return; 

            globalProduksiLoyang += (parseFloat(chk.qty) || parseFloat(chk.hasil_loyang) || parseFloat(chk.totalLoyang) || 0);
            let preCalcBahan = parseFloat(chk.total_biaya_bahan) || parseFloat(chk.biayaBahan) || parseFloat(chk.totalModal) || 0;
            
            if (preCalcBahan > 0) {
                globalBiayaBahan += preCalcBahan;
            } 
            else if (chk.items && Array.isArray(chk.items)) {
                chk.items.forEach(item => {
                    let namaBahan = item.nama || item.prod || "";
                    let qtyButuh = parseFloat(item.butuh || item.qty) || 0;
                    let unitBahan = (item.unit || "").toLowerCase();
                    
                    if (typeof bahanBaku !== 'undefined' && namaBahan) {
                        let masterBahan = bahanBaku.find(x => x.nama === namaBahan);
                        if (masterBahan) {
                            let hargaMaster = parseFloat(masterBahan.harga) || 0;
                            if (unitBahan === 'g' || unitBahan === 'gr' || unitBahan === 'gram' || unitBahan === 'ml') {
                                qtyButuh = qtyButuh / 1000;
                            } else if (unitBahan === '') {
                                if (qtyButuh >= 100 && hargaMaster >= 4000) qtyButuh = qtyButuh / 1000;
                            }
                            globalBiayaBahan += (hargaMaster * qtyButuh);
                        }
                    }
                });
            }
        });
    }
    
    if (typeof bukuKeuangan !== 'undefined') {
        let katOverhead = ["Upah Produksi", "Biaya Bahan Bakar / Gas", "Biaya Listrik Pabrik/Produksi", "Transport Pembelian Bahan", "Jasa Lipat Dus", "Biaya Produksi Lainnya"];
        bukuKeuangan.forEach(bk => {
            let cbg = bk.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) return; 
            
            if (bk.jenis_transaksi === 'Pengeluaran' && katOverhead.includes(bk.kategori || "")) {
                globalOverhead += parseFloat(bk.nominal) || 0;
            }
        });
    }

    let avgHppLoyang = 0;
    if (globalProduksiLoyang > 0) {
        avgHppLoyang = (globalBiayaBahan + globalOverhead) / globalProduksiLoyang;
    }
    
    if (typeof produkBolu !== 'undefined') {
        produkBolu.forEach(p => {
            let rPcs = p.rPcs || 12;
            let stokBoluAct = parseFloat(p.stokPcs) || 0;
            
            let hppPcs = avgHppLoyang / rPcs; 
            nilaiBolu += (stokBoluAct * hppPcs);
        });
    }

    let totalAsset = totalUang + piutang + nilaiBahan + nilaiBolu;
    
    let elK = document.getElementById('neraca-kas');
    let elP = document.getElementById('neraca-piutang');
    let elB = document.getElementById('neraca-bahan');
    let elBo = document.getElementById('neraca-bolu');
    let elT = document.getElementById('neraca-total');
    
    if(elK) elK.innerText = typeof rp === 'function' ? rp(totalUang) : "Rp " + totalUang;
    if(elP) elP.innerText = typeof rp === 'function' ? rp(piutang) : "Rp " + piutang;
    if(elB) elB.innerText = typeof rp === 'function' ? rp(nilaiBahan) : "Rp " + Math.round(nilaiBahan);
    if(elBo) elBo.innerText = typeof rp === 'function' ? rp(nilaiBolu) : "Rp " + Math.round(nilaiBolu);
    if(elT) elT.innerText = typeof rp === 'function' ? rp(totalAsset) : "Rp " + Math.round(totalAsset);
}
let isDownloadingPDF = false;

async function cetakPDFPiutang() {
    if (isDownloadingPDF) return;
    
    let targetCabang = getFinCabang(); 
    let piutangJual = (typeof penjualan !== 'undefined' ? penjualan : []).filter(j => {
        if (targetCabang !== "" && (j.cabang || "") !== targetCabang) return false; 
        return (parseFloat(j.sisaBayar) || 0) > 0;
    }).map(j => ({
        id: j.id,
        tgl: j.tgl || "-",
        ket: "Nota Kasir: " + (j.n && j.n.trim() !== "" ? j.n : "Umum"),
        petugas: "Kasir/Sistem",
        nominal: parseFloat(j.sisaBayar) || 0
    }));

    // 2. Kumpulkan Piutang Manual dari Buku Keuangan
    let piutangManual = (typeof bukuKeuangan !== 'undefined' ? bukuKeuangan : []).filter(bk => {
        if (targetCabang !== "" && (bk.cabang || "") !== targetCabang) return false; 
        return bk.kategori === 'Piutang Manual';
    }).map(bk => ({
        id: bk.id,
        tgl: bk.tanggal || "-",
        ket: bk.keterangan || "Piutang Manual",
        petugas: bk.user_input || "System",
        nominal: parseFloat(bk.nominal) || 0
    }));

    // 3. Gabungkan keduanya & urutkan dari yang terbaru
    let allPiutang = [...piutangJual, ...piutangManual];
    allPiutang.sort((a,b) => new Date(b.tgl) - new Date(a.tgl)); 
    
    if (allPiutang.length === 0) {
        if(typeof showToast === 'function') showToast("Alhamdulillah, tidak ada piutang aktif saat ini.", "success");
        return;
    }

    isDownloadingPDF = true;
    if(typeof showLoading === 'function') showLoading('Menyiapkan Dokumen Resmi...');
    
    setTimeout(async () => {
        if (typeof initPdfModules === 'function') {
            let ready = await initPdfModules();
            if (!ready) { 
                if(typeof hideLoading === 'function') hideLoading(); 
                isDownloadingPDF = false;
                return; 
            }
        }
        
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            let tglCetak = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
            
            let grandTotal = 0;
            let tableData = [];

            // Susun data untuk Tabel PDF
            allPiutang.forEach((p, i) => {
                grandTotal += p.nominal;
                tableData.push([
                    i + 1,
                    p.tgl,
                    p.id,
                    p.ket,
                    p.petugas,
                    typeof rp === 'function' ? rp(p.nominal) : "Rp " + p.nominal
                ]);
            });

            function addWatermarkAndFooter(docParam, pageNumber) {
                docParam.setFont("helvetica", "bold");
                docParam.setFontSize(65);
                docParam.setTextColor(240, 244, 248); 
                docParam.text("BOLU SAKINAH", 105, 170, { align: "center", angle: 45 });
                docParam.setFont("helvetica", "italic");
                docParam.setFontSize(8);
                docParam.setTextColor(150, 150, 150);
                docParam.setLineWidth(0.2);
                docParam.line(15, 282, 195, 282); 
                
                let timeStr = new Date().toLocaleTimeString('id-ID');
                docParam.text(`Dicetak otomatis oleh Sistem Operasional Bolu Sakinah pada: ${tglCetak} ${timeStr}`, 15, 287);
                docParam.text(`Halaman ${pageNumber}`, 195, 287, { align: "right" });
                docParam.setTextColor(0, 0, 0); 
            }

            addWatermarkAndFooter(doc, 1);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(18);
            doc.setTextColor(15, 23, 42); 
            doc.text("BOLU SAKINAH", 105, 22, { align: "center" });
            
            doc.setFontSize(9);
            doc.setTextColor(100, 116, 139);
            doc.text("Pusat Produksi & Penjualan Bolu Berkualitas", 105, 27, { align: "center" });
            
            doc.setFontSize(13);
            doc.setTextColor(0, 0, 0);
            doc.text("LAPORAN RINCIAN PIUTANG KESELURUHAN", 105, 36, { align: "center" });
            
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
            doc.text(`Cabang: ${targetCabang || 'Semua Cabang'} | Per Tanggal: ${tglCetak}`, 105, 42, { align: "center" });
            
            doc.setLineWidth(0.8);
            doc.line(15, 46, 195, 46);
            doc.autoTable({
                startY: 52,
                head: [['NO', 'TANGGAL', 'ID REFERENSI', 'KETERANGAN / PEMINJAM', 'PETUGAS', 'NOMINAL']],
                body: tableData,
                theme: 'grid',
                headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255], fontStyle: 'bold' },
                styles: { fontSize: 8.5, cellPadding: 3, textColor: [51, 65, 85] },
                columnStyles: {
                    0: { halign: 'center', cellWidth: 10 },
                    1: { halign: 'center', cellWidth: 22 },
                    5: { halign: 'right', fontStyle: 'bold', textColor: [220, 38, 38] }
                },
                didDrawPage: function (data) {
                    if (data.pageNumber > 1) addWatermarkAndFooter(doc, data.pageNumber);
                }
            });

            let finalY = doc.lastAutoTable.finalY + 10;
            
            if (finalY > 240) { 
                doc.addPage(); 
                addWatermarkAndFooter(doc, doc.internal.getNumberOfPages());
                finalY = 25; 
            }
            
            doc.setLineWidth(0.8);
            doc.line(15, finalY, 195, finalY);
            finalY += 8;
            
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            let totalStr = typeof rp === 'function' ? rp(grandTotal) : "Rp " + grandTotal;
            doc.text(`TOTAL KESELURUHAN PIUTANG`, 15, finalY);
            doc.setTextColor(220, 38, 38); 
            doc.text(`${totalStr}`, 195, finalY, { align: "right" });
            doc.setTextColor(0, 0, 0);
            
            finalY += 25;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
            doc.text(`Tasikmalaya, ${tglCetak}`, 160, finalY, { align: "center" });
            finalY += 5;
            doc.text("Bagian Keuangan", 160, finalY, { align: "center" });
            
            finalY += 25;
            doc.setFont("helvetica", "bold");
            doc.text("", 160, finalY, { align: "center" });
            doc.setLineWidth(0.3);
            doc.line(135, finalY + 1, 185, finalY + 1);
            
            doc.save(`Laporan_Piutang_Keseluruhan_${tglCetak}.pdf`);
            if(typeof showToast === 'function') showToast("Laporan Resmi berhasil diunduh!", "success");
        } catch(e) {
            console.error(e);
            if(typeof showToast === 'function') showToast("Gagal mengunduh PDF.", "error");
        } finally {
            if(typeof hideLoading === 'function') hideLoading();
            setTimeout(() => { isDownloadingPDF = false; }, 1000);
        }
    }, 800);
}

async function cetakPDFNeraca() {
    if (typeof isDownloadingPDF !== 'undefined' && isDownloadingPDF) return;
    window.isDownloadingPDF = true;
    let targetCabang = "";
    let filterNeracaUI = document.getElementById('filter-cabang-neraca-ui');
    if (filterNeracaUI) {
        targetCabang = filterNeracaUI.value === 'semua' ? "" : filterNeracaUI.value;
    } else {
        targetCabang = typeof getFinCabang === 'function' ? getFinCabang() : ""; 
    }
    
    if (typeof initPdfModules === 'function') {
        let ready = await initPdfModules();
        if (!ready) { isDownloadingPDF = false; return; }
    }

    let tglEl = document.getElementById('filter-tgl-neraca');
    let tgl = tglEl ? tglEl.value : "";
    if(!tgl) tgl = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);

    showLoading('Menyiapkan Dokumen Neraca Resmi...');
    setTimeout(() => {
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            
            function addWatermarkAndFooter(docParam) {
                docParam.setFont("helvetica", "bold");
                docParam.setFontSize(65);
                docParam.setTextColor(240, 244, 248); 
                docParam.text("BOLU SAKINAH", 105, 170, { align: "center", angle: 45 });
                docParam.setFont("helvetica", "italic");
                docParam.setFontSize(8);
                docParam.setTextColor(150, 150, 150);
                docParam.setLineWidth(0.2);
                docParam.line(15, 282, 195, 282); 
                
                let timeStr = new Date().toLocaleTimeString('id-ID');
                docParam.text(`Dicetak otomatis oleh Sistem ERP Bolu Sakinah pada: ${tgl} ${timeStr}`, 15, 287);
                docParam.setTextColor(0, 0, 0); 
            }

            addWatermarkAndFooter(doc);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(18);
            doc.setTextColor(15, 23, 42); 
            doc.text("BOLU SAKINAH", 105, 22, { align: "center" });
            
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.text("LAPORAN NERACA ASET (BALANCE SHEET)", 105, 38, { align: "center" });
            
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
            let dateObj = new Date(tgl);
            let dateStr = isNaN(dateObj) ? tgl : dateObj.toLocaleDateString('id-ID', {day: 'numeric', month: 'long', year: 'numeric'});
            doc.text(`Cabang: ${targetCabang || 'Semua Cabang'}`, 105, 44, { align: "center" });
            doc.text(`Per Tanggal: ${dateStr}`, 105, 49, { align: "center" });
            doc.setLineWidth(0.8);
            doc.line(15, 53, 195, 53);

            let currentY = 65;
            doc.setFillColor(241, 245, 249); 
            doc.rect(15, currentY - 6, 180, 10, 'F');
            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.text("ASET", 18, currentY + 0.5);
            
            currentY += 12;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(11);
            let items = [
                { label: "1. Kas Tunai & Saldo Bank", val: document.getElementById('neraca-kas').innerText || "Rp 0" },
                { label: "2. Piutang Usaha (Belum Lunas)", val: document.getElementById('neraca-piutang').innerText || "Rp 0" },
                { label: "3. Persediaan Bahan Baku (Gudang)", val: document.getElementById('neraca-bahan').innerText || "Rp 0" },
                { label: "4. Persediaan Bolu (Etalase)", val: document.getElementById('neraca-bolu').innerText || "Rp 0" }
            ];

            items.forEach(item => {
                doc.text(item.label, 18, currentY);
                doc.text(item.val, 185, currentY, { align: "right" });
                doc.setDrawColor(226, 232, 240);
                doc.setLineWidth(0.2);
                doc.line(15, currentY + 3, 195, currentY + 3);
                currentY += 10;
            });
            
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(0.8);
            doc.line(15, currentY, 195, currentY);
            currentY += 8;
            
            doc.setFont("helvetica", "bold");
            doc.setFontSize(13);
            doc.text("TOTAL ASET", 18, currentY);
            doc.setTextColor(220, 38, 38); 
            doc.text(document.getElementById('neraca-total').innerText || "Rp 0", 185, currentY, { align: "right" });
            doc.setTextColor(0, 0, 0); 
            
            currentY += 35;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
            doc.text(`Tasikmalaya, ${dateStr}`, 160, currentY, { align: "center" });
            currentY += 5;
            doc.text("Manajemen Bolu Sakinah", 160, currentY, { align: "center" });
            
            currentY += 25;
            doc.setFont("helvetica", "bold");
            doc.text("", 160, currentY, { align: "center" });
            doc.setLineWidth(0.3);
            doc.line(135, currentY + 1, 185, currentY + 1); 

            doc.save(`Laporan_Neraca_${tgl}.pdf`);
            if(typeof showToast === 'function') showToast("Laporan Neraca Resmi Berhasil Diunduh!", "success");
        } catch(e) {
            console.error(e);
            if(typeof showToast === 'function') showToast("Gagal mengunduh PDF.", "error");
        } finally {
            hideLoading();
            setTimeout(() => { isDownloadingPDF = false; }, 1000);
        }
    }, 1000);
}

window.cetakLaporanKeuanganHarian58mm = async function() {
    if (typeof isDownloadingPDF !== 'undefined' && isDownloadingPDF) return;
    window.isDownloadingPDF = true;

    let tglFilterInput = document.querySelector('#page-buku-keuangan input[type="date"]'); 
    let targetDate = tglFilterInput && tglFilterInput.value ? tglFilterInput.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10));
    let targetCabang = getFinCabang(); 

    let dataHarian = (typeof bukuKeuangan !== 'undefined' ? bukuKeuangan : []).filter(bk => {
        if (targetCabang !== "" && (bk.cabang || "") !== targetCabang) return false; 
        let bkTgl = bk.tanggal || bk.tgl || "";
        return bkTgl.substring(0, 10) === targetDate;
    });

    if(dataHarian.length === 0) {
        window.isDownloadingPDF = false;
        return typeof showToast === 'function' ? showToast("Tidak ada transaksi keuangan pada tanggal tersebut!", "error") : alert("Kosong");
    }

    let ready = typeof initPdfModules === 'function' ? await initPdfModules() : true;
    if (!ready) {
        window.isDownloadingPDF = false; 
        return;
    }

    if (typeof showLoading === 'function') showLoading('Menyiapkan Struk Keuangan 58mm...');

    setTimeout(() => {
        try {
            const { jsPDF } = window.jspdf;
            let totalMasuk = 0;
            let totalKeluar = 0;
            dataHarian.sort((a,b) => (a.timestamp || 0) - (b.timestamp || 0));
            let barisData = dataHarian.length;
            let totalPanjang = 60 + (barisData * 11) + 40; 
            const doc = new jsPDF('p', 'mm', [58, totalPanjang]);
            let currentY = 10;
            
            doc.setFontSize(11); doc.setFont("helvetica", "bold");
            doc.text("LAPORAN KAS HARIAN", 29, currentY, {align: 'center'}); currentY += 5;
            doc.setFontSize(10); doc.text("BOLU SAKINAH", 29, currentY, {align: 'center'}); currentY += 7;

            doc.setFontSize(8.5); doc.setFont("helvetica", "normal");
            doc.text(`Tanggal : ${targetDate}`, 3, currentY); currentY += 4;
            
            let cbText = targetCabang || 'Semua Cabang';
            if(cbText.length > 25) cbText = cbText.substring(0, 25) + '..'; 
            doc.text(`Cabang  : ${cbText}`, 3, currentY); currentY += 4;

            let tglCetak = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
            let jamCetak = new Date().toLocaleTimeString('id-ID', {hour: '2-digit', minute:'2-digit'});
            doc.text(`Dicetak : ${tglCetak} ${jamCetak}`, 3, currentY); currentY += 4;

            let petugasCetak = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : 'Sistem';
            doc.text(`Petugas : ${petugasCetak}`, 3, currentY); currentY += 4;

            doc.setLineWidth(0.4); doc.line(3, currentY, 55, currentY); currentY += 5;
            doc.setFontSize(8.5);
            
            dataHarian.forEach(bk => {
                let nom = parseFloat(bk.nominal) || 0;
                let isMasuk = bk.jenis_transaksi === 'Pemasukan';
                if(isMasuk) totalMasuk += nom; else totalKeluar += nom;

                let ket = bk.keterangan || bk.kategori || "Transaksi";
                if(ket.length > 22) ket = ket.substring(0, 22) + '..';

                let jam = "--:--";
                if(bk.timestamp) {
                    let d = new Date(bk.timestamp);
                    jam = d.getHours().toString().padStart(2,'0') + ":" + d.getMinutes().toString().padStart(2,'0');
                }

                doc.setFont("helvetica", "bold");
                doc.text(`${jam} | ${isMasuk ? 'MASUK' : 'KELUAR'} (${bk.akun || 'Kas'})`, 3, currentY); currentY += 4;
                
                doc.setFont("helvetica", "normal");
                doc.text(`  > ${ket}`, 3, currentY);
                let nomStr = typeof rp === 'function' ? rp(nom) : "Rp " + nom;
                doc.setFont("helvetica", "bold");
                doc.text(`${isMasuk ? '+' : '-'} ${nomStr}`, 55, currentY, {align: 'right'});
                doc.setFont("helvetica", "normal");
                currentY += 6;
            });

            doc.setLineWidth(0.2); doc.setLineDashPattern([1, 1], 0); doc.line(3, currentY, 55, currentY); currentY += 5; doc.setLineDashPattern([], 0);
            doc.setFontSize(9); doc.setFont("helvetica", "bold");
            
            let sumMasukStr = typeof rp === 'function' ? rp(totalMasuk) : "Rp " + totalMasuk;
            let sumKeluarStr = typeof rp === 'function' ? rp(totalKeluar) : "Rp " + totalKeluar;
            
            let saldoBersih = totalMasuk - totalKeluar;
            let saldoBersihStr = typeof rp === 'function' ? rp(saldoBersih) : "Rp " + saldoBersih;

            doc.text("TOTAL MASUK", 3, currentY); doc.text(sumMasukStr, 55, currentY, {align: 'right'}); currentY += 5;
            doc.text("TOTAL KELUAR", 3, currentY); doc.text(sumKeluarStr, 55, currentY, {align: 'right'}); currentY += 6;
            
            doc.setLineWidth(0.4); doc.line(3, currentY, 55, currentY); currentY += 6;

            doc.setFontSize(10);
            doc.text("SALDO BERSIH", 3, currentY); doc.text(saldoBersihStr, 55, currentY, {align: 'right'}); currentY += 8;

            doc.setFontSize(8); doc.setFont("helvetica", "italic");
            doc.text("Buku Keuangan Terpadu", 29, currentY, {align: 'center'});

            doc.save(`Keuangan_Harian_${targetDate}.pdf`);
            if (typeof showToast === 'function') showToast("Struk Keuangan Harian Diunduh!", "success");

        } catch (e) {
            console.error(e);
            if(typeof showToast === 'function') showToast("Gagal mengunduh Struk.", "error");
        } finally {
            if (typeof hideLoading === 'function') hideLoading();
            setTimeout(() => { window.isDownloadingPDF = false; }, 1000);
        }
    }, 800);
};

setTimeout(() => {
    let elTgl = document.getElementById('tgl-cetak-fin-harian');
    if(elTgl && !elTgl.value) elTgl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0,10) : new Date().toISOString().slice(0,10);
}, 1000);
window.cetakPDFLabaRugi = async function() {
    if (typeof isDownloadingPDF !== 'undefined' && isDownloadingPDF) return;
    window.isDownloadingPDF = true;
    let targetCabang = "";
    let filterLabaUI = document.getElementById('filter-cabang-laba-ui');
    if (filterLabaUI) {
        targetCabang = filterLabaUI.value === 'semua' ? "" : filterLabaUI.value;
    } else {
        targetCabang = typeof getFinCabang === 'function' ? getFinCabang() : ""; 
    }

    let elBulan = document.getElementById('filter-bulan-laba');
    let filterBulan = elBulan && elBulan.value ? elBulan.value : new Date().toISOString().slice(0,7);
    let [thn, bln] = filterBulan.split('-');
    const namaBulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    let bulanStr = namaBulan[parseInt(bln)-1] + " " + thn;

    if (typeof initPdfModules === 'function') {
        let ready = await initPdfModules();
        if (!ready) { window.isDownloadingPDF = false; return; }
    }

    if(typeof showLoading === 'function') showLoading('Menyiapkan Dokumen Laba Rugi Resmi...');

    setTimeout(() => {
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            doc.setFont("helvetica", "bold");
            doc.setFontSize(65);
            doc.setTextColor(240, 244, 248); 
            doc.text("BOLU SAKINAH", 105, 170, { align: "center", angle: 45 });
            
            doc.setFont("helvetica", "italic");
            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.setLineWidth(0.2);
            doc.line(15, 282, 195, 282); 
            let timeStr = new Date().toLocaleTimeString('id-ID');
            let tglCetak = new Date().toLocaleDateString('id-ID');
            doc.text(`Dicetak otomatis oleh Sistem ERP Bolu Sakinah pada: ${tglCetak} ${timeStr}`, 15, 287);
            doc.setTextColor(15, 23, 42); 
            doc.setFont("helvetica", "bold");
            doc.setFontSize(18);
            doc.text("BOLU SAKINAH", 105, 22, { align: "center" });
            
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.text("LAPORAN LABA RUGI (INCOME STATEMENT)", 105, 38, { align: "center" });
            
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
            let textCabang = targetCabang === "" ? "Semua Cabang" : targetCabang;
            doc.text(`Cabang: ${textCabang}`, 105, 44, { align: "center" });
            doc.text(`Periode: ${bulanStr}`, 105, 49, { align: "center" });
            
            doc.setLineWidth(0.8);
            doc.line(15, 53, 195, 53);

            let currentY = 62;
            const drawRow = (label, valId, isBold, isDanger, isTotal) => {
                let el = document.getElementById(valId);
                let valText = el ? el.innerText : "Rp 0";
                
                if (isBold) doc.setFont("helvetica", "bold"); else doc.setFont("helvetica", "normal");
                if (isDanger) doc.setTextColor(220, 38, 38); else doc.setTextColor(0,0,0);
                
                if(isTotal) doc.setFontSize(11); else doc.setFontSize(10);
                
                doc.text(label, 18, currentY);
                doc.text(valText, 185, currentY, { align: "right" });
                
                if (isTotal) {
                    doc.setDrawColor(0,0,0); doc.setLineWidth(0.5);
                    doc.line(15, currentY + 3, 195, currentY + 3);
                    currentY += 10;
                } else {
                    doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.2);
                    doc.line(15, currentY + 3, 195, currentY + 3);
                    currentY += 8;
                }
                doc.setTextColor(0,0,0);
            };
            doc.setFillColor(241, 245, 249); 
            doc.rect(15, currentY - 5, 180, 8, 'F');
            doc.setFont("helvetica", "bold"); doc.setFontSize(11);
            doc.text("PENDAPATAN", 18, currentY + 1);
            currentY += 9;
            
            drawRow("Penjualan Kotor", "lr-penjualan", false, false, false);
            drawRow("Retur Penjualan", "lr-retur", false, true, false);
            drawRow("Pendapatan Bersih", "lr-pendapatan-bersih", true, false, true);
            currentY += 2;
            doc.setFillColor(241, 245, 249); 
            doc.rect(15, currentY - 5, 180, 8, 'F');
            doc.setFont("helvetica", "bold"); doc.setFontSize(11);
            doc.text("HARGA POKOK PENJUALAN (HPP)", 18, currentY + 1);
            currentY += 9;
            
            drawRow("Penggunaan Bahan Baku", "lr-bahan-baku", false, false, false);
            drawRow("Biaya Upah Produksi", "lr-upah-prod", false, false, false);
            drawRow("Biaya Bahan Bakar / Gas", "lr-gas", false, false, false);
            drawRow("Biaya Listrik Pabrik/Produksi", "lr-listrik-prod", false, false, false);
            drawRow("Biaya Transport Pembelian", "lr-transport", false, false, false);
            drawRow("Biaya Jasa Lipat Dus", "lr-lipat-dus", false, false, false);
            drawRow("Biaya Produksi Lainnya", "lr-lain-prod", false, false, false);
            drawRow("Total HPP", "lr-total-hpp", true, true, true);
            
            currentY += 2;
            doc.setFontSize(12); doc.setTextColor(0,0,0);
            doc.text("LABA KOTOR", 18, currentY);
            doc.setFont("helvetica", "bold");
            doc.text(document.getElementById('lr-laba-kotor') ? document.getElementById('lr-laba-kotor').innerText : "Rp 0", 185, currentY, { align: "right" });
            currentY += 12;
            if(currentY > 230) { doc.addPage(); currentY = 20; }
            doc.setFillColor(241, 245, 249); 
            doc.rect(15, currentY - 5, 180, 8, 'F');
            doc.setFont("helvetica", "bold"); doc.setFontSize(11);
            doc.text("BIAYA OPERASIONAL", 18, currentY + 1);
            currentY += 9;
            
            drawRow("Biaya Listrik Toko/Operasional", "lr-listrik-ops", false, false, false);
            drawRow("Biaya Pengiriman", "lr-pengiriman", false, false, false);
            drawRow("Biaya Upah Pengiriman", "lr-upah-kirim", false, false, false);
            drawRow("Biaya Gaji Pegawai", "lr-gaji-pegawai", false, false, false);
            drawRow("Biaya Penyusutan", "lr-penyusutan", false, false, false);
            drawRow("Biaya Operasional Lainnya", "lr-lain-ops", false, false, false);
            drawRow("Total Biaya Operasional", "lr-total-opex", true, true, true);
            currentY += 5;
            doc.setFillColor(34, 197, 94); 
            doc.rect(15, currentY - 6, 180, 14, 'F');
            doc.setFont("helvetica", "bold");
            doc.setFontSize(14);
            doc.setTextColor(255, 255, 255);
            doc.text("LABA BERSIH", 18, currentY + 3);
            doc.text(document.getElementById('lr-laba-bersih') ? document.getElementById('lr-laba-bersih').innerText : "Rp 0", 185, currentY + 3, { align: "right" });
            doc.setTextColor(0, 0, 0); 
            currentY += 30;
            if(currentY > 260) { doc.addPage(); currentY = 30; }
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
            doc.text(`Tasikmalaya, ${tglCetak}`, 160, currentY, { align: "center" });
            currentY += 5;
            doc.text("Manajemen Bolu Sakinah", 160, currentY, { align: "center" });
            
            currentY += 25;
            doc.setFont("helvetica", "bold");
            doc.setLineWidth(0.3);
            doc.line(135, currentY + 1, 185, currentY + 1); 

            doc.save(`Laporan_Laba_Rugi_${bulanStr.replace(' ','_')}.pdf`);
            if(typeof showToast === 'function') showToast("Laporan Laba Rugi Resmi Berhasil Diunduh!", "success");
        } catch(e) {
            console.error(e);
            if(typeof showToast === 'function') showToast("Gagal mengunduh PDF.", "error");
        } finally {
            if(typeof hideLoading === 'function') hideLoading();
            setTimeout(() => { window.isDownloadingPDF = false; }, 1000);
        }
    }, 1000);
};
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

