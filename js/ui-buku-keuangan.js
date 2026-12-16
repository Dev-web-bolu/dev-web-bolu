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
const SET_OVERHEAD_HPP = new Set(KAT_PENGELUARAN_HPP);

let _ctJenisAktif = 'Pengeluaran';
let _ctAkunAktif = 'Kas';
let _ctKategoriAktif = KAT_PENGELUARAN_HPP[0];

function _buildBahanMap() {
    const map = new Map();
    if (typeof bahanBaku !== 'undefined') {
        for (let i = 0; i < bahanBaku.length; i++) {
            map.set(bahanBaku[i].nama, bahanBaku[i]);
        }
    }
    return map;
}

function _buildProdukMap() {
    const map = new Map();
    if (typeof produkBolu !== 'undefined') {
        for (let i = 0; i < produkBolu.length; i++) {
            map.set(produkBolu[i].nama, produkBolu[i]);
        }
    }
    return map;
}

function _hitungBiayaBahanChecklist(chk, bahanMap) {
    const preCalcBahan = parseFloat(chk.total_biaya_bahan) || parseFloat(chk.biayaBahan) || parseFloat(chk.totalModal) || 0;
    if (preCalcBahan > 0) return preCalcBahan;

    let total = 0;
    if (chk.items && Array.isArray(chk.items)) {
        for (let i = 0; i < chk.items.length; i++) {
            const item = chk.items[i];
            const namaBahan = item.nama || item.prod || "";
            if (!namaBahan) continue;

            const masterBahan = bahanMap.get(namaBahan);
            if (!masterBahan) continue;

            let qtyButuh = parseFloat(item.butuh || item.qty) || 0;
            const hargaMaster = parseFloat(masterBahan.harga) || 0;
            const unitBahan = (item.unit || "").toLowerCase();

            if (unitBahan === 'g' || unitBahan === 'gr' || unitBahan === 'gram' || unitBahan === 'ml') {
                qtyButuh = qtyButuh / 1000;
            } else if (unitBahan === '' && qtyButuh >= 100 && hargaMaster >= 4000) {
                qtyButuh = qtyButuh / 1000;
            }
            total += (hargaMaster * qtyButuh);
        }
    }
    return total;
}

function hitungSaldoPerCabang(targetCabang) {
    let saldoKas = 0;
    let saldoBank = 0;
    const filterAktif = !!(targetCabang && targetCabang !== 'semua');

    if (typeof bukuKeuangan !== 'undefined') {
        for (let i = 0; i < bukuKeuangan.length; i++) {
            const bk = bukuKeuangan[i];
            const cbg = bk.cabang || "Pusat Tasikmalaya";
            if (filterAktif && cbg !== targetCabang) continue;

            const nom = parseFloat(bk.nominal) || 0;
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
        }
    }

    if (typeof penjualan !== 'undefined') {
        for (let i = 0; i < penjualan.length; i++) {
            const j = penjualan[i];
            const cbg = j.cabang || "Pusat Tasikmalaya";
            if (filterAktif && cbg !== targetCabang) continue;

            const dibayar = parseFloat(j.dibayar) || 0;
            if (dibayar > 0) {
                const metode = j.metode_bayar || 'Kas';
                if (metode === 'Kas') saldoKas += dibayar;
                else if (metode === 'Bank') saldoBank += dibayar;
            }
        }
    }

    return { saldoKas, saldoBank };
}

function bukaHalamanCatatTransaksi(modeDefault = 'Pengeluaran') {
    if (typeof bukaPage === 'function') bukaPage('page-catat-transaksi', null);

    const todayStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const elTgl = document.getElementById('ct-tanggal');
    const elNom = document.getElementById('ct-nominal');
    const elKet = document.getElementById('ct-keterangan');
    const selCb = document.getElementById('ct-cabang');

    if (elTgl) elTgl.value = todayStr;
    if (elNom) elNom.value = '';
    if (elKet) elKet.value = '';

    if (selCb) {
        const role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        if (role === 'owner') {
            selCb.innerHTML = (typeof daftarCabang !== 'undefined' ? daftarCabang : [])
                .map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
            selCb.disabled = false;
            if (typeof _dashCabangAktif !== 'undefined' && _dashCabangAktif && _dashCabangAktif !== 'semua') {
                selCb.value = _dashCabangAktif;
            }
        } else {
            const cbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
            selCb.innerHTML = `<option value="${escapeHTML(cbg)}">${escapeHTML(cbg)}</option>`;
            selCb.disabled = true;
        }
    }

    pilihAkunCatatTransaksi('Kas');
    setModeCatatTransaksi(modeDefault);
    updateInfoSaldoCatatTransaksi();
}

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
    el.value = (parseFloat(el.value) || 0) + nilaiTambah;
}

function setTanggalCatatCepat(offsetHari) {
    const el = document.getElementById('ct-tanggal');
    if (!el) return;
    const baseStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const d = new Date(baseStr + 'T00:00:00');
    d.setDate(d.getDate() + offsetHari);
    el.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
    const tmp = asal.value;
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
    const userName = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : "System";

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
        const nomEl = document.getElementById('ct-nominal');
        const ketEl = document.getElementById('ct-keterangan');
        if (nomEl) nomEl.value = '';
        if (ketEl) ketEl.value = '';
        if (nomEl) nomEl.focus();
    } else if (typeof bukaPage === 'function') {
        bukaPage('page-buku-keuangan', null);
    }

    setTimeout(() => { isProcessingFin = false; }, 800);
}

function hapusTransaksiFin(idFin) {
    confirmDelete("Hapus baris catatan keuangan ini secara permanen?", () => {
        bukuKeuangan = bukuKeuangan.filter(bk => bk.id !== idFin);
        saveData();
        renderBukuKeuangan();

        try {
            if (typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
                db.collection('buku_keuangan').doc(idFin).delete().catch(e => console.warn("Gagal hapus di Cloud:", e));
            }
        } catch (e) {
            console.error("Gagal mengeksekusi Firebase delete:", e);
        }
    });
}

window.finTabAktif = 'Semua';
window.finTampilSemua = false;

