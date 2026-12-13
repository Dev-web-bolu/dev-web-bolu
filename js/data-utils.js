
const STORAGE_KEY = 'boluSakinahData_CloudV6';
let transaksiKas = [];
let lastTransaksiKasHash = {};
let bukuKeuangan = [];
let lastBukuKeuanganHash = {};
const HTML_ENTITIES = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' };
function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/[&<>"']/g, match => HTML_ENTITIES[match]);
}

window.appPin = localStorage.getItem('bolu_pin') || "1234";
let produkBolu = [
    { id: "p1", nama: "Bolu Ketan", loyang: 232, rAdonan: 29, rPcs: 12 }, 
    { id: "p2", nama: "Bolu Sakinah", loyang: 75, rAdonan: 20, rPcs: 8 }, 
    { id: "p3", nama: "Bolu Donat", loyang: 0, rAdonan: 25, rPcs: 10 }, 
    { id: "p4", nama: "Bolu Ubi", loyang: 0, rAdonan: 25, rPcs: 12 }, 
    { id: "p5", nama: "Bolu Gula Merah", loyang: 35, rAdonan: 21, rPcs: 12 }
];

let penjualan = [];
let lastPenjualanHash = {};

let bahanBaku = [
    { id: "b1", nama: "Terigu", harga: 7160, sedia: 16.2, isKg: true, manualButuh: null, resep: { p1: 1225, p2: 1000, p3: 2000, p4: 1800, p5: 2200 } },
    { id: "b2", nama: "Gula Putih", harga: 17700, sedia: 0, isKg: true, manualButuh: null, resep: { p1: 2520, p2: 1075, p3: 1900, p4: 1800, p5: 940 } },
    { id: "b3", nama: "Ketan Hitam", harga: 32000, sedia: 0.25, isKg: true, manualButuh: null, resep: { p1: 1504, p2: 0, p3: 0, p4: 0, p5: 0 } },
    { id: "b4", nama: "Ketan Bodas", harga: 20200, sedia: 0, isKg: true, manualButuh: null, resep: { p1: 376, p2: 0, p3: 0, p4: 0, p5: 0 } },
    { id: "b5", nama: "Coklat Bubuk", harga: 39000, sedia: 0.5, isKg: true, manualButuh: null, resep: { p1: 0, p2: 250, p3: 0, p4: 0, p5: 0 } },
    { id: "b6", nama: "Telur", harga: 22000, sedia: 0.8, isKg: true, manualButuh: null, resep: { p1: 3155, p2: 1650, p3: 500, p4: 2400, p5: 2800 } },
    { id: "b7", nama: "Mentega", harga: 17800, sedia: 0, isKg: true, manualButuh: null, resep: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 } },
    { id: "b8", nama: "Minyak", harga: 19900, sedia: 0, isKg: true, manualButuh: null, resep: { p1: 2520, p2: 900, p3: 0, p4: 2000, p5: 2240 } },
    { id: "b9", nama: "SKM 2.5 kg", harga: 21800, sedia: 0.68, isKg: true, manualButuh: null, resep: { p1: 900, p2: 325, p3: 0, p4: 600, p5: 800 } },
    { id: "b10", nama: "SP", harga: 39500, sedia: 0.18, isKg: true, manualButuh: null, resep: { p1: 100, p2: 50, p3: 90, p4: 100, p5: 90 } },
    { id: "b11", nama: "BP", harga: 60000, sedia: 0, isKg: true, manualButuh: null, resep: { p1: 0, p2: 30, p3: 5, p4: 0, p5: 0 } },
    { id: "b12", nama: "Potasium", harga: 40000, sedia: 0.17, isKg: true, manualButuh: null, resep: { p1: 10, p2: 5, p3: 10, p4: 10, p5: 10 } },
    { id: "b13", nama: "Mika C5", harga: 100, sedia: 0, isKg: false, manualButuh: null, resep: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 } },
    { id: "b14", nama: "Mika Brownies S", harga: 933.33, sedia: 176, isKg: false, manualButuh: null, isMikaS: true, resep: {} },
    { id: "b15", nama: "Ubi", harga: 7000, sedia: 0, isKg: true, manualButuh: null, resep: { p1: 0, p2: 0, p3: 0, p4: 2000, p5: 0 } },
    { id: "b16", nama: "Mika 18 cm", harga: 1500, sedia: 0, isKg: false, manualButuh: null, resep: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 } },
    { id: "b17", nama: "Pasta Pandan", harga: 5000, sedia: 0, isKg: true, manualButuh: null, resep: { p1: 0, p2: 0, p3: 10, p4: 0, p5: 0 } },
    { id: "b18", nama: "Pasta Santan", harga: 6500, sedia: 0, isKg: true, manualButuh: null, resep: { p1: 0, p2: 0, p3: 10, p4: 10, p5: 0 } },
    { id: "b19", nama: "Garam", harga: 8000, sedia: 0.216, isKg: true, manualButuh: null, resep: { p1: 20, p2: 10, p3: 0, p4: 20, p5: 20 } },
    { id: "b20", nama: "Vanelli", harga: 90, sedia: 31, isKg: false, manualButuh: null, resep: { p1: 13, p2: 5, p3: 8, p4: 10, p5: 12 } },
    { id: "b21", nama: "Gula Merah", harga: 25000, sedia: 2, isKg: true, manualButuh: null, resep: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 1300 } }
];

