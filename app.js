// app.js - Logika Utama Portal Sekolah & Kuis

// State Aplikasi
let state = {
    currentUser: '',
    currentRole: '',
    pertemuanList: [],
    nilaiList: [],
    editingPertemuan: null,
    editingSoalList: [], // { pertanyaan, A, B, C, D, kunci, pembahasan }
    quizState: {
        pertemuan: null,
        type: 'latihan',
        questions: [],
        currentIndex: 0,
        answers: [], // menyimpan huruf pilihan siswa
        score: 0,
        timeRemaining: 0,
        timerInterval: null,
        startTime: null
    }
};

// Toast Notification
function showToast(message, duration = 3000) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('show'), 50);

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 300);
    }, duration);
}

// Router Sederhana (Screen Switcher)
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    const target = document.getElementById(screenId);
    if (target) {
        target.classList.add('active');
        window.scrollTo(0, 0);
    }
    // Update Lucide Icons
    lucide.createIcons();
}

// Inisialisasi Aplikasi saat DOM Siap
document.addEventListener('DOMContentLoaded', async () => {
    // Muat data awal dari database
    await syncDataFromDB();
    
    // Setup Event Listeners
    setupEventListeners();
    
    // Tampilkan Layar Login awal
    showScreen('screen-login');
});

// Sinkronisasi data dari IndexedDB ke Memory State
async function syncDataFromDB() {
    try {
        state.pertemuanList = await window.db.getAllPertemuan();
        state.nilaiList = await window.db.getAllNilai();
        updateTeacherStats();
    } catch (err) {
        console.error('Gagal sinkronisasi database:', err);
    }
}

// Update Statistik Guru
function updateTeacherStats() {
    document.getElementById('stats-total-pertemuan').textContent = state.pertemuanList.length;
    
    // Hitung total siswa unik dan rata-rata kelas
    const unikSiswa = new Set();
    let totalSkor = 0;
    let totalNilaiEntri = 0;

    state.nilaiList.forEach(n => {
        unikSiswa.add(n.namaSiswa.toLowerCase());
        if (n.tipe === 'ulangan') {
            totalSkor += Number(n.skor);
            totalNilaiEntri++;
        }
    });

    document.getElementById('stats-total-siswa').textContent = unikSiswa.size;
    
    const rataRata = totalNilaiEntri > 0 ? Math.round(totalSkor / totalNilaiEntri) : 0;
    document.getElementById('stats-rata-nilai').textContent = rataRata;
}

// Helper Encode & Decode Base64 untuk Laporan Nilai
function encodeReport(data) {
    const jsonStr = JSON.stringify(data);
    return btoa(unescape(encodeURIComponent(jsonStr)));
}

function decodeReport(base64Str) {
    try {
        const decoded = decodeURIComponent(escape(atob(base64Str)));
        return JSON.parse(decoded);
    } catch (e) {
        return null;
    }
}