function setFinTab(tabName, btnEl) {
    window.finTabAktif = tabName;
    window.finTampilSemua = false;
    const btns = document.querySelectorAll('#fin-tabs .fin-tab-btn');
    if (btns.length > 0) {
        btns.forEach(b => b.classList.remove('active'));
        if (btnEl) btnEl.classList.add('active');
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
    _renderKeuanganTimer = setTimeout(_executeRenderBukuKeuangan, 120);
}

function _executeRenderBukuKeuangan() {
    const listContainer = document.getElementById('list-buku-keuangan');
    if (!listContainer) return;

    const elTglCetak = document.getElementById('tgl-cetak-fin-harian');
    if (elTglCetak && !elTglCetak.value) {
        elTglCetak.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    }

    const targetCabang = getFinCabang();
    let saldoKas = 0, saldoBank = 0, totalPiutang = 0;
    const gabunganRiwayat = [];

    for (let i = 0; i < bukuKeuangan.length; i++) {
        const bk = bukuKeuangan[i];
        const cbg = bk.cabang || "Pusat Tasikmalaya";
        if (targetCabang !== "" && cbg !== targetCabang) continue;

        const nom = parseFloat(bk.nominal) || 0;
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

        if (bk.kategori === 'Piutang Manual') totalPiutang += nom;
        gabunganRiwayat.push(bk);
    }

    if (typeof penjualan !== 'undefined') {
        for (let i = 0; i < penjualan.length; i++) {
            const j = penjualan[i];
            const cbg = j.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) continue;

            const sisa = parseFloat(j.sisaBayar) || 0;
            if (sisa > 0) totalPiutang += sisa;

            const dibayar = parseFloat(j.dibayar) || 0;
            if (dibayar > 0) {
                const metode = j.metode_bayar || 'Kas';
                if (metode === 'Kas') saldoKas += dibayar;
                else if (metode === 'Bank') saldoBank += dibayar;

                gabunganRiwayat.push({
                    id: j.id, tanggal: j.tgl || j.tanggal || "-", jenis_transaksi: 'Pemasukan', kategori: 'Penjualan Kasir',
                    akun: metode, nominal: dibayar, keterangan: `Nota: ${j.id} (${j.n || 'Umum'})`,
                    timestamp: j.timestamp || 0, is_auto: true
                });
            }
        }
    }

    const fmt = (v) => typeof rp === 'function' ? rp(v) : ("Rp " + v);
    const elKas = document.getElementById('fin-saldo-kas');
    const elBank = document.getElementById('fin-saldo-bank');
    const elPiutang = document.getElementById('fin-total-piutang');
    if (elKas) elKas.innerText = fmt(saldoKas);
    if (elBank) elBank.innerText = fmt(saldoBank);
    if (elPiutang) elPiutang.innerText = fmt(totalPiutang);

    const filterBulanEl = document.getElementById('fin-filter-bulan');
    if (filterBulanEl && !filterBulanEl.value) {
        filterBulanEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 7) : new Date().toISOString().slice(0, 7);
    }
    const filterBulan = filterBulanEl ? filterBulanEl.value : "";

    let filteredData = gabunganRiwayat.filter(bk => {
        if (!bk.tanggal || !bk.tanggal.startsWith(filterBulan)) return false;
        return window.finTabAktif === 'Semua' || bk.jenis_transaksi === window.finTabAktif;
    });

    filteredData.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    const batasTampil = window.finTampilSemua ? filteredData.length : 2;
    const dataYangDitampilkan = filteredData.slice(0, batasTampil);

    if (filteredData.length === 0) {
        listContainer.innerHTML = `<div style="text-align: center; padding: 30px 10px; color: var(--text-muted); font-weight: 700; font-size: 13px; background: #f8fafc; border-radius: 12px; border: 1px dashed #cbd5e1;"><i class="fas fa-folder-open" style="font-size: 24px; margin-bottom: 10px; color: #cbd5e1;"></i><br>Belum ada transaksi di tab ini pada bulan tersebut.</div>`;
    } else {
        let html = dataYangDitampilkan.map(bk => {
            let symbol = '', valColor = '', iconClass = '', iconHtml = '', textAkun = '';

            if (bk.jenis_transaksi === 'Pemasukan') {
                symbol = '+'; valColor = '#16a34a'; iconClass = 'in'; iconHtml = '<i class="fas fa-arrow-down"></i>';
                textAkun = bk.akun;
            } else if (bk.jenis_transaksi === 'Pengeluaran') {
                symbol = '-'; valColor = '#dc2626'; iconClass = 'out'; iconHtml = '<i class="fas fa-arrow-up"></i>';
                textAkun = bk.akun;
            } else if (bk.jenis_transaksi === 'Mutasi') {
                valColor = '#0284c7'; iconClass = 'mut'; iconHtml = '<i class="fas fa-exchange-alt"></i>';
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
                        <span style="color: var(--primary); font-weight: 800;">${(bk.tanggal || "").slice(8, 10)}/${(bk.tanggal || "").slice(5, 7)}</span> &bull; 
                        <span>${escapeHTML(bk.kategori || "-")}</span>
                    </div>
                    <div style="font-size: 8.5px; font-weight: 700; color: #94a3b8; font-family: monospace; margin-top: 3px; letter-spacing: 0.5px;"><i class="fas fa-receipt"></i> ${bk.id}</div>
                </div>
                <div class="fin-item-right">
                    <div class="fin-item-nominal" style="color: ${valColor};">${symbol} ${fmt(bk.nominal)}</div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <span class="fin-badge-akun">${textAkun}</span>
                        ${btnHapus}
                    </div>
                </div>
            </div>`;
        }).join('');

        if (filteredData.length > 2) {
            const btnText = window.finTampilSemua
                ? `<i class="fas fa-chevron-up"></i> Sembunyikan`
                : `<i class="fas fa-chevron-down"></i> Tampilkan Semua (${filteredData.length} Transaksi)`;
            html += `<button class="fin-btn-more" onclick="toggleFinRiwayat()">${btnText}</button>`;
        }
        listContainer.innerHTML = html;
    }

    const panelHpp = document.getElementById('panel-kalkulasi-hpp');
    if (panelHpp && panelHpp.style.display === 'block') {
        kalkulasiHPP();
    }
}

function togglePanelHPP() {
    const panel = document.getElementById('panel-kalkulasi-hpp');
    const btn = document.querySelector('button[onclick="togglePanelHPP()"]');
    if (!panel) return;

    if (panel.style.display === 'none' || panel.style.display === '') {
        panel.style.display = 'block';
        if (btn) btn.innerHTML = '<i class="fas fa-times-circle" style="font-size: 16px;"></i> Tutup Analisis HPP';

        const todayStr = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 7) : new Date().toISOString().slice(0, 7);
        const tglInput = document.getElementById('hpp-filter-tgl');
        if (tglInput) tglInput.value = todayStr;
        kalkulasiHPP();
    } else {
        panel.style.display = 'none';
        if (btn) btn.innerHTML = '<i class="fas fa-calculator" style="font-size: 16px;"></i> Buka Analisis HPP';
    }
}

function kalkulasiHPP() {
    const tglInput = document.getElementById('hpp-filter-tgl');
    if (!tglInput || !tglInput.value) return;
    const bulanKey = tglInput.value.substring(0, 7);
    const targetCabang = getFinCabang();
    const bahanMap = _buildBahanMap();

    let totalBiayaBahan = 0;
    let totalProduksiLoyang = 0;
    let totalOverhead = 0;

    if (typeof checklistHistory !== 'undefined') {
        for (let i = 0; i < checklistHistory.length; i++) {
            const chk = checklistHistory[i];
            if (targetCabang !== "" && (chk.cabang || "") !== targetCabang) continue;
            const tglProd = chk.tgl || chk.tanggal || chk.timestamp_str || "";
            if (tglProd.substring(0, 7) !== bulanKey) continue;

            totalProduksiLoyang += (parseFloat(chk.qty) || parseFloat(chk.hasil_loyang) || parseFloat(chk.totalLoyang) || 0);
            totalBiayaBahan += _hitungBiayaBahanChecklist(chk, bahanMap);
        }
    }

    if (typeof bukuKeuangan !== 'undefined') {
        for (let i = 0; i < bukuKeuangan.length; i++) {
            const bk = bukuKeuangan[i];
            if (targetCabang !== "" && (bk.cabang || "") !== targetCabang) continue;
            const bkTgl = bk.tanggal || bk.tgl || "";
            if (bkTgl.substring(0, 7) === bulanKey && bk.jenis_transaksi === 'Pengeluaran' && SET_OVERHEAD_HPP.has(bk.kategori || "")) {
                totalOverhead += parseFloat(bk.nominal) || 0;
            }
        }
    }

    const hppPerLoyang = totalProduksiLoyang > 0 ? ((totalBiayaBahan + totalOverhead) / totalProduksiLoyang) : 0;
    const fmt = (v) => typeof rp === 'function' ? rp(v) : ("Rp " + Math.round(v));

    const elBahan = document.getElementById('hpp-val-bahan');
    const elOverhead = document.getElementById('hpp-val-overhead');
    const elLoyang = document.getElementById('hpp-val-loyang');
    const elFinal = document.getElementById('hpp-val-final');
    if (elBahan) elBahan.innerText = fmt(totalBiayaBahan);
    if (elOverhead) elOverhead.innerText = fmt(totalOverhead);
    if (elLoyang) elLoyang.innerText = totalProduksiLoyang + " Lyg";
    if (elFinal) elFinal.innerText = fmt(hppPerLoyang);
}

function renderLaporanLabaRugi() {
    const elBulan = document.getElementById('filter-bulan-laba');
    if (elBulan && !elBulan.value) {
        elBulan.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 7) : new Date().toISOString().slice(0, 7);
    }
    const filterBulan = elBulan ? elBulan.value : "";

    let targetCabang = "";
    const filterLabaUI = document.getElementById('filter-cabang-laba-ui');
    const userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';

    if (filterLabaUI) {
        if (userRole === 'owner') {
            if (filterLabaUI.options.length <= 1 && typeof daftarCabang !== 'undefined' && daftarCabang.length > 0) {
                filterLabaUI.innerHTML = '<option value="semua">-- Semua Cabang --</option>' +
                    daftarCabang.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
            }
        } else {
            const userCbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "";
            filterLabaUI.innerHTML = `<option value="${escapeHTML(userCbg)}">${escapeHTML(userCbg)}</option>`;
            filterLabaUI.disabled = true;
        }
        targetCabang = filterLabaUI.value === 'semua' ? "" : filterLabaUI.value;
    } else {
        targetCabang = getFinCabang();
    }

    const printPeriode = document.getElementById('print-periode');
    if (printPeriode && filterBulan) {
        const [thn, bln] = filterBulan.split('-');
        const namaBulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
        const namaCbgPrint = targetCabang === "" ? "Semua Cabang" : targetCabang;
        printPeriode.innerText = "Periode: " + namaBulan[parseInt(bln) - 1] + " " + thn + ` (${namaCbgPrint})`;
    }

    const produkMap = _buildProdukMap();
    const bahanMap = _buildBahanMap();
    let penjualanKotor = 0;
    let returPenjualan = 0;

    if (typeof penjualan !== 'undefined') {
        for (let i = 0; i < penjualan.length; i++) {
            const j = penjualan[i];
            const cbg = j.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) continue;

            const jTgl = j.tgl || j.tanggal || "";
            if (jTgl.substring(0, 7) !== filterBulan) continue;

            const netTransaksi = parseFloat(j.total) || 0;
            let nilaiReturDiskon = parseFloat(j.diskon) || 0;

            if (j.items && Array.isArray(j.items)) {
                for (let k = 0; k < j.items.length; k++) {
                    const item = j.items[k];
                    const qtyRetur = parseFloat(item.qtyRetur) || 0;
                    if (qtyRetur <= 0) continue;

                    const pObj = produkMap.get(item.prodNama);
                    const rPcs = pObj ? (pObj.rPcs || 12) : 12;
                    const u = item.unitRetur || "Pcs";
                    const multRetur = (u === 'Lyg') ? (rPcs / 6) : (u === 'Ksk' ? 5 : (u === 'Pcs' ? (1 / 6) : 1));
                    nilaiReturDiskon += ((parseFloat(item.harga) || 0) * qtyRetur * multRetur);
                }
            }

            returPenjualan += nilaiReturDiskon;
            penjualanKotor += (netTransaksi + nilaiReturDiskon);
        }
    }

    let bahanBakuLR = 0;
    if (typeof checklistHistory !== 'undefined') {
        for (let i = 0; i < checklistHistory.length; i++) {
            const chk = checklistHistory[i];
            const cbg = chk.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) continue;
            const tglProd = chk.tgl || chk.tanggal || chk.timestamp_str || "";
            if (tglProd.substring(0, 7) !== filterBulan) continue;

            bahanBakuLR += _hitungBiayaBahanChecklist(chk, bahanMap);
        }
    }

    const mapPengeluaran = {
        "Upah Produksi": 0, "Biaya Bahan Bakar / Gas": 0, "Biaya Listrik Pabrik/Produksi": 0,
        "Transport Pembelian Bahan": 0, "Jasa Lipat Dus": 0, "Biaya Produksi Lainnya": 0,
        "Biaya Listrik Toko/Operasional": 0, "Biaya Pengiriman": 0, "Upah Pengiriman / Kurir": 0,
        "Biaya Gaji Pegawai": 0, "Biaya Penyusutan": 0, "Biaya Operasional Lainnya": 0
    };

    let pemasukanLain = 0;
    if (typeof bukuKeuangan !== 'undefined') {
        for (let i = 0; i < bukuKeuangan.length; i++) {
            const bk = bukuKeuangan[i];
            const cbg = bk.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) continue;

            const bkTgl = bk.tanggal || bk.tgl || "";
            if (bkTgl.substring(0, 7) !== filterBulan) continue;

            if (bk.jenis_transaksi === 'Pengeluaran' && mapPengeluaran[bk.kategori] !== undefined) {
                mapPengeluaran[bk.kategori] += parseFloat(bk.nominal) || 0;
            } else if (bk.jenis_transaksi === 'Pemasukan' && bk.kategori !== 'Penjualan Tunai' && bk.kategori !== 'Pelunasan Piutang') {
                pemasukanLain += parseFloat(bk.nominal) || 0;
            }
        }
    }

    const pendapatanBersih = penjualanKotor - returPenjualan;
    const hppUpah = mapPengeluaran["Upah Produksi"];
    const hppGas = mapPengeluaran["Biaya Bahan Bakar / Gas"];
    const hppListrik = mapPengeluaran["Biaya Listrik Pabrik/Produksi"];
    const hppTransport = mapPengeluaran["Transport Pembelian Bahan"];
    const hppLipat = mapPengeluaran["Jasa Lipat Dus"];
    const hppLain = mapPengeluaran["Biaya Produksi Lainnya"];

    const totalHPP = bahanBakuLR + hppUpah + hppGas + hppListrik + hppTransport + hppLipat + hppLain;
    const labaKotor = pendapatanBersih - totalHPP;

    const opListrik = mapPengeluaran["Biaya Listrik Toko/Operasional"];
    const opKirim = mapPengeluaran["Biaya Pengiriman"];
    const opUpahKirim = mapPengeluaran["Upah Pengiriman / Kurir"];
    const opGaji = mapPengeluaran["Biaya Gaji Pegawai"];
    const opSusut = mapPengeluaran["Biaya Penyusutan"];
    const opLain = mapPengeluaran["Biaya Operasional Lainnya"];

    const totalOpex = opListrik + opKirim + opUpahKirim + opGaji + opSusut + opLain;
    const labaBersih = labaKotor - totalOpex + pemasukanLain;

    const setRp = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.innerText = typeof rp === 'function' ? rp(val) : ("Rp " + Math.round(val));
    };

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
    const tglEl = document.getElementById('filter-tgl-neraca');
    if (tglEl && !tglEl.value) {
        tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    }
    const tglKey = (tglEl ? tglEl.value : "").substring(0, 10);

    let targetCabang = "";
    const filterNeracaUI = document.getElementById('filter-cabang-neraca-ui');
    const userRole = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';

    if (filterNeracaUI) {
        if (userRole === 'owner') {
            if (filterNeracaUI.options.length <= 1 && typeof daftarCabang !== 'undefined' && daftarCabang.length > 0) {
                filterNeracaUI.innerHTML = '<option value="semua">-- Semua Cabang --</option>' +
                    daftarCabang.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
            }
        } else {
            const userCbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "";
            filterNeracaUI.innerHTML = `<option value="${escapeHTML(userCbg)}">${escapeHTML(userCbg)}</option>`;
            filterNeracaUI.disabled = true;
        }
        targetCabang = filterNeracaUI.value === 'semua' ? "" : filterNeracaUI.value;
    } else {
        targetCabang = getFinCabang();
    }

    const bahanMap = _buildBahanMap();
    let totalUang = 0;
    let piutang = 0;
    let globalOverhead = 0;

    if (typeof bukuKeuangan !== 'undefined') {
        for (let i = 0; i < bukuKeuangan.length; i++) {
            const bk = bukuKeuangan[i];
            const cbg = bk.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) continue;

            const nom = parseFloat(bk.nominal) || 0;
            const bkTgl = (bk.tanggal || bk.tgl || "").substring(0, 10);
            if (bkTgl <= tglKey) {
                if (bk.jenis_transaksi === 'Pemasukan') totalUang += nom;
                else if (bk.jenis_transaksi === 'Pengeluaran') totalUang -= nom;
                if (bk.kategori === 'Piutang Manual') piutang += nom;
            }
            if (bk.jenis_transaksi === 'Pengeluaran' && SET_OVERHEAD_HPP.has(bk.kategori || "")) {
                globalOverhead += nom;
            }
        }
    }

    if (typeof penjualan !== 'undefined') {
        for (let i = 0; i < penjualan.length; i++) {
            const j = penjualan[i];
            const cbg = j.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) continue;

            const jTgl = (j.tgl || j.tanggal || "").substring(0, 10);
            if (jTgl <= tglKey) {
                const sisa = parseFloat(j.sisaBayar) || 0;
                if (sisa > 0) piutang += sisa;
                const dibayar = parseFloat(j.dibayar) || 0;
                if (dibayar > 0) totalUang += dibayar;
            }
        }
    }

    let nilaiBahan = 0;
    if (typeof bahanBaku !== 'undefined') {
        for (let i = 0; i < bahanBaku.length; i++) {
            const b = bahanBaku[i];
            nilaiBahan += ((parseFloat(b.stok) || 0) * (parseFloat(b.harga) || 0));
        }
    }

    let globalBiayaBahan = 0;
    let globalProduksiLoyang = 0;
    if (typeof checklistHistory !== 'undefined') {
        for (let i = 0; i < checklistHistory.length; i++) {
            const chk = checklistHistory[i];
            const cbg = chk.cabang || "Pusat Tasikmalaya";
            if (targetCabang !== "" && cbg !== targetCabang) continue;

            globalProduksiLoyang += (parseFloat(chk.qty) || parseFloat(chk.hasil_loyang) || parseFloat(chk.totalLoyang) || 0);
            globalBiayaBahan += _hitungBiayaBahanChecklist(chk, bahanMap);
        }
    }

    const avgHppLoyang = globalProduksiLoyang > 0 ? ((globalBiayaBahan + globalOverhead) / globalProduksiLoyang) : 0;
    let nilaiBolu = 0;
    if (typeof produkBolu !== 'undefined') {
        for (let i = 0; i < produkBolu.length; i++) {
            const p = produkBolu[i];
            const rPcs = p.rPcs || 12;
            const stokBoluAct = parseFloat(p.stokPcs) || 0;
            nilaiBolu += (stokBoluAct * (avgHppLoyang / rPcs));
        }
    }

    const totalAsset = totalUang + piutang + nilaiBahan + nilaiBolu;
    const fmt = (v) => typeof rp === 'function' ? rp(v) : ("Rp " + Math.round(v));

    const elK = document.getElementById('neraca-kas');
    const elP = document.getElementById('neraca-piutang');
    const elB = document.getElementById('neraca-bahan');
    const elBo = document.getElementById('neraca-bolu');
    const elT = document.getElementById('neraca-total');

    if (elK) elK.innerText = fmt(totalUang);
    if (elP) elP.innerText = fmt(piutang);
    if (elB) elB.innerText = fmt(nilaiBahan);
    if (elBo) elBo.innerText = fmt(nilaiBolu);
    if (elT) elT.innerText = fmt(totalAsset);
}

let isDownloadingPDF = false;

async function cetakPDFPiutang() {
    if (isDownloadingPDF) return;

    const targetCabang = getFinCabang();
    const piutangJual = (typeof penjualan !== 'undefined' ? penjualan : []).filter(j => {
        if (targetCabang !== "" && (j.cabang || "") !== targetCabang) return false;
        return (parseFloat(j.sisaBayar) || 0) > 0;
    }).map(j => ({
        id: j.id,
        tgl: j.tgl || "-",
        ket: "Nota Kasir: " + (j.n && j.n.trim() !== "" ? j.n : "Umum"),
        petugas: "Kasir/Sistem",
        nominal: parseFloat(j.sisaBayar) || 0
    }));

    const piutangManual = (typeof bukuKeuangan !== 'undefined' ? bukuKeuangan : []).filter(bk => {
        if (targetCabang !== "" && (bk.cabang || "") !== targetCabang) return false;
        return bk.kategori === 'Piutang Manual';
    }).map(bk => ({
        id: bk.id,
        tgl: bk.tanggal || "-",
        ket: bk.keterangan || "Piutang Manual",
        petugas: bk.user_input || "System",
        nominal: parseFloat(bk.nominal) || 0
    }));

    const allPiutang = [...piutangJual, ...piutangManual].sort((a, b) => new Date(b.tgl) - new Date(a.tgl));

    if (allPiutang.length === 0) {
        if (typeof showToast === 'function') showToast("Alhamdulillah, tidak ada piutang aktif saat ini.", "success");
        return;
    }

    isDownloadingPDF = true;
    if (typeof showLoading === 'function') showLoading('Menyiapkan Dokumen Resmi...');

    setTimeout(async () => {
        if (typeof initPdfModules === 'function') {
            const ready = await initPdfModules();
            if (!ready) {
                if (typeof hideLoading === 'function') hideLoading();
                isDownloadingPDF = false;
                return;
            }
        }

        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF('p', 'mm', 'a4');
            const tglCetak = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);

            let grandTotal = 0;
            const tableData = allPiutang.map((p, i) => {
                grandTotal += p.nominal;
                return [
                    i + 1,
                    p.tgl,
                    p.id,
                    p.ket,
                    p.petugas,
                    typeof rp === 'function' ? rp(p.nominal) : "Rp " + p.nominal
                ];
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

                const timeStr = new Date().toLocaleTimeString('id-ID');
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
                didDrawPage: function(data) {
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
            const totalStr = typeof rp === 'function' ? rp(grandTotal) : "Rp " + grandTotal;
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
            if (typeof showToast === 'function') showToast("Laporan Resmi berhasil diunduh!", "success");
        } catch (e) {
            console.error(e);
            if (typeof showToast === 'function') showToast("Gagal mengunduh PDF.", "error");
        } finally {
            if (typeof hideLoading === 'function') hideLoading();
            setTimeout(() => { isDownloadingPDF = false; }, 1000);
        }
    }, 800);
}

async function cetakPDFNeraca() {
    if (typeof isDownloadingPDF !== 'undefined' && isDownloadingPDF) return;
    window.isDownloadingPDF = true;

    let targetCabang = "";
    const filterNeracaUI = document.getElementById('filter-cabang-neraca-ui');
    if (filterNeracaUI) {
        targetCabang = filterNeracaUI.value === 'semua' ? "" : filterNeracaUI.value;
    } else {
        targetCabang = typeof getFinCabang === 'function' ? getFinCabang() : "";
    }

    if (typeof initPdfModules === 'function') {
        const ready = await initPdfModules();
        if (!ready) { isDownloadingPDF = false; return; }
    }

    const tglEl = document.getElementById('filter-tgl-neraca');
    let tgl = tglEl ? tglEl.value : "";
    if (!tgl) tgl = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);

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

                const timeStr = new Date().toLocaleTimeString('id-ID');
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
            const dateObj = new Date(tgl);
            const dateStr = isNaN(dateObj) ? tgl : dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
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
            const items = [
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
            if (typeof showToast === 'function') showToast("Laporan Neraca Resmi Berhasil Diunduh!", "success");
        } catch (e) {
            console.error(e);
            if (typeof showToast === 'function') showToast("Gagal mengunduh PDF.", "error");
        } finally {
            hideLoading();
            setTimeout(() => { isDownloadingPDF = false; }, 1000);
        }
    }, 1000);
}

window.cetakLaporanKeuanganHarian58mm = async function() {
    if (typeof isDownloadingPDF !== 'undefined' && isDownloadingPDF) return;
    window.isDownloadingPDF = true;

    const tglFilterInput = document.querySelector('#page-buku-keuangan input[type="date"]');
    const targetDate = tglFilterInput && tglFilterInput.value ? tglFilterInput.value : (typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10));
    const targetCabang = getFinCabang();

    const dataHarian = (typeof bukuKeuangan !== 'undefined' ? bukuKeuangan : []).filter(bk => {
        if (targetCabang !== "" && (bk.cabang || "") !== targetCabang) return false;
        const bkTgl = bk.tanggal || bk.tgl || "";
        return bkTgl.substring(0, 10) === targetDate;
    });

    if (dataHarian.length === 0) {
        window.isDownloadingPDF = false;
        return typeof showToast === 'function' ? showToast("Tidak ada transaksi keuangan pada tanggal tersebut!", "error") : alert("Kosong");
    }

    const ready = typeof initPdfModules === 'function' ? await initPdfModules() : true;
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
            dataHarian.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
            const totalPanjang = 60 + (dataHarian.length * 11) + 40;
            const doc = new jsPDF('p', 'mm', [58, totalPanjang]);
            let currentY = 10;

            doc.setFontSize(11); doc.setFont("helvetica", "bold");
            doc.text("LAPORAN KAS HARIAN", 29, currentY, { align: 'center' }); currentY += 5;
            doc.setFontSize(10); doc.text("BOLU SAKINAH", 29, currentY, { align: 'center' }); currentY += 7;

            doc.setFontSize(8.5); doc.setFont("helvetica", "normal");
            doc.text(`Tanggal : ${targetDate}`, 3, currentY); currentY += 4;

            let cbText = targetCabang || 'Semua Cabang';
            if (cbText.length > 25) cbText = cbText.substring(0, 25) + '..';
            doc.text(`Cabang  : ${cbText}`, 3, currentY); currentY += 4;

            const tglCetak = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
            const jamCetak = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
            doc.text(`Dicetak : ${tglCetak} ${jamCetak}`, 3, currentY); currentY += 4;

            const petugasCetak = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : 'Sistem';
            doc.text(`Petugas : ${petugasCetak}`, 3, currentY); currentY += 4;

            doc.setLineWidth(0.4); doc.line(3, currentY, 55, currentY); currentY += 5;
            doc.setFontSize(8.5);

            dataHarian.forEach(bk => {
                const nom = parseFloat(bk.nominal) || 0;
                const isMasuk = bk.jenis_transaksi === 'Pemasukan';
                if (isMasuk) totalMasuk += nom; else totalKeluar += nom;

                let ket = bk.keterangan || bk.kategori || "Transaksi";
                if (ket.length > 22) ket = ket.substring(0, 22) + '..';

                let jam = "--:--";
                if (bk.timestamp) {
                    const d = new Date(bk.timestamp);
                    jam = d.getHours().toString().padStart(2, '0') + ":" + d.getMinutes().toString().padStart(2, '0');
                }

                doc.setFont("helvetica", "bold");
                doc.text(`${jam} | ${isMasuk ? 'MASUK' : 'KELUAR'} (${bk.akun || 'Kas'})`, 3, currentY); currentY += 4;

                doc.setFont("helvetica", "normal");
                doc.text(`  > ${ket}`, 3, currentY);
                const nomStr = typeof rp === 'function' ? rp(nom) : "Rp " + nom;
                doc.setFont("helvetica", "bold");
                doc.text(`${isMasuk ? '+' : '-'} ${nomStr}`, 55, currentY, { align: 'right' });
                doc.setFont("helvetica", "normal");
                currentY += 6;
            });

            doc.setLineWidth(0.2); doc.setLineDashPattern([1, 1], 0); doc.line(3, currentY, 55, currentY); currentY += 5; doc.setLineDashPattern([], 0);
            doc.setFontSize(9); doc.setFont("helvetica", "bold");

            const sumMasukStr = typeof rp === 'function' ? rp(totalMasuk) : "Rp " + totalMasuk;
            const sumKeluarStr = typeof rp === 'function' ? rp(totalKeluar) : "Rp " + totalKeluar;
            const saldoBersihStr = typeof rp === 'function' ? rp(totalMasuk - totalKeluar) : "Rp " + (totalMasuk - totalKeluar);

            doc.text("TOTAL MASUK", 3, currentY); doc.text(sumMasukStr, 55, currentY, { align: 'right' }); currentY += 5;
            doc.text("TOTAL KELUAR", 3, currentY); doc.text(sumKeluarStr, 55, currentY, { align: 'right' }); currentY += 6;

            doc.setLineWidth(0.4); doc.line(3, currentY, 55, currentY); currentY += 6;

            doc.setFontSize(10);
            doc.text("SALDO BERSIH", 3, currentY); doc.text(saldoBersihStr, 55, currentY, { align: 'right' }); currentY += 8;

            doc.setFontSize(8); doc.setFont("helvetica", "italic");
            doc.text("Buku Keuangan Terpadu", 29, currentY, { align: 'center' });

            doc.save(`Keuangan_Harian_${targetDate}.pdf`);
            if (typeof showToast === 'function') showToast("Struk Keuangan Harian Diunduh!", "success");
        } catch (e) {
            console.error(e);
            if (typeof showToast === 'function') showToast("Gagal mengunduh Struk.", "error");
        } finally {
            if (typeof hideLoading === 'function') hideLoading();
            setTimeout(() => { window.isDownloadingPDF = false; }, 1000);
        }
    }, 800);
};

window.cetakPDFLabaRugi = async function() {
    if (typeof isDownloadingPDF !== 'undefined' && isDownloadingPDF) return;
    window.isDownloadingPDF = true;

    let targetCabang = "";
    const filterLabaUI = document.getElementById('filter-cabang-laba-ui');
    if (filterLabaUI) {
        targetCabang = filterLabaUI.value === 'semua' ? "" : filterLabaUI.value;
    } else {
        targetCabang = typeof getFinCabang === 'function' ? getFinCabang() : "";
    }

    const elBulan = document.getElementById('filter-bulan-laba');
    const filterBulan = elBulan && elBulan.value ? elBulan.value : new Date().toISOString().slice(0, 7);
    const [thn, bln] = filterBulan.split('-');
    const namaBulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const bulanStr = namaBulan[parseInt(bln) - 1] + " " + thn;

    if (typeof initPdfModules === 'function') {
        const ready = await initPdfModules();
        if (!ready) { window.isDownloadingPDF = false; return; }
    }

    if (typeof showLoading === 'function') showLoading('Menyiapkan Dokumen Laba Rugi Resmi...');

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
            const timeStr = new Date().toLocaleTimeString('id-ID');
            const tglCetak = new Date().toLocaleDateString('id-ID');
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
            const textCabang = targetCabang === "" ? "Semua Cabang" : targetCabang;
            doc.text(`Cabang: ${textCabang}`, 105, 44, { align: "center" });
            doc.text(`Periode: ${bulanStr}`, 105, 49, { align: "center" });

            doc.setLineWidth(0.8);
            doc.line(15, 53, 195, 53);

            let currentY = 62;
            const drawRow = (label, valId, isBold, isDanger, isTotal) => {
                const el = document.getElementById(valId);
                const valText = el ? el.innerText : "Rp 0";

                doc.setFont("helvetica", isBold ? "bold" : "normal");
                if (isDanger) doc.setTextColor(220, 38, 38); else doc.setTextColor(0, 0, 0);
                doc.setFontSize(isTotal ? 11 : 10);

                doc.text(label, 18, currentY);
                doc.text(valText, 185, currentY, { align: "right" });

                if (isTotal) {
                    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.5);
                    doc.line(15, currentY + 3, 195, currentY + 3);
                    currentY += 10;
                } else {
                    doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.2);
                    doc.line(15, currentY + 3, 195, currentY + 3);
                    currentY += 8;
                }
                doc.setTextColor(0, 0, 0);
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
            doc.setFontSize(12); doc.setTextColor(0, 0, 0);
            doc.text("LABA KOTOR", 18, currentY);
            doc.setFont("helvetica", "bold");
            doc.text(document.getElementById('lr-laba-kotor') ? document.getElementById('lr-laba-kotor').innerText : "Rp 0", 185, currentY, { align: "right" });
            currentY += 12;

            if (currentY > 230) { doc.addPage(); currentY = 20; }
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

            if (currentY > 260) { doc.addPage(); currentY = 30; }
            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
            doc.text(`Tasikmalaya, ${tglCetak}`, 160, currentY, { align: "center" });
            currentY += 5;
            doc.text("Manajemen Bolu Sakinah", 160, currentY, { align: "center" });

            currentY += 25;
            doc.setFont("helvetica", "bold");
            doc.setLineWidth(0.3);
            doc.line(135, currentY + 1, 185, currentY + 1);

            doc.save(`Laporan_Laba_Rugi_${bulanStr.replace(' ', '_')}.pdf`);
            if (typeof showToast === 'function') showToast("Laporan Laba Rugi Resmi Berhasil Diunduh!", "success");
        } catch (e) {
            console.error(e);
            if (typeof showToast === 'function') showToast("Gagal mengunduh PDF.", "error");
        } finally {
            if (typeof hideLoading === 'function') hideLoading();
            setTimeout(() => { window.isDownloadingPDF = false; }, 1000);
        }
    }, 1000);
};

function bukaModalSaldoAwal() {
    const tglEl = document.getElementById('form-saldo-tgl');
    if (tglEl) tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const nomEl = document.getElementById('form-saldo-nominal');
    const akunEl = document.getElementById('form-saldo-akun');
    if (nomEl) nomEl.value = '';
    if (akunEl) akunEl.value = 'Kas';

    const elPetugas = document.getElementById('form-saldo-petugas');
    if (elPetugas) elPetugas.value = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : 'Sistem';

    const selectCb = document.getElementById('form-saldo-cabang');
    if (selectCb) {
        const role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        if (role === 'owner') {
            selectCb.innerHTML = (typeof daftarCabang !== 'undefined' ? daftarCabang : [])
                .map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
            selectCb.disabled = false;
        } else {
            const cbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
            selectCb.innerHTML = `<option value="${escapeHTML(cbg)}">${escapeHTML(cbg)}</option>`;
            selectCb.disabled = true;
        }
    }

    renderHistorySaldoAwal();
    const modal = document.getElementById('modal-saldo-awal');
    if (modal) { modal.style.display = 'flex'; requestAnimationFrame(() => modal.classList.add('show')); }
}

function bukaModalPiutang() {
    const tglEl = document.getElementById('form-piutang-tgl');
    if (tglEl) tglEl.value = typeof getTanggalLokal === 'function' ? getTanggalLokal().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const namaEl = document.getElementById('form-piutang-nama');
    const nomEl = document.getElementById('form-piutang-nominal');
    const akunEl = document.getElementById('form-piutang-akun');
    if (namaEl) namaEl.value = '';
    if (nomEl) nomEl.value = '';
    if (akunEl) akunEl.value = 'Kas';

    const elPetugas = document.getElementById('form-piutang-petugas');
    if (elPetugas) elPetugas.value = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.username : 'Sistem';

    const selectCb = document.getElementById('form-piutang-cabang');
    if (selectCb) {
        const role = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.role : 'guest';
        if (role === 'owner') {
            selectCb.innerHTML = (typeof daftarCabang !== 'undefined' ? daftarCabang : [])
                .map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
            selectCb.disabled = false;
        } else {
            const cbg = (typeof sesiAktif !== 'undefined' && sesiAktif) ? sesiAktif.cabang : "Pusat Tasikmalaya";
            selectCb.innerHTML = `<option value="${escapeHTML(cbg)}">${escapeHTML(cbg)}</option>`;
            selectCb.disabled = true;
        }
    }

    renderHistoryPiutang();
    const modal = document.getElementById('modal-piutang');
    if (modal) { modal.style.display = 'flex'; requestAnimationFrame(() => modal.classList.add('show')); }
}

function simpanSaldoAwal() {
    if (typeof isProcessingFin !== 'undefined' && isProcessingFin) return;

    const tgl = document.getElementById('form-saldo-tgl')?.value || "";
    const nominal = parseFloat(document.getElementById('form-saldo-nominal')?.value || 0);
    const cabang = document.getElementById('form-saldo-cabang')?.value || "Pusat Tasikmalaya";
    const akunTujuan = document.getElementById('form-saldo-akun')?.value || "Kas";
    const userName = document.getElementById('form-saldo-petugas')?.value || "System";

    if (!tgl || isNaN(nominal) || nominal <= 0) return showToast("Nominal atau tanggal tidak valid!", "error");

    const isDuplicate = bukuKeuangan.some(bk => bk.kategori === "Modal Awal Usaha" && bk.nominal === nominal && (Date.now() - bk.timestamp < 2000));
    if (isDuplicate) return showToast("Transaksi diproses, tunggu...", "warning");

    isProcessingFin = true;

    bukuKeuangan.unshift({
        id: "fin_" + Date.now(), tanggal: tgl, cabang: cabang, jenis_transaksi: "Pemasukan", kategori: "Modal Awal Usaha",
        akun: akunTujuan, nominal: nominal, keterangan: "Set Saldo Awal", user_input: userName, timestamp: Date.now()
    });

    saveData();
    if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
    if (typeof renderNeraca === 'function') renderNeraca();
    const nomEl = document.getElementById('form-saldo-nominal');
    if (nomEl) nomEl.value = '';
    renderHistorySaldoAwal();
    showToast(`Saldo diset ke ${akunTujuan} di ${cabang}!`, "success");
    setTimeout(() => { isProcessingFin = false; }, 1000);
}

function simpanPiutang() {
    if (typeof isProcessingFin !== 'undefined' && isProcessingFin) return;

    const tgl = document.getElementById('form-piutang-tgl')?.value || "";
    const nama = (document.getElementById('form-piutang-nama')?.value || "").trim();
    const nominal = parseFloat(document.getElementById('form-piutang-nominal')?.value || 0);
    const cabang = document.getElementById('form-piutang-cabang')?.value || "Pusat Tasikmalaya";
    const akunSumber = document.getElementById('form-piutang-akun')?.value || "Kas";
    const userName = document.getElementById('form-piutang-petugas')?.value || "System";

    if (!tgl || !nama || isNaN(nominal) || nominal <= 0) return showToast("Data piutang tidak lengkap!", "error");

    const isDuplicate = bukuKeuangan.some(bk => bk.kategori === "Piutang Manual" && bk.nominal === nominal && (bk.keterangan || "").includes(nama) && (Date.now() - bk.timestamp < 2000));
    if (isDuplicate) return showToast("Transaksi diproses, tunggu...", "warning");

    isProcessingFin = true;

    bukuKeuangan.unshift({
        id: "fin_" + Date.now(), tanggal: tgl, cabang: cabang,
        jenis_transaksi: "Pengeluaran",
        kategori: "Piutang Manual", akun: akunSumber, nominal: nominal,
        keterangan: "Piutang: " + nama, user_input: userName, timestamp: Date.now()
    });

    saveData();
    if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
    if (typeof renderNeraca === 'function') renderNeraca();
    const namaEl = document.getElementById('form-piutang-nama');
    const nomEl = document.getElementById('form-piutang-nominal');
    if (namaEl) namaEl.value = '';
    if (nomEl) nomEl.value = '';
    renderHistoryPiutang();
    showToast(`Uang pinjaman dikeluarkan dari ${akunSumber}!`, "success");
    setTimeout(() => { isProcessingFin = false; }, 1000);
}

function renderHistorySaldoAwal() {
    const tbody = document.getElementById('list-history-saldo');
    if (!tbody) return;

    const history = bukuKeuangan.filter(bk => bk.kategori === 'Modal Awal Usaha').sort((a, b) => b.timestamp - a.timestamp);
    if (history.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color: var(--text-muted);">Belum ada penambahan modal.</td></tr>`;
        return;
    }

    tbody.innerHTML = history.map(bk => `
        <tr style="border-bottom: 1px solid #e2e8f0;">
            <td><b>${bk.tanggal}</b><br><small style="color:#64748b;"><i class="fas fa-user"></i> ${bk.user_input || '-'}</small></td>
            <td><b style="color:#16a34a;">${bk.akun}</b><br><small><i class="fas fa-store"></i> ${bk.cabang}</small></td>
            <td class="text-right" style="color: var(--primary); font-weight: 800;">${rp(bk.nominal)}</td>
            <td class="text-center"><button onclick="hapusHistoryFin('${bk.id}', 'saldo')" style="background: #fee2e2; color: #ef4444; border: none; padding: 5px 8px; border-radius: 6px; cursor: pointer;"><i class="fas fa-trash-alt"></i></button></td>
        </tr>`).join('');
}

function renderHistoryPiutang() {
    const tbody = document.getElementById('list-history-piutang');
    if (!tbody) return;

    const history = bukuKeuangan.filter(bk => bk.kategori === 'Piutang Manual').sort((a, b) => b.timestamp - a.timestamp);
    if (history.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center" style="color: var(--text-muted);">Tidak ada catatan piutang.</td></tr>`;
        return;
    }

    tbody.innerHTML = history.map(bk => {
        const namaPeminjam = (bk.keterangan || "").replace("Piutang: ", "");
        return `
        <tr style="border-bottom: 1px solid #e2e8f0;">
            <td><b>${escapeHTML(namaPeminjam)}</b><br><small style="color:#64748b;"><i class="fas fa-calendar"></i> ${bk.tanggal}</small></td>
            <td><b style="color:#ef4444;">Ditarik dari ${bk.akun}</b><br><small><i class="fas fa-store"></i> ${bk.cabang}</small></td>
            <td class="text-right" style="color: var(--danger); font-weight: 800;">${rp(bk.nominal)}</td>
            <td class="text-center"><button onclick="hapusHistoryFin('${bk.id}', 'piutang')" class="btn btn-success" style="padding: 5px 8px; font-size: 11px; height: auto;" title="Hapus Data (Dianggap Lunas)"><i class="fas fa-check-circle"></i> Lunas/Hapus</button></td>
        </tr>`;
    }).join('');
}

function hapusHistoryFin(idFin, tipeModal) {
    const pesan = tipeModal === 'piutang'
        ? "Apakah hutang ini sudah dilunasi? Jika dihapus, uang di catatan Kas/Bank akan dikembalikan (bertambah)."
        : "Hapus riwayat penambahan modal ini? Uang di catatan Kas/Bank Anda akan dikurangi.";

    confirmDelete(pesan, () => {
        bukuKeuangan = bukuKeuangan.filter(bk => bk.id !== idFin);
        saveData();
        try {
            if (typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
                db.collection('buku_keuangan').doc(idFin).delete().catch(e => console.warn("Gagal menghapus dari Cloud:", e));
            }
        } catch (e) { console.log(e); }

        if (typeof renderBukuKeuangan === 'function') renderBukuKeuangan();
        if (typeof renderNeraca === 'function') renderNeraca();

        if (tipeModal === 'saldo') renderHistorySaldoAwal();
        else if (tipeModal === 'piutang') renderHistoryPiutang();

        showToast("Riwayat berhasil dihapus permanen dari Cloud!", "success");
    });
}