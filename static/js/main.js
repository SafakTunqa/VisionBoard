// OpenCV referansı dinamik alınacak (start'a basıldığında window.cv okunur)

// --- DOM Elementleri ---
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const clearBtn = document.getElementById('clearBtn');
const statusDiv = document.getElementById('status');
const board = document.getElementById('board');
const video = document.getElementById('videoFeed');
const canvas = document.getElementById('canvasFrame');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const metricsText = document.getElementById('metrics-text');
const matchLogEl = document.getElementById('matchLog');

// --- Django'dan Gelen Veriler ---
const imageListData = JSON.parse(document.getElementById('image-list').textContent);
const mainContent = document.querySelector('.main-content');
const appRoot = document.documentElement;
const appLayout = document.querySelector('.app-layout');
// Görüntü ölçeği için küçük bir kalibrasyon çarpanı
let scaleBias = parseFloat(localStorage.getItem('boardScaleBias') || '0.992');
if (!isFinite(scaleBias) || scaleBias <= 0 || scaleBias > 1.1) {
    scaleBias = 0.992;
}
function setScaleBias(v) {
    scaleBias = Math.max(0.95, Math.min(1.0, Number(v)));
    try { localStorage.setItem('boardScaleBias', scaleBias.toFixed(3)); } catch (_) {}
    recalcBoardScale();
}
const REPO_PATH = mainContent.dataset.repoPath;
const WORKER_PATH = mainContent.dataset.workerPath; 

// --- Global Durum (State) Değişkenleri ---
let isScanning = false;
let mediaStream = null;
let videoWidth = 1920;  // 1080p
let videoHeight = 1080; // 1080p
// KALDIRILDI: scanLoopTimeoutId artık kullanılmıyor
let scannerWorker = null; 
let audioCtx; // Ses için

// Parametre göstergeleri için tutulan mevcut değerler
let currentThreshold = 0.75;
let currentScaleMin = 0.25;
let currentScaleMax = 1.0;

// --- Olay Dinleyicileri (Event Listeners) ---

startBtn.onclick = async () => {
    const cv = window.cv; // OpenCV'yi o anki durumla oku
    // 1. OpenCV hazır mı kontrol et
    if (!cv || typeof cv.imread === 'undefined') {
        updateStatus("OpenCV.js (Ana) henüz yüklenmedi. Lütfen bekleyin.", "error");
        return;
    }
    
    // 2. Ses bağlamını başlat
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    // 3. Ekran paylaşım izni
    try {
        updateStatus("Ekran paylaşım izni bekleniyor...", "loading");
        mediaStream = await navigator.mediaDevices.getDisplayMedia({
            video: {
                width: { ideal: videoWidth, max: videoWidth },
                height: { ideal: videoHeight, max: videoHeight },
                frameRate: { ideal: 30 }
            },
            audio: false,
            preferCurrentTab: false, 
        });
    } catch (err) {
        console.error("Ekran paylaşımı hatası:", err);
        updateStatus("Ekran paylaşımı başlatılamadı veya iptal edildi.", "error");
        return; 
    }

    // 4. Video akışını bağla
    video.srcObject = mediaStream;
    video.onloadedmetadata = () => {
        const vw = video.videoWidth || videoWidth;
        const vh = video.videoHeight || videoHeight;
        videoWidth = vw;
        videoHeight = vh;
        video.width = videoWidth;
        video.height = videoHeight;
        canvas.width = videoWidth;
        canvas.height = videoHeight;

        if (appLayout) {
            appLayout.style.setProperty('--board-width', `${videoWidth}px`);
            appLayout.style.setProperty('--board-height', `${videoHeight}px`);
        } else {
            appRoot.style.setProperty('--board-width', `${videoWidth}px`);
            appRoot.style.setProperty('--board-height', `${videoHeight}px`);
        }
        video.play();
        video.classList.add('is-active');
        recalcBoardScale();
    };

    // 5. Web Worker'ı Başlat ve Ayarla
    updateStatus("Arka plan tarayıcı (Worker) başlatılıyor...", "loading");
    
    if (scannerWorker) {
        scannerWorker.terminate(); 
    }
    scannerWorker = new Worker(WORKER_PATH);

    // DEĞİŞTİ: Worker'dan gelen mesajları dinle ("Ping-Pong" eklendi)
    scannerWorker.onmessage = (event) => {
        const data = event.data;
        if (data.type === 'ready') {
            isScanning = true;
            updateButtonStates();
            updateStatus("Tarama aktif.", "active");
            scanLoop(); // Ana tarama döngüsünü İLK KEZ başlat
            
        } else if (data.type === 'match') {
            handleMatchFound(data.match);
            
        } else if (data.type === 'status') {
            console.log("Worker Status:", data.message);
            updateStatus(data.message, "loading");
            
        } else if (data.type === 'frame_complete') {
            // YENİ: Worker işini bitirdiğini haber verdi ("PONG")
            if (isScanning) {
                scanLoop(); // Bir sonraki kareyi iste
            }
        }
    };
    
    currentThreshold = 0.85;
    currentScaleMin = 0.5;
    currentScaleMax = 1.0;

    scannerWorker.postMessage({
        type: 'init',
        repoPath: REPO_PATH,
        imageList: imageListData,
        threshold: currentThreshold,
        mode: 'gray',
        canny1: 50,
        canny2: 150,
        scaleMin: currentScaleMin,
        scaleMax: currentScaleMax,
        scaleStep: 0.05,
        pyrRatio: 0.93,
        templatePartitions: 2, 
        // KALDIRILDI: scalePartitions artık kullanılmıyor
        cooldownFrames: 2,
        maxHitsPerTemplate: 100
    });
    updateMetrics();
};