// Setup Semua Event Listener
function setupEventListeners() {
    // --- LOGIN ---
    document.getElementById('btn-login-siswa').addEventListener('click', () => {
        const namaInput = document.getElementById('input-nama-user').value.trim();
        if (!namaInput) {
            showToast('Silakan masukkan nama Anda terlebih dahulu!');
            return;
        }
        state.currentUser = namaInput;
        state.currentRole = 'siswa';
        
        document.getElementById('student-welcome-name').textContent = namaInput;
        renderStudentDashboard();
        showScreen('screen-student-dashboard');
        showToast(`Selamat datang Siswa, ${namaInput}!`);
    });

    document.getElementById('btn-login-guru').addEventListener('click', () => {
        // Tampilkan input password, sembunyikan fields awal
        document.getElementById('login-initial-fields').classList.add('hidden');
        document.getElementById('password-guru-wrapper').classList.remove('hidden');
        document.getElementById('input-password-guru').value = '';
        document.getElementById('input-password-guru').focus();
    });

    document.getElementById('btn-back-login').addEventListener('click', () => {
        // Kembali ke tampilan peran
        document.getElementById('password-guru-wrapper').classList.add('hidden');
        document.getElementById('login-initial-fields').classList.remove('hidden');
    });

    document.getElementById('btn-submit-guru').addEventListener('click', () => {
        const inputPass = document.getElementById('input-password-guru').value;
        const savedPass = localStorage.getItem('teacherPassword') || 'guru123'; // Default password: guru123

        if (inputPass === savedPass) {
            state.currentUser = 'Guru';
            state.currentRole = 'guru';
            
            // Kembalikan tampilan login agar bersih saat logout nanti
            document.getElementById('password-guru-wrapper').classList.add('hidden');
            document.getElementById('login-initial-fields').classList.remove('hidden');
            
            renderTeacherDashboard();
            showScreen('screen-teacher-dashboard');
            showToast('Masuk sebagai Administrator Guru');
        } else {
            showToast('Password pengajar salah!');
        }
    });

    // Menangani Ganti Password Guru
    document.getElementById('btn-change-password').addEventListener('click', () => {
        const currentPass = localStorage.getItem('teacherPassword') || 'guru123';
        const verifyPass = prompt('Masukkan password guru saat ini:');
        
        if (verifyPass === null) return; // Batal
        
        if (verifyPass !== currentPass) {
            alert('Password saat ini salah! Pengubahan dibatalkan.');
            return;
        }

        const newPass = prompt('Masukkan password baru Anda:');
        if (!newPass) {
            alert('Password baru tidak boleh kosong!');
            return;
        }

        localStorage.setItem('teacherPassword', newPass);
        alert('Password Guru berhasil diperbarui! Silakan gunakan password baru ini untuk login berikutnya.');
        showToast('Password diperbarui');
    });

    // --- LOGOUT ---
    document.querySelectorAll('.btn-logout').forEach(btn => {
        btn.addEventListener('click', () => {
            state.currentUser = '';
            state.currentRole = '';
            document.getElementById('input-nama-user').value = '';
            showScreen('screen-login');
            showToast('Berhasil keluar');
        });
    });

    // --- GURU TAB NAVIGATION ---
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            const tabId = btn.getAttribute('data-tab');
            document.getElementById(tabId).classList.add('active');
            
            if (tabId === 'tab-nilai') {
                renderTeacherNilaiTable();
            } else {
                renderTeacherPertemuanList();
            }
        });
    });

    // --- TAMBAH PERTEMUAN (GURU) ---
    document.getElementById('btn-create-pertemuan').addEventListener('click', () => {
        state.editingPertemuan = null;
        state.editingSoalList = [];
        
        document.getElementById('modal-pertemuan-title').textContent = 'Buat Pertemuan Baru';
        document.getElementById('form-pertemuan-id').value = '';
        document.getElementById('form-judul').value = '';
        document.getElementById('form-deskripsi').value = '';
        document.getElementById('form-pdf').value = '';
        document.getElementById('pdf-file-name').textContent = 'Pilih file PDF materi pelajaran';
        document.getElementById('form-durasi').value = 30;
        
        renderBuilderQuestions();
        
        document.getElementById('modal-pertemuan').classList.remove('hidden');
    });

    // Handle PDF File Label
    document.getElementById('form-pdf').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.type !== 'application/pdf') {
                showToast('Hanya berkas PDF yang diperbolehkan!');
                e.target.value = '';
                document.getElementById('pdf-file-name').textContent = 'Pilih file PDF materi pelajaran';
                return;
            }
            document.getElementById('pdf-file-name').textContent = file.name;
        }
    });

    // Tutup Modals
    document.querySelectorAll('.btn-close-modal').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        });
    });

    // --- TAMBAH/EDIT SOAL (GURU SUB-MODAL) ---
    document.getElementById('btn-add-soal').addEventListener('click', () => {
        document.getElementById('modal-soal-title').textContent = 'Tambah Soal Baru';
        document.getElementById('form-soal-index').value = '';
        document.getElementById('soal-pertanyaan').value = '';
        document.getElementById('soal-opt-a').value = '';
        document.getElementById('soal-opt-b').value = '';
        document.getElementById('soal-opt-c').value = '';
        document.getElementById('soal-opt-d').value = '';
        document.getElementById('soal-kunci').value = '';
        document.getElementById('soal-pembahasan').value = '';
        
        document.getElementById('modal-soal').classList.remove('hidden');
    });

    document.getElementById('btn-close-soal').addEventListener('click', () => {
        document.getElementById('modal-soal').classList.add('hidden');
    });
    
    document.getElementById('btn-cancel-soal').addEventListener('click', () => {
        document.getElementById('modal-soal').classList.add('hidden');
    });

    // Simpan Soal ke List Editor
    document.getElementById('form-soal').addEventListener('submit', (e) => {
        e.preventDefault();
        
        const indexVal = document.getElementById('form-soal-index').value;
        const soalObj = {
            pertanyaan: document.getElementById('soal-pertanyaan').value.trim(),
            A: document.getElementById('soal-opt-a').value.trim(),
            B: document.getElementById('soal-opt-b').value.trim(),
            C: document.getElementById('soal-opt-c').value.trim(),
            D: document.getElementById('soal-opt-d').value.trim(),
            kunci: document.getElementById('soal-kunci').value,
            pembahasan: document.getElementById('soal-pembahasan').value.trim()
        };

        if (indexVal !== '') {
            // Edit Soal
            state.editingSoalList[Number(indexVal)] = soalObj;
            showToast('Soal berhasil diperbarui!');
        } else {
            // Soal Baru
            state.editingSoalList.push(soalObj);
            showToast('Soal berhasil ditambahkan!');
        }

        document.getElementById('modal-soal').classList.add('hidden');
        renderBuilderQuestions();
    });

    // Simpan Pertemuan Utama ke IndexedDB
    document.getElementById('btn-save-pertemuan').addEventListener('click', async () => {
        const judul = document.getElementById('form-judul').value.trim();
        const deskripsi = document.getElementById('form-deskripsi').value.trim();
        const durasi = Number(document.getElementById('form-durasi').value) || 30;
        const pdfFile = document.getElementById('form-pdf').files[0];
        const idVal = document.getElementById('form-pertemuan-id').value;

        if (!judul) {
            showToast('Judul pertemuan harus diisi!');
            return;
        }

        let id = idVal || 'PET-' + Date.now();
        let pdfBase64 = null;

        // Baca PDF jika diunggah baru
        if (pdfFile) {
            pdfBase64 = await convertFileToBase64(pdfFile);
        } else if (state.editingPertemuan) {
            // Gunakan PDF lama jika mengedit pertemuan tanpa ganti file PDF
            pdfBase64 = state.editingPertemuan.pdfMateri;
        }

        const pertemuanData = {
            id: id,
            judul: judul,
            deskripsi: deskripsi,
            pdfMateri: pdfBase64,
            pdfMateriName: pdfFile ? pdfFile.name : (state.editingPertemuan ? state.editingPertemuan.pdfMateriName : null),
            kuis: state.editingSoalList,
            durasi: durasi
        };

        await window.db.savePertemuan(pertemuanData);
        await syncDataFromDB();
        
        document.getElementById('modal-pertemuan').classList.add('hidden');
        renderTeacherPertemuanList();
        showToast('Pertemuan berhasil disimpan!');
    });

    // --- IMPOR NILAI (GURU) ---
    document.getElementById('btn-import-nilai').addEventListener('click', () => {
        document.getElementById('form-import-kode').value = '';
        document.getElementById('modal-import-nilai').classList.remove('hidden');
    });

    document.getElementById('btn-process-import').addEventListener('click', async () => {
        const rawCode = document.getElementById('form-import-kode').value.trim();
        if (!rawCode) {
            showToast('Salin kode laporan nilai terlebih dahulu!');
            return;
        }

        // Cari token verifikasi menggunakan regex agar tahan jika pengguna menempelkan seluruh pesan WA
        const match = rawCode.match(/PORTAL-REKAP-([A-Za-z0-9+\/=]+)/);
        let tokenToDecode = '';
        
        if (match) {
            tokenToDecode = match[1];
        } else {
            // Fallback jika hanya menempelkan kode base64 saja
            tokenToDecode = rawCode.replace('PORTAL-REKAP-', '').trim();
        }

        const decoded = decodeReport(tokenToDecode);

        if (!decoded || !decoded.n || !decoded.s === undefined) {
            showToast('Format kode laporan tidak valid atau rusak!');
            return;
        }

        // Simpan nilai ke DB
        const entriNilai = {
            namaSiswa: decoded.n,
            pertemuanId: decoded.i,
            pertemuanJudul: decoded.j,
            tipe: decoded.t,
            skor: decoded.s,
            tanggal: decoded.d
        };

        await window.db.saveNilai(entriNilai);
        await syncDataFromDB();
        
        document.getElementById('modal-import-nilai').classList.add('hidden');
        renderTeacherNilaiTable();
        showToast(`Berhasil mengimpor nilai ${decoded.n} (${decoded.s})`);
    });

    // --- IMPOR PERTEMUAN (SISWA) ---
    document.getElementById('student-import-file').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (evt) => {
            try {
                const parsed = JSON.parse(evt.target.result);
                if (!parsed.id || !parsed.judul || !parsed.kuis) {
                    showToast('Berkas kuis tidak valid!');
                    return;
                }
                
                await window.db.savePertemuan(parsed);
                await syncDataFromDB();
                renderStudentDashboard();
                showToast(`Kuis "${parsed.judul}" berhasil diimpor!`);
            } catch (err) {
                showToast('Gagal membaca berkas JSON!');
                console.error(err);
            }
        };
        reader.readAsText(file);
        e.target.value = ''; // Reset input
    });

    // --- MATERI VIEW BACK ACTION ---
    document.getElementById('btn-back-from-materi').addEventListener('click', () => {
        // Hentikan penayangan PDF untuk menghemat memori
        document.getElementById('pdf-frame').src = '';
        showScreen('screen-student-dashboard');
    });

    // --- QUIZ ACTIONS ---
    document.getElementById('btn-quiz-prev').addEventListener('click', () => {
        if (state.quizState.currentIndex > 0) {
            state.quizState.currentIndex--;
            renderQuizQuestion();
        }
    });

    document.getElementById('btn-quiz-next').addEventListener('click', () => {
        const { currentIndex, questions, answers, type } = state.quizState;
        
        // Proteksi di mode Ulangan: harus menjawab sebelum lanjut (Opsional, tapi jika tidak dijawab, biarkan saja kosong)
        if (currentIndex < questions.length - 1) {
            state.quizState.currentIndex++;
            renderQuizQuestion();
        } else {
            // Soal terakhir, submit kuis
            if (type === 'ulangan') {
                const konfirmasi = confirm('Apakah Anda yakin ingin menyelesaikan dan mengirim jawaban kuis ulangan ini?');
                if (konfirmasi) {
                    submitQuiz();
                }
            } else {
                submitQuiz(); // Latihan tidak butuh konfirmasi berat
            }
        }
    });

    document.getElementById('btn-exit-quiz').addEventListener('click', () => {
        const msg = state.quizState.type === 'ulangan' 
            ? 'Keluar sekarang akan menggagalkan ulangan ini dan nilai Anda tidak tersimpan. Yakin?' 
            : 'Apakah Anda yakin ingin keluar dari kuis?';
        
        if (confirm(msg)) {
            cleanupQuizTimer();
            showScreen('screen-student-dashboard');
        }
    });

    // --- RESULT ACTIONS ---
    document.getElementById('btn-copy-code').addEventListener('click', () => {
        const codeText = document.getElementById('result-report-code').textContent;
        navigator.clipboard.writeText(codeText).then(() => {
            showToast('Kode Laporan berhasil disalin ke clipboard!');
        }).catch(err => {
            showToast('Gagal menyalin otomatis, silakan salin manual.');
        });
    });

    document.getElementById('btn-result-finish').addEventListener('click', () => {
        showScreen('screen-student-dashboard');
        renderStudentDashboard();
    });
}

