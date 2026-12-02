// ================= KONFIGURASI SUPABASE =================
const SUPABASE_URL = 'https://supabase.co';
const SUPABASE_KEY = 'sb_publishable_M_ZwgCKOAUJs_QFEQ2LqFQ_pI6ABZRC';
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
// ========================================================

// Manifest PWA Otomatis
const manifestData = {
    name: "Pengingat Masa Aktif Kartu & Kuota",
    short_name: "Cek Kartu",
    start_url: ".",
    display: "standalone",
    background_color: "#f0f2f5",
    theme_color: "#0056b3",
    icons: [{
        src: "data:image/svg+xml,%3Csvg xmlns='http://w3.org' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='22' fill='%230056b3'/%3E%3Crect x='25' y='18' width='50' height='64' rx='8' fill='white'/%3E%3Crect x='33' y='28' width='34' height='22' rx='4' fill='%23ffc107'/%3E%3Cpath d='M33 60h34M33 70h22' stroke='%230056b3' stroke-width='5' stroke-linecap='round'/%3E%3C/svg%3E",
        sizes: "192x192",
        type: "image/svg+xml"
    }]
};
const manifestBlob = new Blob([JSON.stringify(manifestData)], { type: 'application/json' });
const manifestLink = document.querySelector('link[rel="manifest"]');
if (manifestLink) manifestLink.setAttribute('href', URL.createObjectURL(manifestBlob));

// Tombol Install PWA
let deferredPrompt;
const btnInstall = document.getElementById('btn-install');
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (btnInstall) btnInstall.style.display = 'inline-block';
});
if (btnInstall) {
    btnInstall.addEventListener('click', async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === 'accepted') btnInstall.style.display = 'none';
            deferredPrompt = null;
        }
    });
}

// Manajemen Kode Pengguna & Data Database
let kodeUser = localStorage.getItem('kodePenggunaKartu') || 'utama';
document.getElementById('input-kode-user').value = kodeUser;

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
    const { data, error } = await db
        .from('daftar_kartu')
        .select('*')
        .eq('kode_pengguna', kodeUser)
        .order('id', { ascending: true });

    if (error) {
        console.error(error);
        setStatus('Gagal terhubung DB', '#dc3545', '#fee2e2');
        return;
    }

    daftarKartu = data || [];
    setStatus('Tersimpan di Cloud ✓');
    render();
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

    const { error } = await db.from('daftar_kartu').insert([kartuBaru]);
    if (error) {
        console.error(error);
        setStatus('Gagal menyimpan!', '#dc3545', '#fee2e2');
    } else {
        setStatus('Tersimpan di Cloud ✓');
    }
}
async function hapusKartu(id) {
    if (!confirm("Yakin ingin menghapus nomor ini dari database?")) return;

    daftarKartu = daftarKartu.filter(k => k.id !== id);
    render();
    setStatus('Menghapus...', '#0056b3', '#e7f1ff');

    const { error } = await db.from('daftar_kartu').delete().eq('id', id);
    if (error) {
        console.error(error);
        setStatus('Gagal menghapus!', '#dc3545', '#fee2e2');
    } else {
        setStatus('Tersimpan di Cloud ✓');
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
    const { error } = await db
        .from('daftar_kartu')
        .update({ [field]: value })
        .eq('id', id);

    if (error) {
        console.error(error);
        setStatus('Gagal menyimpan!', '#dc3545', '#fee2e2');
    } else {
        setStatus('Tersimpan di Cloud ✓');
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

// Jalankan pertama kali saat halaman dibuka
muatDataDariSupabase();
