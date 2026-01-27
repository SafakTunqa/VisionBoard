/*
 * scanner.worker.js
 * Görüntü Piramidi (Image Pyramid) kullanarak
 * çok-ölçekli hızlı şablon eşleştirme
 */

let cv = null;
let storedInitMessage = null;
const DEBUG = false; 
let MATCH_METHOD = null; 

// Şablon yapısı: { name, mat, w, h, tmpResult, cooldown }
let templates = [];
let foundCounts = {};
let REPO_PATH = '';
let THRESHOLD = 0.75; 
let MODE = 'edges';   
let EDGE_T1 = 50;
let EDGE_T2 = 150;

let MAX_HITS_PER_TEMPLATE = 50; 
const MIN_TEMPLATE_SIZE = 20;

// Dinamik ölçek listesi (init ile dolar)
let SCALES = [];
let SCALE_STR = '';
let SCALE_MIN = 0.25;
let SCALE_MAX = 1.0;
let PYR_RATIO = 0.93;

let TEMPLATE_PARTITIONS = 2;       
let COOLDOWN_FRAMES = 3;           

let frameCounter = 0;

self.onmessage = (event) => {
    if (cv) {
        handleMessage(event);
    } else {
        if (event.data && event.data.type === 'init' && !storedInitMessage) {
            storedInitMessage = event;
        }
    }
};

self.Module = {
    onRuntimeInitialized: () => {
        cv = self.cv;
        if (DEBUG) console.log("Worker: OpenCV hazır.");
        if (storedInitMessage) {
            handleMessage(storedInitMessage);
            storedInitMessage = null;
        }
    }
};

try {
    importScripts('https://docs.opencv.org/4.x/opencv.js');
} catch (e) {
    console.error("Worker: OpenCV.js yüklenemedi:", e);
    self.postMessage({ type: 'status', message: 'Hata: OpenCV.js yüklenemedi.' });
}

async function handleMessage(event) {
    const data = event.data || {};
    switch (data.type) {
        case 'init': {
            REPO_PATH = data.repoPath || '';
            if (typeof data.threshold === 'number') {
                THRESHOLD = data.threshold;
            }
            if (typeof data.mode === 'string') {
                const m = data.mode.toLowerCase();
                if (m === 'edges' || m === 'gray') MODE = m;
            }
            MATCH_METHOD = (MODE === 'gray') ? cv.TM_CCORR_NORMED : cv.TM_CCOEFF_NORMED;
            if (typeof data.canny1 === 'number') EDGE_T1 = data.canny1;
            if (typeof data.canny2 === 'number') EDGE_T2 = data.canny2;
            
            const cfg = buildScaleConfig(data);
            SCALES = cfg.scales;
            SCALE_STR = cfg.scaleStr;
            if (SCALES && SCALES.length) {
                SCALE_MIN = Math.min(...SCALES);
                SCALE_MAX = Math.max(...SCALES);
            }
            if (typeof data.pyrRatio === 'number' && data.pyrRatio > 0 && data.pyrRatio < 1) {
                PYR_RATIO = data.pyrRatio;
            }
            if (Number.isInteger(data.templatePartitions) && data.templatePartitions >= 1 && data.templatePartitions <= 8) {
                TEMPLATE_PARTITIONS = data.templatePartitions;
            }
            if (Number.isInteger(data.cooldownFrames) && data.cooldownFrames >= 0 && data.cooldownFrames <= 60) {
                COOLDOWN_FRAMES = data.cooldownFrames;
            }
            if (Number.isInteger(data.maxHitsPerTemplate) && data.maxHitsPerTemplate >= 1 && data.maxHitsPerTemplate <= 1000) {
                MAX_HITS_PER_TEMPLATE = data.maxHitsPerTemplate;
            }

            self.postMessage({ type: 'status', message: 'Şablonlar yükleniyor...' });
            try {
                const cnt = await loadTemplatesBase(data.imageList || []);
                self.postMessage({ type: 'status', message: `${cnt} şablon (pyr: ${SCALE_STR}) hazır.` });
                self.postMessage({ type: 'ready' });
            } catch (err) {
                console.error(err);
                self.postMessage({ type: 'status', message: `Hata: ${err}` });
            }
            break;
        }

        case 'scan': {
            if (!templates.length) {
                self.postMessage({ type: 'frame_complete' });
                return;
            }
            performScan(event.data.imageData);
            self.postMessage({ type: 'frame_complete' });
            break;
        }

        case 'clear': {
            Object.keys(foundCounts).forEach(k => foundCounts[k] = 0);
            for (const t of templates) t.cooldown = 0;
            break;
        }
    }
}

