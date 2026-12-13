
const firebaseConfig = {
    apiKey: "AIzaSyCgot-cmGOQ_P_gOjN_HmwVRT3vIDtqB7I",
    authDomain: "hpp-bolu.firebaseapp.com",
    projectId: "hpp-bolu",
    storageBucket: "hpp-bolu.firebasestorage.app",
    messagingSenderId: "66021256539",
    appId: "1:66021256539:web:2d841d39970662495d3e7e"
};

let isFirebaseReady = false;
let isSafeToSave = false; 
let isPersistenceEnabled = false;
let db;

try {
    if (!firebase.apps.length) { firebase.initializeApp(firebaseConfig); }
    db = firebase.firestore();
    db.enablePersistence({ synchronizeTabs: true })
        .then(() => {
            isPersistenceEnabled = true;
            console.log("Persistence aktif: Data tersimpan di storage lokal.");
        })
        .catch((err) => {
            if (err.code == 'failed-precondition') {
                console.warn("Peringatan: Banyak tab terbuka. Sinkronisasi offline terbatas.");
            } else if (err.code == 'unimplemented') {
                console.warn("Browser tidak mendukung penyimpanan offline.");
            }
        });
    
    isFirebaseReady = true;
} catch (e) {
    console.warn("Gagal inisialisasi Firebase.");
}