// Convert File to Base64 Data URL Promise Helper
function convertFileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

// ================= GURU: RENDERING =================

function renderTeacherDashboard() {
    renderTeacherPertemuanList();
    renderTeacherNilaiTable();
    updateTeacherStats();
}

function renderTeacherPertemuanList() {
    const listContainer = document.getElementById('list-pertemuan-guru');
    listContainer.innerHTML = '';

    if (state.pertemuanList.length === 0) {
        listContainer.innerHTML = `
            <div class="empty-state glass">
                <i data-lucide="folder-open"></i>
                <p>Belum ada pertemuan dibuat. Klik "+ Tambah Pertemuan" di atas.</p>
            </div>`;
        lucide.createIcons();
        return;
    }

    state.pertemuanList.forEach(p => {
        const card = document.createElement('div');
        card.className = 'item-card glass';
        
        const hasPdf = p.pdfMateri ? 'Materi Terunggah (PDF)' : 'Tanpa Materi';
        const qCount = p.kuis ? p.kuis.length : 0;

        card.innerHTML = `
            <div class="item-info">
                <h4>${escapeHTML(p.judul)}</h4>
                <p>${escapeHTML(p.deskripsi || 'Tidak ada deskripsi.')}</p>
            </div>
            <div class="item-meta">
                <span><i data-lucide="file-text"></i> ${hasPdf}</span>
                <span><i data-lucide="help-circle"></i> ${qCount} Soal</span>
                <span><i data-lucide="clock"></i> ${p.durasi} Menit</span>
            </div>
            <div class="item-actions">
                <button class="btn btn-secondary btn-sm btn-ekspor" data-id="${p.id}"><i data-lucide="download"></i> Bagikan (.json)</button>
                <button class="btn btn-primary btn-sm btn-edit-p" data-id="${p.id}"><i data-lucide="edit"></i> Edit</button>
                <button class="btn btn-outline btn-sm btn-hapus-p" style="color: var(--color-error); border-color: var(--color-error);" data-id="${p.id}"><i data-lucide="trash-2"></i> Hapus</button>
            </div>
        `;

        // Event listener untuk tombol aksi
        card.querySelector('.btn-ekspor').addEventListener('click', () => exportPertemuan(p.id));
        card.querySelector('.btn-edit-p').addEventListener('click', () => openEditPertemuan(p.id));
        card.querySelector('.btn-hapus-p').addEventListener('click', () => deletePertemuan(p.id));

        listContainer.appendChild(card);
    });

    lucide.createIcons();
}

