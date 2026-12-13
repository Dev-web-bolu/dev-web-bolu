
function renderKas() {
    const tbody = document.getElementById('tabel-kas-body'); 
    const summaryDiv = document.getElementById('kas-summary');
    if (!tbody || !summaryDiv) return;

    let fMonthEl = document.getElementById('filter-bulan');
    let fStartEl = document.getElementById('filter-start');
    let fEndEl = document.getElementById('filter-end');
    let fSearchEl = document.getElementById('filter-search');

    let fMonth = fMonthEl ? fMonthEl.value : ""; 
    let fStart = fStartEl ? fStartEl.value : ""; 
    let fEnd = fEndEl ? fEndEl.value : ""; 
    let fSearch = fSearchEl ? fSearchEl.value.toLowerCase() : "";
    
    let sumKas = 0, sumBnk = 0, sumBol = 0, sumSis = 0, sumJml = 0;
    let tbodyHtml = ''; 
    let filteredKas = kas.map((k, index) => ({...k, idx: index})).filter(k => {
        let pass = true; 
        if(fMonth && !(k.t || "").startsWith(fMonth)) pass = false; 
        if(fStart && k.t < fStart) pass = false; 
        if(fEnd && k.t > fEnd) pass = false; 
        if(fSearch && !(k.k || "").toLowerCase().includes(fSearch)) pass = false; 
        return pass;
    });
    
    filteredKas.sort((a, b) => (a.t || "").localeCompare(b.t || ""));
    let barisTabel = []; 
    
    if (filteredKas.length === 0) { 
        barisTabel.push(`<tr><td colspan="10" class="empty-state"><i class="fas fa-folder-open"></i><br>Tidak ada catatan kas ditemukan untuk filter ini.</td></tr>`); 
    } else {
        let lastDate = "";
        filteredKas.forEach((k, displayIndex) => {
            let i = k.idx; 
            let amanKas = parseFloat(k.kas) || 0;
            let amanBnk = parseFloat(k.bnk) || 0;
            let amanBol = parseFloat(k.bol) || 0;
            let amanSis = parseFloat(k.sis) || 0;
            let amanSel = parseFloat(k.sel) || 0;
            
            let jumlah = amanKas + amanBnk + amanBol + amanSis; 
            sumKas += amanKas; 
            sumBnk += amanBnk; 
            sumBol += amanBol; 
            sumSis += amanSis; 
            sumJml += jumlah;

            if (k.t !== lastDate && !fSearch) {
                let dateObj = new Date(k.t); 
                let dateStr = isNaN(dateObj) ? k.t : dateObj.toLocaleDateString('id-ID', {day: 'numeric', month: 'long', year: 'numeric'});
                barisTabel.push(`<tr class="date-group-header"><td colspan="10" style="font-weight: 800; color: var(--primary); padding: 16px; background: var(--accent); border-bottom: 2px solid var(--border);"><i class="fas fa-calendar-day" style="color:var(--primary); margin-right:8px;"></i> ${dateStr}</td></tr>`); 
                lastDate = k.t;
            }
            
            barisTabel.push(`
            <tr>
                <td data-label="No" class="text-center">${displayIndex + 1}</td>
                <td data-label="Tanggal"><input type="date" value="${k.t}" onchange="kas[${i}].t=this.value; renderKas(); saveData();"></td>
                <td data-label="Ket"><input type="text" class="wide" value="${escapeHTML(k.k)}" placeholder="Keterangan..." onchange="kas[${i}].k=this.value; saveData()"></td>
                <td data-label="Kas(Rp)"><div class="input-group"><span class="input-prefix">Rp</span><input type="number" class="text-right has-prefix" value="${amanKas}" onchange="kas[${i}].kas=validateNumInput(this); renderKas(); saveData();" onfocus="this.select()"></div></td>
                <td data-label="Bank(Rp)"><div class="input-group"><span class="input-prefix">Rp</span><input type="number" class="text-right has-prefix" value="${amanBnk}" onchange="kas[${i}].bnk=validateNumInput(this); renderKas(); saveData();" onfocus="this.select()"></div></td>
                <td data-label="Bolu(Rp)"><div class="input-group"><span class="input-prefix">Rp</span><input type="number" class="text-right has-prefix" value="${amanBol}" onchange="kas[${i}].bol=validateNumInput(this); renderKas(); saveData();" onfocus="this.select()"></div></td>
                <td data-label="Sisa(Rp)"><div class="input-group"><span class="input-prefix">Rp</span><input type="number" class="text-right has-prefix" value="${amanSis}" onchange="kas[${i}].sis=validateNumInput(this); renderKas(); saveData();" onfocus="this.select()"></div></td>
                <td data-label="Jumlah(Rp)" class="auto-value text-right" style="font-size:14.5px; font-weight:900;">${typeof rp === 'function' ? rp(jumlah) : "Rp "+jumlah}</td>
                <td data-label="Selisih(Rp)"><div class="input-group"><span class="input-prefix">Rp</span><input type="number" class="text-right has-prefix" value="${amanSel}" onchange="kas[${i}].sel=validateNumInput(this); saveData()" onfocus="this.select()"></div></td>
                <td data-label="Aksi" class="text-center"><button onclick="hapusKas(${i})" class="btn-danger" style="padding:10px 14px; border-radius:8px;"><i class="fas fa-trash"></i></button></td>
            </tr>`);
        });
    }
    tbody.innerHTML = barisTabel.join('');
    let compareHtml = "";
    if(fMonth) {
        let [y, m] = fMonth.split('-'); 
        let prevDate = new Date(y, parseInt(m)-2, 1); 
        let prevData = getMonthData(prevDate.toISOString().slice(0,7));
        
        const calcBadge = (curr, prev) => {
            if(prev === 0) return curr > 0 ? '<span class="trend-badge trend-up"><i class="fas fa-arrow-up"></i> 100%</span>' : '<span class="trend-badge trend-neutral">-</span>';
            let diff = ((curr - prev) / Math.abs(prev)) * 100;
            if(diff > 0) return `<span class="trend-badge trend-up"><i class="fas fa-arrow-up"></i> ${Math.abs(diff).toFixed(1)}%</span>`;
            if(diff < 0) return `<span class="trend-badge trend-down"><i class="fas fa-arrow-down"></i> ${Math.abs(diff).toFixed(1)}%</span>`;
            return `<span class="trend-badge trend-neutral">-</span>`;
        };
        
        const genBox = (icon, title, val, prevVal, isRed) => `
            <div class="stat-box ${isRed ? 'bg-red' : 'bg-white'}">
                <h3><i class="${icon}"></i> ${title}</h3>
                <h1 style="font-size:24px; ${!isRed ? 'color:var(--primary);' : ''}">${typeof rp === 'function' ? rp(val) : val}</h1>
                ${calcBadge(val, prevVal)}
            </div>`;

        compareHtml = 
            genBox("fas fa-money-bill-wave", "Total Kas", sumKas, prevData.sumKas, false) +
            genBox("fas fa-university", "Total Bank", sumBnk, prevData.sumBnk, false) +
            genBox("fas fa-cookie", "Total Bolu", sumBol, prevData.sumBol, false) +
            genBox("fas fa-box", "Total Sisa", sumSis, prevData.sumSis, false) +
            genBox("fas fa-wallet", "Grand Total Bulan Ini", sumJml, prevData.sumJml, true);
    } else {
        const genBox = (icon, title, val, isRed) => `
            <div class="stat-box ${isRed ? 'bg-red' : 'bg-white'}">
                <h3><i class="${icon}"></i> ${title}</h3>
                <h1 style="font-size:24px; ${!isRed ? 'color:var(--primary);' : ''}">${typeof rp === 'function' ? rp(val) : val}</h1>
            </div>`;
            
        compareHtml = 
            genBox("fas fa-money-bill-wave", "Total Kas", sumKas, false) +
            genBox("fas fa-university", "Total Bank", sumBnk, false) +
            genBox("fas fa-cookie", "Total Bolu", sumBol, false) +
            genBox("fas fa-box", "Total Sisa", sumSis, false) +
            genBox("fas fa-wallet", "Grand Total Filter", sumJml, true);
    }
    
    summaryDiv.innerHTML = compareHtml; 
    updateAnalytics(filteredKas, sumKas, sumBnk, sumBol, sumSis); 
}
let isProcessingHapusKas = false;

