import { initializeApp } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut, browserLocalPersistence, setPersistence } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js";
import { getDatabase, ref, set, get, onValue } from "https://www.gstatic.com/firebasejs/12.13.0/firebase-database.js";

// --- Global Config (Groq API) ---
const GLOBAL_API_KEY = "YOUR_GROQ_API_KEY_HERE";

// --- Vision API (OpenRouter Gemini Flash) ---
const VISION_API_KEY = "YOUR_OPENROUTER_API_KEY_HERE";
const VISION_MODEL = "google/gemini-2.0-flash-001";

// --- YouTube API Config (Dapatkan dari Google Cloud Console) ---
const YOUTUBE_API_KEY = "YOUR_YOUTUBE_API_KEY_HERE";

// --- Firebase Configuration ---
const firebaseConfig = {
    apiKey: "AIzaSyAasA1v1k_ntOyjmrttfDrd8lqkYTRheAc",
    authDomain: "dapurku-19396.firebaseapp.com",
    databaseURL: "https://dapurku-19396-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "dapurku-19396",
    storageBucket: "dapurku-19396.firebasestorage.app",
    messagingSenderId: "605292186685",
    appId: "1:605292186685:web:d171467c9409f926e3ae54",
    measurementId: "G-989X4SSCBQ"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(err => console.error('Persistence error:', err));
const provider = new GoogleAuthProvider();
const db = getDatabase(app);

let currentUser = null;

// --- Data ---
const ingredientData = {
    // Protein
    "ayam": { porsiStandar: "1 potong/ekor", emoji: "🍗", kategori: "protein" },
    "telur": { porsiStandar: "1 butir", emoji: "🥚", kategori: "protein" },
    "tahu": { porsiStandar: "1 potong", emoji: "🧈", kategori: "protein" },
    "tempe": { porsiStandar: "1 papan", emoji: "🫘", kategori: "protein" },
    "daging sapi": { porsiStandar: "100g", emoji: "🥩", kategori: "protein" },
    "ikan": { porsiStandar: "1 ekor", emoji: "🐟", kategori: "protein" },
    "sosis": { porsiStandar: "1 buah", emoji: "🌭", kategori: "protein" },
    "bakso": { porsiStandar: "1 buah", emoji: "🧆", kategori: "protein" },

    // Sayur
    "bayam": { porsiStandar: "1 ikat", emoji: "🥬", kategori: "sayur" },
    "kangkung": { porsiStandar: "1 ikat", emoji: "🥬", kategori: "sayur" },
    "tomat": { porsiStandar: "1 buah", emoji: "🍅", kategori: "sayur" },
    "wortel": { porsiStandar: "1 buah", emoji: "🥕", kategori: "sayur" },
    "brokoli": { porsiStandar: "1 bonggol", emoji: "🥦", kategori: "sayur" },
    "kol / kubis": { porsiStandar: "1/4 bonggol", emoji: "🥬", kategori: "sayur" },
    "kentang": { porsiStandar: "1 buah", emoji: "🥔", kategori: "sayur" },

    // Karbo
    "nasi / beras": { porsiStandar: "Secukupnya", emoji: "🍚", kategori: "karbo" },
    "mie instan": { porsiStandar: "1 bungkus", emoji: "🍜", kategori: "karbo" },
    "pasta / makaroni": { porsiStandar: "Secukupnya", emoji: "🍝", kategori: "karbo" },

    // Bumbu
    "bawang merah": { porsiStandar: "Secukupnya", emoji: "🧅", kategori: "bumbu" },
    "bawang putih": { porsiStandar: "Secukupnya", emoji: "🧄", kategori: "bumbu" },
    "bawang bombay": { porsiStandar: "1 buah", emoji: "🧅", kategori: "bumbu" },
    "cabai": { porsiStandar: "Secukupnya", emoji: "🌶️", kategori: "bumbu" },
    "garam": { porsiStandar: "Secukupnya", emoji: "🧂", kategori: "bumbu" },
    "gula": { porsiStandar: "Secukupnya", emoji: "🍬", kategori: "bumbu" },
    "lada / merica": { porsiStandar: "Secukupnya", emoji: "🧂", kategori: "bumbu" },
    "royco / masako": { porsiStandar: "Secukupnya", emoji: "🍲", kategori: "bumbu" },
    "ajinomoto / micin": { porsiStandar: "Secukupnya", emoji: "🧂", kategori: "bumbu" },
    "kecap manis": { porsiStandar: "Secukupnya", emoji: "🍾", kategori: "bumbu" },
    "saus tiram": { porsiStandar: "Secukupnya", emoji: "🦪", kategori: "bumbu" },
    "saus sambal / tomat": { porsiStandar: "Secukupnya", emoji: "🌶️", kategori: "bumbu" },
    "terasi": { porsiStandar: "Secukupnya", emoji: "🦐", kategori: "bumbu" },
    "kemiri": { porsiStandar: "Secukupnya", emoji: "🥜", kategori: "bumbu" }
};

// --- State Management ---
let state = {
    pantry: {},
    history: [],
    settings: { },
    userLoggedIn: false,
    currentTab: 'dashboard',
    currentRecipe: null
};

let currentPantryFilter = 'semua';

// Firebase Auth Listener
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        state.userLoggedIn = true;
        closeModal('login-modal');

        // Listen to Realtime Database
        const userRef = ref(db, 'users/' + user.uid);
        onValue(userRef, (snapshot) => {
            const data = snapshot.val();
            console.log('Loaded user data:', data);
            if (data) {
                state.pantry = data.pantry || {};
                state.history = data.history || [];
                state.settings = data.settings || { };
            } else {
                console.log('No data found for user, initializing empty');
                state.pantry = {};
                state.history = [];
            }

            // Re-render UI
            if (state.currentTab === 'dashboard') renderDashboard();
            if (state.currentTab === 'pantry') renderPantry();
            if (state.currentTab === 'riwayat') renderRiwayat();
        });
    } else {
        currentUser = null;
        state.userLoggedIn = false;

        state.pantry = {};
        state.history = [];

        document.getElementById('login-modal').classList.add('active');
        document.body.style.overflow = 'hidden';
    }
});

function saveState() {
    if (currentUser) {
        set(ref(db, 'users/' + currentUser.uid), {
            pantry: state.pantry,
            history: state.history,
            settings: state.settings
        }).then(() => {
            console.log('State saved successfully');
            // showToast('Data tersimpan', 'success'); // Uncomment if want toast
        }).catch((error) => {
            console.error('Failed to save state:', error);
            showToast('Gagal menyimpan data: ' + error.message, 'error');
        });
    }
}

// --- Utilities ---
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let icon = 'check_circle';
    if (type === 'error') icon = 'error_outline';
    if (type === 'info') icon = 'info';

    toast.innerHTML = `<span class="material-icons-outlined">${icon}</span> <span>${message}</span>`;
    container.appendChild(toast);

    void toast.offsetWidth;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function openModal(id) {
    document.getElementById(id).classList.add('active');
    if (window.innerWidth < 768) {
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
    document.body.style.overflow = '';
}

let confirmCallback = null;
function openConfirmModal(title, text, onConfirm) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-text').textContent = text;
    confirmCallback = onConfirm;
    openModal('confirm-modal');
}

function executeConfirm() {
    if (confirmCallback) confirmCallback();
    closeModal('confirm-modal');
}

