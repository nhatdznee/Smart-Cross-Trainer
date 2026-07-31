import { connectGanCube, GanCubeState } from 'gan-web-bluetooth';
// qysc-web sẽ được import động nếu cần
// import { CrossTrainer } from 'rubiks-cross-trainer'; // sẽ lỗi nếu import trực tiếp, phải dynamic import

// --- DOM refs ---
const btnConnect = document.getElementById('btnConnect');
const btnScramble = document.getElementById('btnScramble');
const btnReset = document.getElementById('btnReset');
const statusEl = document.getElementById('status');
const timerEl = document.getElementById('timer');
const tpsEl = document.getElementById('tps');
const moveCountEl = document.getElementById('moveCount');
const optimalMovesEl = document.getElementById('optimalMoves');
const crossStatusEl = document.getElementById('crossStatus');
const scrambleTextEl = document.getElementById('scrambleText');
const logList = document.getElementById('logList');

// --- State ---
let cubeConnection = null;
let isConnected = false;
let isSolving = false;
let moveCount = 0;
let startTime = 0;
let timerInterval = null;
let currentScramble = '';
let optimalMoves = 0;
let crossSolved = false;
let cubeType = null; // 'gan' or 'qiyi'

// --- Cross Trainer (sẽ được import động) ---
let trainer = null;

// --- cubing.js 3D ---
let twistyPlayer = null;

// Khởi tạo cubing.js player
async function initCube3D() {
    if (typeof TwistyPlayer !== 'undefined') {
        try {
            twistyPlayer = new TwistyPlayer({
                puzzle: '3x3x3',
                background: 'none',
                control: 'none',
                visualization: '3D',
                tempo: 0
            });
            const container = document.getElementById('cubeContainer');
            container.innerHTML = '';
            container.appendChild(twistyPlayer);
            return true;
        } catch (e) {
            console.warn('Lỗi khởi tạo cubing.js:', e);
            return false;
        }
    }
    return false;
}

// Hàm này sẽ được gọi khi trang tải
async function init() {
    // Thử load cubing.js
    await initCube3D();
    // Nếu không có TwistyPlayer, hiển thị thông báo
    if (!twistyPlayer) {
        document.getElementById('cubeContainer').innerHTML = '<p style="color: #888;">Không thể load cubing.js</p>';
    }
}

// --- Helper: cập nhật trạng thái cube 3D ---
function updateCube3D(facelets) {
    if (!twistyPlayer) return;
    try {
        twistyPlayer.experimentalSetState(facelets);
    } catch (e) {
        console.warn('Không thể cập nhật 3D:', e);
    }
}

// --- Helper: cập nhật thống kê ---
function updateStats() {
    if (startTime > 0 && isSolving) {
        const elapsed = (Date.now() - startTime) / 1000;
        timerEl.textContent = elapsed.toFixed(2);
        if (moveCount > 0 && elapsed > 0) {
            tpsEl.textContent = (moveCount / elapsed).toFixed(2);
        }
    }
    moveCountEl.textContent = moveCount;
    optimalMovesEl.textContent = optimalMoves || '?';
    crossStatusEl.textContent = crossSolved ? '✅ Hoàn thành!' : '🔴 Chưa hoàn thành';
    crossStatusEl.style.color = crossSolved ? '#00b894' : '#e17055';
}

// --- Helper: log ---
function addLog(message, time, moves) {
    const li = document.createElement('li');
    if (time !== undefined && moves !== undefined) {
        li.innerHTML = `<span class="time">${time.toFixed(2)}s</span> - ${moves} bước - ${message}`;
    } else {
        li.textContent = message;
    }
    logList.prepend(li);
    if (logList.children.length > 50) logList.removeChild(logList.lastChild);
}

// --- Kiểm tra Cross hoàn thành ---
function checkCrossSolved(facelets) {
    // Kiểm tra mặt D (chỉ số 27-35) và các cạnh tầng dưới
    const dFace = facelets.slice(27, 36);
    const allD = dFace.every(c => c === 'D');
    if (!allD) return false;
    
    // Kiểm tra 4 cạnh dưới: vị trí 10, 12, 19, 21
    const centers = {
        U: facelets[4], R: facelets[13], F: facelets[22], 
        D: facelets[31], L: facelets[40], B: facelets[49]
    };
    const edges = [
        { pos: 10, color: centers.B },
        { pos: 12, color: centers.L },
        { pos: 19, color: centers.R },
        { pos: 21, color: centers.F }
    ];
    return edges.every(e => facelets[e.pos] === e.color);
}

// --- Xử lý nước đi từ cube ---
function handleMove(move, facelets) {
    if (!isSolving) return;
    moveCount++;
    
    if (facelets) {
        updateCube3D(facelets);
        crossSolved = checkCrossSolved(facelets);
        if (crossSolved) {
            isSolving = false;
            if (timerInterval) {
                clearInterval(timerInterval);
                timerInterval = null;
            }
            const elapsed = (Date.now() - startTime) / 1000;
            addLog(`🎉 Cross hoàn thành!`, elapsed, moveCount);
            crossStatusEl.textContent = '✅ Hoàn thành!';
            crossStatusEl.style.color = '#00b894';
            btnScramble.disabled = false;
            btnReset.disabled = false;
        }
    }
    updateStats();
}

