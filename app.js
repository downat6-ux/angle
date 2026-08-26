/**
 * ==========================================================================
 * ANGLE GUESS MASTER (각도 어림 마스터)
 * Complete Logic, Canvas Rendering Engine, Sound Synthesizer & Game State
 * ==========================================================================
 */

(function () {
  'use strict';

  // ==========================================
  // 1. SOUND SYNTHESIZER (Web Audio API)
  // ==========================================
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    init() {
      if (!this.ctx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
          this.ctx = new AudioContext();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    playTone(freq, type = 'sine', duration = 0.15, gainVal = 0.15) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      try {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

        gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + duration);
      } catch (e) {
        console.error(e);
      }
    }

    playClick() {
      this.playTone(800, 'sine', 0.05, 0.08);
    }

    playKeyTap() {
      this.playTone(600, 'sine', 0.04, 0.05);
    }

    playPerfect() {
      if (!this.enabled) return;
      this.init();
      // Arpeggio C6 - E6 - G6 - C7
      const notes = [1046.5, 1318.5, 1567.98, 2093.0];
      notes.forEach((freq, i) => {
        setTimeout(() => {
          this.playTone(freq, 'triangle', 0.35, 0.18);
        }, i * 65);
      });
    }

    playGood() {
      if (!this.enabled) return;
      this.init();
      // Pleasant double chime G5 - C6
      const notes = [783.99, 1046.5];
      notes.forEach((freq, i) => {
        setTimeout(() => {
          this.playTone(freq, 'sine', 0.25, 0.15);
        }, i * 90);
      });
    }

    playMiss() {
      if (!this.enabled) return;
      this.init();
      // Low buzz
      this.playTone(180, 'sawtooth', 0.3, 0.12);
    }

    playHeartLost() {
      if (!this.enabled) return;
      this.init();
      this.playTone(220, 'square', 0.18, 0.15);
      setTimeout(() => this.playTone(160, 'square', 0.25, 0.15), 100);
    }

    playGameOver() {
      if (!this.enabled) return;
      this.init();
      const notes = [523.25, 493.88, 440.0, 392.0, 349.23];
      notes.forEach((freq, i) => {
        setTimeout(() => {
          this.playTone(freq, 'triangle', 0.35, 0.15);
        }, i * 110);
      });
    }

    playFanfare() {
      if (!this.enabled) return;
      this.init();
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, i) => {
        setTimeout(() => {
          this.playTone(freq, 'triangle', 0.5, 0.15);
        }, i * 70);
      });
    }
  }

  const audio = new SoundFX();

  // ==========================================
  // 2. CONFIGURATION & STATE
  // ==========================================
  const State = {
    // Mode: 'practice' | 'ten_rounds' | 'time_attack' | 'survival'
    mode: 'practice',
    // Phase: 'waiting_input' | 'showing_result' | 'game_over'
    phase: 'waiting_input',

    // Settings
    settings: {
      angleRange: '0-180', // '0-180', '0-360', '0-90', '90-180'
      baseRotation: 'fixed', // 'fixed' (horizontal), 'random'
      showProtractor: false,
      showHint90: false,
      sound: true,
      theme: 'dark'
    },

    // Current Question Data
    currentAngle: 60, // Target angle in degrees
    baseAngle: 0,     // Base ray rotation offset in degrees
    userGuess: null,  // User's submitted angle in degrees
    lastError: null,

    // Session Statistics
    roundNumber: 1,
    totalRoundsInMode: 10,
    score: 0,
    streak: 0,
    maxStreak: 0,
    perfectCount: 0,
    errorHistory: [],
    roundHistory: [],

    // Time Attack Specifics
    timeLimit: 60,
    timeLeft: 60,
    timerInterval: null,

    // Survival Specifics
    maxHearts: 3,
    heartsLeft: 3
  };

  // High Scores Storage Keys
  const STORAGE_PREFIX = 'AGM_';
  const HighScores = {
    getTenScore: () => JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'ten') || 'null'),
    setTenScore: (data) => localStorage.setItem(STORAGE_PREFIX + 'ten', JSON.stringify(data)),

    getTimeScore: () => JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'time') || 'null'),
    setTimeScore: (data) => localStorage.setItem(STORAGE_PREFIX + 'time', JSON.stringify(data)),

    getSurvScore: () => JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'surv') || 'null'),
    setSurvScore: (data) => localStorage.setItem(STORAGE_PREFIX + 'surv', JSON.stringify(data)),

    clearAll: () => {
      localStorage.removeItem(STORAGE_PREFIX + 'ten');
      localStorage.removeItem(STORAGE_PREFIX + 'time');
      localStorage.removeItem(STORAGE_PREFIX + 'surv');
    }
  };

  // ==========================================
  // 3. DOM ELEMENTS
  // ==========================================
  const DOM = {
    // Nav & HUD
    modeTabs: document.querySelectorAll('.mode-tab'),
    hudRoundBox: document.getElementById('hudRoundBox'),
    hudRound: document.getElementById('hudRound'),
    hudScore: document.getElementById('hudScore'),
    hudStreak: document.getElementById('hudStreak'),
    hudAvgError: document.getElementById('hudAvgError'),
    hudTimerBox: document.getElementById('hudTimerBox'),
    hudTimer: document.getElementById('hudTimer'),
    timerBar: document.getElementById('timerBar'),
    hudHeartsBox: document.getElementById('hudHeartsBox'),
    heartsList: document.getElementById('heartsList'),

    // Canvas
    canvasWrapper: document.getElementById('canvasWrapper'),
    canvas: document.getElementById('angleCanvas'),
    angleTypeBadge: document.getElementById('angleTypeBadge'),
    angleTypeName: document.getElementById('angleTypeName'),
    feedbackOverlay: document.getElementById('feedbackOverlay'),
    feedbackBadge: document.getElementById('feedbackBadge'),
    fbUserVal: document.getElementById('fbUserVal'),
    fbActualVal: document.getElementById('fbActualVal'),
    fbErrorVal: document.getElementById('fbErrorVal'),
    fbPtsVal: document.getElementById('fbPtsVal'),

    // Canvas Tools
    hint90Btn: document.getElementById('hint90Btn'),
    protractorBtn: document.getElementById('protractorBtn'),
    rotationToggleBtn: document.getElementById('rotationToggleBtn'),
    rotationBtnText: document.getElementById('rotationBtnText'),

    // Input & Actions
    guessForm: document.getElementById('guessForm'),
    angleInput: document.getElementById('angleInput'),
    clearInputBtn: document.getElementById('clearInputBtn'),
    submitBtn: document.getElementById('submitBtn'),
    nextBtn: document.getElementById('nextBtn'),

    // Quick Helpers & Keypad
    quickDegBtns: document.querySelectorAll('.quick-deg-btn'),
    toggleNumpadBtn: document.getElementById('toggleNumpadBtn'),
    virtualKeypad: document.getElementById('virtualKeypad'),
    keyBtns: document.querySelectorAll('.key-btn'),

    // Header Buttons
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    soundIcon: document.getElementById('soundIcon'),
    settingsBtn: document.getElementById('settingsBtn'),
    guideBtn: document.getElementById('guideBtn'),
    hallOfFameBtn: document.getElementById('hallOfFameBtn'),

    // Modals
    summaryModal: document.getElementById('summaryModal'),
    settingsModal: document.getElementById('settingsModal'),
    guideModal: document.getElementById('guideModal'),
    hallOfFameModal: document.getElementById('hallOfFameModal'),

    // Summary Modal Elements
    resultRankBadge: document.getElementById('resultRankBadge'),
    resultTitle: document.getElementById('resultTitle'),
    resultSubtitle: document.getElementById('resultSubtitle'),
    resTotalScore: document.getElementById('resTotalScore'),
    resAvgError: document.getElementById('resAvgError'),
    resMaxStreak: document.getElementById('resMaxStreak'),
    resPerfectCount: document.getElementById('resPerfectCount'),
    roundsHistoryList: document.getElementById('roundsHistoryList'),
    modalPlayAgainBtn: document.getElementById('modalPlayAgainBtn'),
    modalChangeModeBtn: document.getElementById('modalChangeModeBtn'),

    // Settings Pills
    angleRangePills: document.getElementById('angleRangePills'),
    baseRotationPills: document.getElementById('baseRotationPills'),
    soundSettingPills: document.getElementById('soundSettingPills'),
    themePills: document.getElementById('themePills'),

    // Records
    recTenScore: document.getElementById('recTenScore'),
    recTenDetail: document.getElementById('recTenDetail'),
    recTimeScore: document.getElementById('recTimeScore'),
    recTimeDetail: document.getElementById('recTimeDetail'),
    recSurvScore: document.getElementById('recSurvScore'),
    recSurvDetail: document.getElementById('recSurvDetail'),
    resetRecordsBtn: document.getElementById('resetRecordsBtn')
  };

  // ==========================================
  // 4. CANVAS RENDERING ENGINE
  // ==========================================
  const ctx = DOM.canvas.getContext('2d');
  let dpr = window.devicePixelRatio || 1;
  let canvasWidth = 0;
  let canvasHeight = 0;

  function resizeCanvas() {
    dpr = window.devicePixelRatio || 1;
    const rect = DOM.canvasWrapper.getBoundingClientRect();
    canvasWidth = rect.width;
    canvasHeight = rect.height;

    DOM.canvas.width = canvasWidth * dpr;
    DOM.canvas.height = canvasHeight * dpr;
    DOM.canvas.style.width = canvasWidth + 'px';
    DOM.canvas.style.height = canvasHeight + 'px';

    ctx.scale(dpr, dpr);
    renderCanvas();
  }

  window.addEventListener('resize', resizeCanvas);

  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function getAngleTypeInfo(deg) {
    if (deg < 90) return { name: '예각 (Acute, <90°)', color: '#38bdf8' };
    if (deg === 90) return { name: '직각 (Right, 90°)', color: '#10b981' };
    if (deg < 180) return { name: '둔각 (Obtuse, 90°~180°)', color: '#f59e0b' };
    if (deg === 180) return { name: '평각 (Straight, 180°)', color: '#a855f7' };
    return { name: '우각 (Reflex, >180°)', color: '#ec4899' };
  }

  /**
   * Main Render Function for Canvas
   */
  function renderCanvas() {
    if (!ctx || canvasWidth === 0) return;

    ctx.save();
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const isLight = document.body.classList.contains('theme-light');
    const centerX = canvasWidth / 2;
    // Lower center slightly for better vertical balance if angle < 180
    const centerY = State.settings.angleRange === '0-360' ? canvasHeight * 0.5 : canvasHeight * 0.56;
    const rayLength = Math.min(canvasWidth, canvasHeight) * 0.38;
    const arcRadius = rayLength * 0.42;

    const baseRad = degToRad(State.baseAngle);
    const targetRad = degToRad(State.baseAngle + State.currentAngle);

    // 1. Draw 90° Hint Guideline (if active)
    if (State.settings.showHint90) {
      drawHint90(centerX, centerY, rayLength, baseRad, isLight);
    }

    // 2. Draw Virtual Protractor (if active)
    if (State.settings.showProtractor) {
      drawVirtualProtractor(centerX, centerY, rayLength * 1.08, baseRad, isLight);
    }

    // 3. Draw Angle Sector Fill & Arc
    drawAngleSector(centerX, centerY, arcRadius, baseRad, targetRad, isLight);

    // 4. Draw Base Ray
    drawRay(centerX, centerY, rayLength, baseRad, isLight ? '#1e293b' : '#f8fafc', 3.5, true);

    // 5. Draw Target Ray (The actual angle ray)
    const targetColor = (State.phase === 'showing_result') ? '#10b981' : (isLight ? '#0284c7' : '#38bdf8');
    drawRay(centerX, centerY, rayLength, targetRad, targetColor, 3.5, true);

    // 6. Draw User Guess Ray (if showing result)
    if (State.phase === 'showing_result' && State.userGuess !== null) {
      const userRad = degToRad(State.baseAngle + State.userGuess);
      drawUserGuessRay(centerX, centerY, rayLength * 0.95, userRad, isLight);
    }

    // 7. Draw Vertex Point at Center
    drawVertex(centerX, centerY, isLight);

    ctx.restore();
  }

  function drawRay(x, y, length, rad, color, width = 3, hasArrow = true) {
    const endX = x + length * Math.cos(-rad);
    const endY = y + length * Math.sin(-rad); // Note standard math: -sin for canvas inverted Y

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';

    // Glow effect
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Arrowhead
    if (hasArrow) {
      const arrowSize = 10;
      const angle = -rad;
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(
        endX - arrowSize * Math.cos(angle - Math.PI / 7),
        endY - arrowSize * Math.sin(angle - Math.PI / 7)
      );
      ctx.lineTo(
        endX - arrowSize * Math.cos(angle + Math.PI / 7),
        endY - arrowSize * Math.sin(angle + Math.PI / 7)
      );
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawVertex(x, y, isLight) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = isLight ? '#0f172a' : '#ffffff';
    ctx.shadowColor = 'rgba(56, 189, 248, 0.6)';
    ctx.shadowBlur = 10;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.restore();
  }

  function drawAngleSector(x, y, radius, startRad, endRad, isLight) {
    ctx.save();

    // In standard canvas coords where Y is flipped:
    // start angle is -startRad, end angle is -endRad, counterclockwise=true
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, radius, -startRad, -endRad, true);
    ctx.closePath();

    // Sector Gradient Fill
    const grad = ctx.createRadialGradient(x, y, 5, x, y, radius);
    if (State.phase === 'showing_result') {
      grad.addColorStop(0, 'rgba(16, 185, 129, 0.45)');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0.08)');
    } else {
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.4)');
      grad.addColorStop(1, 'rgba(129, 140, 248, 0.08)');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    // Arc Line
    ctx.beginPath();
    ctx.arc(x, y, radius, -startRad, -endRad, true);
    ctx.strokeStyle = State.phase === 'showing_result' ? '#10b981' : '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 6;
    ctx.stroke();

    ctx.restore();
  }

  function drawHint90(x, y, length, baseRad, isLight) {
    const hintRad = baseRad + Math.PI / 2;
    const endX = x + length * 0.9 * Math.cos(-hintRad);
    const endY = y + length * 0.9 * Math.sin(-hintRad);

    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = isLight ? 'rgba(239, 68, 68, 0.7)' : 'rgba(244, 63, 94, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Draw little right-angle square symbol
    const sqSize = 16;
    const p1X = x + sqSize * Math.cos(-baseRad);
    const p1Y = y + sqSize * Math.sin(-baseRad);
    const p2X = p1X + sqSize * Math.cos(-hintRad);
    const p2Y = p1Y + sqSize * Math.sin(-hintRad);
    const p3X = x + sqSize * Math.cos(-hintRad);
    const p3Y = y + sqSize * Math.sin(-hintRad);

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(p1X, p1Y);
    ctx.lineTo(p2X, p2Y);
    ctx.lineTo(p3X, p3Y);
    ctx.stroke();

    // Label
    ctx.fillStyle = '#f43f5e';
    ctx.font = '600 11px Pretendard';
    ctx.fillText('90° 기준선', endX + 8, endY - 6);
    ctx.restore();
  }

  function drawUserGuessRay(x, y, length, userRad, isLight) {
    const endX = x + length * Math.cos(-userRad);
    const endY = y + length * Math.sin(-userRad);

    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 8;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Draw User Angle Arc (Thin outer dashed arc)
    const arcR = length * 0.55;
    ctx.beginPath();
    ctx.arc(x, y, arcR, -degToRad(State.baseAngle), -userRad, true);
    ctx.stroke();

    // User label at ray end
    ctx.setLineDash([]);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 13px "JetBrains Mono"';
    ctx.shadowBlur = 4;
    ctx.fillText(`${State.userGuess}° (내 답)`, endX + 6, endY - 6);

    ctx.restore();
  }

  function drawVirtualProtractor(x, y, radius, baseRad, isLight) {
    ctx.save();

    // Protractor semi-circle or full-circle background
    const isFull = State.settings.angleRange === '0-360';
    ctx.beginPath();
    if (isFull) {
      ctx.arc(x, y, radius, 0, Math.PI * 2);
    } else {
      ctx.arc(x, y, radius, -baseRad, -(baseRad + Math.PI), true);
      ctx.closePath();
    }
    ctx.fillStyle = isLight ? 'rgba(241, 245, 249, 0.75)' : 'rgba(15, 23, 42, 0.75)';
    ctx.fill();
    ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.25)' : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Inner concentric ring
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.85, 0, Math.PI * 2);
    ctx.strokeStyle = isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)';
    ctx.stroke();

    // Ticks & Labels
    const maxDeg = isFull ? 360 : 180;
    for (let d = 0; d <= maxDeg; d += (d % 10 === 0 ? 10 : 5)) {
      const curRad = baseRad + degToRad(d);
      const isMajor = d % 30 === 0;
      const isTen = d % 10 === 0;

      const tickLen = isMajor ? 14 : isTen ? 9 : 5;
      const outerR = radius;
      const innerR = radius - tickLen;

      const x1 = x + innerR * Math.cos(-curRad);
      const y1 = y + innerR * Math.sin(-curRad);
      const x2 = x + outerR * Math.cos(-curRad);
      const y2 = y + outerR * Math.sin(-curRad);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = isMajor
        ? (isLight ? '#0f172a' : '#ffffff')
        : (isLight ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.4)');
      ctx.lineWidth = isMajor ? 1.5 : 1;
      ctx.stroke();

      // Degree Text Label on major ticks
      if (isMajor && d > 0 && d < maxDeg) {
        const textR = radius - 24;
        const tx = x + textR * Math.cos(-curRad);
        const ty = y + textR * Math.sin(-curRad);

        ctx.fillStyle = isLight ? '#334155' : '#94a3b8';
        ctx.font = '600 10px "JetBrains Mono"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${d}°`, tx, ty);
      }
    }

    ctx.restore();
  }

  // ==========================================
  // 5. GAME ENGINE & LOGIC
  // ==========================================

  function generateRandomAngle() {
    const range = State.settings.angleRange;
    let min = 10;
    let max = 170;

    if (range === '0-90') {
      min = 8;
      max = 85;
    } else if (range === '90-180') {
      min = 95;
      max = 175;
    } else if (range === '0-360') {
      min = 10;
      max = 350;
    }

    // Generate random angle in [min, max], avoiding exact matches to previous
    let angle = Math.floor(Math.random() * (max - min + 1)) + min;
    while (angle === State.currentAngle) {
      angle = Math.floor(Math.random() * (max - min + 1)) + min;
    }

    // Base Ray Rotation
    let base = 0;
    if (State.settings.baseRotation === 'random') {
      base = Math.floor(Math.random() * 360);
    }

    return { angle, base };
  }

  function startNewRound() {
    State.phase = 'waiting_input';
    const { angle, base } = generateRandomAngle();
    State.currentAngle = angle;
    State.baseAngle = base;
    State.userGuess = null;
    State.lastError = null;

    // Reset UI Elements
    DOM.angleInput.value = '';
    DOM.angleInput.disabled = false;
    DOM.submitBtn.style.display = 'inline-flex';
    DOM.nextBtn.style.display = 'none';
    DOM.feedbackOverlay.classList.remove('show');

    // Update Badge
    const typeInfo = getAngleTypeInfo(State.currentAngle);
    DOM.angleTypeName.textContent = '각도를 맞춰보세요';
    DOM.angleTypeBadge.style.color = 'var(--primary)';

    // Update HUD
    updateHUD();

    // Render Canvas
    renderCanvas();

    // Autofocus input
    setTimeout(() => {
      DOM.angleInput.focus();
    }, 50);
  }

  function submitGuess() {
    if (State.phase !== 'waiting_input') return;

    const rawVal = DOM.angleInput.value.trim();
    if (rawVal === '') {
      DOM.angleInput.focus();
      return;
    }

    let guess = parseInt(rawVal, 10);
    if (isNaN(guess) || guess < 0) guess = 0;
    if (guess > 360) guess = 360;

    State.userGuess = guess;
    State.phase = 'showing_result';

    // Calculate Error
    const error = Math.abs(State.currentAngle - State.userGuess);
    State.lastError = error;
    State.errorHistory.push(error);

    // Calculate Points & Streak
    let roundPoints = 0;
    let rankBadgeClass = 'miss';
    let rankBadgeText = 'NICE TRY';

    if (error === 0) {
      roundPoints = 150; // Perfect bonus
      rankBadgeClass = 'perfect';
      rankBadgeText = '🎯 완벽해요! (PERFECT)';
      State.streak++;
      State.perfectCount++;
      audio.playPerfect();
    } else if (error <= 3) {
      roundPoints = 100 - error * 2;
      rankBadgeClass = 'excellent';
      rankBadgeText = '🌟 대단해요! (EXCELLENT)';
      State.streak++;
      audio.playGood();
    } else if (error <= 7) {
      roundPoints = 85 - (error - 3) * 3;
      rankBadgeClass = 'great';
      rankBadgeText = '👍 아주 좋아요! (GREAT)';
      State.streak++;
      audio.playGood();
    } else if (error <= 15) {
      roundPoints = 65 - (error - 7) * 2;
      rankBadgeClass = 'good';
      rankBadgeText = '💡 근접했어요! (GOOD)';
      State.streak = 0;
      audio.playGood();
    } else {
      roundPoints = Math.max(10, 40 - Math.floor(error * 0.8));
      rankBadgeClass = 'miss';
      rankBadgeText = '😅 아쉬워요 (NICE TRY)';
      State.streak = 0;
      audio.playMiss();
    }

    // Add Streak Bonus
    if (State.streak > 1) {
      roundPoints += (State.streak - 1) * 10;
    }

    State.score += roundPoints;
    State.maxStreak = Math.max(State.maxStreak, State.streak);

    // Record Round History
    State.roundHistory.push({
      round: State.roundNumber,
      actual: State.currentAngle,
      guess: State.userGuess,
      error: error,
      pts: roundPoints
    });

    // Survival Mode Logic
    if (State.mode === 'survival') {
      if (error > 10) {
        State.heartsLeft--;
        audio.playHeartLost();
      }
    }

    // UI Updates
    DOM.angleInput.disabled = true;
    DOM.submitBtn.style.display = 'none';
    DOM.nextBtn.style.display = 'inline-flex';

    // Show Feedback Box on Canvas
    DOM.feedbackBadge.className = `feedback-badge ${rankBadgeClass}`;
    DOM.feedbackBadge.textContent = rankBadgeText;
    DOM.fbUserVal.textContent = `${State.userGuess}°`;
    DOM.fbActualVal.textContent = `${State.currentAngle}°`;
    DOM.fbErrorVal.textContent = `${error}°`;
    DOM.fbPtsVal.textContent = `+${roundPoints}`;
    DOM.feedbackOverlay.classList.add('show');

    // Update Angle Type Badge with actual angle info
    const typeInfo = getAngleTypeInfo(State.currentAngle);
    DOM.angleTypeName.textContent = `실제 정답: ${State.currentAngle}° (${typeInfo.name})`;
    DOM.angleTypeBadge.style.color = '#10b981';

    updateHUD();
    renderCanvas();

    // Check End Game Conditions for Timed / 10 Rounds / Survival
    if (State.mode === 'ten_rounds' && State.roundNumber >= State.totalRoundsInMode) {
      DOM.nextBtn.querySelector('.btn-text').textContent = '결과 확인하기';
    } else if (State.mode === 'survival' && State.heartsLeft <= 0) {
      DOM.nextBtn.querySelector('.btn-text').textContent = '결과 확인하기';
    } else {
      DOM.nextBtn.querySelector('.btn-text').textContent = '다음 문제 (Space / Enter)';
    }
  }

  function advanceToNextQuestion() {
    if (State.phase !== 'showing_result') return;

    // Check if mode has ended
    if (State.mode === 'ten_rounds' && State.roundNumber >= State.totalRoundsInMode) {
      finishGame();
      return;
    }

    if (State.mode === 'survival' && State.heartsLeft <= 0) {
      finishGame();
      return;
    }

    State.roundNumber++;
    startNewRound();
  }

  function updateHUD() {
    DOM.hudScore.textContent = State.score.toLocaleString();
    DOM.hudStreak.textContent = `${State.streak} 🔥`;

    // Average Error Calculation
    if (State.errorHistory.length > 0) {
      const sum = State.errorHistory.reduce((acc, v) => acc + v, 0);
      const avg = (sum / State.errorHistory.length).toFixed(1);
      DOM.hudAvgError.textContent = `${avg}°`;
    } else {
      DOM.hudAvgError.textContent = '0.0°';
    }

    // Round number
    if (State.mode === 'ten_rounds') {
      DOM.hudRound.textContent = `${State.roundNumber} / 10`;
    } else {
      DOM.hudRound.textContent = `#${State.roundNumber}`;
    }

    // Hearts in Survival
    if (State.mode === 'survival') {
      const hearts = DOM.heartsList.querySelectorAll('.heart');
      hearts.forEach((h, idx) => {
        if (idx < State.heartsLeft) {
          h.className = 'heart full';
        } else {
          h.className = 'heart lost';
        }
      });
    }
  }

  function setGameMode(mode) {
    if (State.timerInterval) {
      clearInterval(State.timerInterval);
      State.timerInterval = null;
    }

    State.mode = mode;
    State.roundNumber = 1;
    State.score = 0;
    State.streak = 0;
    State.maxStreak = 0;
    State.perfectCount = 0;
    State.errorHistory = [];
    State.roundHistory = [];
    State.heartsLeft = State.maxHearts;

    // Update Nav Tabs
    DOM.modeTabs.forEach(tab => {
      if (tab.dataset.mode === mode) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    });

    // Update HUD display flags
    if (mode === 'time_attack') {
      DOM.hudTimerBox.style.display = 'flex';
      DOM.hudHeartsBox.style.display = 'none';
      startTimeAttackTimer();
    } else if (mode === 'survival') {
      DOM.hudTimerBox.style.display = 'none';
      DOM.hudHeartsBox.style.display = 'flex';
    } else {
      DOM.hudTimerBox.style.display = 'none';
      DOM.hudHeartsBox.style.display = 'none';
    }

    startNewRound();
  }

  function startTimeAttackTimer() {
    State.timeLeft = State.timeLimit;
    DOM.hudTimer.textContent = `${State.timeLeft}s`;
    DOM.timerBar.style.width = '100%';

    State.timerInterval = setInterval(() => {
      State.timeLeft--;
      DOM.hudTimer.textContent = `${State.timeLeft}s`;
      const pct = (State.timeLeft / State.timeLimit) * 100;
      DOM.timerBar.style.width = `${pct}%`;

      if (State.timeLeft <= 0) {
        clearInterval(State.timerInterval);
        State.timerInterval = null;
        finishGame();
      }
    }, 1000);
  }

  function finishGame() {
    State.phase = 'game_over';
    if (State.timerInterval) {
      clearInterval(State.timerInterval);
      State.timerInterval = null;
    }

    // Calculate Summary Stats
    const sumError = State.errorHistory.reduce((acc, v) => acc + v, 0);
    const avgErr = State.errorHistory.length > 0
      ? (sumError / State.errorHistory.length).toFixed(1)
      : '0.0';

    DOM.resTotalScore.textContent = State.score.toLocaleString();
    DOM.resAvgError.textContent = `${avgErr}°`;
    DOM.resMaxStreak.textContent = `${State.maxStreak}회`;
    DOM.resPerfectCount.textContent = `${State.perfectCount}회`;

    // Determine Rank
    let rank = 'B';
    const numAvg = parseFloat(avgErr);
    if (numAvg <= 2.5 && State.score >= 800) rank = 'S+';
    else if (numAvg <= 4.0 && State.score >= 600) rank = 'S';
    else if (numAvg <= 7.0) rank = 'A';
    else if (numAvg <= 12.0) rank = 'B';
    else if (numAvg <= 18.0) rank = 'C';
    else rank = 'D';

    DOM.resultRankBadge.textContent = `${rank} 랭크`;

    if (State.mode === 'ten_rounds') {
      DOM.resultTitle.textContent = '10문제 챌린지 완료!';
      DOM.resultSubtitle.textContent = `평균 오차 ${avgErr}°로 ${rank} 랭크를 달성했습니다!`;
      // Check High Score
      const prev = HighScores.getTenScore();
      if (!prev || State.score > prev.score) {
        HighScores.setTenScore({ score: State.score, avgErr: avgErr, date: new Date().toLocaleDateString() });
      }
    } else if (State.mode === 'time_attack') {
      DOM.resultTitle.textContent = '60초 타임어택 종료!';
      DOM.resultSubtitle.textContent = `60초 동안 총 ${State.roundHistory.length}문제를 해결했습니다.`;
      const prev = HighScores.getTimeScore();
      if (!prev || State.score > prev.score) {
        HighScores.setTimeScore({ score: State.score, solved: State.roundHistory.length, date: new Date().toLocaleDateString() });
      }
    } else if (State.mode === 'survival') {
      DOM.resultTitle.textContent = '서바이벌 게임 오버!';
      DOM.resultSubtitle.textContent = `총 ${State.roundNumber}라운드까지 생존하셨습니다.`;
      const prev = HighScores.getSurvScore();
      if (!prev || State.roundNumber > prev.rounds) {
        HighScores.setSurvScore({ score: State.score, rounds: State.roundNumber, date: new Date().toLocaleDateString() });
      }
    }

    // Populate Detailed Breakdown
    DOM.roundsHistoryList.innerHTML = '';
    State.roundHistory.forEach(item => {
      const row = document.createElement('div');
      row.className = 'round-history-item';
      let errClass = 'err-low';
      if (item.error > 12) errClass = 'err-high';
      else if (item.error > 5) errClass = 'err-mid';

      row.innerHTML = `
        <span class="r-num">#${item.round}</span>
        <span class="r-compare">정답: <strong>${item.actual}°</strong> / 입력: ${item.guess}°</span>
        <span class="r-err ${errClass}">오차 ${item.error}° (+${item.pts}점)</span>
      `;
      DOM.roundsHistoryList.appendChild(row);
    });

    if (rank === 'S+' || rank === 'S' || rank === 'A') {
      audio.playFanfare();
    } else {
      audio.playGameOver();
    }

    openModal(DOM.summaryModal);
  }

  // ==========================================
  // 6. MODALS & POPUPS MANAGEMENT
  // ==========================================
  function openModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.add('open');
  }

  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.remove('open');
  }

  function renderHallOfFame() {
    const ten = HighScores.getTenScore();
    if (ten) {
      DOM.recTenScore.textContent = `${ten.score.toLocaleString()}점`;
      DOM.recTenDetail.textContent = `평균 오차: ${ten.avgErr}° (${ten.date})`;
    } else {
      DOM.recTenScore.textContent = '-';
      DOM.recTenDetail.textContent = '기록 없음';
    }

    const time = HighScores.getTimeScore();
    if (time) {
      DOM.recTimeScore.textContent = `${time.score.toLocaleString()}점`;
      DOM.recTimeDetail.textContent = `해결 문제: ${time.solved}개 (${time.date})`;
    } else {
      DOM.recTimeScore.textContent = '-';
      DOM.recTimeDetail.textContent = '기록 없음';
    }

    const surv = HighScores.getSurvScore();
    if (surv) {
      DOM.recSurvScore.textContent = `${surv.score.toLocaleString()}점`;
      DOM.recSurvDetail.textContent = `생존 라운드: ${surv.rounds}R (${surv.date})`;
    } else {
      DOM.recSurvScore.textContent = '-';
      DOM.recSurvDetail.textContent = '기록 없음';
    }
  }

  // ==========================================
  // 7. EVENT HANDLERS & INITIALIZATION
  // ==========================================
  function setupEventListeners() {
    // Mode Switch Tabs
    DOM.modeTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        audio.playClick();
        setGameMode(tab.dataset.mode);
      });
    });

    // Form Submit
    DOM.guessForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (State.phase === 'waiting_input') {
        submitGuess();
      } else if (State.phase === 'showing_result') {
        advanceToNextQuestion();
      }
    });

    // Submit & Next Buttons
    DOM.submitBtn.addEventListener('click', submitGuess);
    DOM.nextBtn.addEventListener('click', advanceToNextQuestion);

    // Clear Input
    DOM.clearInputBtn.addEventListener('click', () => {
      DOM.angleInput.value = '';
      DOM.angleInput.focus();
    });

    // Canvas Tool: 90 Hint
    DOM.hint90Btn.addEventListener('click', () => {
      audio.playClick();
      State.settings.showHint90 = !State.settings.showHint90;
      DOM.hint90Btn.classList.toggle('active', State.settings.showHint90);
      renderCanvas();
    });

    // Canvas Tool: Protractor
    DOM.protractorBtn.addEventListener('click', () => {
      audio.playClick();
      State.settings.showProtractor = !State.settings.showProtractor;
      DOM.protractorBtn.classList.toggle('active', State.settings.showProtractor);
      renderCanvas();
    });

    // Canvas Tool: Rotation Toggle
    DOM.rotationToggleBtn.addEventListener('click', () => {
      audio.playClick();
      State.settings.baseRotation = State.settings.baseRotation === 'fixed' ? 'random' : 'fixed';
      DOM.rotationBtnText.textContent = State.settings.baseRotation === 'fixed' ? '🔄 수평 기준' : '🔀 무작위 회전';
      DOM.rotationToggleBtn.classList.toggle('active', State.settings.baseRotation === 'random');
      startNewRound();
    });

    // Quick Degree Helpers
    DOM.quickDegBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        audio.playKeyTap();
        DOM.angleInput.value = btn.dataset.deg;
        DOM.angleInput.focus();
      });
    });

    // Virtual Keypad Toggle
    DOM.toggleNumpadBtn.addEventListener('click', () => {
      audio.playClick();
      DOM.virtualKeypad.classList.toggle('open');
    });

    // Virtual Keypad Clicks
    DOM.keyBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key;
        audio.playKeyTap();
        if (key === 'backspace') {
          DOM.angleInput.value = DOM.angleInput.value.slice(0, -1);
        } else if (key === 'submit') {
          if (State.phase === 'waiting_input') {
            submitGuess();
          } else if (State.phase === 'showing_result') {
            advanceToNextQuestion();
          }
        } else {
          // Number key
          if (DOM.angleInput.value.length < 3) {
            DOM.angleInput.value += key;
          }
        }
        DOM.angleInput.focus();
      });
    });

    // Header Actions
    DOM.soundToggleBtn.addEventListener('click', () => {
      audio.enabled = !audio.enabled;
      State.settings.sound = audio.enabled;
      DOM.soundIcon.textContent = audio.enabled ? '🔊' : '🔇';
      audio.playClick();
    });

    DOM.settingsBtn.addEventListener('click', () => {
      audio.playClick();
      openModal(DOM.settingsModal);
    });

    DOM.guideBtn.addEventListener('click', () => {
      audio.playClick();
      openModal(DOM.guideModal);
    });

    DOM.hallOfFameBtn.addEventListener('click', () => {
      audio.playClick();
      renderHallOfFame();
      openModal(DOM.hallOfFameModal);
    });

    // Modal Close Buttons
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        audio.playClick();
        const targetId = btn.getAttribute('data-close');
        closeModal(document.getElementById(targetId));
      });
    });

    // Summary Modal Action Buttons
    DOM.modalPlayAgainBtn.addEventListener('click', () => {
      audio.playClick();
      closeModal(DOM.summaryModal);
      setGameMode(State.mode);
    });

    DOM.modalChangeModeBtn.addEventListener('click', () => {
      audio.playClick();
      closeModal(DOM.summaryModal);
      setGameMode('practice');
    });

    // Reset Records
    DOM.resetRecordsBtn.addEventListener('click', () => {
      if (confirm('모든 최고 기록을 초기화하시겠습니까?')) {
        HighScores.clearAll();
        renderHallOfFame();
        audio.playClick();
      }
    });

    // Settings Pill Selectors
    DOM.angleRangePills.querySelectorAll('.pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        DOM.angleRangePills.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        State.settings.angleRange = btn.dataset.range;
        audio.playClick();
        startNewRound();
      });
    });

    DOM.baseRotationPills.querySelectorAll('.pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        DOM.baseRotationPills.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        State.settings.baseRotation = btn.dataset.rot;
        DOM.rotationBtnText.textContent = State.settings.baseRotation === 'fixed' ? '🔄 수평 기준' : '🔀 무작위 회전';
        DOM.rotationToggleBtn.classList.toggle('active', State.settings.baseRotation === 'random');
        audio.playClick();
        startNewRound();
      });
    });

    DOM.soundSettingPills.querySelectorAll('.pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        DOM.soundSettingPills.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        audio.enabled = (btn.dataset.sound === 'on');
        DOM.soundIcon.textContent = audio.enabled ? '🔊' : '🔇';
        audio.playClick();
      });
    });

    DOM.themePills.querySelectorAll('.pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        DOM.themePills.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const theme = btn.dataset.theme;
        if (theme === 'light') {
          document.body.classList.add('theme-light');
          document.body.classList.remove('theme-dark');
        } else {
          document.body.classList.add('theme-dark');
          document.body.classList.remove('theme-light');
        }
        audio.playClick();
        renderCanvas();
      });
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      // If modal is open, Escape closes it
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.open').forEach(m => closeModal(m));
        return;
      }

      // If active modal, don't trigger game hotkeys
      if (document.querySelector('.modal-backdrop.open')) return;

      if (e.key === ' ' || e.code === 'Space') {
        if (State.phase === 'showing_result') {
          e.preventDefault();
          advanceToNextQuestion();
        }
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'ㅔ') {
        State.settings.showProtractor = !State.settings.showProtractor;
        DOM.protractorBtn.classList.toggle('active', State.settings.showProtractor);
        audio.playClick();
        renderCanvas();
      } else if (e.key === 'h' || e.key === 'H' || e.key === 'ㅗ') {
        State.settings.showHint90 = !State.settings.showHint90;
        DOM.hint90Btn.classList.toggle('active', State.settings.showHint90);
        audio.playClick();
        renderCanvas();
      } else if (e.key === 'r' || e.key === 'R' || e.key === 'ㄱ') {
        if (e.target !== DOM.angleInput) {
          audio.playClick();
          setGameMode(State.mode);
        }
      }
    });
  }

  // ==========================================
  // 8. APP INITIALIZATION
  // ==========================================
  function initApp() {
    setupEventListeners();
    resizeCanvas();
    setGameMode('practice');
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }

})();