function hapusKas(index) { 
    if(isProcessingHapusKas) return;
    
    confirmDelete("Hapus riwayat kas ini?", () => { 
        isProcessingHapusKas = true;
        let idKasYangDihapus = kas[index].id; 
        
        kas.splice(index, 1); 
        renderKas(); 
        saveData();
        
        try {
            if(typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof db !== 'undefined') {
                db.collection('kas').doc(idKasYangDihapus).delete();
                if(typeof lastKasHash !== 'undefined') delete lastKasHash[idKasYangDihapus];
            }
        } catch(e) {
            console.error("Gagal menghapus dari Cloud:", e);
        }
        
        if(typeof logActivity === 'function') logActivity("DELETE", "Menghapus transaksi dari Buku Kas"); 
        
        setTimeout(() => { isProcessingHapusKas = false; }, 500);
    }); 
}
function getMonthData(monthStr) { 
    let items = kas.filter(k => k.t && k.t.startsWith(monthStr)); 
    let sumKas=0, sumBnk=0, sumBol=0, sumSis=0, sumJml=0; 
    
    items.forEach(k => { 
        let amanKas = parseFloat(k.kas) || 0;
        let amanBnk = parseFloat(k.bnk) || 0;
        let amanBol = parseFloat(k.bol) || 0;
        let amanSis = parseFloat(k.sis) || 0;

        sumKas += amanKas; 
        sumBnk += amanBnk; 
        sumBol += amanBol; 
        sumSis += amanSis; 
        sumJml += (amanKas + amanBnk + amanBol + amanSis); 
    }); 
    return { sumKas, sumBnk, sumBol, sumSis, sumJml }; 
}