// -------------------------------------------------
// ÖLÇEK LİSTESİ OLUŞTURMA
// -------------------------------------------------
function buildScaleConfig(data) {
    let scaleMin = (typeof data.scaleMin === 'number' ? data.scaleMin : 0.25);
    let scaleMax = (typeof data.scaleMax === 'number' ? data.scaleMax : 1.0);
    const scaleStep = (typeof data.scaleStep === 'number' ? data.scaleStep : 0);
    const pyrRatio = (typeof data.pyrRatio === 'number' ? data.pyrRatio : 0.0);

    scaleMin = Math.max(0.05, Math.min(2.0, scaleMin));
    scaleMax = Math.max(0.05, Math.min(2.0, scaleMax));
    if (scaleMin > scaleMax) {
        const tmp = scaleMin; scaleMin = scaleMax; scaleMax = tmp;
    }

    const scales = [];
    if (pyrRatio > 0 && pyrRatio < 1) {
        // Geometrik (piramit) örnekleme
        let s = scaleMax;
        const visited = new Set();
        while (s >= scaleMin - 1e-6) {
            const sv = Math.max(scaleMin, Math.min(scaleMax, s));
            const key = sv.toFixed(4);
            if (!visited.has(key)) {
                visited.add(key);
                scales.push(sv);
            }
            s *= pyrRatio;
        }
        if (scaleMin <= 1.0 && 1.0 <= scaleMax) {
            const k = (1.0).toFixed(4);
            if (!visited.has(k)) scales.push(1.0);
        }
        scales.sort((a, b) => b - a);
    } else if (scaleStep > 0) {
        // Lineer örnekleme
        for (let s = scaleMin; s <= scaleMax + 1e-9; s += scaleStep) {
            scales.push(Number(s.toFixed(4)));
        }
    } else {
        // Varsayılan
        const def = [1.0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25];
        for (const s of def) if (s >= scaleMin && s <= scaleMax) scales.push(s);
    }

    const scaleStr = `${Math.min(...scales).toFixed(2)}–${Math.max(...scales).toFixed(2)} x ${scales.length} seviye`;
    return { scales, scaleStr };
}

// -------------------------------------------------
// ŞABLONLARI YÜKLE
// -------------------------------------------------
async function loadTemplatesBase(imageList) {
    for (const t of templates) {
        if (t.mat) t.mat.delete();
        if (t.tmpResult) t.tmpResult.delete();
    }
    templates = [];
    foundCounts = {};

    if (!imageList.length) return 0;

    for (const filename of imageList) {
        const url = REPO_PATH + filename;

        const colorMat = await fetchImageAsMat(url);
        const baseGray = new cv.Mat();
        cv.cvtColor(colorMat, baseGray, cv.COLOR_RGBA2GRAY);
        colorMat.delete();

        let proc = baseGray;
        if (MODE === 'edges') {
            const blur = new cv.Mat();
            cv.GaussianBlur(baseGray, blur, new cv.Size(3, 3), 0);
            const edges = new cv.Mat();
            cv.Canny(blur, edges, EDGE_T1, EDGE_T2);
            blur.delete();
            baseGray.delete();
            proc = edges;
        }

        const w = proc.cols, h = proc.rows;
        if (w >= MIN_TEMPLATE_SIZE && h >= MIN_TEMPLATE_SIZE) {
            templates.push({
                name: filename,
                mat: proc, 
                w,
                h,
                tmpResult: null,
                cooldown: 0
            });
            foundCounts[filename] = 0;
        } else {
            proc.delete();
        }
    }
    return templates.length;
}

async function fetchImageAsMat(url) {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`Resim indirilemedi: ${url}`);
    const blob = await resp.blob();
    const bmp = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bmp, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const mat = cv.matFromImageData(imageData);
    if (typeof bmp.close === 'function') bmp.close();
    return mat;
}