// --- Ensiklopedia Data (Expanded) ---
const encyclopediaData = [
    { id: 1, nama: "Rendang Daging", kategori: "nusantara", emoji: "🥘", deskripsi: "Masakan daging sapi asli Minangkabau yang dimasak dengan santan dan rempah hingga kering.", bahan: ["Daging Sapi", "Santan", "Cabai", "Bawang Merah", "Lengkuas", "Serai"], langkah: ["Tumis bumbu halus.", "Masukkan santan dan daging.", "Masak dengan api kecil hingga bumbu meresap dan mengering."] },
    { id: 2, nama: "Soto Betawi", kategori: "daerah", emoji: "🥣", deskripsi: "Soto khas Jakarta dengan kuah santan dan susu yang gurih berisi daging dan jeroan.", bahan: ["Daging Sapi", "Santan", "Susu Evaporasi", "Kentang", "Tomat"], langkah: ["Rebus daging.", "Tumis bumbu.", "Masukkan santan dan susu.", "Sajikan dengan emping."] },
    { id: 3, nama: "Ayam Betutu", kategori: "daerah", emoji: "🍗", deskripsi: "Masakan khas Bali berupa ayam utuh yang diisi bumbu lalu dipanggang atau dikukus lama.", bahan: ["Ayam Utuh", "Base Genep (Bumbu Bali)", "Daun Singkong"], langkah: ["Lumuri ayam dengan bumbu.", "Bungkus daun pisang.", "Panggang atau kukus hingga empuk."] },
    { id: 4, nama: "Pempek Palembang", kategori: "tradisional", emoji: "🐟", deskripsi: "Makanan khas Palembang berbahan dasar ikan tenggiri dan sagu, disajikan dengan kuah cuko.", bahan: ["Ikan Tenggiri", "Sagu", "Bawang Putih", "Gula Merah", "Asam Jawa"], langkah: ["Campur ikan dan sagu.", "Bentuk adonan.", "Rebus lalu goreng.", "Sajikan dengan cuko."] },
    { id: 5, nama: "Rawon", kategori: "daerah", emoji: "🍲", deskripsi: "Sup daging hitam khas Jawa Timur yang menggunakan kluwek sebagai bumbu utama.", bahan: ["Daging Sapi", "Kluwek", "Bawang Merah", "Daun Jeruk"], langkah: ["Rebus daging.", "Tumis bumbu kluwek.", "Masukkan ke kaldu.", "Sajikan dengan tauge pendek."] },
    { id: 6, nama: "Coto Makassar", kategori: "daerah", emoji: "🥣", deskripsi: "Sup daging dan jeroan sapi khas Makassar dengan kuah kacang yang kental.", bahan: ["Daging Sapi", "Kacang Tanah Sangrai", "Air Cucian Beras", "Rempah"], langkah: ["Rebus daging dengan air cucian beras.", "Haluskan kacang.", "Campur bumbu dan sajikan dengan buras."] },
    { id: 7, nama: "Mie Aceh", kategori: "daerah", emoji: "🍝", deskripsi: "Mie kuning tebal dengan bumbu rempah pedas khas Aceh, biasanya dengan daging atau seafood.", bahan: ["Mie Kuning", "Daging/Udang", "Bubuk Kari", "Seledri"], langkah: ["Tumis bumbu rempah.", "Masukkan daging.", "Masukkan mie dan sedikit kaldu.", "Masak hingga bumbu meresap."] },
    { id: 8, nama: "Gudeg Jogja", kategori: "tradisional", emoji: "🍲", deskripsi: "Nangka muda yang dimasak dengan santan dan gula jawa hingga berwarna cokelat gelap.", bahan: ["Nangka Muda", "Santan", "Gula Jawa", "Telur Rebus"], langkah: ["Rebus nangka dengan bumbu.", "Tambahkan santan dan gula.", "Masak lama hingga asat dan meresap."] },
    { id: 9, nama: "Papeda & Ikan Kuah Kuning", kategori: "daerah", emoji: "🥣", deskripsi: "Makanan pokok khas Papua dan Maluku berupa bubur sagu, dimakan dengan sup ikan rempah.", bahan: ["Sagu", "Ikan Tongkol/Mubara", "Kunyit", "Kemangi"], langkah: ["Masak sagu dengan air mendidih.", "Buat sup ikan kuning.", "Sajikan papeda selagi hangat."] },
    { id: 10, nama: "Sate Madura", kategori: "nusantara", emoji: "🍢", deskripsi: "Sate ayam dengan bumbu kacang yang halus dan manis khas Pulau Madura.", bahan: ["Daging Ayam", "Kacang Tanah", "Kecap Manis", "Bawang Merah"], langkah: ["Tusuk ayam.", "Bakar sate.", "Siram dengan bumbu kacang dan kecap."] },
    { id: 11, nama: "Nasi Goreng Kampung", kategori: "nusantara", emoji: "🍛", deskripsi: "Nasi goreng sederhana dengan bumbu terasi dan cabai yang menggugah selera.", bahan: ["Nasi", "Terasi", "Cabai Rawit", "Telur"], langkah: ["Tumis bumbu terasi.", "Masukkan nasi.", "Aduk rata dan tambahkan kerupuk."] },
    { id: 12, nama: "Gado-Gado", kategori: "nusantara", emoji: "🥗", deskripsi: "Salad khas Indonesia berisi sayuran rebus, tahu, tempe, dan telur dengan saus kacang.", bahan: ["Kacang Tanah", "Sayuran Rebus", "Tahu", "Tempe", "Lontong"], langkah: ["Ulek bumbu kacang.", "Susun sayuran.", "Siram dengan bumbu kacang."] },
    { id: 13, nama: "Bakso Sapi", kategori: "kekinian", emoji: "🥣", deskripsi: "Bola daging kenyal yang disajikan dengan kuah kaldu bening, mie, dan tauge.", bahan: ["Daging Sapi", "Tepung Tapioka", "Es Batu", "Bawang Putih"], langkah: ["Giling daging.", "Bentuk bola dan rebus.", "Buat kuah kaldu dari tulang sapi."] },
    { id: 14, nama: "Martabak Manis", kategori: "kekinian", emoji: "🥞", deskripsi: "Kue terang bulan dengan berbagai topping seperti cokelat, keju, dan kacang.", bahan: ["Tepung Terigu", "Telur", "Ragi", "Susu", "Topping"], langkah: ["Buat adonan.", "Panggang di loyang.", "Taburi topping dan lipat."] },
    { id: 15, nama: "Ayam Geprek", kategori: "kekinian", emoji: "🍗", deskripsi: "Ayam goreng tepung renyah yang dilumatkan dengan sambal bawang ekstra pedas.", bahan: ["Ayam Goreng Tepung", "Cabai Rawit", "Bawang Putih", "Minyak Panas"], langkah: ["Ulek sambal.", "Geprek ayam di atas sambal.", "Sajikan dengan nasi hangat."] }
];

let currentEnsiFilter = 'semua';

function switchTab(tabId) {
    // Close FAB if open
    closeFabMenu();

    document.querySelectorAll('[data-tab]').forEach(el => {
        // Handle mobile nav, desktop sidebar, and FAB items
        if (el.classList.contains('nav-item') || el.classList.contains('nav-drawer-item') || el.classList.contains('fab-menu-item')) {
            el.classList.remove('active');
        }
    });
    document.querySelectorAll(`[data-tab="${tabId}"]`).forEach(el => el.classList.add('active'));
    
    document.querySelectorAll('.page').forEach(el => el.classList.remove('active'));
    document.getElementById(`page-${tabId}`).classList.add('active');
    
    state.currentTab = tabId;
    window.scrollTo(0, 0);

    if (tabId === 'dashboard') renderDashboard();
    if (tabId === 'pantry') {
        renderPantry();
        initPantryGrid();
    }
    if (tabId === 'riwayat') renderRiwayat();
    if (tabId === 'ensiklopedia') renderEnsiklopedia();
    if (tabId === 'cuaca') initWeatherFeature();
    if (tabId === 'video') initVideoFeature();
}

// --- FAB Menu Logic ---
window.toggleFabMenu = function() {
    const overlay = document.getElementById('fab-menu-overlay');
    const icon = document.getElementById('fab-icon');
    const isActive = overlay.classList.toggle('active');
    if (isActive) {
        icon.textContent = 'close';
        icon.classList.add('active');
    } else {
        icon.textContent = 'grid_view';
        icon.classList.remove('active');
    }
};

window.closeFabMenu = function() {
    const overlay = document.getElementById('fab-menu-overlay');
    const icon = document.getElementById('fab-icon');
    if (overlay) overlay.classList.remove('active');
    if (icon) {
        icon.textContent = 'grid_view';
        icon.classList.remove('active');
    }
};

function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 11) return 'Halo, Selamat pagi! 🌅';
    if (hour < 15) return 'Halo, Selamat siang! ☀️';
    if (hour < 18) return 'Halo, Selamat sore! ☕';
    return 'Halo, Selamat malam! 🌙';
}

// --- Voice Recognition (Groq Whisper API via MediaRecorder) ---
let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;
let currentTranscript = "";

async function toggleVoice() {
    if (isRecording) {
        stopRecording();
    } else {
        startRecording();
    }
}

async function startRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioChunks = [];
        mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });

        mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) audioChunks.push(e.data);
        };

        mediaRecorder.onstop = async () => {
            stream.getTracks().forEach(t => t.stop());
            setMicUI('loading');
            await transcribeAudio();
        };

        mediaRecorder.start();
        isRecording = true;
        setMicUI('recording');
    } catch (err) {
        showToast('Tidak bisa mengakses mikrofon: ' + err.message, 'error');
    }
}

function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
        isRecording = false;
    }
}