function updateAnalytics(filteredKas, sumKas, sumBnk, sumBol, sumSis) {
    const insightsDiv = document.getElementById('smart-insights-content');
    if(!insightsDiv) return;

    if(filteredKas.length === 0) { 
        insightsDiv.innerHTML = '<p style="color: var(--primary); font-style: italic; padding: 10px; background:var(--surface); border-radius:10px;">Tidak ada data analitik untuk rentang ini.</p>'; 
        if(typeof cashChartInstance !== 'undefined' && cashChartInstance) { 
            cashChartInstance.destroy(); 
            cashChartInstance = null; 
        } 
        return; 
    }

    let maxAmount = -Infinity, maxTransaction = filteredKas[0]; 
    let dailyTotals = {}; let activeCount = {};
    
    filteredKas.forEach(k => { 
        let total = (parseFloat(k.kas)||0) + (parseFloat(k.bnk)||0) + (parseFloat(k.bol)||0) + (parseFloat(k.sis)||0); 
        if(total > maxAmount) { maxAmount = total; maxTransaction = k; } 
        if(!dailyTotals[k.t]) { dailyTotals[k.t] = 0; activeCount[k.t] = 0; } 
        dailyTotals[k.t] += total; 
        activeCount[k.t] += 1; 
    });

    let cats = [
        {name: 'Kas', val: sumKas}, 
        {name: 'Bank', val: sumBnk}, 
        {name: 'Bolu', val: sumBol}, 
        {name: 'Sisa Bahan', val: sumSis}
    ].sort((a,b) => Math.abs(b.val) - Math.abs(a.val));
    
    let avgHarian = Object.values(dailyTotals).reduce((a,b)=>a+b,0) / Object.keys(dailyTotals).length;
    let mostActiveDay = Object.keys(activeCount).reduce((a, b) => activeCount[a] > activeCount[b] ? a : b);

    insightsDiv.innerHTML = `
        <ul class="smart-list" style="list-style:none; padding:0; margin:0;">
        <li style="margin-bottom:12px; background:var(--surface); padding:10px 15px; border-radius:8px; border:1px solid var(--border);"><i class="fas fa-fire" style="color: var(--danger); width:20px;"></i> Puncak transaksi terjadi pada <b>${maxTransaction.t}</b> (${typeof rp === 'function' ? rp(maxAmount) : maxAmount}).</li>
        <li style="margin-bottom:12px; background:var(--surface); padding:10px 15px; border-radius:8px; border:1px solid var(--border);"><i class="fas fa-calendar-check" style="color: var(--secondary); width:20px;"></i> Hari paling aktif: <b>${mostActiveDay}</b> (${activeCount[mostActiveDay]} transaksi).</li>
        <li style="margin-bottom:12px; background:var(--surface); padding:10px 15px; border-radius:8px; border:1px solid var(--border);"><i class="fas fa-trophy" style="color: #f59e0b; width:20px;"></i> Instrumen dominan: <b>${cats[0].name}</b> (${typeof rp === 'function' ? rp(cats[0].val) : cats[0].val}).</li>
        <li style="margin-bottom:0; background:var(--surface); padding:10px 15px; border-radius:8px; border:1px solid var(--border);"><i class="fas fa-chart-line" style="color: var(--primary); width:20px;"></i> Rata-rata uang harian: <b>${typeof rp === 'function' ? rp(avgHarian) : avgHarian}</b>.</li>
        </ul>`;

    if (typeof Chart !== 'undefined') {
        const canvasEl = document.getElementById('cashChart');
        if(!canvasEl) return;
        const ctx = canvasEl.getContext('2d'); 
        const labels = Object.keys(dailyTotals).sort(); 
        const data = labels.map(l => dailyTotals[l]);
        
        if(typeof cashChartInstance !== 'undefined' && cashChartInstance) { 
            cashChartInstance.data.labels = labels; 
            cashChartInstance.data.datasets[0].data = data; 
            cashChartInstance.update(); 
        } else { 
            cashChartInstance = new Chart(ctx, { 
                type: 'line', 
                data: { 
                    labels: labels, 
                    datasets: [{ 
                        label: 'Pergerakan Kas (Rp)', 
                        data: data, 
                        borderColor: '#191A23', 
                        backgroundColor: '#B9FF66', 
                        borderWidth: 3, 
                        fill: true, 
                        tension: 0, 
                        pointBackgroundColor: '#191A23', 
                        pointBorderColor: '#fff', 
                        pointRadius: 5 
                    }] 
                }, 
                options: { 
                    responsive: true, 
                    maintainAspectRatio: false, 
                    plugins: { 
                        legend: { display: false }, 
                        tooltip: { callbacks: { label: function(c) { return typeof rp === 'function' ? rp(c.raw) : c.raw; } } } 
                    }, 
                    scales: { 
                        x: { grid: { display: false } }, 
                        y: { border: { dash: [4, 4] }, grid: { color: '#e5e5e5' } } 
                    } 
                } 
            }); 
        }
    }
}
    let isProcessingPrint = false; 

    function cetakPDFLabaRugi() {
        if (isProcessingPrint) return; 
        isProcessingPrint = true;      

        let fBulanEl = document.getElementById('filter-bulan-laba');
        if(!fBulanEl) { 
            isProcessingPrint = false; 
            return; 
        }
        
        let bulanVal = fBulanEl.value;
        if (bulanVal) {
            let [yyyy, mm] = bulanVal.split('-');
            let namaBulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
            let pPeriode = document.getElementById('print-periode');
            if(pPeriode) pPeriode.innerText = "Periode: " + namaBulan[parseInt(mm)-1] + " " + yyyy;
        }
        
        setTimeout(() => {
            window.print();
            
            setTimeout(() => { isProcessingPrint = false; }, 1500);
        }, 300);
    }