function renderTeacherNilaiTable() {
    const tbody = document.getElementById('table-nilai-body');
    const emptyState = document.getElementById('empty-nilai-state');
    tbody.innerHTML = '';

    if (state.nilaiList.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    emptyState.classList.add('hidden');

    state.nilaiList.forEach(n => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${escapeHTML(n.namaSiswa)}</strong></td>
            <td>${escapeHTML(n.pertemuanJudul)}</td>
            <td><span class="badge ${n.tipe === 'latihan' ? 'latihan' : 'ulangan'}">${n.tipe}</span></td>
            <td><span class="score-badge">${n.skor}</span></td>
            <td><small>${n.tanggal}</small></td>
            <td>
                <button class="btn-delete-nilai" data-id="${n.id}" title="Hapus Nilai"><i data-lucide="trash"></i></button>
            </td>
        `;

        row.querySelector('.btn-delete-nilai').addEventListener('click', () => deleteNilaiEntri(n.id));
        tbody.appendChild(row);
    });

    lucide.createIcons();
}

// Hapus pertemuan
async function deletePertemuan(id) {
    if (confirm('Apakah Anda yakin ingin menghapus pertemuan ini secara permanen dari perangkat?')) {
        await window.db.deletePertemuan(id);
        await syncDataFromDB();
        renderTeacherPertemuanList();
        showToast('Pertemuan berhasil dihapus.');
    }
}

// Hapus entri nilai
async function deleteNilaiEntri(id) {
    if (confirm('Hapus rekap nilai siswa ini?')) {
        await window.db.deleteNilai(id);
        await syncDataFromDB();
        renderTeacherNilaiTable();
        showToast('Rekapan nilai dihapus.');
    }
}

// Edit Pertemuan
async function openEditPertemuan(id) {
    const pertemuan = await window.db.getPertemuan(id);
    if (!pertemuan) return;

    state.editingPertemuan = pertemuan;
    state.editingSoalList = [...pertemuan.kuis];

    document.getElementById('modal-pertemuan-title').textContent = 'Edit Pertemuan';
    document.getElementById('form-pertemuan-id').value = pertemuan.id;
    document.getElementById('form-judul').value = pertemuan.judul;
    document.getElementById('form-deskripsi').value = pertemuan.deskripsi;
    document.getElementById('form-pdf').value = '';
    document.getElementById('pdf-file-name').textContent = pertemuan.pdfMateriName || 'Berkas PDF tersimpan';
    document.getElementById('form-durasi').value = pertemuan.durasi || 30;

    renderBuilderQuestions();
    document.getElementById('modal-pertemuan').classList.remove('hidden');
}

// Render Builder Soal di Modal Pertemuan
function renderBuilderQuestions() {
    const list = document.getElementById('builder-questions-list');
    list.innerHTML = '';

    if (state.editingSoalList.length === 0) {
        list.innerHTML = `<p style="font-size: 0.8rem; color: var(--text-muted); text-align: center; padding: 12px 0;">Belum ada kuis. Tambah soal baru di atas.</p>`;
        return;
    }

    state.editingSoalList.forEach((q, index) => {
        const item = document.createElement('div');
        item.className = 'builder-soal-card glass';
        item.innerHTML = `
            <div class="builder-soal-info">
                <span class="builder-soal-text">${index + 1}. ${escapeHTML(q.pertanyaan)}</span>
                <span class="builder-soal-key">Kunci: ${q.kunci}</span>
            </div>
            <div class="builder-soal-actions">
                <button type="button" class="btn-builder-act edit" data-idx="${index}"><i data-lucide="edit-3"></i></button>
                <button type="button" class="btn-builder-act delete" data-idx="${index}"><i data-lucide="trash-2"></i></button>
            </div>
        `;

        item.querySelector('.edit').addEventListener('click', () => openEditSoal(index));
        item.querySelector('.delete').addEventListener('click', () => deleteSoal(index));

        list.appendChild(item);
    });

    lucide.createIcons();
}

function openEditSoal(index) {
    const q = state.editingSoalList[index];
    
    document.getElementById('modal-soal-title').textContent = 'Edit Soal';
    document.getElementById('form-soal-index').value = index;
    document.getElementById('soal-pertanyaan').value = q.pertanyaan;
    document.getElementById('soal-opt-a').value = q.A;
    document.getElementById('soal-opt-b').value = q.B;
    document.getElementById('soal-opt-c').value = q.C;
    document.getElementById('soal-opt-d').value = q.D;
    document.getElementById('soal-kunci').value = q.kunci;
    document.getElementById('soal-pembahasan').value = q.pembahasan || '';
    
    document.getElementById('modal-soal').classList.remove('hidden');
}

function deleteSoal(index) {
    if (confirm('Hapus soal ini?')) {
        state.editingSoalList.splice(index, 1);
        renderBuilderQuestions();
        showToast('Soal dihapus dari daftar.');
    }
}

// Ekspor Pertemuan ke berkas JSON
async function exportPertemuan(id) {
    const p = await window.db.getPertemuan(id);
    if (!p) return;

    // Bersihkan data PDF jika file terlalu besar dan gagal diunduh (opsional, tapi format Base64 kuis 1MB masih aman)
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(p));
    
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    
    // Format nama berkas: Kuis_Pertemuan_1_Aljabar.json
    const nameSanitized = p.judul.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    downloadAnchor.setAttribute("download", `kuis_${nameSanitized}.json`);
    
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    
    showToast('Pertemuan berhasil diekspor! Bagikan berkas .json ini ke Siswa.');
}


// ================= SISWA: RENDERING =================

async function renderStudentDashboard() {
    const listContainer = document.getElementById('list-pertemuan-siswa');
    const emptyState = document.getElementById('empty-student-state');
    
    listContainer.innerHTML = '';
    
    if (state.pertemuanList.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    emptyState.classList.add('hidden');

    // Ambil riwayat nilai siswa saat ini
    const riwayatNilai = state.nilaiList.filter(n => n.namaSiswa.toLowerCase() === state.currentUser.toLowerCase());

    state.pertemuanList.forEach(p => {
        const card = document.createElement('div');
        card.className = 'item-card glass student-pertemuan-card';

        // Cek riwayat pengerjaan latihan & ulangan
        const latihanNilai = riwayatNilai.find(n => n.pertemuanId === p.id && n.tipe === 'latihan');
        const ulanganNilai = riwayatNilai.find(n => n.pertemuanId === p.id && n.tipe === 'ulangan');

        const labelLatihan = latihanNilai 
            ? `<span class="act-right completed"><i data-lucide="check"></i> Selesai (Nilai: ${latihanNilai.skor})</span>` 
            : `<span class="act-right not-completed">Belum dikerjakan</span>`;

        const labelUlangan = ulanganNilai 
            ? `<span class="act-right completed"><i data-lucide="check"></i> Selesai (Nilai: ${ulanganNilai.skor})</span>` 
            : `<span class="act-right not-completed">Belum dikerjakan</span>`;

        const btnMateri = p.pdfMateri 
            ? `<button class="btn btn-secondary btn-student-activity btn-baca-materi" data-id="${p.id}">
                 <div class="act-left"><i data-lucide="file-text"></i> Baca Materi Pelajaran</div>
                 <span class="act-right"><i data-lucide="chevron-right"></i></span>
               </button>` 
            : '';

        const hasQuiz = p.kuis && p.kuis.length > 0;
        let btnKuisLatihan = '';
        let btnKuisUlangan = '';

        if (hasQuiz) {
            btnKuisLatihan = `
                <button class="btn btn-secondary btn-student-activity btn-kerjakan-latihan" data-id="${p.id}">
                    <div class="act-left"><i data-lucide="help-circle"></i> Kerjakan Soal Latihan</div>
                    ${labelLatihan}
                </button>
            `;

            // Proteksi Ujian: Jika sudah pernah dikerjakan, tombol disable atau ada peringatan
            const extraClassUlangan = ulanganNilai ? 'disabled' : '';
            btnKuisUlangan = `
                <button class="btn btn-secondary btn-student-activity btn-kerjakan-ulangan ${extraClassUlangan}" data-id="${p.id}" ${ulanganNilai ? 'disabled' : ''}>
                    <div class="act-left"><i data-lucide="award" style="color: var(--color-warning);"></i> Kerjakan Soal Ulangan</div>
                    ${labelUlangan}
                </button>
            `;
        } else {
            btnKuisLatihan = `<p style="font-size: 0.8rem; color: var(--text-muted); text-align: center; margin: 4px 0;">(Belum ada soal kuis)</p>`;
        }

        card.innerHTML = `
            <div class="item-info">
                <h4>${escapeHTML(p.judul)}</h4>
                <p>${escapeHTML(p.deskripsi || 'Tidak ada deskripsi pertemuan.')}</p>
            </div>
            <div class="student-pertemuan-actions">
                ${btnMateri}
                ${btnKuisLatihan}
                ${btnKuisUlangan}
            </div>
        `;

        // Event listener aktivitas siswa
        if (p.pdfMateri) {
            card.querySelector('.btn-baca-materi').addEventListener('click', () => openMateri(p.id));
        }
        if (hasQuiz) {
            card.querySelector('.btn-kerjakan-latihan').addEventListener('click', () => startQuiz(p.id, 'latihan'));
            card.querySelector('.btn-kerjakan-ulangan').addEventListener('click', () => {
                if (ulanganNilai) {
                    showToast('Ujian Ulangan hanya dapat dikerjakan satu kali!');
                    return;
                }
                startQuiz(p.id, 'ulangan');
            });
        }

        listContainer.appendChild(card);
    });

    lucide.createIcons();
}

// Buka Materi PDF
async function openMateri(id) {
    const p = await window.db.getPertemuan(id);
    if (!p || !p.pdfMateri) {
        showToast('File materi tidak ditemukan!');
        return;
    }

    document.getElementById('materi-viewer-title').textContent = p.judul;
    
    const iframe = document.getElementById('pdf-frame');
    const fallback = document.getElementById('pdf-fallback');
    const downloadBtn = document.getElementById('btn-download-pdf');
    const fallbackBtn = document.getElementById('btn-fallback-download');

    try {
        // Konversi Data URI Base64 ke Blob Object URL agar bisa dirender di iframe HP dengan benar
        const blobUrl = dataURLtoBlobURL(p.pdfMateri);

        iframe.src = blobUrl;
        iframe.classList.remove('hidden');
        fallback.classList.add('hidden');
        
        // Setup download link
        downloadBtn.onclick = () => {
            const downloadAnchor = document.createElement('a');
            downloadAnchor.href = blobUrl;
            downloadAnchor.download = p.pdfMateriName || 'materi.pdf';
            downloadAnchor.click();
        };
        
        fallbackBtn.href = blobUrl;
        fallbackBtn.download = p.pdfMateriName || 'materi.pdf';

        // Pengecekan jika iframe gagal load (terutama di beberapa HP Android / iOS Webviews)
        iframe.onerror = () => {
            iframe.classList.add('hidden');
            fallback.classList.remove('hidden');
        };
        
        showScreen('screen-materi-viewer');
    } catch (e) {
        console.error(e);
        showToast('Format PDF bermasalah, silakan ekspor ulang.');
    }
}

// Helper konversi Base64 DataURL ke Object URL Blob
function dataURLtoBlobURL(dataurl) {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    const blob = new Blob([u8arr], { type: mime });
    return URL.createObjectURL(blob);
}


// ================= ENGINE KUIS (QUIZ RUNNER) =================

async function startQuiz(pertemuanId, type) {
    const p = await window.db.getPertemuan(pertemuanId);
    if (!p || !p.kuis || p.kuis.length === 0) {
        showToast('Data soal kuis tidak tersedia!');
        return;
    }

    // Reset State Kuis
    state.quizState.pertemuan = p;
    state.quizState.type = type;
    state.quizState.questions = p.kuis;
    state.quizState.currentIndex = 0;
    state.quizState.answers = Array(p.kuis.length).fill(null);
    state.quizState.startTime = Date.now();

    // Rerender Header Kuis
    const badgeType = document.getElementById('quiz-badge-type');
    badgeType.textContent = type === 'latihan' ? 'Latihan' : 'Ulangan';
    badgeType.className = `badge ${type === 'latihan' ? 'latihan' : 'ulangan'}`;
    
    document.getElementById('quiz-title-display').textContent = p.judul;

    // Handle Timer
    const timerContainer = document.getElementById('quiz-timer-container');
    cleanupQuizTimer();

    if (type === 'ulangan') {
        timerContainer.classList.remove('hidden');
        const minutes = p.durasi || 30;
        state.quizState.timeRemaining = minutes * 60;
        
        updateTimerDisplay();
        state.quizState.timerInterval = setInterval(() => {
            state.quizState.timeRemaining--;
            updateTimerDisplay();
            
            if (state.quizState.timeRemaining <= 0) {
                cleanupQuizTimer();
                showToast('Waktu pengerjaan ulangan telah habis! Mengirimkan jawaban...');
                submitQuiz();
            }
        }, 1000);
    } else {
        timerContainer.classList.add('hidden');
    }

    renderQuizQuestion();
    showScreen('screen-quiz-runner');
}

function updateTimerDisplay() {
    const min = Math.floor(state.quizState.timeRemaining / 60);
    const sec = state.quizState.timeRemaining % 60;
    const displayStr = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    
    const timerSpan = document.getElementById('quiz-timer');
    const timerContainer = document.getElementById('quiz-timer-container');
    timerSpan.textContent = displayStr;

    // Tambahkan kedipan warna merah jika waktu tersisa < 1 menit
    if (state.quizState.timeRemaining < 60) {
        timerContainer.classList.add('critical');
    } else {
        timerContainer.classList.remove('critical');
    }
}

function cleanupQuizTimer() {
    if (state.quizState.timerInterval) {
        clearInterval(state.quizState.timerInterval);
        state.quizState.timerInterval = null;
    }
}

function renderQuizQuestion() {
    const { currentIndex, questions, answers, type } = state.quizState;
    const q = questions[currentIndex];

    // Progress Bar
    const progressPercent = ((currentIndex + 1) / questions.length) * 100;
    document.getElementById('quiz-progress-bar').style.width = `${progressPercent}%`;

    // Nomer Soal
    document.getElementById('quiz-question-number').textContent = `Soal ${currentIndex + 1} dari ${questions.length}`;
    
    // Isi Soal
    document.getElementById('quiz-question-text').textContent = q.pertanyaan;

    // Reset tombol Opsi
    const optButtons = document.querySelectorAll('.option-btn');
    const letters = ['A', 'B', 'C', 'D'];

    // Pembahasan Panel
    const explanationPanel = document.getElementById('quiz-explanation-panel');
    explanationPanel.classList.add('hidden');

    optButtons.forEach((btn, index) => {
        const letter = letters[index];
        const optTextSpan = document.getElementById(`opt-text-${letter.toLowerCase()}`);
        optTextSpan.textContent = q[letter];

        // Reset visual status kelas
        btn.className = 'option-btn glass';
        btn.removeAttribute('disabled');
        btn.querySelector('.correct').classList.add('hidden');
        btn.querySelector('.incorrect').classList.add('hidden');

        // Restore jawaban tersimpan sebelumnya jika ada
        const savedAnswer = answers[currentIndex];
        
        if (type === 'latihan') {
            // Mode Latihan: Jika sudah dijawab, tampilkan feedback instan & pembahasan
            if (savedAnswer !== null) {
                btn.setAttribute('disabled', 'true');
                
                if (letter === q.kunci) {
                    btn.classList.add('correct-eval');
                    btn.querySelector('.correct').classList.remove('hidden');
                } else if (letter === savedAnswer) {
                    btn.classList.add('incorrect-eval');
                    btn.querySelector('.incorrect').classList.remove('hidden');
                }
                
                // Munculkan panel pembahasan
                document.getElementById('quiz-explanation-text').textContent = q.pembahasan || 'Kunci jawaban yang benar adalah ' + q.kunci;
                explanationPanel.classList.remove('hidden');
            }
        } else {
            // Mode Ulangan: Cukup highlight pilihan tanpa koreksi real-time
            if (letter === savedAnswer) {
                btn.classList.add('selected');
            }
        }

        // Event handler klik opsi
        // Hapus klon agar tidak double-binding
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);

        if (savedAnswer === null || type === 'ulangan') {
            newBtn.addEventListener('click', () => selectOption(letter));
        }
    });

    // Render footer kuis
    const prevBtn = document.getElementById('btn-quiz-prev');
    const nextBtn = document.getElementById('btn-quiz-next');

    prevBtn.style.visibility = currentIndex === 0 ? 'hidden' : 'visible';
    
    if (currentIndex === questions.length - 1) {
        nextBtn.innerHTML = type === 'ulangan' ? 'Kirim Jawaban <i data-lucide="send"></i>' : 'Selesai <i data-lucide="check"></i>';
    } else {
        nextBtn.innerHTML = 'Lanjut <i data-lucide="chevron-right"></i>';
    }

    lucide.createIcons();
}

function selectOption(letter) {
    const { currentIndex, type } = state.quizState;
    
    // Catat jawaban siswa
    state.quizState.answers[currentIndex] = letter;

    if (type === 'latihan') {
        // Mode Latihan langsung mengunci pilihan dan merender feedback
        renderQuizQuestion();
        showToast(letter === state.quizState.questions[currentIndex].kunci ? 'Jawaban BENAR!' : 'Jawaban SALAH!');
    } else {
        // Mode Ulangan cukup update seleksi visual
        const optButtons = document.querySelectorAll('.option-btn');
        const letters = ['A', 'B', 'C', 'D'];
        
        optButtons.forEach((btn, index) => {
            if (letters[index] === letter) {
                btn.classList.add('selected');
            } else {
                btn.classList.remove('selected');
            }
        });
    }
}

async function submitQuiz() {
    cleanupQuizTimer();
    
    const { pertemuan, type, questions, answers, startTime } = state.quizState;
    
    let correctCount = 0;
    questions.forEach((q, idx) => {
        if (answers[idx] === q.kunci) {
            correctCount++;
        }
    });

    const totalQuestions = questions.length;
    const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const durationSec = Math.round((Date.now() - startTime) / 1000);
    const durationMinStr = `${String(Math.floor(durationSec / 60)).padStart(2, '0')}:${String(durationSec % 60).padStart(2, '0')}`;

    // Simpan nilai kuis secara lokal ke riwayat siswa
    const entriSiswa = {
        namaSiswa: state.currentUser,
        pertemuanId: pertemuan.id,
        pertemuanJudul: pertemuan.judul,
        tipe: type,
        skor: score,
        tanggal: new Date().toLocaleString('id-ID')
    };

    await window.db.saveNilai(entriSiswa);
    await syncDataFromDB(); // update data rekap

    // Generate Token Verifikasi Laporan Nilai
    const tokenPayload = {
        n: state.currentUser,
        i: pertemuan.id,
        j: pertemuan.judul,
        t: type,
        s: score,
        d: new Date().toLocaleDateString('id-ID')
    };
    const reportCode = `PORTAL-REKAP-${encodeReport(tokenPayload)}`;

    // Update Layar Skor Hasil
    document.getElementById('result-pertemuan-title').textContent = pertemuan.judul;
    document.getElementById('result-score-val').textContent = score;
    document.getElementById('result-correct-count').textContent = correctCount;
    document.getElementById('result-incorrect-count').textContent = totalQuestions - correctCount;
    document.getElementById('result-time-spent').textContent = durationMinStr;
    document.getElementById('result-report-code').textContent = reportCode;

    // Animasikan lingkaran skor SVG
    const fillCircle = document.getElementById('score-fill-circle');
    const radius = 40;
    const strokeDash = 2 * Math.PI * radius; // ~251.2
    const offset = strokeDash * (1 - score / 100);
    
    fillCircle.style.strokeDasharray = `${strokeDash}`;
    fillCircle.style.strokeDashoffset = `${strokeDash}`;
    
    // Trigger transisi setelah render
    setTimeout(() => {
        fillCircle.style.strokeDashoffset = `${offset}`;
        if (score >= 70) {
            fillCircle.style.stroke = 'var(--color-success)';
        } else if (score >= 50) {
            fillCircle.style.stroke = 'var(--color-warning)';
        } else {
            fillCircle.style.stroke = 'var(--color-error)';
        }
    }, 100);

    // Setup Share WhatsApp Event
    const btnWA = document.getElementById('btn-share-whatsapp');
    
    const textWa = `Halo Guru, saya *${state.currentUser}* ingin mengumpulkan laporan nilai kuis.

*Detail Nilai:*
📖 Kuis: ${pertemuan.judul}
📝 Jenis: ${type === 'latihan' ? 'Latihan Soal' : 'Ulangan Harian'}
🏆 Nilai: *${score} / 100*
⏱️ Waktu Pengerjaan: ${durationMinStr}
📅 Tanggal: ${new Date().toLocaleDateString('id-ID')}

*Kode Verifikasi Laporan:*
\`\`\`${reportCode}\`\`\``;

    btnWA.onclick = () => {
        const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(textWa)}`;
        window.open(waUrl, '_blank');
    };

    showScreen('screen-quiz-result');
}


// ================= UTILITIES =================

function escapeHTML(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