function setMicUI(state) {
    const ripple = document.getElementById('mic-ripple');
    const micIcon = document.getElementById('mic-icon');
    const voiceStatus = document.getElementById('voice-status');
    const micBtn = document.getElementById('btn-mic');

    if (state === 'recording') {
        ripple?.classList.remove('hidden');
        if (micIcon) micIcon.textContent = 'stop';
        if (voiceStatus) voiceStatus.textContent = 'Merekam... Ketuk lagi untuk berhenti';
        micBtn?.classList.add('!bg-error');
    } else if (state === 'loading') {
        ripple?.classList.add('hidden');
        if (micIcon) micIcon.textContent = 'hourglass_top';
        if (voiceStatus) voiceStatus.textContent = 'AI memproses suara...';
        micBtn?.classList.remove('!bg-error');
        micBtn?.setAttribute('disabled', true);
    } else {
        ripple?.classList.add('hidden');
        if (micIcon) micIcon.textContent = 'mic';
        if (voiceStatus) voiceStatus.textContent = 'Ketuk & Bicara';
        micBtn?.classList.remove('!bg-error');
        micBtn?.removeAttribute('disabled');
    }
}

async function transcribeAudio() {
    try {
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        
        // Cek jika rekaman terlalu pendek/kosong (kurang dari 1 KB)
        if (audioBlob.size < 1000) {
            showToast("Suara tidak terdengar atau rekaman terlalu pendek.", "error");
            setMicUI('idle');
            return;
        }

        const formData = new FormData();
        formData.append('file', audioBlob, 'recording.webm');
        formData.append('model', 'whisper-large-v3-turbo');
        formData.append('language', 'id');
        formData.append('response_format', 'json');

        const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${GLOBAL_API_KEY}` },
            body: formData
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error?.message || 'Gagal memproses suara');
        }

        const data = await res.json();
        currentTranscript = data.text?.trim() || '';

        if (currentTranscript) {
            document.getElementById('voice-transcript').textContent = `"${currentTranscript}"`;
            document.getElementById('transcript-container').classList.remove('hidden');
            showToast('Suara berhasil ditranskrip!', 'success');
        } else {
            showToast('Suara tidak terdeteksi, coba lagi.', 'error');
        }
    } catch (err) {
        showToast('Error transkripsi: ' + err.message, 'error');
    } finally {
        setMicUI('idle');
    }
}

function clearTranscript() {
    currentTranscript = "";
    document.getElementById('transcript-container').classList.add('hidden');
}

function generateFromVoice() {
    if (!currentTranscript) return;
    switchTab('rekomendasi');
    generateRecommendations(currentTranscript);
}


function generateFromFallback() {
    const inputField = document.getElementById('voice-fallback-input');
    const text = inputField.value.trim();
    if (!text) {
        showToast("Ketikkan bahan-bahan Anda terlebih dahulu.", "error");
        return;
    }
    inputField.value = ''; // Kosongkan input
    switchTab('rekomendasi');
    generateRecommendations(text);
}

// --- Initialization ---
window.onload = async () => {
    renderDashboard();
    initPantryGrid();
    
    // Deteksi Brave Browser
    if (navigator.brave && await navigator.brave.isBrave()) {
        console.warn("Brave Browser terdeteksi. Jika suara tidak berbunyi, harap turunkan Brave Shields (ikon singa).");
    }
};

async function loginWithGoogle() {
    const btn = document.getElementById('btn-login-google');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="material-icons-outlined animate-spin mr-2">refresh</span> Memproses Login...';

    try {
        await signInWithPopup(auth, provider);
        showToast('Berhasil masuk dengan Google', 'success');
    } catch (error) {
        showToast('Gagal login: ' + error.message, 'error');
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

async function logout() {
    try {
        await signOut(auth);
        showToast('Berhasil keluar', 'info');
        closeModal('settings-modal');
    } catch (error) {
        showToast('Gagal keluar', 'error');
    }
}

// --- Settings Modal ---
function openSettingsModal() {
    openModal('settings-modal');
}



// --- Dashboard View ---
function renderDashboard() {
    const dashGreeting = document.getElementById('dash-greeting');
    if (dashGreeting) dashGreeting.textContent = getGreeting();

    // Pantry Preview Chips
    const pantryKeys = Object.keys(state.pantry);
    const dashPantry = document.getElementById('dash-pantry-preview');
    if (dashPantry) {
        dashPantry.innerHTML = '';
        if (pantryKeys.length === 0) {
            dashPantry.innerHTML = '<p class="text-sm text-on-surface-variant italic">Kulkas/Dapur masih kosong.</p>';
        } else {
            pantryKeys.forEach(key => {
                const icon = ingredientData[key]?.emoji || '🥬';
                dashPantry.innerHTML += `
                    <span class="inline-flex items-center gap-1 bg-surface-container-high py-1 px-3 rounded-full text-xs font-bold text-on-surface border border-outline-variant">
                        ${icon} ${key.charAt(0).toUpperCase() + key.slice(1)}
                    </span>
                `;
            });
        }
    }
}

// --- Pantry View ---
function initPantryGrid() {
    const filterContainer = document.getElementById('pantry-filter-chips');
    if (filterContainer) {
        const categories = ['semua', ...new Set(Object.values(ingredientData).map(d => d.kategori))];
        filterContainer.innerHTML = categories.map(cat => `
            <button onclick="setPantryFilter('${cat}')" class="m3-chip ${currentPantryFilter === cat ? 'active' : ''}">
                ${cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
        `).join('');
    }

    const grid = document.getElementById('pantry-grid');
    grid.innerHTML = '';

    let delay = 1;
    for (const [key, data] of Object.entries(ingredientData)) {
        if (currentPantryFilter !== 'semua' && data.kategori !== currentPantryFilter) continue;

        const isSelected = !!state.pantry[key];
        grid.innerHTML += `
            <div class="flex flex-col items-center gap-2 animate-fade-in-up stagger-${delay}">
                <button onclick="addPantryItem('${key}')" class="pantry-item-circle ${isSelected ? 'active' : ''}">
                    <span class="material-icons-outlined check-badge">check_circle</span>
                    <span class="text-5xl">${data.emoji}</span>
                </button>
                <span class="text-xs font-bold text-on-surface capitalize truncate w-24 text-center">${key}</span>
            </div>
        `;
        delay = delay < 7 ? delay + 1 : 1;
    }
}

function setPantryFilter(cat) {
    currentPantryFilter = cat;
    initPantryGrid();
}

function addPantryItem(key) {
    if (!state.pantry[key]) {
        state.pantry[key] = { porsi: 1 };
    } else {
        state.pantry[key].porsi += 1;
    }
    saveState();
    if (state.currentTab === 'pantry') {
        renderPantry();
        initPantryGrid();
    }
    showToast(`Berhasil menambahkan ${key} ke dapur`, 'success');
}

function updatePantryItem(key, delta) {
    if (state.pantry[key]) {
        state.pantry[key].porsi += delta;
        if (state.pantry[key].porsi <= 0) {
            delete state.pantry[key];
            showToast(`${key} dihapus karena habis`, 'error');
        }
        saveState();
        if (state.currentTab === 'pantry') {
            renderPantry();
            initPantryGrid();
        }
    }
}

function removePantryItem(key) {
    delete state.pantry[key];
    saveState();
    if (state.currentTab === 'pantry') renderPantry();
    showToast(`${key} dihapus dari dapur`, 'info');
}

function clearPantry() {
    openConfirmModal(
        'Kosongkan Dapur?',
        'Yakin ingin menghapus semua bahan makanan yang dicatat?',
        () => {
            state.pantry = {};
            saveState();
            if (state.currentTab === 'pantry') renderPantry();
            showToast('Dapur berhasil dikosongkan', 'success');
        }
    );
}

function renderPantry() {
    const list = document.getElementById('pantry-stock-list');
    const keys = Object.keys(state.pantry);
    document.getElementById('pantry-count').textContent = keys.length;
    list.innerHTML = '';

    if (keys.length === 0) {
        list.innerHTML = `
            <div class="text-center py-8">
                <span class="material-icons-outlined text-4xl text-outline-variant mb-2">kitchen</span>
                <p class="text-sm text-on-surface-variant">Belum ada bahan masakan di dapur.</p>
            </div>
        `;
        return;
    }

    keys.forEach(key => {
        const item = ingredientData[key] || { emoji: '🍲', porsiStandar: 'Secukupnya' };
        const count = state.pantry[key].porsi;
        list.innerHTML += `
            <div class="m3-card flex justify-between items-center">
                <div class="flex items-center gap-3">
                    <span class="text-2xl">${item.emoji}</span>
                    <div>
                        <p class="text-sm font-bold text-on-surface capitalize">${key}</p>
                        <p class="text-xs text-on-surface-variant">Qty: ${count}</p>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <button onclick="updatePantryItem('${key}', -1)" class="m3-btn-icon !w-8 !h-8"><span class="material-icons-outlined !text-sm">remove</span></button>
                    <span class="text-sm font-bold w-6 text-center text-on-surface">${count}</span>
                    <button onclick="updatePantryItem('${key}', 1)" class="m3-btn-icon !w-8 !h-8"><span class="material-icons-outlined !text-sm">add</span></button>
                    <button onclick="removePantryItem('${key}')" class="m3-btn-icon !w-8 !h-8 !text-error hover:!bg-error-container !border-none ml-1"><span class="material-icons-outlined !text-sm">delete</span></button>
                </div>
            </div>
        `;
    });
}

function goToRekomendasi() {
    switchTab('rekomendasi');
}

// --- Rekomendasi (Groq AI) ---
async function generateRecommendations(voicePrompt = "") {
    const pantryKeys = Object.keys(state.pantry);

    if (pantryKeys.length === 0 && !voicePrompt) {
        showToast('Dapur kosong dan tidak ada input suara.', 'error');
        switchTab('pantry');
        return;
    }

    const btn = document.getElementById('btn-generate');
    const loading = document.getElementById('rekomendasi-loading');
    const results = document.getElementById('rekomendasi-results');

    btn.disabled = true;
    btn.innerHTML = '<span class="material-icons-outlined animate-spin">refresh</span> Koki AI Memasak...';
    loading.classList.remove('hidden');
    results.innerHTML = '';

    try {
        const prompt = `
        User ingin resep masakan rumahan Indonesia sehari-hari.
        Bahan di dapur user: ${pantryKeys.length > 0 ? pantryKeys.join(', ') : 'Tidak ada'}.
        Ucapan/Permintaan tambahan dari user: "${voicePrompt}".
        
        Tugas Anda:
        Buatkan 3 resep masakan kreatif yang BISA DIBUAT terutama dengan bahan sisa di atas dan permintaan user. Boleh berasumsi bumbu dasar rumahan tersedia.
        
        PENTING UNTUK INSTRUKSI MEMASAK (langkah):
        Instruksi memasak HARUS SANGAT DETAIL, terstruktur, komprehensif, dan mudah diikuti layaknya buku resep profesional.
        Pastikan menyertakan:
        - Tahap persiapan (contoh: cara memotong bahan, proses marinasi daging).
        - Tahap memasak (contoh: besaran api, durasi waktu menumis/merebus, urutan memasukkan bumbu).
        - Tahap akhir (koreksi rasa dan saran penyajian).
        
        WAJIB return HANYA dalam format JSON Object persis seperti ini. TANPA markdown block (tanpa \`\`\`json):
        {
          "recipes": [
            {
              "nama": "Nama Menu",
              "deskripsi": "Deskripsi singkat yang menggugah selera",
              "bahan_utama": ["ayam", "kecap", "bawang merah"],
              "langkah": [
                "1. Persiapan: Cuci bersih ayam dan potong dadu ukuran sedang. Cincang halus bawang merah dan bawang putih.",
                "2. Marinasi: Lumuri ayam dengan 1 sdm perasan jeruk nipis dan garam, diamkan selama 15 menit.",
                "3. Menumis: Panaskan 2 sdm minyak dengan api sedang. Tumis bawang merah dan bawang putih hingga harum dan layu.",
                "4. Memasak: Masukkan ayam, aduk hingga berubah warna. Tuangkan kecap manis, air sedikit, lalu masak dengan api kecil selama 10 menit hingga bumbu meresap.",
                "5. Penyelesaian: Tambahkan lada dan garam. Lakukan koreksi rasa. Angkat dan sajikan selagi hangat."
              ]
            }
          ]
        }
        `;

        const url = `https://api.groq.com/openai/v1/chat/completions`;

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GLOBAL_API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [{ role: "user", content: prompt }],
                response_format: { type: "json_object" },
                temperature: 0.7
            })
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error?.message || 'Gagal memanggil API Groq');
        }

        const data = await response.json();
        const textResponse = data.choices[0].message.content;

        let recipes = [];
        try {
            const parsed = JSON.parse(textResponse);
            recipes = parsed.recipes || [];
        } catch (e) {
            throw new Error('Format JSON dari AI tidak valid.');
        }

        loading.classList.add('hidden');
        if (recipes.length === 0) {
            showToast('Bahan tidak ditemukan rekomendasinya', 'info');
            results.innerHTML = '<p class="text-center text-on-surface-variant">Tidak ada ide resep ditemukan.</p>';
        } else {
            showToast('Ide resep berhasil dibuat!', 'success');
            renderRecipes(recipes);
        }

    } catch (error) {
        loading.classList.add('hidden');
        showToast('Terjadi kesalahan AI', 'error');
        results.innerHTML = `
            <div class="bg-error-container border border-error rounded-xl p-4 text-center">
                <span class="material-icons-outlined text-error text-3xl mb-2">error_outline</span>
                <p class="text-sm text-on-error-container font-medium">Terjadi kesalahan</p>
                <p class="text-xs text-on-error-container mt-1">${error.message}</p>
            </div>
        `;
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<span class="material-icons-outlined">auto_fix_high</span> Racik Resep Ulang';
        clearTranscript(); // reset voice transcript input
    }
}