// -------------------------------------------------
// TARAMA (GÖRÜNTÜ PİRAMİDİ + ID STABİLİZASYONU)
// -------------------------------------------------
function performScan(imageData) {
    frameCounter++;

    let scene = null;
    let sceneGray = null;
    let sceneProc = null; // 1.0x sahnemiz
    const scenePyramid = []; // Küçültülmüş sahneler

    try {
        // --- 1. Ana Sahneyi Hazırla (1.0x) ---
        scene = cv.matFromImageData(imageData);
        sceneGray = new cv.Mat();
        cv.cvtColor(scene, sceneGray, cv.COLOR_RGBA2GRAY);
        scene.delete();
        scene = null;

        if (MODE === 'edges') {
            const blur = new cv.Mat();
            cv.GaussianBlur(sceneGray, blur, new cv.Size(3, 3), 0);
            const edges = new cv.Mat();
            cv.Canny(blur, edges, EDGE_T1, EDGE_T2);
            blur.delete();
            sceneProc = edges;
            sceneGray.delete();
            sceneGray = null; // Kenar modunda da gray mat'ı sildikten sonra null yap
        } else {
            sceneProc = sceneGray; 
            // KRİTİK DÜZELTME: Sahipliği devret ve null yap
            sceneGray = null;
        }

        // --- 2. Görüntü Piramidini Oluştur ---
        scenePyramid.push({ mat: sceneProc, scale: 1.0 });

        const scalesToBuild = SCALES.filter(s => Math.abs(s - 1.0) > 1e-6);
        
        for (const s of scalesToBuild) {
            const sw = Math.max(1, Math.floor(sceneProc.cols * s));
            const sh = Math.max(1, Math.floor(sceneProc.rows * s));

            if (sw < MIN_TEMPLATE_SIZE || sh < MIN_TEMPLATE_SIZE) continue;

            const scaledScene = new cv.Mat();
            const interp = (s < 1.0) ? cv.INTER_AREA : cv.INTER_CUBIC;
            cv.resize(sceneProc, scaledScene, new cv.Size(sw, sh), 0, 0, interp);
            
            scenePyramid.push({ mat: scaledScene, scale: s });
        }

        // --- 3. Piramit Üzerinde Eşleştirme Yap ---
        const tPart = frameCounter % TEMPLATE_PARTITIONS;
        let frameBestScore = -1;

        const gridSnap = 4; // 4 piksellik ızgara
        const scaleSnap = 0.02; // 0.02 ölçek adımı

        for (let i = 0; i < templates.length; i++) {
            if ((i % TEMPLATE_PARTITIONS) !== tPart) continue;
            const tpl = templates[i]; 

            if (foundCounts[tpl.name] >= MAX_HITS_PER_TEMPLATE) continue;
            if (tpl.cooldown > 0) {
                tpl.cooldown--;
                continue;
            }

            let best = null;
            let bestScore = -1;
            let bestScale = 1.0; 

            for (const level of scenePyramid) {
                const currentSceneMat = level.mat;
                const currentScale = level.scale;

                const res = matchAt1x(currentSceneMat, tpl); 

                if (res && res.score > bestScore) {
                    bestScore = res.score;
                    best = res;
                    bestScale = currentScale;
                    // Hız için erken durdurma:
                    if (bestScore >= THRESHOLD) break; 
                }
            }

            if (best && bestScore >= THRESHOLD) {
                const cnt = (foundCounts[tpl.name] || 0) + 1;
                foundCounts[tpl.name] = cnt;
                tpl.cooldown = COOLDOWN_FRAMES;

                const originalX = Math.round(best.x / bestScale);
                const originalY = Math.round(best.y / bestScale);
                const originalW = Math.round(best.w / bestScale);
                const originalH = Math.round(best.h / bestScale);
                
                const stableX = Math.round(originalX / gridSnap) * gridSnap;
                const stableY = Math.round(originalY / gridSnap) * gridSnap;
                const stableScale = Math.round(bestScale / scaleSnap) * scaleSnap;
                
                const foundId = `${tpl.name}-${stableX}-${stableY}-${stableScale.toFixed(2)}`;
                
                self.postMessage({
                    type: 'match',
                    match: {
                        name: tpl.name,
                        x: originalX, 
                        y: originalY, 
                        id: foundId, 
                        score: bestScore,
                        scorePercent: Math.round(bestScore * 100),
                        threshold: THRESHOLD,
                        scale: bestScale, 
                        w: originalW, 
                        h: originalH, 
                        foundCount: cnt
                    }
                });
            }

            if (best && bestScore > frameBestScore) frameBestScore = bestScore;
        }
        
        if (DEBUG && frameBestScore >= 0) {
            try { console.log(`Worker: frame#${frameCounter} bestScore=${frameBestScore.toFixed(3)}`); } catch (_) {}
        }

    } catch (e) {
        console.error("Worker: tarama hatası:", e);
    } finally {
        // --- 4. Belleği Temizle ---
        for (const level of scenePyramid) {
            if (level.scale !== 1.0 && level.mat) {
                level.mat.delete();
            }
        }
        if (sceneProc) sceneProc.delete();
        if (scene) scene.delete();
        // Artık 'sceneGray' null olduğu için bu kontrol güvenli
        if (sceneGray) sceneGray.delete();
    }
}

// 1x eşleştirme
function matchAt1x(sceneMat, tpl) {
    if (tpl.w > sceneMat.cols || tpl.h > sceneMat.rows) return null;

    const expCols = sceneMat.cols - tpl.w + 1;
    const expRows = sceneMat.rows - tpl.h + 1;
    if (expCols <= 0 || expRows <= 0) return null;

    if (!tpl.tmpResult || tpl.tmpResult.cols !== expCols || tpl.tmpResult.rows !== expRows) {
        if (tpl.tmpResult) tpl.tmpResult.delete();
        tpl.tmpResult = new cv.Mat(expRows, expCols, cv.CV_32FC1);
    }

    cv.matchTemplate(sceneMat, tpl.mat, tpl.tmpResult, MATCH_METHOD);
    const mm = cv.minMaxLoc(tpl.tmpResult);

    return {
        x: mm.maxLoc.x,
        y: mm.maxLoc.y,
        score: mm.maxVal,
        w: tpl.w,
        h: tpl.h
    };
}