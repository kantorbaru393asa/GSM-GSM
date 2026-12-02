// ================= KONFIGURASI SUPABASE (LANGSUNG REST API) =================
const SUPABASE_URL = 'https://' + 'osnhwcsuhdcpwnasgcwm' + '.supabase.co/rest/v1/daftar_kartu';

const SUPABASE_KEY = 'sb_publishable_M_ZwgCKOAUJs_QFEQ2LqFQ_pI6ABZRC';

const headersDB = {
    'apikey': SUPABASE_KEY,
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'
};
// ===========================================================================

let kodeUser = localStorage.getItem('kodePenggunaKartu') || 'utama';
const inputKodeEl = document.getElementById('input-kode-user');
if (inputKodeEl) inputKodeEl.value = kodeUser;

let daftarKartu = [];

function setStatus(teks, warna = '#198754', bg = '#e8f5e9') {
    const el = document.getElementById('status-sync');
    if (el) {
        el.textContent = teks;
        el.style.color = warna;
        el.style.background = bg;
    }
}

async function muatDataDariSupabase() {
    setStatus('Memuat data...', '#0056b3', '#e7f1ff');
    try {
        const res = await fetch(`${SUPABASE_URL}?kode_pengguna=eq.${encodeURIComponent(kodeUser)}&order=id.asc`, {
            method: 'GET',
            headers: headersDB
        });
        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`HTTP ${res.status}: ${errText}`);
        }
        daftarKartu = await res.json();
        setStatus('Tersimpan di Cloud ✓');
        render();
    } catch (err) {
        console.error(err);
        setStatus('Error: ' + err.message, '#dc3545', '#fee2e2');
    }
}

function gantiKodeUser() {
    const input = document.getElementById('input-kode-user').value.trim().toLowerCase();
    if (!input) return alert("Masukkan kode data terlebih dahulu!");
    kodeUser = input;
    localStorage.setItem('kodePenggunaKartu', kodeUser);
    muatDataDariSupabase();
}

async function tambahKartu() {
    const kartuBaru = {
        id: Date.now(),
        kode_pengguna: kodeUser,
        nama: "",
        nomor: "",
        tgl_gsm: "",
        tgl_kuota: ""
    };

    daftarKartu.push(kartuBaru);
    render();
    setStatus('Menyimpan...', '#0056b3', '#e7f1ff');

    try {
        const res = await fetch(SUPABASE_URL, {
            method: 'POST',
            headers: headersDB,
            body: JSON.stringify(kartuBaru)
        });
        if (!res.ok) throw new Error('Gagal simpan');
        setStatus('Tersimpan di Cloud ✓');
    } catch (err) {
        console.error(err);
        setStatus('Gagal menyimpan!', '#dc3545', '#fee2e2');
    }
}

async function hapusKartu(id) {
    if (!confirm("Yakin ingin menghapus nomor ini dari database?")) return;

    daftarKartu = daftarKartu.filter(k => k.id !== id);
    render();
    setStatus('Menghapus...', '#0056b3', '#e7f1ff');

    try {
        const res = await fetch(`${SUPABASE_URL}?id=eq.${id}`, {
            method: 'DELETE',
            headers: headersDB
        });
        if (!res.ok) throw new Error('Gagal hapus');
        setStatus('Tersimpan di Cloud ✓');
    } catch (err) {
        console.error(err);
        setStatus('Gagal menghapus!', '#dc3545', '#fee2e2');
    }
}

async function updateField(id, field, value) {
    const index = daftarKartu.findIndex(k => k.id === id);
    if (index === -1) return;

    daftarKartu[index][field] = value;
    if (field === 'tgl_gsm' || field === 'tgl_kuota') {
        render();
    }

    setStatus('Menyimpan...', '#0056b3', '#e7f1ff');
    try {
        const res = await fetch(`${SUPABASE_URL}?id=eq.${id}`, {
            method: 'PATCH',
            headers: headersDB,
            body: JSON.stringify({ [field]: value })
        });
        if (!res.ok) throw new Error('Gagal update');
        setStatus('Tersimpan di Cloud ✓');
    } catch (err) {
        console.error(err);
        setStatus('Gagal menyimpan!', '#dc3545', '#fee2e2');
    }
}

function hitungSisaHari(tglTarget) {
    if (!tglTarget) return null;
    const sekarang = new Date();
    sekarang.setHours(0, 0, 0, 0);
    const [tahun, bulan, tanggal] = tglTarget.split('-');
    const target = new Date(tahun, bulan - 1, tanggal);
    target.setHours(0, 0, 0, 0);
    const selisih = target - sekarang;
    return Math.ceil(selisih / (1000 * 60 * 60 * 24));
}