function renderRecipes(recipes) {
    const results = document.getElementById('rekomendasi-results');
    let delay = 1;
    recipes.forEach((r) => {
        const encodedRecipe = encodeURIComponent(JSON.stringify(r));
        const bahanBadges = r.bahan_utama.map(b => `<span class="bg-surface-container py-1 px-2 rounded-lg text-xs font-bold text-on-surface border border-outline-variant">${b}</span>`).join('');

        results.innerHTML += `
            <div class="m3-card flex flex-col gap-3 transition-transform hover:-translate-y-1 animate-fade-in-up stagger-${delay}">
                <div class="flex justify-between items-start">
                    <h3 class="font-bold text-lg text-on-surface">${r.nama}</h3>
                </div>
                <p class="text-xs text-on-surface-variant italic">"${r.deskripsi}"</p>
                <div class="flex flex-wrap gap-2 mt-1">
                    ${bahanBadges}
                </div>
                <button onclick="viewRecipe('${encodedRecipe}')" class="m3-btn-sec w-full mt-3 text-sm py-2">
                    Lihat Cara Masak
                </button>
            </div>
        `;
        delay = delay < 7 ? delay + 1 : 1;
    });
}

function viewRecipe(encodedData) {
    const recipe = JSON.parse(decodeURIComponent(encodedData));
    state.currentRecipe = recipe;

    document.getElementById('recipe-title').textContent = recipe.nama;

    const chipsContainer = document.getElementById('recipe-ingredients-chips');
    chipsContainer.innerHTML = recipe.bahan_utama.map(b => `<span class="bg-primary-container text-on-primary-container px-3 py-1 rounded-full text-xs font-bold">${b}</span>`).join('');

    const stepsContainer = document.getElementById('recipe-steps');
    stepsContainer.innerHTML = recipe.langkah.map(l => `<li>${l.replace(/^\d+\.\s*/, '')}</li>`).join('');

    openModal('recipe-modal');
}

function saveRecipe() {
    const recipe = state.currentRecipe;
    if (!recipe) return;

    recipe.id = Date.now();
    recipe.dateSaved = new Date().toLocaleDateString('id-ID');

    state.history.unshift(recipe);
    saveState();
    closeModal('recipe-modal');
    showToast('Resep berhasil disimpan ke buku resep! 📖', 'success');

    switchTab('riwayat');
}

// --- Riwayat (Buku Resep) ---
function renderRiwayat() {
    const list = document.getElementById('riwayat-list');
    list.innerHTML = '';

    if (state.history.length === 0) {
        list.innerHTML = `
            <div class="text-center py-10">
                <span class="material-icons-outlined text-4xl text-outline-variant mb-2">menu_book</span>
                <p class="text-sm text-on-surface-variant italic">Buku resep Anda masih kosong.</p>
            </div>
        `;
    } else {
        state.history.forEach(item => {
            const encodedRecipe = encodeURIComponent(JSON.stringify(item));
            list.innerHTML += `
                <div class="m3-card flex justify-between items-center transition-transform hover:-translate-y-1">
                    <div class="flex flex-col">
                        <span class="text-sm font-bold text-on-surface">${item.nama}</span>
                        <span class="text-xs text-on-surface-variant mt-1">Disimpan pada ${item.dateSaved}</span>
                    </div>
                    <button onclick="viewRecipe('${encodedRecipe}')" class="text-primary font-bold text-sm bg-primary-container py-1 px-3 rounded-full hover:bg-primary hover:text-on-primary transition-colors">Buka</button>
                </div>
            `;
        });
    }
}

function resetHistory() {
    openConfirmModal(
        'Hapus Semua Resep?',
        'Yakin ingin menghapus semua resep yang tersimpan di buku?',
        () => {
            state.history = [];
            saveState();
            showToast('Buku resep berhasil dikosongkan', 'success');
            renderRiwayat();
        }
    );
}