let pesanan = [];
let kas = [];
let lastPesananHash = {};
let lastKasHash = {};
let ownerBeban = { jual: 0, gas: 0, upah: 0, retur: 0 };
let totalBelanjaGlobal = 0;
let laporanPenggunaan = [];
let checklistHistory = [];
let currentChecklistData = null; 
let pelanggan = [];
const rp = (num) => {
    let n = (typeof num === 'number') ? num : parseFloat(num);
    if (isNaN(n)) return "Rp 0";
    return "Rp " + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
};

const getVal = (val) => {
    let n = parseFloat(val);
    return isNaN(n) ? 0 : n;
};

const unt = (b) => b.isKg ? "kg" : "pcs";

function getTanggalLokal() {
    let d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString();
}
const Schema = {
    str: (val, fallback = "") => (val && typeof val !== 'object') ? String(val).trim() : fallback,
    num: (val, fallback = 0) => { 
        if (typeof val === 'number') return isNaN(val) ? fallback : val; 
        let n = parseFloat(val); return isNaN(n) ? fallback : n; 
    },
    arr: (val, fallback = []) => Array.isArray(val) ? val : fallback,
    obj: (val, fallback = {}) => (val && typeof val === 'object' && !Array.isArray(val)) ? val : fallback
};
function stripUndefined(obj) {
    if (Array.isArray(obj)) {
        let newArr = [];
        for (let i = 0; i < obj.length; i++) {
            let val = stripUndefined(obj[i]);
            if (val !== undefined) newArr.push(val);
        }
        return newArr;
    } else if (obj !== null && typeof obj === 'object') {
        let result = {};
        for (let key in obj) {
            let val = obj[key];
            if (val !== undefined) {
                result[key] = stripUndefined(val);
            }
        }
        return result;
    }
    return obj;
}
function cleanData(obj) {
    let basicClean = stripUndefined(obj);
    
    if (basicClean.kas) {
        basicClean.kas = basicClean.kas.map(k => ({
            ...k, 
            id: Schema.str(k.id, "kas_" + Date.now()),
            t: Schema.str(k.t),
            k: Schema.str(k.k),
            kas: Schema.num(k.kas),
            bnk: Schema.num(k.bnk),
            bol: Schema.num(k.bol),
            sis: Schema.num(k.sis),
            sel: Schema.num(k.sel),
            timestamp: Schema.num(k.timestamp, Date.now())
        }));
    }
    
    if (basicClean.pesanan) {
        basicClean.pesanan = basicClean.pesanan.map(p => ({
            ...p, 
            id: Schema.str(p.id, "pes_" + Date.now()),
            n: Schema.str(p.n, ""),
            al: Schema.str(p.al, ""),
            tgl: Schema.str(p.tgl),
            cabang: Schema.str(p.cabang, typeof daftarCabang !== 'undefined' ? daftarCabang[0] : "Pusat Tasikmalaya"), 
            timestamp: Schema.num(p.timestamp, Date.now()),
            items: Schema.arr(p.items).map(item => ({
                ...item,
                name: Schema.str(item.name),
                qty: Schema.num(item.qty, 1),
                unit: Schema.str(item.unit, "Pak") 
            }))
        }));
    }
    
    if (basicClean.laporanPenggunaan) {
        basicClean.laporanPenggunaan = basicClean.laporanPenggunaan.map(l => ({
            ...l,
            id: Schema.str(l.id, "lap_" + Date.now()),
            no: Schema.str(l.no),
            tgl: Schema.str(l.tgl),
            prod: Schema.str(l.prod),
            qty: Schema.num(l.qty),
            petugas: Schema.str(l.petugas),
            cabang: Schema.str(l.cabang, "Pusat Tasikmalaya"), 
            items: Schema.arr(l.items).map(item => ({
                ...item,
                prod: Schema.str(item.prod),
                qty: Schema.num(item.qty, 1)
            }))
        }));
    }
    
    if (basicClean.pelanggan) {
        basicClean.pelanggan = basicClean.pelanggan.map(c => ({
            ...c,
            id: Schema.str(c.id, "cust_" + Date.now()),
            nama: Schema.str(c.nama),
            alamat: Schema.str(c.alamat),
            kategori: Schema.str(c.kategori, "Konsumen") 
        }));
    }
    if (basicClean.penjualan) {
        basicClean.penjualan = basicClean.penjualan.map(j => {
            let itemsArr = Schema.arr(j.items);
            if (itemsArr.length === 0 && j.prodNama) {
                itemsArr.push({
                    prodNama: Schema.str(j.prodNama), tier: Schema.str(j.tier, "Konsumen"), harga: Schema.num(j.harga, 0),
                    qtyJual: Schema.num(j.qtyJual || j.qty, 1), unitJual: Schema.str(j.unitJual || j.unit, "Pak"),
                    qtyRetur: Schema.num(j.qtyRetur, 0), 
                    unitRetur: Schema.str(j.unitRetur, "Pcs"),
                    totalItem: Schema.num(j.total, 0)
                });
            }
            
            return {
                ...j, 
                id: Schema.str(j.id, "pen_" + Date.now()),
                n: Schema.str(j.n, ""),
                tgl: Schema.str(j.tgl),
                tglJatuhTempo: Schema.str(j.tglJatuhTempo, j.tgl), 
                cabang: Schema.str(j.cabang, typeof daftarCabang !== 'undefined' ? daftarCabang[0] : "Pusat Tasikmalaya"),
                isPpn: typeof j.isPpn === 'boolean' ? j.isPpn : false, 
                diskon: Schema.num(j.diskon, 0), 
                ppn: Schema.num(j.ppn, 0),
                subTotal: Schema.num(j.subTotal, 0), 
                total: Schema.num(j.total, 0), 
                dibayar: Schema.num(j.dibayar, 0), 
                sisaBayar: Schema.num(j.sisaBayar, 0), 
                timestamp: Schema.num(j.timestamp, Date.now()),
                items: itemsArr.map(item => ({
                    ...item,
                    prodNama: Schema.str(item.prodNama), tier: Schema.str(item.tier, "Konsumen"), harga: Schema.num(item.harga, 0),
                    qtyJual: Schema.num(item.qtyJual, 1), unitJual: Schema.str(item.unitJual, "Pak"),
                    qtyRetur: Schema.num(item.qtyRetur, 0), unitRetur: Schema.str(item.unitRetur, "Pcs"), totalItem: Schema.num(item.totalItem, 0)
                }))
            };
        });
    }
    if (basicClean.transaksiKas) {
        basicClean.transaksiKas = basicClean.transaksiKas.map(tk => ({
            id: Schema.str(tk.id, "tkas_" + Date.now()),
            tanggal: Schema.str(tk.tanggal),
            kategori: Schema.str(tk.kategori),
            jenis: Schema.str(tk.jenis, "Masuk"),
            nominal: Schema.num(tk.nominal, 0),
            keterangan: Schema.str(tk.keterangan, "-"),
            user_input: Schema.str(tk.user_input, "System"),
            timestamp: Schema.num(tk.timestamp, Date.now())
        }));
    }
    if (basicClean.bukuKeuangan) {
        basicClean.bukuKeuangan = basicClean.bukuKeuangan.map(bk => ({
            id: Schema.str(bk.id, "fin_" + Date.now()),
            tanggal: Schema.str(bk.tanggal),
            jenis_transaksi: Schema.str(bk.jenis_transaksi, "Pemasukan"), 
            kategori: Schema.str(bk.kategori),
            akun: Schema.str(bk.akun, "Kas"), 
            akun_tujuan: Schema.str(bk.akun_tujuan, ""), 
            nominal: Schema.num(bk.nominal, 0),
            keterangan: Schema.str(bk.keterangan, "-"),
            referensi_id: Schema.str(bk.referensi_id, ""),
            user_input: Schema.str(bk.user_input, "System"),
            timestamp: Schema.num(bk.timestamp, Date.now())
        }));
    }
    return basicClean;
}