async function tambahHari(id, jenis) {
    const inputEl = document.getElementById(`input-${jenis}-${id}`);
    const hari = parseInt(inputEl.value);
    if (!hari || hari <= 0) return alert("Masukkan jumlah hari yang valid (contoh: 30)");

    const index = daftarKartu.findIndex(k => k.id === id);
    const field = jenis === 'gsm' ? 'tgl_gsm' : 'tgl_kuota';
    let tglDasar = new Date();

    if (daftarKartu[index][field] && hitungSisaHari(daftarKartu[index][field]) > 0) {
        const [tahun, bulan, tanggal] = daftarKartu[index][field].split('-');
        tglDasar = new Date(tahun, bulan - 1, tanggal);
    }

    tglDasar.setDate(tglDasar.getDate() + hari);

    const yyyy = tglDasar.getFullYear();
    const mm = String(tglDasar.getMonth() + 1).padStart(2, '0');
    const dd = String(tglDasar.getDate()).padStart(2, '0');
    const tanggalBaru = `${yyyy}-${mm}-${dd}`;

    await updateField(id, field, tanggalBaru);
}

function formatTanggalIndo(tglStr) {
    if (!tglStr) return "-";
    const [tahun, bulan, tanggal] = tglStr.split('-');
    return `${tanggal}/${bulan}/${tahun}`;
}

function buatStatusHtml(tglStr, batasWaspada) {
    const sisa = hitungSisaHari(tglStr);
    if (sisa === null) {
        return `<div class="hari netral">Belum diatur</div><div class="label-kecil">Tgl: -</div>`;
    }
    let teks = "";
    let warna = "";
    if (sisa > batasWaspada) {
        teks = `${sisa} Hari`;
        warna = "aman";
    } else if (sisa > 0) {
        teks = `${sisa} Hari (Waspada!)`;
        warna = "waspada";
    } else if (sisa === 0) {
        teks = `Habis Hari Ini!`;
        warna = "waspada";
    } else {
        teks = `Lewat ${Math.abs(sisa)} Hari!`;
        warna = "waspada";
    }
    return `<div class="hari ${warna}">${teks}</div><div class="label-kecil">Batas: <b>${formatTanggalIndo(tglStr)}</b></div>`;
}

function render() {
    const container = document.getElementById('daftar-kartu');

    if (daftarKartu.length === 0) {
        container.innerHTML = `<div class="empty-state">Belum ada nomor untuk kode <b>"${kodeUser}"</b>.<br>Klik <b>+ Tambah Nomor</b> di kanan atas untuk memulai.</div>`;
        return;
    }

    container.innerHTML = '';

    daftarKartu.forEach(k => {
        const cardDiv = document.createElement('div');
        cardDiv.className = 'card';

        cardDiv.innerHTML = `
            <div class="card-top">
                
                    <input type="text" class="input-nama" placeholder="Nama / Provider" value="${k.nama || ''}" onchange="updateField(${k.id}, 'nama', this.value)">
                    <input type="text" class="input-nomor" placeholder="Nomor HP..." value="${k.nomor || ''}" onchange="updateField(${k.id}, 'nomor', this.value)">
                </div>
                <button class="btn-hapus" onclick="hapusKartu(${k.id})">Hapus</button>
            </div>

            <div class="trackers">
                <div class="tracker-box">
                    <div class="tracker-title">📱 Masa Aktif Nomor (GSM)</div>
                    <div class="status-display">
                        ${buatStatusHtml(k.tgl_gsm, 7)}
                    </div>
                    <div class="control-group">
                        <div class="control-row">
                            <span class="label-kecil" style="width: 55px;">Set Tgl:</span>
                            <input type="date" value="${k.tgl_gsm || ''}" onchange="updateField(${k.id}, 'tgl_gsm', this.value)">
                        </div>
                        <div class="control-row">
                            <span class="label-kecil" style="width: 55px;">Tambah:</span>
                            <input type="number" id="input-gsm-${k.id}" placeholder="+ Hari" min="1">
                            <button class="btn-tambah" onclick="tambahHari(${k.id}, 'gsm')">+ Hari</button>
                        </div>
                    </div>
                </div>

                <div class="tracker-box">
                    <div class="tracker-title">🌐 Masa Aktif Kuota</div>
                    <div class="status-display">
                        ${buatStatusHtml(k.tgl_kuota, 3)}
                    </div>
                    <div class="control-group">
                        <div class="control-row">
                            <span class="label-kecil" style="width: 55px;">Set Tgl:</span>
                            <input type="date" value="${k.tgl_kuota || ''}" onchange="updateField(${k.id}, 'tgl_kuota', this.value)">
                        </div>
                        <div class="control-row">
                            <span class="label-kecil" style="width: 55px;">Tambah:</span>
                            <input type="number" id="input-kuota-${k.id}" placeholder="+ Hari" min="1">
                            <button class="btn-tambah" onclick="tambahHari(${k.id}, 'kuota')">+ Hari</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        container.appendChild(cardDiv);
    });
}

muatDataDariSupabase();