// =====================================================
// --- CAMERA / VISION FEATURE ---
// =====================================================
let cameraStream = null;
let capturedImageBase64 = null;
let detectedIngredients = [];

async function openCameraModal() {
    openModal('camera-modal');
    // Reset state
    resetCameraUI();
    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        document.getElementById('camera-video').srcObject = cameraStream;
        document.getElementById('camera-video').classList.remove('hidden');
    } catch (err) {
        showToast('Tidak bisa mengakses kamera: ' + err.message, 'error');
    }
}

function closeCameraModal() {
    stopCameraStream();
    closeModal('camera-modal');
    resetCameraUI();
}

function stopCameraStream() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
        cameraStream = null;
    }
}

function resetCameraUI() {
    capturedImageBase64 = null;
    detectedIngredients = [];
    document.getElementById('camera-video').classList.remove('hidden');
    document.getElementById('camera-result-preview').classList.add('hidden');
    document.getElementById('camera-actions-shoot').classList.remove('hidden');
    document.getElementById('camera-actions-analyze').classList.add('hidden');
    document.getElementById('camera-loading').classList.add('hidden');
    document.getElementById('camera-result').classList.add('hidden');
    document.getElementById('camera-detected-chips').innerHTML = '';
}

function takeSnapshot() {
    const video = document.getElementById('camera-video');
    const canvas = document.getElementById('camera-canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    capturedImageBase64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];

    // Show preview
    document.getElementById('camera-snapshot-img').src = 'data:image/jpeg;base64,' + capturedImageBase64;
    document.getElementById('camera-result-preview').classList.remove('hidden');
    document.getElementById('camera-video').classList.add('hidden');
    document.getElementById('camera-actions-shoot').classList.add('hidden');
    document.getElementById('camera-actions-analyze').classList.remove('hidden');

    // Stop camera stream
    stopCameraStream();
}

function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const base64Full = e.target.result;
        capturedImageBase64 = base64Full.split(',')[1];

        document.getElementById('camera-snapshot-img').src = base64Full;
        document.getElementById('camera-result-preview').classList.remove('hidden');
        document.getElementById('camera-video').classList.add('hidden');
        document.getElementById('camera-actions-shoot').classList.add('hidden');
        document.getElementById('camera-actions-analyze').classList.remove('hidden');
        stopCameraStream();
    };
    reader.readAsDataURL(file);
}

function retakePhoto() {
    document.getElementById('camera-result-preview').classList.add('hidden');
    document.getElementById('camera-loading').classList.add('hidden');
    document.getElementById('camera-result').classList.add('hidden');
    document.getElementById('camera-actions-analyze').classList.add('hidden');
    document.getElementById('camera-actions-shoot').classList.remove('hidden');
    capturedImageBase64 = null;
    // Restart camera
    openCameraModal();
}

async function analyzePhoto() {
    if (!capturedImageBase64) {
        showToast('Ambil foto terlebih dahulu', 'error');
        return;
    }

    document.getElementById('camera-actions-analyze').classList.add('hidden');
    document.getElementById('camera-loading').classList.remove('hidden');

    try {
        const prompt = `Kamu adalah asisten dapur cerdas. Lihat gambar ini dengan seksama dan identifikasi SEMUA bahan makanan, sayur-mayur, buah, daging, atau bumbu yang terlihat, termasuk yang masih dalam kemasan.

Tampilkan hasilnya HANYA dalam format JSON object persis seperti ini, TANPA teks tambahan, TANPA markdown:
{"bahan": ["nama bahan 1", "nama bahan 2", "nama bahan 3"]}

Aturan penamaan:
- Gunakan bahasa Indonesia.
- Nama bahan harus singkat dan umum (contoh: "ayam", "telur", "wortel", "kecap manis").
- Jika tidak ada bahan yang terlihat, kembalikan {"bahan": []}.
`;

        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${VISION_API_KEY}`
            },
            body: JSON.stringify({
                model: VISION_MODEL,
                messages: [{
                    role: 'user',
                    content: [
                        { type: 'text', text: prompt },
                        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${capturedImageBase64}` } }
                    ]
                }]
            })
        });

        if (!res.ok) {
            const errData = await res.json();
            throw new Error(errData.error?.message || 'Gagal menganalisis foto');
        }

        const data = await res.json();
        const rawText = data.choices[0].message.content;

        // Parse JSON dari response AI
        let parsed = { bahan: [] };
        try {
            const jsonMatch = rawText.match(/\{[\s\S]*\}/);
            if (jsonMatch) parsed = JSON.parse(jsonMatch[0]);
        } catch (e) { /* ignore */ }

        detectedIngredients = parsed.bahan || [];

        document.getElementById('camera-loading').classList.add('hidden');

        if (detectedIngredients.length === 0) {
            showToast('Tidak ada bahan yang terdeteksi. Coba foto yang lebih jelas.', 'error');
            document.getElementById('camera-actions-analyze').classList.remove('hidden');
            return;
        }

        // Show result chips
        const chipsContainer = document.getElementById('camera-detected-chips');
        chipsContainer.innerHTML = detectedIngredients.map(b => `
            <span class="inline-flex items-center gap-1 bg-primary-container text-on-primary-container py-1 px-3 rounded-full text-xs font-bold">
                ✓ ${b}
            </span>
        `).join('');
        document.getElementById('camera-result').classList.remove('hidden');
        showToast(`Terdeteksi ${detectedIngredients.length} bahan!`, 'success');

    } catch (error) {
        document.getElementById('camera-loading').classList.add('hidden');
        document.getElementById('camera-actions-analyze').classList.remove('hidden');
        showToast('Error analisis: ' + error.message, 'error');
    }
}

function cameraAddToPantryAndRecipe() {
    if (detectedIngredients.length === 0) return;

    detectedIngredients.forEach(item => {
        const key = item.toLowerCase().trim();
        if (!state.pantry[key]) {
            state.pantry[key] = { porsi: 1 };
        }
    });

    saveState();
    closeCameraModal();
    showToast(`${detectedIngredients.length} bahan ditambahkan ke kulkas!`, 'success');

    // Generate recipe langsung
    switchTab('rekomendasi');
    generateRecommendations(detectedIngredients.join(', '));
}

// --- Ensiklopedia Logic ---
function renderEnsiklopedia() {
    const filterContainer = document.getElementById('ensi-filter-chips');
    if (filterContainer && filterContainer.innerHTML === '') {
        const categories = ['semua', 'nusantara', 'daerah', 'tradisional', 'kekinian'];
        filterContainer.innerHTML = categories.map(cat => `
            <button onclick="setEnsiFilter('${cat}')" class="m3-chip ${currentEnsiFilter === cat ? 'active' : ''}">
                ${cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
        `).join('');
    }

    filterEnsiklopedia();
}

function setEnsiFilter(cat) {
    currentEnsiFilter = cat;
    document.querySelectorAll('#ensi-filter-chips .m3-chip').forEach(el => {
        el.classList.toggle('active', el.textContent.toLowerCase() === cat);
    });
    filterEnsiklopedia();
}

function filterEnsiklopedia() {
    const query = document.getElementById('ensi-search').value.toLowerCase();
    const grid = document.getElementById('ensi-grid');
    grid.innerHTML = '';

    const filtered = encyclopediaData.filter(item => {
        const matchesCat = currentEnsiFilter === 'semua' || item.kategori === currentEnsiFilter;
        const matchesQuery = item.nama.toLowerCase().includes(query) || item.deskripsi.toLowerCase().includes(query);
        return matchesCat && matchesQuery;
    });

    if (filtered.length === 0) {
        if (query.length > 2) {
            grid.innerHTML = `
                <div class="flex flex-col items-center justify-center py-10 px-4 text-center animate-fade-in">
                    <div class="w-16 h-16 rounded-full bg-primary-container flex items-center justify-center text-primary mb-4">
                        <span class="material-icons-outlined text-3xl">auto_fix_high</span>
                    </div>
                    <h3 class="text-on-surface font-bold">Resep "${query}" tidak ditemukan di buku.</h3>
                    <p class="text-sm text-on-surface-variant mb-6">Mau coba cari resep ini menggunakan AI Koki kami?</p>
                    <button onclick="searchRecipeWithAI('${query}')" class="m3-btn w-full max-w-xs">
                        <span class="material-icons-outlined">search</span>
                        Cari dengan AI Koki
                    </button>
                </div>
            `;
        } else {
            grid.innerHTML = '<p class="text-center text-on-surface-variant py-8 italic">Resep tidak ditemukan.</p>';
        }
        return;
    }

    filtered.forEach((item, index) => {
        grid.innerHTML += `
            <div class="ensi-card animate-fade-in-up stagger-${(index % 5) + 1}" onclick="viewEnsiRecipe(${item.id})">
                <div class="ensi-emoji">${item.emoji}</div>
                <div class="flex-grow">
                    <span class="ensi-badge badge-${item.kategori}">${item.kategori}</span>
                    <h3 class="font-bold text-on-surface">${item.nama}</h3>
                    <p class="text-xs text-on-surface-variant line-clamp-2">${item.deskripsi}</p>
                </div>
            </div>
        `;
    });
}

