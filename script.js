// 1. Pembuatan Manifest PWA Otomatis untuk Ikon Layar Utama HP
const manifestData = {
    name: "Pengingat Masa Aktif Kartu & Kuota",
    short_name: "Cek Kartu",
    start_url: ".",
    display: "standalone",
    background_color: "#f0f2f5",
    theme_color: "#0056b3",
    icons: [
        {
            src: "data:image/svg+xml,%3Csvg xmlns='http://w3.org' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='22' fill='%230056b3'/%3E%3Crect x='25' y='18' width='50' height='64' rx='8' fill='white'/%3E%3Crect x='33' y='28' width='34' height='22' rx='4' fill='%23ffc107'/%3E%3Cpath d='M33 60h34M33 70h22' stroke='%230056b3' stroke-width='5' stroke-linecap='round'/%3E%3C/svg%3E",
            sizes: "192x192",
            type: "image/svg+xml"
        }
    ]
};

const manifestBlob = new Blob([JSON.stringify(manifestData)], { type: 'application/json' });
const manifestURL = URL.createObjectURL(manifestBlob);
const manifestLink = document.querySelector('link[rel="manifest"]');
if (manifestLink) {
    manifestLink.setAttribute('href', manifestURL);
}

// 2. Logika Tombol Install Pintasan di Layar HP
let deferredPrompt;
const btnInstall = document.getElementById('btn-install');

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (btnInstall) {
        btnInstall.style.display = 'inline-block';
    }
});

if (btnInstall) {
    btnInstall.addEventListener('click', async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === 'accepted') {
                btnInstall.style.display = 'none';
            }
            deferredPrompt = null;
        }
    });
}

function tutupBanner() {
    const banner = document.getElementById('banner-panduan');
    if (banner) banner.style.display = 'none';
}

// 3. Logika Utama Aplikasi Kartu & Kuota
const dataDefault = [
    { id: 1, nama: "Kartu Utama", nomor: "0812-XXXX-XXXX", tglGsm: "", tglKuota: "" }
];

let daftarKartu = JSON.parse(localStorage.getItem('dataKartuUniversalV1')) || dataDefault;

function simpanData() {
    localStorage.setItem('dataKartuUniversalV1', JSON.stringify(daftarKartu));
}

function tambahKartu() {
    const kartuBaru = {
        id: Date.now(),
        nama: "",
        nomor: "",
        tglGsm: "",
        tglKuota: ""
    };
    daftarKartu.push(kartuBaru);
    simpanData();
    render();
}

function hapusKartu(id) {
    if (confirm("Yakin ingin menghapus nomor ini dari daftar?")) {
        daftarKartu = daftarKartu.filter(k => k.id !== id);
        simpanData();
        render();
    }
}

function updateField(id, field, value) {
    const index = daftarKartu.findIndex(k => k.id === id);
    if (index !== -1) {
        daftarKartu[index][field] = value;
        simpanData();
        if (field === 'tglGsm' || field === 'tglKuota') {
            render();
        }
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

function tambahHari(id, jenis) {
    const inputEl = document.getElementById(`input-${jenis}-${id}`);
    const hari = parseInt(inputEl.value);
    if (!hari || hari <= 0) return alert("Masukkan jumlah hari yang valid (contoh: 30)");

    const index = daftarKartu.findIndex(k => k.id === id);
    const field = jenis === 'gsm' ? 'tglGsm' : 'tglKuota';
    let tglDasar = new Date();

    if (daftarKartu[index][field] && hitungSisaHari(daftarKartu[index][field]) > 0) {
        const [tahun, bulan, tanggal] = daftarKartu[index][field].split('-');
        tglDasar = new Date(tahun, bulan - 1, tanggal);
    }

    tglDasar.setDate(tglDasar.getDate() + hari);

    const yyyy = tglDasar.getFullYear();
    const mm = String(tglDasar.getMonth() + 1).padStart(2, '0');
    const dd = String(tglDasar.getDate()).padStart(2, '0');

    daftarKartu[index][field] = `${yyyy}-${mm}-${dd}`;
    simpanData();
    render();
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
        container.innerHTML = `<div class="empty-state">Belum ada nomor tersimpan.<br>Klik tombol <b>+ Tambah Nomor</b> di kanan atas untuk memulai.</div>`;
        return;
    }

    container.innerHTML = '';

    daftarKartu.forEach(k => {
        const cardDiv = document.createElement('div');
        cardDiv.className = 'card';

        cardDiv.innerHTML = `
            <div class="card-top">
                
                    <input type="text" class="input-nama" placeholder="Nama / Provider (cth: Kerja)" value="${k.nama}" onchange="updateField(${k.id}, 'nama', this.value)">
                    <input type="text" class="input-nomor" placeholder="Nomor HP..." value="${k.nomor}" onchange="updateField(${k.id}, 'nomor', this.value)">
                </div>
                <button class="btn-hapus" onclick="hapusKartu(${k.id})">Hapus</button>
            </div>

            <div class="trackers">
                <div class="tracker-box">
                    <div class="tracker-title">📱 Masa Aktif Nomor (GSM)</div>
                    <div class="status-display">
                        ${buatStatusHtml(k.tglGsm, 7)}
                    </div>
                    <div class="control-group">
                        <div class="control-row">
                            <span class="label-kecil" style="width: 55px;">Set Tgl:</span>
                            <input type="date" value="${k.tglGsm}" onchange="updateField(${k.id}, 'tglGsm', this.value)">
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
                        ${buatStatusHtml(k.tglKuota, 3)}
                    </div>
                    <div class="control-group">
                        <div class="control-row">
                            <span class="label-kecil" style="width: 55px;">Set Tgl:</span>
                            <input type="date" value="${k.tglKuota}" onchange="updateField(${k.id}, 'tglKuota', this.value)">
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

render();