// --- Kết nối GAN Cube ---
async function connectGan() {
    try {
        const conn = await connectGanCube();
        cubeConnection = conn;
        cubeType = 'gan';
        isConnected = true;
        statusEl.textContent = '✅ Đã kết nối GAN';
        statusEl.style.color = '#00b894';
        btnConnect.textContent = '🔌 Ngắt kết nối';
        btnScramble.disabled = false;
        btnReset.disabled = false;
        
        conn.events$.subscribe((event) => {
            if (event.state === GanCubeState.MOVED) {
                const facelets = event.facelets;
                handleMove(event.move, facelets);
            } else if (event.state === GanCubeState.DISCONNECTED) {
                disconnectCube();
            }
        });
        
        const initialState = await conn.getState();
        if (initialState && initialState.facelets) {
            updateCube3D(initialState.facelets);
        }
        return true;
    } catch (error) {
        console.error('Lỗi kết nối GAN:', error);
        statusEl.textContent = '❌ Lỗi kết nối GAN';
        statusEl.style.color = '#e17055';
        return false;
    }
}

// --- Kết nối QiYi Cube ---
async function connectQiyi() {
    try {
        const { connectQiyiCube } = await import('qysc-web');
        const macStr = prompt('Nhập địa chỉ MAC của QiYi Cube\nXem tại chrome://bluetooth-internals/#devices');
        if (!macStr) return false;
        const conn = await connectQiyiCube(macStr);
        cubeConnection = conn;
        cubeType = 'qiyi';
        isConnected = true;
        statusEl.textContent = '✅ Đã kết nối QiYi';
        statusEl.style.color = '#00b894';
        btnConnect.textContent = '🔌 Ngắt kết nối';
        btnScramble.disabled = false;
        btnReset.disabled = false;
        
        conn.events$.subscribe((event) => {
            if (event.type === 'move') {
                handleMove(event.move, event.facelets);
            } else if (event.type === 'disconnected') {
                disconnectCube();
            }
        });
        
        const state = await conn.getState();
        if (state && state.facelets) {
            updateCube3D(state.facelets);
        }
        return true;
    } catch (error) {
        console.error('Lỗi kết nối QiYi:', error);
        statusEl.textContent = '❌ Lỗi kết nối QiYi';
        statusEl.style.color = '#e17055';
        return false;
    }
}

// --- Ngắt kết nối ---
function disconnectCube() {
    if (cubeConnection) {
        try { cubeConnection.disconnect(); } catch (e) {}
        cubeConnection = null;
    }
    isConnected = false;
    cubeType = null;
    statusEl.textContent = '⛔ Đã ngắt kết nối';
    statusEl.style.color = '#e17055';
    btnConnect.textContent = '🔌 Kết nối Cube';
    btnScramble.disabled = true;
    btnReset.disabled = true;
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    isSolving = false;
    moveCount = 0;
    startTime = 0;
    updateStats();
}

// --- Tạo scramble Cross mới ---
async function generateScramble() {
    // Import trainer nếu chưa có
    if (!trainer) {
        try {
            const module = await import('rubiks-cross-trainer');
            trainer = new module.CrossTrainer();
        } catch (e) {
            console.error('Không thể load rubiks-cross-trainer:', e);
            addLog('❌ Không thể load thư viện trainer');
            return;
        }
    }
    const result = trainer.generate();
    currentScramble = result.scramble;
    optimalMoves = result.crossMoves || result.solution.split(' ').length;
    scrambleTextEl.textContent = currentScramble;
    optimalMovesEl.textContent = optimalMoves;
    
    if (twistyPlayer) {
        try {
            twistyPlayer.experimentalSetState('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB');
            const moves = currentScramble.split(' ');
            for (const m of moves) {
                twistyPlayer.experimentalApplyMove(m);
            }
        } catch (e) {
            console.warn('Lỗi áp dụng scramble 3D:', e);
        }
    }
    
    isSolving = true;
    crossSolved = false;
    moveCount = 0;
    startTime = Date.now();
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(updateStats, 100);
    updateStats();
    crossStatusEl.textContent = '⏳ Đang giải...';
    crossStatusEl.style.color = '#fdcb6e';
    btnScramble.disabled = true;
    btnReset.disabled = true;
    addLog(`🔄 Scramble mới: ${currentScramble} (tối ưu ${optimalMoves} bước)`);
}

// --- Reset cube về solved ---
async function resetCube() {
    if (!isConnected || !cubeConnection) return;
    try {
        if (cubeType === 'gan') {
            await cubeConnection.reset();
        } else if (cubeType === 'qiyi') {
            await cubeConnection.reset();
        }
        if (twistyPlayer) {
            twistyPlayer.experimentalSetState('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB');
        }
        addLog('🔄 Đã reset cube');
    } catch (e) {
        console.warn('Reset lỗi:', e);
    }
}

// --- Xử lý nút kết nối ---
btnConnect.addEventListener('click', async () => {
    if (isConnected) {
        disconnectCube();
        return;
    }
    const choice = confirm('Nhấn OK cho GAN Cube, Cancel cho QiYi Cube');
    let success = false;
    if (choice) {
        success = await connectGan();
    } else {
        success = await connectQiyi();
    }
    if (!success && !isConnected) {
        statusEl.textContent = '❌ Kết nối thất bại';
        statusEl.style.color = '#e17055';
    }
});

// --- Xử lý nút Scramble ---
btnScramble.addEventListener('click', generateScramble);

// --- Xử lý nút Reset ---
btnReset.addEventListener('click', resetCube);

// --- Khởi tạo ---
init();
updateStats();
addLog('🚀 Ứng dụng đã sẵn sàng. Kết nối Smart Cube để bắt đầu!');
console.log('🧩 Smart Cross Trainer đã khởi động!');