// Variabel untuk menyimpan resep AI terakhir agar aman dari error tanda petik di HTML
window.lastAIRecipe = null;

async function searchRecipeWithAI(query) {
    const grid = document.getElementById('ensi-grid');
    grid.innerHTML = `
        <div class="flex flex-col items-center justify-center py-12">
            <span class="material-icons-outlined text-primary text-4xl animate-spin mb-3">refresh</span>
            <p class="text-sm text-on-surface-variant">AI sedang membongkar catatan resep dunia...</p>
        </div>
    `;

    try {
        const prompt = `Berikan informasi resep lengkap untuk masakan: "${query}". 
        WAJIB return HANYA dalam format JSON Object persis seperti ini:
        {"nama": "Nama Menu", "deskripsi": "Deskripsi singkat", "kategori": "nusantara/daerah/tradisional/kekinian", "emoji": "🍱", "bahan": ["item 1", "item 2"], "langkah": ["langkah 1", "langkah 2"]}`;

        const response = await fetch(`https://api.groq.com/openai/v1/chat/completions`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GLOBAL_API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [{ role: "user", content: prompt }],
                response_format: { type: "json_object" },
                temperature: 0.7
            })
        });

        if (!response.ok) throw new Error('AI sedang sibuk.');

        const data = await response.json();
        const recipe = JSON.parse(data.choices[0].message.content);
        
        // Simpan ke global agar bisa diakses fungsi viewEnsiRecipeFromData
        window.lastAIRecipe = recipe;

        // Tampilkan hasil pencarian AI
        grid.innerHTML = `
            <div class="m3-card !bg-primary-container/20 border-primary/30 animate-fade-in-up">
                <div class="flex items-center gap-2 mb-2 text-primary">
                    <span class="material-icons-outlined text-sm">auto_awesome</span>
                    <span class="text-[10px] font-bold uppercase tracking-widest">Hasil Pencarian AI</span>
                </div>
                <div class="flex justify-between items-start mb-3">
                    <div class="flex items-center gap-3">
                        <span class="text-4xl p-2 bg-white rounded-2xl shadow-sm">${recipe.emoji || '🥘'}</span>
                        <div>
                            <h4 class="text-lg font-bold text-on-surface">${recipe.nama}</h4>
                            <span class="badge-${recipe.kategori || 'nusantara'}">${(recipe.kategori || 'Pencarian AI').toUpperCase()}</span>
                        </div>
                    </div>
                    <button onclick="viewEnsiRecipeFromData()" class="m3-btn-icon"><span class="material-icons-outlined">visibility</span></button>
                </div>
                <p class="text-xs text-on-surface-variant line-clamp-2">${recipe.deskripsi}</p>
                <div class="mt-4 flex gap-2">
                    <button onclick="viewEnsiRecipeFromData()" class="m3-btn text-xs !py-2 flex-grow">Lihat Detail Resep</button>
                </div>
            </div>
            <div class="py-4 text-center">
                <button onclick="filterEnsiklopedia()" class="text-xs text-primary font-bold hover:underline">Kembali ke Koleksi</button>
            </div>
        `;
    } catch (e) {
        grid.innerHTML = `<p class="text-center text-error p-5">Gagal mendapatkan resep AI: ${e.message}</p>`;
    }
}

function viewEnsiRecipeFromData() {
    const data = window.lastAIRecipe;
    if (!data) return;

    // Map AI format to app's standard recipe format
    const formattedRecipe = {
        nama: data.nama,
        bahan_utama: data.bahan || [],
        langkah: data.langkah || []
    };

    // Use the existing viewRecipe function for consistency
    const encodedRecipe = encodeURIComponent(JSON.stringify(formattedRecipe));
    viewRecipe(encodedRecipe);
}

function viewEnsiRecipe(id) {
    const recipe = encyclopediaData.find(r => r.id === id);
    if (!recipe) return;

    // Map encyclopedia data to match the UI's expected recipe format
    const formattedRecipe = {
        nama: recipe.nama,
        bahan_utama: recipe.bahan,
        langkah: recipe.langkah
    };

    const encodedRecipe = encodeURIComponent(JSON.stringify(formattedRecipe));
    viewRecipe(encodedRecipe);
}

// --- Weather & Trend Logic ---
let weatherData = null;

async function initWeatherFeature() {
    renderTrending();
    
    // Gunakan lokasi asli perangkat dengan optimasi untuk mobile
    if (navigator.geolocation) {
        document.getElementById('weather-city').textContent = "Mendeteksi lokasi...";
        
        const geoOptions = {
            enableHighAccuracy: false, // Lebih cepat dan hemat baterai di mobile
            timeout: 8000,             // Maksimal menunggu 8 detik
            maximumAge: 300000         // Gunakan lokasi cache jika kurang dari 5 menit
        };

        navigator.geolocation.getCurrentPosition(async (position) => {
            const { latitude, longitude } = position.coords;
            try {
                // Reverse geocoding
                const geoUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`;
                const geoRes = await fetch(geoUrl);
                const geoData = await geoRes.json();
                const city = geoData.address.city || geoData.address.town || geoData.address.village || geoData.address.state || "Lokasi Kamu";
                
                document.getElementById('weather-city').textContent = city;

                // Ambil cuaca
                const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`;
                const weatherRes = await fetch(weatherUrl);
                const weatherDataRes = await weatherRes.json();
                const temp = Math.round(weatherDataRes.current_weather.temperature);
                const code = weatherDataRes.current_weather.weathercode;
                
                let condition = "Cerah";
                let icon = "☀️";
                let type = "hot";

                if (code >= 1 && code <= 3) { condition = "Berawan"; icon = "☁️"; type = "cloudy"; }
                else if (code >= 51 && code <= 67) { condition = "Hujan Ringan"; icon = "🌦️"; type = "rain"; }
                else if (code >= 71 && code <= 99) { condition = "Hujan/Badai"; icon = "⛈️"; type = "rain"; }

                const hour = new Date().getHours();
                if (hour < 6 || hour > 18) type = "night";

                updateWeatherUI(temp, condition, icon, type);
            } catch (e) {
                fallbackWeather();
            }
        }, (err) => {
            console.warn("Geolocation error:", err.message);
            fallbackWeather();
        }, geoOptions);
    } else {
        fallbackWeather();
    }
}

function fallbackWeather() {
    document.getElementById('weather-city').textContent = "Jakarta, Indonesia";
    updateWeatherUI(32, "Terik Matahari", "☀️", "hot");
}

function updateWeatherUI(temp, condition, icon, type) {
    weatherData = { temp, condition, icon, type };
    const card = document.getElementById('weather-card');
    card.className = `weather-card ${type} rounded-3xl p-6 text-white relative overflow-hidden`;
    document.getElementById('weather-desc').textContent = `${temp}°C`;
    document.getElementById('weather-condition').textContent = condition;
    document.getElementById('weather-icon').textContent = icon;
}

async function getWeatherSuggestions() {
    const loading = document.getElementById('weather-loading');
    const results = document.getElementById('weather-results');
    const section = document.getElementById('weather-suggestions-section');

    section.classList.remove('hidden');
    loading.classList.remove('hidden');
    results.innerHTML = '';

    try {
        const prompt = `Cuaca saat ini: ${weatherData.condition}, Suhu: ${weatherData.temp}°C. 
        Berikan 3 rekomendasi makanan Indonesia yang cocok dengan cuaca ini. 
        WAJIB return HANYA dalam format JSON Object persis seperti ini:
        {"recommendations": [{"nama": "Menu", "deskripsi": "Kenapa cocok?", "emoji": "🍲"}]}`;

        const url = `https://api.groq.com/openai/v1/chat/completions`;

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GLOBAL_API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [{ role: "user", content: prompt }],
                response_format: { type: "json_object" },
                temperature: 0.7
            })
        });

        if (!response.ok) throw new Error('Gagal memanggil API');

        const data = await response.json();
        const text = data.choices[0].message.content || '{}';
        const parsed = JSON.parse(text);
        const recommendations = parsed.recommendations || [];

        loading.classList.add('hidden');
        recommendations.forEach((item, index) => {
            results.innerHTML += `
                <div class="m3-card flex items-center gap-4 animate-fade-in-up stagger-${index + 1}" onclick="searchVideosFor('${item.nama}')">
                    <span class="text-3xl">${item.emoji}</span>
                    <div>
                        <h4 class="font-bold text-on-surface">${item.nama}</h4>
                        <p class="text-xs text-on-surface-variant">${item.deskripsi}</p>
                    </div>
                </div>
            `;
        });
    } catch (e) {
        loading.classList.add('hidden');
        results.innerHTML = '<p class="text-xs text-error">Gagal memuat rekomendasi.</p>';
    }
}