stopBtn.onclick = () => {
    isScanning = false;
    // KALDIRILDI: setTimeout artık kullanılmıyor
    
    if (scannerWorker) {
        scannerWorker.terminate();
        scannerWorker = null;
    }
    if (mediaStream) {
        mediaStream.getTracks().forEach(track => track.stop());
    }
    video.srcObject = null;
    video.pause();
    video.load();
    video.classList.remove('is-active');
    mediaStream = null;
    
    updateButtonStates();
    updateStatus("Tarama durduruldu. Beklemede.", "idle");
};

clearBtn.onclick = () => {
    board.innerHTML = ''; 
    if (scannerWorker) {
        scannerWorker.postMessage({ type: 'clear' });
    }
    console.log("Tahta temizlendi ve sayaçlar sıfırlandı.");
    if (matchLogEl) matchLogEl.innerHTML = '';
};

// --- Yardımcı Fonksiyonlar ---
// (değişiklik yok)
function updateButtonStates() {
    startBtn.disabled = isScanning;
    stopBtn.disabled = !isScanning;
}

function updateStatus(message, type) {
    statusDiv.textContent = message;
    statusDiv.className = `status-${type}`;
}

function playBeep() {
    if (!audioCtx) return;
    try {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); 
        gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.1);
    } catch (e) {
        console.error("Ses çalınamadı:", e);
    }
}

function handleMatchFound(match) {
    if (!document.getElementById(match.id)) {
        playBeep(); 

        const container = document.createElement('div');
        container.id = match.id;
        container.className = 'found-item';
        container.style.left = `${match.x}px`;
        container.style.top = `${match.y}px`;
        if (typeof match.w === 'number') container.style.width = `${match.w}px`;
        if (typeof match.h === 'number') container.style.height = `${match.h}px`;
        container.dataset.template = match.name;

        const imgEl = document.createElement('img');
        imgEl.src = REPO_PATH + match.name;
        imgEl.alt = `Bulunan şablon: ${match.name}`;
        imgEl.className = 'found-item-image';

        container.appendChild(imgEl);
        board.appendChild(container);
        logMatch(match);
    }
}

// --- Ana Tarama Döngüsü (DEĞİŞTİ) ---

function scanLoop() {
    // Bu fonksiyon artık sadece Worker hazır olduğunda çağrılıyor
    if (!isScanning || !scannerWorker) return; 

    ctx.drawImage(video, 0, 0, videoWidth, videoHeight);
    const imageData = ctx.getImageData(0, 0, videoWidth, videoHeight);

    // "PING" mesajı: Veriyi worker'a gönder
    scannerWorker.postMessage(
        { type: 'scan', imageData: imageData },
        [imageData.data.buffer]
    );

    // KALDIRILDI: setTimeout buradan tamamen kaldırıldı.
}


// --- Kalan Yardımcı Fonksiyonlar ---
// (değişiklik yok)

const checkOpenCv = setInterval(() => {
    if (window.cv && window.cv.imread) {
        clearInterval(checkOpenCv);
        console.log("OpenCV.js (Ana) başarıyla yüklendi.");
        updateStatus("Hazır. Taramayı başlatabilirsiniz.", "idle");
    } else {
        console.log("OpenCV.js (Ana) yükleniyor...");
        updateStatus("Kütüphane (OpenCV.js) yükleniyor...", "loading");
    }
}, 500);

function recalcBoardScale() {
    if (!mainContent) return;
    const cs = getComputedStyle(mainContent);
    const padX = parseFloat(cs.paddingLeft || '0') + parseFloat(cs.paddingRight || '0');
    const padY = parseFloat(cs.paddingTop || '0') + parseFloat(cs.paddingBottom || '0');
    const contentW = Math.max(0, mainContent.clientWidth - padX);
    const contentH = Math.max(0, mainContent.clientHeight - padY);
    const SAFETY = 0.999;
    let scale = Math.min(1, contentW / videoWidth, contentH / videoHeight) * SAFETY;
    if (!isFinite(scale) || scale <= 0) scale = 1;

    if (appLayout) {
        appLayout.style.setProperty('--board-scale', String(scale));
    } else {
        appRoot.style.setProperty('--board-scale', String(scale));
    }
}

window.addEventListener('resize', recalcBoardScale);
window.addEventListener('orientationchange', recalcBoardScale);
document.addEventListener('DOMContentLoaded', recalcBoardScale);
recalcBoardScale();

function updateMetrics() {
    if (!metricsText) return;
    metricsText.textContent = `Eşik: ${currentThreshold.toFixed(2)} | Ölçek: ${currentScaleMin.toFixed(2)}–${currentScaleMax.toFixed(2)}`;
}

function logMatch(match) {
    try {
        console.log(`MATCH ${match.name} score=${(match.score||0).toFixed(2)} scale=${(match.scale||1).toFixed(2)} x=${match.x} y=${match.y}`);
    } catch (_) {}
    if (!matchLogEl) return;
    const div = document.createElement('div');
    div.className = 'log-item';
    const s = typeof match.score === 'number' ? match.score.toFixed(2) : '—';
    const sc = typeof match.scale === 'number' ? match.scale.toFixed(2) : '1.00';
    div.textContent = `${match.name} | skor: ${s} | ölçek: ${sc}x`;
    matchLogEl.prepend(div);
    while (matchLogEl.childElementCount > 20) {
        matchLogEl.lastElementChild.remove();
    }
}