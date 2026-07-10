// db.js - IndexedDB Helper untuk Aplikasi Portal Sekolah
const DB_NAME = 'PortalSekolahDB';
const DB_VERSION = 1;

let dbInstance = null;

function initDB() {
    return new Promise((resolve, reject) => {
        if (dbInstance) {
            return resolve(dbInstance);
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            
            // Store untuk pertemuan (materi PDF + kuis)
            if (!db.objectStoreNames.contains('pertemuan')) {
                db.createObjectStore('pertemuan', { keyPath: 'id' });
            }
            
            // Store untuk nilai kuis siswa (untuk dashboard guru & riwayat siswa)
            if (!db.objectStoreNames.contains('nilai')) {
                db.createObjectStore('nilai', { keyPath: 'id', autoIncrement: true });
            }
        };

        request.onsuccess = (event) => {
            dbInstance = event.target.result;
            resolve(dbInstance);
        };

        request.onerror = (event) => {
            console.error('Database error:', event.target.error);
            reject(event.target.error);
        };
    });
}

// Operasi untuk Pertemuan
const db = {
    // Menyimpan atau memperbarui pertemuan
    savePertemuan(pertemuan) {
        return initDB().then((database) => {
            return new Promise((resolve, reject) => {
                const transaction = database.transaction(['pertemuan'], 'readwrite');
                const store = transaction.objectStore('pertemuan');
                const request = store.put(pertemuan);

                request.onsuccess = () => resolve(true);
                request.onerror = (e) => reject(e.target.error);
            });
        });
    },

    // Mendapatkan semua pertemuan
    getAllPertemuan() {
        return initDB().then((database) => {
            return new Promise((resolve, reject) => {
                const transaction = database.transaction(['pertemuan'], 'readonly');
                const store = transaction.objectStore('pertemuan');
                const request = store.getAll();

                request.onsuccess = () => resolve(request.result || []);
                request.onerror = (e) => reject(e.target.error);
            });
        });
    },

    // Mendapatkan satu pertemuan berdasarkan ID
    getPertemuan(id) {
        return initDB().then((database) => {
            return new Promise((resolve, reject) => {
                const transaction = database.transaction(['pertemuan'], 'readonly');
                const store = transaction.objectStore('pertemuan');
                const request = store.get(id);

                request.onsuccess = () => resolve(request.result);
                request.onerror = (e) => reject(e.target.error);
            });
        });
    },

    // Menghapus pertemuan
    deletePertemuan(id) {
        return initDB().then((database) => {
            return new Promise((resolve, reject) => {
                const transaction = database.transaction(['pertemuan'], 'readwrite');
                const store = transaction.objectStore('pertemuan');
                const request = store.delete(id);

                request.onsuccess = () => resolve(true);
                request.onerror = (e) => reject(e.target.error);
            });
        });
    },

    // Menyimpan nilai siswa
    saveNilai(nilaiData) {
        return initDB().then((database) => {
            return new Promise((resolve, reject) => {
                const transaction = database.transaction(['nilai'], 'readwrite');
                const store = transaction.objectStore('nilai');
                const request = store.add(nilaiData);

                request.onsuccess = () => resolve(request.result);
                request.onerror = (e) => reject(e.target.error);
            });
        });
    },

    // Mendapatkan semua nilai
    getAllNilai() {
        return initDB().then((database) => {
            return new Promise((resolve, reject) => {
                const transaction = database.transaction(['nilai'], 'readonly');
                const store = transaction.objectStore('nilai');
                const request = store.getAll();

                request.onsuccess = () => resolve(request.result || []);
                request.onerror = (e) => reject(e.target.error);
            });
        });
    },

    // Menghapus rekapan nilai berdasarkan ID
    deleteNilai(id) {
        return initDB().then((database) => {
            return new Promise((resolve, reject) => {
                const transaction = database.transaction(['nilai'], 'readwrite');
                const store = transaction.objectStore('nilai');
                const request = store.delete(id);

                request.onsuccess = () => resolve(true);
                request.onerror = (e) => reject(e.target.error);
            });
        });
    }
};

// Export ke window object agar bisa diakses langsung di app.js
window.db = db;