function renderTrending() {
    const trending = [
        { nama: "Cromboloni", rank: 1 },
        { nama: "Seblak Coet", rank: 2 },
        { nama: "Milk Bun", rank: 3 }
    ];
    const grid = document.getElementById('trending-grid');
    grid.innerHTML = trending.map(item => `
        <div class="trending-card" onclick="searchVideosFor('${item.nama}')">
            <span class="trending-rank">#${item.rank}</span>
            <span class="font-bold text-on-surface">${item.nama}</span>
            <span class="material-icons-outlined ml-auto text-primary text-sm">arrow_forward</span>
        </div>
    `).join('');
}

function searchVideosFor(query) {
    switchTab('video');
    document.getElementById('video-search-input').value = query;
    searchVideos();
}

// --- Video Tutorial Logic ---
async function initVideoFeature() {
    if (document.getElementById('video-grid').innerHTML === '') {
        searchVideoCategory('masakan nusantara indonesia');
    }
}

function searchVideoCategory(query) {
    document.querySelectorAll('#page-video .m3-chip').forEach(el => {
        el.classList.toggle('active', el.getAttribute('onclick').includes(query));
    });
    document.getElementById('video-search-input').value = '';
    searchVideos(query);
}

async function searchVideos(customQuery) {
    const query = customQuery || document.getElementById('video-search-input').value;
    if (!query) return;

    const loading = document.getElementById('video-loading');
    const grid = document.getElementById('video-grid');

    loading.classList.remove('hidden');
    grid.innerHTML = '';

    try {
        // Menggunakan YouTube Data API v3 secara langsung
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=6&q=${encodeURIComponent(query + " resep masak")}&type=video&key=${YOUTUBE_API_KEY}`;

        const response = await fetch(url);

        if (!response.ok) {
            const err = await response.json();
            // Jika API Key belum diisi, fallback ke pesan info
            if (YOUTUBE_API_KEY === "MASUKKAN_YOUTUBE_API_KEY_KAMU_DI_SINI") {
                throw new Error('API Key YouTube belum diisi di script.js');
            }
            throw new Error(err.error?.message || 'Gagal memanggil YouTube API');
        }

        const data = await response.json();
        const videos = data.items || [];

        loading.classList.add('hidden');

        if (videos.length === 0) {
            grid.innerHTML = '<p class="text-center text-on-surface-variant py-8 italic">Video tidak ditemukan.</p>';
            return;
        }

        videos.forEach((item, index) => {
            const v = item.snippet;
            const videoId = item.id.videoId;
            const thumb = v.thumbnails.medium.url;

            grid.innerHTML += `
                <div class="video-card animate-fade-in-up stagger-${(index % 5) + 1}" onclick="playVideo('${videoId}', '${v.title.replace(/'/g, "\\'")}', '${v.channelTitle}')">
                    <div class="video-thumb">
                        <img src="${thumb}" alt="${v.title}">
                        <div class="video-play-overlay"><span class="material-icons-outlined text-white text-3xl">play_arrow</span></div>
                    </div>
                    <div class="video-info">
                        <h4 class="video-title">${v.title}</h4>
                        <p class="video-channel">${v.channelTitle}</p>
                    </div>
                </div>
            `;
        });
    } catch (e) {
        loading.classList.add('hidden');
        if (YOUTUBE_API_KEY === "MASUKKAN_YOUTUBE_API_KEY_KAMU_DI_SINI") {
            grid.innerHTML = `
                <div class="bg-primary-container p-4 rounded-xl text-center">
                    <span class="material-icons-outlined text-primary mb-2">api</span>
                    <p class="text-sm text-on-primary-container font-bold">YouTube API Key Diperlukan</p>
                    <p class="text-xs text-on-primary-container mt-1">Silakan masukkan API Key kamu di file <code>js/script.js</code> pada variabel <code>YOUTUBE_API_KEY</code>.</p>
                </div>
            `;
        } else {
            grid.innerHTML = `<p class="text-center text-error">Error: ${e.message}</p>`;
        }
    }
}

function playVideo(id, title, channel) {
    const modal = document.getElementById('video-modal');
    document.getElementById('video-iframe').src = `https://www.youtube.com/embed/${id}?autoplay=1`;
    document.getElementById('video-modal-title').textContent = title;
    document.getElementById('video-modal-channel').textContent = channel;
    openModal('video-modal');
}

function closeVideoModal() {
    document.getElementById('video-iframe').src = '';
    closeModal('video-modal');
}

function toggleTextInput() {
    const container = document.getElementById('text-input-container');
    const isHidden = container.classList.contains('hidden');
    
    if (isHidden) {
        // Show with animation
        container.classList.remove('hidden');
        setTimeout(() => {
            container.classList.remove('opacity-0', 'scale-95', 'translate-y-4');
            container.classList.add('opacity-100', 'scale-100', 'translate-y-0');
        }, 10); // Small delay for transition
        // Focus input after animation
        setTimeout(() => {
            document.getElementById('voice-fallback-input').focus();
        }, 500);
    } else {
        // Hide with animation
        container.classList.add('opacity-0', 'scale-95', 'translate-y-4');
        setTimeout(() => {
            container.classList.add('hidden');
        }, 500);
    }
}

function searchRecipeVideo() {
    const title = document.getElementById('recipe-title').textContent;
    searchVideosFor(`Resep ${title}`);
    closeModal('recipe-modal');
}

// =====================================================
// Bind to window
window.loginWithGoogle = loginWithGoogle;
window.logout = logout;
window.showToast = showToast;
window.openModal = openModal;
window.closeModal = closeModal;
window.openConfirmModal = openConfirmModal;
window.executeConfirm = executeConfirm;
window.switchTab = switchTab;
window.openSettingsModal = openSettingsModal;
window.addPantryItem = addPantryItem;
window.updatePantryItem = updatePantryItem;
window.removePantryItem = removePantryItem;
window.clearPantry = clearPantry;
window.goToRekomendasi = goToRekomendasi;
window.generateRecommendations = generateRecommendations;
window.viewRecipe = viewRecipe;
window.saveRecipe = saveRecipe;
window.resetHistory = resetHistory;
window.setPantryFilter = setPantryFilter;
window.toggleVoice = toggleVoice;
window.clearTranscript = clearTranscript;
window.generateFromVoice = generateFromVoice;
window.generateFromFallback = generateFromFallback;
window.openCameraModal = openCameraModal;
window.closeCameraModal = closeCameraModal;
window.takeSnapshot = takeSnapshot;
window.handleFileUpload = handleFileUpload;
window.retakePhoto = retakePhoto;
window.analyzePhoto = analyzePhoto;
window.cameraAddToPantryAndRecipe = cameraAddToPantryAndRecipe;
window.setEnsiFilter = setEnsiFilter;
window.filterEnsiklopedia = filterEnsiklopedia;
window.viewEnsiRecipe = viewEnsiRecipe;
window.searchRecipeWithAI = searchRecipeWithAI;
window.viewEnsiRecipeFromData = viewEnsiRecipeFromData;
window.getWeatherSuggestions = getWeatherSuggestions;
window.searchVideos = searchVideos;
window.searchVideoCategory = searchVideoCategory;
window.playVideo = playVideo;
window.closeVideoModal = closeVideoModal;
window.searchRecipeVideo = searchRecipeVideo;
window.toggleTextInput = toggleTextInput;
window.searchVideosFor = searchVideosFor;

// =====================================================
// NEW FEATURES
// =====================================================

// 1. Google Maps Nearby Stores
window.findNearbyStores = function() {
    if (navigator.geolocation) {
        showToast("Membuka Google Maps...", "info");
        navigator.geolocation.getCurrentPosition((pos) => {
            const { latitude, longitude } = pos.coords;
            const url = `https://www.google.com/maps/search/toko+kelontong+supermarket+bahan+makanan/@${latitude},${longitude},15z`;
            window.open(url, '_blank');
        }, (err) => {
            console.warn("Geolocation failed, opening general maps search");
            window.open('https://www.google.com/maps/search/toko+kelontong+supermarket+bahan+makanan/', '_blank');
        });
    } else {
        window.open('https://www.google.com/maps/search/toko+kelontong+supermarket+bahan+makanan/', '_blank');
    }
};

