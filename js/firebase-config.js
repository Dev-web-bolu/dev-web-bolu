const firebaseConfig = {
  apiKey: "AIzaSyCe7i-vmQARRPcv9ODMv6uT9AreF6j1qf4",
  authDomain: "devweb1-2c700.firebaseapp.com",
  projectId: "devweb1-2c700",
  storageBucket: "devweb1-2c700.firebasestorage.app",
  messagingSenderId: "721896329238",
  appId: "1:721896329238:web:e1b9dc9e10d390b164a537"
};

let isFirebaseReady = false;
let isSafeToSave = false;
let isPersistenceEnabled = false;
let db = null;

try {
    if (typeof firebase !== 'undefined') {
        if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
        }
        db = firebase.firestore();
        db.enablePersistence({ synchronizeTabs: true })
            .then(() => {
                isPersistenceEnabled = true;
                console.log("Persistence aktif: Data tersimpan di storage lokal.");
            })
            .catch((err) => {
                if (err.code === 'failed-precondition') {
                    console.warn("Peringatan: Banyak tab terbuka. Sinkronisasi offline terbatas.");
                } else if (err.code === 'unimplemented') {
                    console.warn("Browser tidak mendukung penyimpanan offline.");
                }
            });

        isFirebaseReady = true;
    } else {
        console.warn("SDK Firebase belum termuat (Mode Offline).");
    }
} catch (e) {
    console.warn("Gagal inisialisasi Firebase:", e);
}