// 2. AI Ingredient Substitutes
window.askForSubstitutes = async function() {
    const recipe = state.currentRecipe;
    if (!recipe) return;

    const btn = event.currentTarget;
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="material-icons-outlined animate-spin">refresh</span> Mencari Pengganti...';

    try {
        const prompt = `
        User ingin tahu pengganti bahan (substitusi) untuk resep: "${recipe.nama}".
        Bahan-bahannya adalah: ${recipe.bahan_utama.join(', ')}.
        Berikan saran substitusi yang cerdas untuk bahan-bahan tersebut jika user tidak mempunyainya.
        Return dalam format JSON: {"substitutes": [{"bahan": "Nama Bahan", "pengganti": "Nama Pengganti", "alasan": "Mengapa ini cocok"}]}.
        Gunakan bahasa Indonesia yang santai tapi profesional.
        `;

        const response = await fetch(`https://api.groq.com/openai/v1/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GLOBAL_API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [{ role: "user", content: prompt }],
                response_format: { type: "json_object" }
            })
        });

        const data = await response.json();
        const subs = JSON.parse(data.choices[0].message.content).substitutes;

        let subHtml = '<div class="space-y-3 mt-4 p-4 bg-surface-container rounded-2xl border border-outline-variant">';
        subHtml += '<h4 class="font-bold text-sm text-primary mb-2">Saran Pengganti Bahan:</h4>';
        subs.forEach(s => {
            subHtml += `
                <div class="text-xs">
                    <span class="font-bold text-on-surface">${s.bahan}</span> 
                    <span class="material-icons-outlined text-[10px] mx-1">arrow_forward</span> 
                    <span class="text-primary font-bold">${s.pengganti}</span>
                    <p class="text-on-surface-variant italic mt-0.5">${s.alasan}</p>
                </div>
            `;
        });
        subHtml += '</div>';

        const chipsContainer = document.getElementById('recipe-ingredients-chips');
        const existingSub = document.getElementById('ai-substitutes-container');
        if (existingSub) existingSub.remove();
        
        const subDiv = document.createElement('div');
        subDiv.id = 'ai-substitutes-container';
        subDiv.innerHTML = subHtml;
        chipsContainer.parentNode.insertBefore(subDiv, chipsContainer.nextSibling);
        
        showToast("Saran pengganti berhasil ditemukan!", "success");

    } catch (error) {
        showToast("Gagal mencari pengganti bahan", "error");
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
};

// 3. Voice Guided Cooking
let isGuiding = false;
let isVoiceGuidingActive = false;
let currentStepIndex = 0;

// Global speech unlock for mobile/iOS
if (window.speechSynthesis) {
    const unlockSpeech = () => {
        const u = new SpeechSynthesisUtterance("");
        window.speechSynthesis.speak(u);
        document.removeEventListener('click', unlockSpeech);
        document.removeEventListener('touchstart', unlockSpeech);
    };
    document.addEventListener('click', unlockSpeech);
    document.addEventListener('touchstart', unlockSpeech);
}

window.toggleVoiceGuidance = function() {
    const btn = document.getElementById('btn-voice-guide');
    
    if (isGuiding) {
        stopVoiceGuidance();
        btn.innerHTML = '<span class="material-icons-outlined">record_voice_over</span> Mulai Panduan Suara';
        btn.classList.remove('!bg-primary', '!text-on-primary');
    } else {
        // Warm up speech synthesis (prevents some browser blocks)
        if (window.speechSynthesis) {
            const warmUp = new SpeechSynthesisUtterance("");
            window.speechSynthesis.speak(warmUp);
        }
        
        startVoiceGuidance();
        btn.innerHTML = '<span class="material-icons-outlined">stop_circle</span> Berhenti Memandu';
        btn.classList.add('!bg-primary', '!text-on-primary');
    }
};

function startVoiceGuidance() {
    if (isVoiceGuidingActive) return;
    
    const recipe = state.currentRecipe;
    if (!recipe || !recipe.langkah) return;
    
    isVoiceGuidingActive = true;
    isGuiding = true;
    currentStepIndex = 0;
    
    if (window.responsiveVoice) {
        showToast("Memulai panduan suara...", "success");
    } else {
        showToast("Menyiapkan suara lokal...", "info");
    }
    
    speakStep(currentStepIndex);
}

function stopVoiceGuidance() {
    if (!isVoiceGuidingActive) return;
    
    isVoiceGuidingActive = false;
    isGuiding = false;
    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
    
    // Reset all step highlights
    const stepsList = document.getElementById('recipe-steps')?.children;
    if (stepsList) {
        Array.from(stepsList).forEach((li) => {
            li.classList.remove('text-primary', 'font-bold', 'scale-105', 'bg-primary/5', 'p-2', 'rounded-lg', 'transition-all');
        });
    }
}

function speakStep(index) {
    if (!isVoiceGuidingActive) return;
    
    const recipe = state.currentRecipe;
    if (index >= recipe.langkah.length) {
        speakText("Masakan selesai. Selamat menikmati!", () => {
            if (isVoiceGuidingActive) {
                toggleVoiceGuidance();
            }
        }, null); // No highlight for completion message
        return;
    }

    const stepText = recipe.langkah[index];
    const speechText = `Langkah ${index + 1}. ${stepText}`;

    // Highlight current step in UI when speech starts
    const highlightStep = () => {
        const stepsList = document.getElementById('recipe-steps').children;
        Array.from(stepsList).forEach((li, i) => {
            if (i === index) {
                li.classList.add('text-primary', 'font-bold', 'scale-105', 'bg-primary/5', 'p-2', 'rounded-lg', 'transition-all');
                li.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else {
                li.classList.remove('text-primary', 'font-bold', 'scale-105', 'bg-primary/5', 'p-2', 'rounded-lg', 'transition-all');
            }
        });
    };

    let hasEnded = false;
    speakText(speechText, () => {
        if (hasEnded) return;
        hasEnded = true;
        if (isVoiceGuidingActive) {
            setTimeout(() => {
                if (isVoiceGuidingActive) {
                    currentStepIndex++;
                    speakStep(currentStepIndex);
                }
            }, 3000);
        }
    }, highlightStep); // Highlight when speech starts
}

// Fungsi Suara "Jalur Darurat" (Universal)
function speakText(text, onEndCallback, onStartCallback) {
    let hasCalledEnd = false;
    let hasCalledStart = false;
    
    const wrappedOnEnd = () => {
        if (hasCalledEnd) return;
        hasCalledEnd = true;
        onEndCallback();
    };
    
    const wrappedOnStart = () => {
        if (hasCalledStart) return;
        hasCalledStart = true;
        if (onStartCallback) onStartCallback();
    };

    const speakWithSynthesis = () => {
        const utterance = new SpeechSynthesisUtterance(text);
        setIndonesianVoice(utterance);
        utterance.onend = wrappedOnEnd;
        utterance.onstart = wrappedOnStart;
        window.speechSynthesis.speak(utterance);
    };

    // 1. Coba ResponsiveVoice (Cloud)
    if (window.responsiveVoice && responsiveVoice.voiceSupport()) {
        console.log("Speaking with ResponsiveVoice...");
        responsiveVoice.speak(text, "Indonesian Female", {
            onstart: wrappedOnStart,
            onend: wrappedOnEnd
        });
    } 
    // 2. Jalur Darurat: Google Translate Engine (Sangat Handal)
    else {
        console.log("Speaking with Google Engine Fallback...");
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=id&client=tw-ob`;
        const audio = new Audio(url);
        let hasStarted = false;
        
        audio.onended = wrappedOnEnd;
        
        audio.onerror = () => {
            if (!hasStarted) {
                speakWithSynthesis();
            }
        };
        
        audio.play().then(() => {
            hasStarted = true;
            wrappedOnStart();
        }).catch(() => {
            if (!hasStarted) {
                speakWithSynthesis();
            }
        });
    }
}


function setIndonesianVoice(utterance) {
    const voices = window.speechSynthesis.getVoices();
    
    // Urutan prioritas suara:
    // 1. Google Indonesia (Terbaik)
    // 2. Microsoft Andika/Ardi (Windows)
    // 3. Damayanti (macOS)
    // 4. Suara ID apa saja
    
    let bestVoice = voices.find(v => v.name.toLowerCase().includes('google') && v.lang.toLowerCase().includes('id')) ||
                    voices.find(v => (v.name.includes('Andika') || v.name.includes('Ardi')) && v.lang.includes('id')) ||
                    voices.find(v => v.name.includes('Damayanti')) ||
                    voices.find(v => v.lang.toLowerCase().includes('id'));
    
    if (bestVoice) {
        utterance.voice = bestVoice;
        utterance.lang = 'id-ID';
    } else {
        utterance.lang = 'id-ID';
    }
    
    utterance.pitch = 1.05;
    utterance.rate = 1.0;
}

// Re-init voices if they change (needed for Chrome)
if (window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = () => {
        console.log("Daftar suara diperbarui:", window.speechSynthesis.getVoices().length);
    };
}
