/**
 * MHENT QUIZ ENGINE v2.0
 * Configurable, self-rendering quiz engine for MHEnt. Study
 *
 * Set window.QUIZ_CONFIG before loading this script:
 * {
 *   lang:       'ko' | 'ja' | 'zh' | 'en'
 *   accent:     CSS color, e.g. '#ec4899'
 *   accentRgb:  RGB string for rgba(), e.g. '236,72,153'
 *   types:      string[] of question types, or null/omit for all types
 *   modeTitle:  string — heading shown in start screen
 *   modeIcon:   emoji
 *   backUrl:    string — URL for "Về luyện tập" button
 *   langName:   string — e.g. 'Tiếng Hàn'
 * }
 */
(function () {
  'use strict';

  /* ── Config ─────────────────────────────────────────────────────── */
  const C = window.QUIZ_CONFIG || {};
  const LANG = C.lang || 'ko';
  const ACCENT = C.accent || '#ec4899';
  const ACCENT_RGB = C.accentRgb || '236,72,153';
  const LANG_NAME = C.langName || '';
  const BACK_URL = C.backUrl || `/${LANG}/practice/index.html`;
  const MODE_TITLE = C.modeTitle || 'Quiz Tổng Hợp';
  const MODE_ICON = C.modeIcon || '';

  const ALL_TYPES = [
    'mcq_meaning_word', 'mcq_word_meaning',
    'mcq_listening', 'mcq_fill',
    'mcq_word_form',
    'type_meaning', 'type_listening', 'scramble'
  ];
  const USE_TYPES = (C.types && C.types.length) ? C.types : ALL_TYPES;

  const TYPE_LABELS = {
    mcq_meaning_word: ' Nghĩa→Từ',
    mcq_word_meaning: ' Từ→Nghĩa',
    mcq_listening: ' Nghe→Chọn',
    mcq_fill: ' Điền từ',
    mcq_word_form: '‍‍ Dạng từ (Word Form)',
    type_meaning: ' Nghĩa→Gõ',
    type_listening: ' Nghe→Gõ',
    scramble: ' Scramble',
  };

  /* ── POS & Word Family Helpers ───────────────────────────────────── */
  function getPosLabel(pos) {
    const map = {
      noun: 'Danh từ (Noun)',
      verb: 'Động từ (Verb)',
      adj: 'Tính từ (Adjective)',
      adv: 'Trạng từ (Adverb)',
      phrase: 'Cụm từ',
      phrasal_verb: 'Cụm động từ (Phrasal Verb)',
      collocation: 'Cụm từ cố định (Collocation)',
      idiom: 'Thành ngữ (Idiom)',
      other: 'Khác'
    };
    return map[pos] || pos || '';
  }

  function getPosBadgeLabel(word) {
    if (!word) return '';
    if (word.posLabel && word.posLabel.trim()) return word.posLabel.trim();
    if (word.pos) return getPosLabel(word.pos);
    return '';
  }

  function getShortPos(pos) {
    if (!pos) return '';
    const map = {
      noun: 'Noun',
      verb: 'Verb',
      adj: 'Adj',
      adv: 'Adv',
      phrase: 'Phrase',
      phrasal_verb: 'Phrasal Verb',
      collocation: 'Collocation',
      idiom: 'Idiom'
    };
    return map[pos] || pos;
  }

  function getCatName(cat) {
    const map = {
      noun: 'Danh từ (Noun)',
      verb: 'Động từ (Verb)',
      adj: 'Tính từ (Adjective)',
      adv: 'Trạng từ (Adverb)'
    };
    return map[cat] || cat;
  }

  function getCatShort(cat) {
    const map = {
      noun: 'N',
      verb: 'V',
      adj: 'Adj',
      adv: 'Adv'
    };
    return map[cat] || cat;
  }

  function getValidWordFamily(word) {
    if (!word || !word.wordFamily || typeof word.wordFamily !== 'object') return null;
    const wf = word.wordFamily;
    const cats = ['noun', 'verb', 'adj', 'adv'];
    const entries = [];
    cats.forEach(cat => {
      if (wf[cat] && typeof wf[cat] === 'string' && wf[cat].trim()) {
        const tokens = wf[cat].split(/[,/]/).map(s => s.trim()).filter(Boolean);
        tokens.forEach(token => {
          entries.push({ cat, val: token, full: wf[cat].trim() });
        });
      }
    });
    if (entries.length >= 2 || (entries.length === 1 && norm(entries[0].val) !== norm(word.word))) {
      return entries;
    }
    return null;
  }


  /* ── State ──────────────────────────────────────────────────────── */
  let allWords = [], questions = [], sessionLog = [];
  let currentIdx = 0, score = 0, combo = 0, maxCombo = 0;
  let correctCount = 0, wrongCount = 0, answered = false;
  let timerRemaining = 15, timerMaxSec = 15, timerInterval = null, timerEnabled = true;
  let hintTier = 0; // 0: chưa dùng, 1: câu ví dụ ẩn từ, 2: gạch dưới độ dài, 3: mở 1/3 ký tự
  let currentHintMask = null;
  let scrambleAnswer = [], scrambleTileMap = [];
  let activeFilter = 'all';

  /* ── CSS Injection ───────────────────────────────────────────────── */
  function injectCSS() {
    if (document.getElementById('qe-css')) return;
    document.documentElement.style.setProperty('--qa', ACCENT);
    document.documentElement.style.setProperty('--qa-rgb', ACCENT_RGB);
    const el = document.createElement('style');
    el.id = 'qe-css';
    el.textContent = `
    :root { --qa:${ACCENT}; --qa-rgb:${ACCENT_RGB}; --qc:#10b981; --qw:#ef4444; --qwarn:#f59e0b; }

    /* HUD */
    .qe-hud { position:sticky; top:0; z-index:999; background:var(--study-surface); border-bottom:1px solid var(--study-border); padding:10px 20px; display:flex; align-items:center; gap:14px; backdrop-filter:blur(12px); }
    .qe-hud-prog { flex:1; height:6px; background:var(--study-border); border-radius:9999px; overflow:hidden; }
    .qe-hud-prog-fill { height:100%; background:linear-gradient(90deg,var(--qa),#a855f7); border-radius:9999px; transition:width 0.5s cubic-bezier(0.16,1,0.3,1); }
    .qe-hud-stat { display:flex; align-items:center; gap:5px; font-size:13px; font-weight:800; color:var(--study-text-muted); white-space:nowrap; }
    .qe-hud-stat .v { color:var(--study-text); font-size:14px; }
    .qe-combo { display:flex; align-items:center; gap:4px; padding:4px 12px; background:linear-gradient(135deg,rgba(var(--qa-rgb),0.15),rgba(168,85,247,0.15)); border:1px solid rgba(var(--qa-rgb),0.3); border-radius:9999px; font-size:13px; font-weight:900; color:var(--qa); transition:all 0.3s; }
    .qe-combo.hot { background:linear-gradient(135deg,rgba(245,158,11,0.2),rgba(239,68,68,0.15)); border-color:rgba(245,158,11,0.4); color:#f59e0b; animation:qePulse 0.5s ease; }
    @keyframes qePulse { 0%{transform:scale(1)} 50%{transform:scale(1.18)} 100%{transform:scale(1)} }

    /* Timer */
    .qe-timer { position:relative; width:44px; height:44px; flex-shrink:0; }
    .qe-timer svg { transform:rotate(-90deg); width:44px; height:44px; }
    .qe-timer-track { fill:none; stroke:var(--study-border); stroke-width:4; }
    .qe-timer-arc { fill:none; stroke:var(--qa); stroke-width:4; stroke-linecap:round; stroke-dasharray:113; stroke-dashoffset:0; transition:stroke-dashoffset 1s linear,stroke 0.3s; }
    .qe-timer-arc.warn { stroke:var(--qwarn); }
    .qe-timer-arc.danger { stroke:var(--qw); }
    .qe-timer-num { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:900; color:var(--study-text); }

    /* Main */
    .qe-main { max-width:760px; margin:0 auto; padding:24px 20px 140px; }

    /* Start Screen */
    .qe-start-hero { background:linear-gradient(135deg,rgba(var(--qa-rgb),0.12),rgba(168,85,247,0.1)); border:1px solid rgba(var(--qa-rgb),0.3); border-radius:var(--radius-card); padding:28px; margin-bottom:24px; text-align:center; }
    .qe-start-hero h1 { font-size:26px; font-weight:900; margin:6px 0 10px; }
    .qe-start-hero p { font-size:14.5px; color:var(--study-text-muted); max-width:520px; margin:0 auto; }
    .qe-setting-box { background:var(--study-surface); border:1px solid var(--study-border); border-radius:var(--radius-card); padding:20px; margin-bottom:16px; box-shadow:var(--study-shadow); }
    .qe-setting-lbl { font-size:13px; font-weight:800; color:var(--study-text-muted); display:block; margin-bottom:8px; }
    .qe-select { width:100%; padding:10px 12px; border-radius:12px; border:2px solid var(--study-border); background:var(--study-subtle); color:var(--study-text); font-size:14px; font-weight:700; font-family:'Nunito',sans-serif; outline:none; cursor:pointer; }
    .qe-settings-grid { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:20px; }
    .qe-mode-chips { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:8px; }
    .qe-mode-chip { padding:10px 12px; border-radius:10px; background:var(--study-subtle); font-size:13px; font-weight:700; }
    .qe-btn-start { width:100%; padding:18px; border-radius:16px; border:none; background:linear-gradient(135deg,var(--qa),#a855f7); color:#fff; font-size:17px; font-weight:900; font-family:'Nunito',sans-serif; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:10px; transition:0.2s; }
    .qe-btn-start:hover { opacity:0.9; transform:translateY(-1px); }

    /* Action Tools Bar */
    .qe-tools-bar { display:flex; gap:10px; justify-content:center; margin-bottom:18px; flex-wrap:wrap; }
    .qe-tool-btn { display:inline-flex; align-items:center; gap:8px; padding:9px 18px; border-radius:9999px; border:1.5px solid var(--study-border); background:var(--study-surface); color:var(--study-text); font-size:13px; font-weight:800; font-family:'Nunito',sans-serif; cursor:pointer; transition:all 0.2s cubic-bezier(0.2,0.8,0.2,1); box-shadow:0 2px 8px rgba(0,0,0,0.04); user-select:none; }
    .qe-tool-btn:hover:not(:disabled) { border-color:var(--qa); color:var(--qa); background:rgba(var(--qa-rgb),0.08); transform:translateY(-2px); box-shadow:0 6px 16px rgba(var(--qa-rgb),0.15); }
    .qe-tool-btn:active:not(:disabled) { transform:scale(0.96); }
    .qe-tool-btn:disabled { opacity:0.4; cursor:not-allowed; transform:none !important; }
    .qe-tool-icon { font-size:16px; line-height:1; }
    .qe-tool-badge { display:inline-flex; align-items:center; justify-content:center; padding:1px 8px; border-radius:9999px; background:rgba(var(--qa-rgb),0.15); color:var(--qa); font-size:11px; font-weight:900; }
    .qe-tool-kbd { display:inline-block; padding:1px 6px; border-radius:5px; background:var(--study-subtle); border:1px solid var(--study-border); font-size:10.5px; font-weight:800; color:var(--study-text-muted); }

    /* Hint Display Box */
    .qe-hint-box { margin:16px 0 20px; padding:14px 18px; border-radius:14px; background:linear-gradient(135deg,rgba(245,158,11,0.08),rgba(var(--qa-rgb),0.06)); border:1.5px dashed rgba(245,158,11,0.5); text-align:center; animation:qeHintIn 0.3s cubic-bezier(0.2,0.8,0.2,1); }
    @keyframes qeHintIn { 0%{opacity:0;transform:translateY(-8px) scale(0.98)} 100%{opacity:1;transform:translateY(0) scale(1)} }
    .qe-hint-badge-hdr { display:inline-flex; align-items:center; gap:6px; font-size:11.5px; font-weight:900; text-transform:uppercase; letter-spacing:0.05em; color:#f59e0b; margin-bottom:6px; }
    .qe-hint-content { font-size:15px; font-weight:800; color:var(--study-text); line-height:1.6; }
    .qe-hint-dashes { font-size:24px; font-weight:900; letter-spacing:8px; color:var(--qa); font-family:'Consolas','Courier New',monospace; margin:8px 0; word-break:break-all; }

    /* Question Card */
    .qe-card { background:var(--study-surface); border:1px solid var(--study-border); border-radius:var(--radius-card); padding:28px; box-shadow:var(--study-shadow); margin-bottom:20px; position:relative; overflow:hidden; animation:qeSlideIn 0.35s cubic-bezier(0.16,1,0.3,1); }
    @keyframes qeSlideIn { from{opacity:0;transform:translateY(18px) scale(0.98)} to{opacity:1;transform:none} }
    .qe-card::before { content:''; position:absolute; top:0; left:0; right:0; height:3px; background:linear-gradient(90deg,var(--qa),#a855f7); }
    .qe-type-badge { display:inline-flex; align-items:center; gap:6px; font-size:11px; font-weight:800; letter-spacing:0.07em; text-transform:uppercase; color:var(--qa); background:rgba(var(--qa-rgb),0.1); padding:3px 10px; border-radius:9999px; margin-bottom:14px; }
    .qe-word-display { font-size:3rem; font-weight:900; text-align:center; color:var(--study-text); margin:16px 0 8px; line-height:1.2; min-height:64px; display:flex; align-items:center; justify-content:center; gap:12px; word-break:break-word; }
    .qe-word-display.is-sentence { font-size:1.5rem; line-height:1.7; word-break:normal; word-wrap:break-word; font-weight:800; max-width:680px; margin:14px auto 10px; display:block; text-align:center; }
    .qe-blank-fill { display:inline-block; min-width:96px; padding:2px 14px; margin:0 4px; border-bottom:3.5px solid var(--qa); color:var(--qa); font-weight:900; text-align:center; background:rgba(var(--qa-rgb),0.12); border-radius:6px 6px 0 0; animation:qeBlankPulse 2s infinite ease-in-out; letter-spacing:2px; vertical-align:middle; }
    @keyframes qeBlankPulse { 0%,100%{border-color:var(--qa);box-shadow:0 2px 8px rgba(var(--qa-rgb),0.25)} 50%{border-color:#a855f7;box-shadow:0 2px 14px rgba(168,85,247,0.45)} }
    .qe-blank-pos { display:inline-flex; align-items:center; font-size:12px; font-weight:800; padding:2px 8px; border-radius:6px; background:rgba(var(--qa-rgb),0.12); color:var(--qa); border:1px dashed var(--qa); margin-left:6px; vertical-align:middle; letter-spacing:normal; }
    .qe-pos-pill { display:inline-flex; align-items:center; gap:5px; font-size:12px; font-weight:800; padding:3px 10px; border-radius:9999px; background:rgba(var(--qa-rgb),0.12); color:var(--qa); border:1px solid rgba(var(--qa-rgb),0.25); }
    .qe-table-pos-pill { display:inline-block; font-size:10.5px; font-weight:800; padding:1px 7px; border-radius:9999px; background:rgba(var(--qa-rgb),0.1); color:var(--qa); margin-top:3px; }
    .qe-table-wf { font-size:11px; color:var(--study-text-muted); font-weight:600; margin-top:2px; display:flex; flex-wrap:wrap; gap:4px; }
    .qe-phonetic { font-size:1rem; color:var(--qa); font-weight:700; text-align:center; margin-bottom:8px; }
    .qe-context { font-size:14px; color:var(--study-text-muted); text-align:center; margin-bottom:20px; line-height:1.6; }
    .qe-context strong { color:var(--qa); font-weight:900; }

    /* Listen button */
    .qe-listen-btn { display:inline-flex; align-items:center; gap:6px; padding:8px 18px; border-radius:9999px; background:rgba(var(--qa-rgb),0.1); border:1px solid rgba(var(--qa-rgb),0.25); color:var(--qa); font-weight:800; font-size:13px; cursor:pointer; transition:0.2s; }
    .qe-listen-btn:hover { background:rgba(var(--qa-rgb),0.18); transform:scale(1.03); }
    @keyframes qeListenPulse { 0%,100%{box-shadow:0 0 0 0 rgba(var(--qa-rgb),0)} 50%{box-shadow:0 0 0 10px rgba(var(--qa-rgb),0.2)} }
    .qe-listen-btn.pulsing { animation:qeListenPulse 0.6s ease; }

    /* ABCD Options */
    .qe-options { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
    .qe-opt { padding:14px 16px; border-radius:14px; border:2px solid var(--study-border); background:var(--study-surface); color:var(--study-text); font-size:15px; font-weight:700; font-family:'Nunito',sans-serif; cursor:pointer; transition:all 0.18s; display:flex; align-items:center; gap:10px; text-align:left; line-height:1.4; }
    .qe-opt:hover:not(:disabled) { border-color:var(--qa); background:rgba(var(--qa-rgb),0.06); transform:translateY(-2px); box-shadow:var(--study-shadow-hover); }
    .qe-opt-key { width:26px; height:26px; border-radius:7px; background:var(--study-subtle); display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:900; flex-shrink:0; color:var(--study-text-muted); transition:0.18s; }
    .qe-opt:hover:not(:disabled) .qe-opt-key { background:rgba(var(--qa-rgb),0.15); color:var(--qa); }
    .qe-opt.correct { border-color:var(--qc); background:rgba(16,185,129,0.12); color:var(--qc); animation:qeCorrect 0.4s ease; }
    .qe-opt.correct .qe-opt-key { background:rgba(16,185,129,0.2); color:var(--qc); }
    .qe-opt.wrong { border-color:var(--qw); background:rgba(239,68,68,0.1); color:var(--qw); animation:qeShake 0.4s ease; }
    .qe-opt.wrong .qe-opt-key { background:rgba(239,68,68,0.15); color:var(--qw); }
    @keyframes qeCorrect { 0%{transform:scale(1)} 40%{transform:scale(1.04)} 100%{transform:scale(1)} }
    @keyframes qeShake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px)} 75%{transform:translateX(6px)} }
    @media(max-width:540px){ .qe-options{grid-template-columns:1fr} .qe-word-display{font-size:2.2rem} }

    /* ══════════════════════════════════════════════════════════════
       V3 BRAND SKIN — bảng màu / typography MHEnt. Study
       Chỉ đổi màu sắc, bo góc, font, trạng thái hover — không đổi layout.
       ══════════════════════════════════════════════════════════════ */
    html { --qa: #4f56e0 !important; --qa-rgb: 79,86,224 !important; }
    html.dark-mode { --qa: #a9b4ff !important; --qa-rgb: 169,180,255 !important; }

    .qe-main { max-width: 860px !important; padding: 26px 22px 120px !important; }

    .qe-hud { background: var(--surface) !important; border-bottom: 1px solid var(--line) !important; backdrop-filter: none !important; padding: 10px 22px !important; }
    .qe-hud-prog { height: 4px !important; background: var(--paper-2) !important; border: 0 !important; }
    .qe-hud-prog-fill { background: var(--brand-gradient-line) !important; }
    .qe-hud-stat { font-family: var(--font-sans) !important; font-size: 12.5px !important; font-weight: 500 !important; color: var(--ink-muted) !important; }
    .qe-hud-stat .v { font-family: var(--font-serif) !important; font-size: 15px !important; font-weight: 600 !important; color: var(--ink) !important; }
    .qe-combo { background: var(--accent-soft) !important; border: 1px solid var(--accent-line) !important; color: var(--accent) !important; font-family: var(--font-sans) !important; font-weight: 500 !important; }
    .qe-combo.hot { background: var(--pink-soft) !important; border-color: var(--pink) !important; color: var(--pink-deep) !important; }
    .qe-timer-track { stroke: var(--line) !important; }
    .qe-timer-arc { stroke: var(--accent) !important; }
    .qe-timer-num { font-family: var(--font-serif) !important; font-size: 12.5px !important; font-weight: 600 !important; color: var(--ink) !important; }

    .qe-card, .qe-setting-box { background: var(--surface) !important; border: 1px solid var(--line) !important; border-radius: var(--r-md) !important; box-shadow: none !important; }
    .qe-card { padding: 26px !important; }
    .qe-card::before { height: 2px !important; background: var(--brand-gradient-line) !important; }
    .qe-start-hero { background: var(--brand-gradient-soft) !important; border: 1px solid var(--accent-line) !important; border-radius: var(--r-md) !important; text-align: left !important; padding: 26px !important; }
    .qe-start-hero h1 { font-family: var(--font-serif) !important; font-size: clamp(24px, 3vw, 30px) !important; font-weight: 600 !important; letter-spacing: -.012em !important; line-height: 1.25 !important; margin: 6px 0 10px !important; }
    .qe-start-hero p { font-family: var(--font-sans) !important; font-size: 14px !important; font-weight: 400 !important; color: var(--ink-muted) !important; max-width: 62ch !important; margin: 0 !important; line-height: 1.65 !important; }

    .qe-setting-lbl { font-family: var(--font-sans) !important; font-size: 11px !important; font-weight: 600 !important; letter-spacing: .12em !important; text-transform: uppercase !important; color: var(--ink-faint) !important; }
    .qe-select { border: 1px solid var(--line) !important; border-radius: var(--r-sm) !important; background: var(--surface) !important; color: var(--ink) !important; font-family: var(--font-sans) !important; font-size: 13.5px !important; font-weight: 500 !important; padding: 9px 11px !important; }
    .qe-select:focus { outline: 2px solid var(--accent) !important; outline-offset: 1px; }
    .qe-mode-chip { background: var(--paper) !important; border: 1px solid var(--line) !important; border-radius: var(--r-xs) !important; font-family: var(--font-sans) !important; font-size: 12.5px !important; font-weight: 500 !important; color: var(--ink-muted) !important; padding: 9px 11px !important; }
    .qe-btn-start { background: var(--brand-gradient) !important; border-radius: var(--r-sm) !important; font-family: var(--font-sans) !important; font-size: 15px !important; font-weight: 500 !important; padding: 14px !important; letter-spacing: .01em !important; }
    .qe-btn-start:hover { transform: none !important; opacity: .95 !important; }

    .qe-tools-bar { gap: 8px !important; }
    .qe-tool-btn { border: 1px solid var(--line) !important; border-radius: var(--r-sm) !important; background: var(--surface) !important; color: var(--ink-muted) !important; font-family: var(--font-sans) !important; font-size: 12.5px !important; font-weight: 500 !important; padding: 8px 14px !important; box-shadow: none !important; }
    .qe-tool-btn:hover:not(:disabled) { border-color: var(--accent) !important; color: var(--accent) !important; background: var(--accent-soft) !important; transform: none !important; box-shadow: none !important; }
    .qe-tool-btn:active:not(:disabled) { transform: none !important; }
    .qe-tool-badge { background: var(--accent-soft) !important; color: var(--accent) !important; font-family: var(--font-sans) !important; font-size: 11px !important; font-weight: 600 !important; }
    .qe-tool-kbd, .qe-kbd { background: var(--paper) !important; border: 1px solid var(--line) !important; border-radius: var(--r-xs) !important; color: var(--ink-faint) !important; font-family: var(--font-mono) !important; font-size: 10.5px !important; font-weight: 500 !important; }
    .qe-kbd-hint { font-family: var(--font-sans) !important; font-size: 12px !important; color: var(--ink-faint) !important; }

    .qe-hint-box { background: var(--paper) !important; border: 1px dashed var(--accent-line) !important; border-radius: var(--r-sm) !important; }
    .qe-hint-badge-hdr { color: var(--accent) !important; font-family: var(--font-sans) !important; font-size: 10.5px !important; font-weight: 600 !important; letter-spacing: .12em !important; }
    .qe-hint-content { font-family: var(--font-sans) !important; font-size: 14.5px !important; font-weight: 500 !important; color: var(--ink) !important; }
    .qe-hint-dashes { color: var(--accent) !important; font-family: var(--font-mono) !important; font-size: 22px !important; font-weight: 500 !important; letter-spacing: 6px !important; }

    .qe-type-badge { background: var(--accent-soft) !important; color: var(--accent) !important; border: 1px solid var(--accent-line) !important; font-family: var(--font-sans) !important; font-size: 10.5px !important; font-weight: 600 !important; letter-spacing: .1em !important; padding: 3px 9px !important; }
    .qe-type-hint { font-family: var(--font-sans) !important; font-size: 12.5px !important; color: var(--ink-faint) !important; }
    .qe-word-display { font-family: var(--font-serif) !important; font-size: 2.5rem !important; font-weight: 600 !important; color: var(--ink) !important; letter-spacing: -.01em !important; }
    .qe-word-display.is-sentence { font-weight: 500 !important; }
    .qe-word-cell { font-family: var(--font-serif) !important; }
    .qe-blank-fill { border-bottom: 2px solid var(--accent) !important; background: var(--accent-soft) !important; color: var(--accent) !important; font-weight: 600 !important; animation: none !important; box-shadow: none !important; }
    .qe-blank-pos, .qe-pos-pill, .qe-table-pos-pill { background: var(--accent-soft) !important; color: var(--accent) !important; border: 1px solid var(--accent-line) !important; font-family: var(--font-sans) !important; font-weight: 500 !important; }
    .qe-phonetic { color: var(--accent) !important; font-family: var(--font-sans) !important; font-size: 14px !important; font-weight: 500 !important; }
    .qe-context { font-family: var(--font-sans) !important; font-size: 13.5px !important; color: var(--ink-muted) !important; }
    .qe-context strong { color: var(--accent) !important; font-weight: 600 !important; }
    .qe-mini-listen, .qe-listen-btn { background: var(--accent-soft) !important; border: 1px solid var(--accent-line) !important; color: var(--accent) !important; font-family: var(--font-sans) !important; font-weight: 500 !important; }
    .qe-listen-btn:hover, .qe-mini-listen:hover { background: var(--accent-soft) !important; transform: none !important; box-shadow: none !important; }

    .qe-opt { border: 1px solid var(--line) !important; border-radius: var(--r-sm) !important; background: var(--surface) !important; color: var(--ink) !important; font-family: var(--font-sans) !important; font-size: 14px !important; font-weight: 500 !important; padding: 13px 15px !important; }
    .qe-opt:hover:not(:disabled) { border-color: var(--accent) !important; background: var(--accent-soft) !important; transform: none !important; box-shadow: none !important; }
    .qe-opt-key { border-radius: var(--r-xs) !important; background: var(--paper) !important; border: 1px solid var(--line) !important; color: var(--ink-faint) !important; font-family: var(--font-mono) !important; font-size: 11.5px !important; font-weight: 500 !important; }
    .qe-opt:hover:not(:disabled) .qe-opt-key { background: var(--accent-soft) !important; color: var(--accent) !important; }
    .qe-opt.correct { border-color: #1c9a73 !important; background: rgba(28, 154, 115, .1) !important; color: #14785a !important; }
    .qe-opt.correct .qe-opt-key { background: rgba(28, 154, 115, .16) !important; color: #14785a !important; }
    .qe-opt.wrong { border-color: var(--danger) !important; background: rgba(200, 69, 47, .08) !important; color: var(--danger) !important; }
    .qe-opt.wrong .qe-opt-key { background: rgba(200, 69, 47, .14) !important; color: var(--danger) !important; }

    .qe-type-input { background: var(--surface) !important; border: 1px solid var(--line) !important; border-radius: var(--r-sm) !important; color: var(--ink) !important; font-family: var(--font-sans) !important; font-size: 16px !important; font-weight: 500 !important; }
    .qe-type-input:focus { outline: 2px solid var(--accent) !important; outline-offset: 1px; border-color: var(--accent) !important; }
    .qe-type-submit, .qe-scr-submit { background: var(--brand-gradient) !important; border: 0 !important; border-radius: var(--r-sm) !important; color: #fff !important; font-family: var(--font-sans) !important; font-size: 13.5px !important; font-weight: 500 !important; }
    .qe-scr-tiles { gap: 8px !important; }
    .qe-scr-tile, .qe-scr-tiles button { border: 1px solid var(--line) !important; border-radius: var(--r-sm) !important; background: var(--surface) !important; color: var(--ink) !important; font-family: var(--font-serif) !important; box-shadow: none !important; }
    .qe-scr-clear { background: transparent !important; border: 1px solid var(--line) !important; border-radius: var(--r-sm) !important; color: var(--ink-muted) !important; }
    .qe-scr-answer { border-bottom: 2px solid var(--accent-line) !important; font-family: var(--font-serif) !important; }
    .qe-scr-placeholder { color: var(--ink-faint) !important; font-family: var(--font-sans) !important; }

    .qe-feedback { background: var(--surface) !important; border-top: 1px solid var(--line) !important; border-left: 2px solid var(--accent) !important; box-shadow: 0 -12px 30px -22px rgba(28,27,23,.35) !important; }
    .qe-feedback.ok { border-left-color: #1c9a73 !important; }
    .qe-feedback.ng { border-left-color: var(--danger) !important; }
    .qe-fb-lbl { font-family: var(--font-sans) !important; font-size: 11px !important; font-weight: 600 !important; letter-spacing: .12em !important; text-transform: uppercase !important; color: var(--ink-faint) !important; }
    .qe-fb-ans { font-family: var(--font-serif) !important; font-size: 18px !important; font-weight: 600 !important; color: var(--ink) !important; }
    .qe-fb-body { font-family: var(--font-sans) !important; font-size: 13px !important; color: var(--ink-muted) !important; }
    .qe-fb-next { background: var(--brand-gradient) !important; border: 0 !important; border-radius: var(--r-sm) !important; font-family: var(--font-sans) !important; font-weight: 500 !important; }

    .qe-result-hero { background: var(--brand-gradient-soft) !important; border: 1px solid var(--accent-line) !important; border-radius: var(--r-md) !important; }
    .qe-result-title { font-family: var(--font-serif) !important; font-size: 24px !important; font-weight: 600 !important; color: var(--ink) !important; letter-spacing: -.01em !important; }
    .qe-result-desc { font-family: var(--font-sans) !important; font-size: 13.5px !important; color: var(--ink-muted) !important; }
    .qe-ring-pct { font-family: var(--font-serif) !important; font-weight: 600 !important; }
    .qe-ring-lbl { font-family: var(--font-sans) !important; font-size: 10.5px !important; letter-spacing: .12em !important; text-transform: uppercase !important; color: var(--ink-faint) !important; }
    .qe-stat-box { background: var(--surface) !important; border: 1px solid var(--line) !important; border-radius: var(--r-sm) !important; box-shadow: none !important; }
    .qe-stat-val { font-family: var(--font-serif) !important; font-weight: 600 !important; }
    .qe-stat-lbl { font-family: var(--font-sans) !important; font-size: 11px !important; letter-spacing: .06em !important; text-transform: uppercase !important; color: var(--ink-faint) !important; }
    .qe-btn-retry { background: var(--brand-gradient) !important; border: 0 !important; border-radius: var(--r-sm) !important; font-family: var(--font-sans) !important; font-weight: 500 !important; }
    .qe-btn-redo, .qe-btn-back { background: transparent !important; border: 1px solid var(--line) !important; border-radius: var(--r-sm) !important; color: var(--ink) !important; font-family: var(--font-sans) !important; font-weight: 500 !important; box-shadow: none !important; }
    .qe-btn-redo:hover, .qe-btn-back:hover { border-color: var(--accent) !important; color: var(--accent) !important; transform: none !important; }
    .qe-table-section { background: var(--surface) !important; border: 1px solid var(--line) !important; border-radius: var(--r-md) !important; box-shadow: none !important; }
    .qe-table-title { font-family: var(--font-serif) !important; font-size: 17px !important; font-weight: 600 !important; color: var(--ink) !important; }
    .qe-filter-tab { border: 1px solid var(--line) !important; border-radius: var(--r-xs) !important; background: transparent !important; color: var(--ink-muted) !important; font-family: var(--font-sans) !important; font-size: 12px !important; font-weight: 500 !important; }
    .qe-filter-tab.active { background: var(--accent-soft) !important; border-color: var(--accent-line) !important; color: var(--accent) !important; font-weight: 600 !important; }
    .qe-table th { font-family: var(--font-sans) !important; font-size: 10.5px !important; font-weight: 600 !important; letter-spacing: .1em !important; text-transform: uppercase !important; color: var(--ink-faint) !important; background: var(--paper) !important; border-bottom: 1px solid var(--line) !important; }
    .qe-table td { font-family: var(--font-sans) !important; font-size: 13px !important; color: var(--ink) !important; border-bottom: 1px solid var(--line-soft) !important; }
    .qe-badge { border-radius: var(--r-xs) !important; font-family: var(--font-sans) !important; font-size: 11px !important; font-weight: 600 !important; }
    .qe-bonus { color: var(--accent) !important; font-family: var(--font-sans) !important; font-weight: 500 !important; }

    /* Typing */
    .qe-type-input { width:100%; padding:16px 18px; border-radius:14px; border:2px solid var(--study-border); background:var(--study-surface); color:var(--study-text); font-size:1.25rem; font-family:'Nunito',sans-serif; font-weight:800; outline:none; margin-bottom:12px; box-sizing:border-box; transition:border-color 0.2s,box-shadow 0.2s; }
    .qe-type-input:focus { border-color:var(--qa); box-shadow:0 0 0 3px rgba(var(--qa-rgb),0.15); }
    .qe-type-input.correct { border-color:var(--qc); background:rgba(16,185,129,0.06); color:var(--qc); }
    .qe-type-input.wrong { border-color:var(--qw); background:rgba(239,68,68,0.06); animation:qeShake 0.35s ease; }
    .qe-type-submit { width:100%; padding:14px; border-radius:14px; border:none; background:linear-gradient(135deg,var(--qa),#a855f7); color:#fff; font-size:15px; font-weight:900; font-family:'Nunito',sans-serif; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px; transition:0.2s; }
    .qe-type-submit:hover { opacity:0.9; transform:translateY(-1px); }
    .qe-type-hint { font-size:12px; color:var(--study-text-muted); text-align:center; margin-top:8px; }

    /* Scramble */
    .qe-scr-answer { min-height:58px; background:var(--study-subtle); border:2px dashed var(--study-border); border-radius:14px; padding:12px; display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-bottom:12px; transition:border-color 0.2s, background-color 0.2s; position:relative; }
    .qe-scr-answer.correct { border-color:var(--qc); background:rgba(16,185,129,0.07); }
    .qe-scr-answer.wrong { border-color:var(--qw); animation:qeShake 0.35s ease; }
    .qe-scr-answer.shake { animation:qeShake 0.35s ease; border-color:var(--qw); }
    .qe-scr-placeholder { font-size:13.5px; color:var(--study-text-muted); font-style:italic; pointer-events:none; }
    .qe-scr-tiles { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px; }
    .qe-tile { padding:10px 16px; background:var(--study-surface); border:2px solid var(--study-border); border-radius:10px; font-size:1.1rem; font-weight:800; cursor:pointer; transition:all 0.18s; user-select:none; }
    .qe-tile:hover { border-color:var(--qa); background:rgba(var(--qa-rgb),0.06); transform:translateY(-2px); }
    .qe-tile.used { opacity:0.25; pointer-events:none; }
    .qe-tile.ans { background:rgba(var(--qa-rgb),0.08); border-color:rgba(var(--qa-rgb),0.4); color:var(--qa); animation:qeTilePop 0.18s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
    .qe-tile.ans:hover { background:rgba(239,68,68,0.1); border-color:var(--qw); }
    @keyframes qeTilePop { 0%{transform:scale(0.85);opacity:0.6} 100%{transform:scale(1);opacity:1} }
    .qe-scr-btns { display:flex; gap:8px; }
    .qe-scr-clear { flex:1; padding:11px; border-radius:12px; border:1.5px solid var(--study-border); background:var(--study-surface); color:var(--study-text); font-weight:800; font-size:13px; font-family:'Nunito',sans-serif; cursor:pointer; }
    .qe-scr-submit { flex:2; padding:11px; border-radius:12px; border:none; background:linear-gradient(135deg,var(--qa),#a855f7); color:#fff; font-weight:900; font-size:13px; font-family:'Nunito',sans-serif; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; }

    /* Keyboard hint */
    .qe-kbd-hint { font-size:11.5px; color:var(--study-text-muted); text-align:center; display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-top:16px; }
    .qe-kbd { display:inline-block; padding:2px 7px; border-radius:5px; border:1px solid var(--study-border); background:var(--study-subtle); font-size:10.5px; font-family:monospace; font-weight:700; color:var(--study-text-muted); }

    /* Feedback bar */
    .qe-feedback { position:fixed; bottom:0; left:0; right:0; padding:18px 24px; display:flex; align-items:center; gap:16px; z-index:500; transform:translateY(100%); transition:transform 0.3s cubic-bezier(0.16,1,0.3,1); }
    .qe-feedback.show { transform:translateY(0); }
    .qe-feedback.ok { background:linear-gradient(135deg,rgba(16,185,129,0.97),rgba(6,148,104,0.97)); }
    .qe-feedback.ng { background:linear-gradient(135deg,rgba(239,68,68,0.97),rgba(220,38,38,0.97)); }
    .qe-fb-icon { font-size:28px; }
    .qe-fb-body { flex:1; }
    .qe-fb-lbl { font-size:13px; font-weight:800; color:rgba(255,255,255,0.8); text-transform:uppercase; letter-spacing:0.07em; }
    .qe-fb-ans { font-size:18px; font-weight:900; color:#fff; }
    .qe-fb-next { padding:12px 28px; border-radius:9999px; background:rgba(255,255,255,0.25); border:2px solid rgba(255,255,255,0.5); color:#fff; font-weight:900; font-size:14px; font-family:'Nunito',sans-serif; cursor:pointer; display:flex; align-items:center; gap:6px; white-space:nowrap; transition:0.2s; }
    .qe-fb-next:hover { background:rgba(255,255,255,0.4); }

    /* Bonus pop */
    .qe-bonus { position:fixed; top:80px; left:50%; transform:translateX(-50%) translateY(-20px); opacity:0; background:linear-gradient(135deg,#f59e0b,#ef4444); color:#fff; padding:8px 20px; border-radius:9999px; font-weight:900; font-size:14px; z-index:600; transition:all 0.4s cubic-bezier(0.16,1,0.3,1); pointer-events:none; }
    .qe-bonus.show { opacity:1; transform:translateX(-50%) translateY(0); }

    /* Result Screen */
    .qe-result { padding:32px 20px 140px; max-width:800px; margin:0 auto; }
    .qe-result-hero { text-align:center; margin-bottom:24px; }
    .qe-result-emoji { font-size:52px; margin-bottom:10px; }
    .qe-result-title { font-size:24px; font-weight:900; margin:0 0 6px; }
    .qe-result-desc { color:var(--study-text-muted); font-size:15px; }
    .qe-result-top { display:flex; align-items:center; gap:28px; justify-content:center; flex-wrap:wrap; margin-bottom:28px; }
    .qe-ring-wrap { position:relative; width:140px; height:140px; flex-shrink:0; }
    .qe-ring-wrap svg { transform:rotate(-90deg); }
    .qe-ring-text { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
    .qe-ring-pct { font-size:32px; font-weight:900; color:var(--study-text); }
    .qe-ring-lbl { font-size:11px; font-weight:700; color:var(--study-text-muted); }
    .qe-stat-boxes { display:grid; grid-template-columns:repeat(2,1fr); gap:10px; }
    .qe-stat-box { background:var(--study-subtle); border-radius:14px; padding:14px 18px; text-align:center; min-width:80px; }
    .qe-stat-val { font-size:26px; font-weight:900; }
    .qe-stat-lbl { font-size:11px; font-weight:700; color:var(--study-text-muted); margin-top:2px; }

    /* Results Table */
    .qe-table-section { background:var(--study-surface); border:1px solid var(--study-border); border-radius:var(--radius-card); overflow:hidden; box-shadow:var(--study-shadow); margin-bottom:20px; }
    .qe-table-hdr { display:flex; align-items:center; justify-content:space-between; padding:16px 20px 12px; flex-wrap:wrap; gap:10px; border-bottom:1px solid var(--study-border); }
    .qe-table-title { font-size:15px; font-weight:900; margin:0; }
    .qe-filter-tabs { display:flex; gap:6px; flex-wrap:wrap; }
    .qe-filter-tab { padding:5px 14px; border-radius:9999px; font-size:12px; font-weight:800; font-family:'Nunito',sans-serif; cursor:pointer; border:1.5px solid var(--study-border); background:var(--study-surface); color:var(--study-text-muted); transition:0.2s; }
    .qe-filter-tab.active { background:var(--qa); border-color:var(--qa); color:#fff; }
    .qe-table-wrap { overflow-x:auto; max-height:380px; overflow-y:auto; }
    .qe-table { width:100%; border-collapse:collapse; font-size:13.5px; }
    .qe-table th { position:sticky; top:0; background:var(--study-subtle); padding:10px 14px; text-align:left; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:var(--study-text-muted); white-space:nowrap; border-bottom:1px solid var(--study-border); }
    .qe-table td { padding:11px 14px; border-bottom:1px solid var(--study-border); vertical-align:middle; }
    .qe-table tr:last-child td { border-bottom:none; }
    .qe-table tr.row-correct { background:rgba(16,185,129,0.04); }
    .qe-table tr.row-wrong { background:rgba(239,68,68,0.04); }
    .qe-table tr.hidden { display:none; }
    .qe-word-cell { font-size:15px; font-weight:900; color:var(--study-text); display:flex; align-items:center; gap:8px; }
    .qe-mini-listen { background:none; border:none; cursor:pointer; font-size:14px; opacity:0.6; transition:0.15s; }
    .qe-mini-listen:hover { opacity:1; transform:scale(1.15); }
    .qe-badge { display:inline-block; padding:2px 9px; border-radius:9999px; font-size:11px; font-weight:800; }
    .qe-badge.ok { background:rgba(16,185,129,0.15); color:#10b981; }
    .qe-badge.ng { background:rgba(239,68,68,0.12); color:#ef4444; }
    .qe-badge.tm { background:rgba(245,158,11,0.15); color:#f59e0b; }
    .qe-badge.sk { background:rgba(100,116,139,0.12); color:#64748b; }

    /* Result Actions */
    .qe-result-actions { display:flex; gap:10px; flex-wrap:wrap; justify-content:center; margin-bottom:24px; }
    .qe-btn-retry { padding:13px 22px; border-radius:9999px; border:none; background:linear-gradient(135deg,#f59e0b,#ef4444); color:#fff; font-weight:900; font-size:14px; font-family:'Nunito',sans-serif; cursor:pointer; display:inline-flex; align-items:center; gap:7px; transition:0.2s; }
    .qe-btn-redo { padding:13px 22px; border-radius:9999px; border:none; background:linear-gradient(135deg,var(--qa),#a855f7); color:#fff; font-weight:900; font-size:14px; font-family:'Nunito',sans-serif; cursor:pointer; display:inline-flex; align-items:center; gap:7px; transition:0.2s; }
    .qe-btn-back { padding:13px 22px; border-radius:9999px; background:var(--study-surface); color:var(--study-text); border:2px solid var(--study-border); font-weight:900; font-size:14px; font-family:'Nunito',sans-serif; cursor:pointer; text-decoration:none; display:inline-flex; align-items:center; gap:7px; transition:0.2s; }
    .qe-btn-retry:hover,.qe-btn-redo:hover,.qe-btn-back:hover { transform:translateY(-2px); box-shadow:var(--study-shadow-hover); }

    /* Responsive */
    @media(max-width:600px) {
      .qe-result-top { flex-direction:column; }
      .qe-stat-boxes { grid-template-columns:repeat(2,1fr); }
      .qe-settings-grid { grid-template-columns:1fr; }
    }
  `;
    document.head.appendChild(el);
  }

  /* ── HTML Rendering ──────────────────────────────────────────────── */
  function renderApp() {
    const root = document.getElementById('quiz-app');
    if (!root) return;

    // Detect which types are active for display
    const modeChips = USE_TYPES.map(t => `<div class="qe-mode-chip">${TYPE_LABELS[t] || t}</div>`).join('');

    root.innerHTML = `
  <!-- HUD -->
  <div class="qe-hud" id="qeHud" style="display:none;">
    <div class="qe-hud-stat"><i class="fa-solid fa-circle-question" style="color:var(--qa)"></i><span class="v" id="qeHudQ">1/20</span></div>
    <div class="qe-hud-prog"><div class="qe-hud-prog-fill" id="qeHudFill" style="width:5%"></div></div>
    <div class="qe-combo" id="qeCombo"> Combo <span id="qeComboN">0</span></div>
    <div class="qe-hud-stat"><i class="fa-solid fa-star" style="color:#f59e0b"></i><span class="v" id="qeHudScore">0</span></div>
    <div class="qe-timer" id="qeTimer">
      <svg viewBox="0 0 44 44">
        <circle class="qe-timer-track" cx="22" cy="22" r="18"/>
        <circle class="qe-timer-arc" id="qeTimerArc" cx="22" cy="22" r="18"/>
      </svg>
      <div class="qe-timer-num" id="qeTimerNum">15</div>
    </div>
  </div>

  <!-- Main -->
  <div class="qe-main" id="qeMain">

    <!-- Start Screen -->
    <div id="qeStart">
      <div class="qe-start-hero">
        <span style="font-size:13px;font-weight:800;color:var(--qa);text-transform:uppercase;">QUIZ ARENA</span>
        <h1>${MODE_ICON} ${MODE_TITLE}${LANG_NAME ? ' — ' + LANG_NAME : ''}</h1>
        <p>Trả lời đúng liên tiếp để tăng <strong>combo </strong>, trả lời nhanh để nhận <strong> x2 bonus</strong>!</p>
      </div>
      <div class="qe-setting-box">
        <label class="qe-setting-lbl"> CHỌN BỘ TỪ VỰNG</label>
        <select id="qeDeckSel" class="qe-select"></select>
      </div>
      <div class="qe-settings-grid">
        <div class="qe-setting-box" style="margin-bottom:0">
          <label class="qe-setting-lbl"> SỐ CÂU HỎI</label>
          <select id="qeCountSel" class="qe-select">
            <option value="10">10 câu — Nhanh</option>
            <option value="20" selected>20 câu — Tiêu chuẩn</option>
            <option value="30">30 câu — Toàn diện</option>
            <option value="all">Tất cả từ trong bộ</option>
          </select>
        </div>
        <div class="qe-setting-box" style="margin-bottom:0">
          <label class="qe-setting-lbl"> THỜI GIAN MỖI CÂU</label>
          <select id="qeTimerSel" class="qe-select">
            <option value="0">Không giới hạn</option>
            <option value="10">10 giây (Thử thách)</option>
            <option value="15" selected>15 giây (Tiêu chuẩn)</option>
            <option value="20">20 giây</option>
            <option value="30">30 giây</option>
          </select>
        </div>
      </div>
      <div class="qe-setting-box">
        <label class="qe-setting-lbl" style="margin-bottom:10px;"> CÁC DẠNG CÂU HỎI TRONG BÀI</label>
        <div class="qe-mode-chips">${modeChips}</div>
      </div>
      <button class="qe-btn-start" onclick="QE.startQuiz()"><i class="fa-solid fa-play"></i> Bắt Đầu Quiz!</button>
    </div>

    <!-- Question Area -->
    <div id="qeQuestion" style="display:none;">
      <div class="qe-tools-bar">
        <button class="qe-tool-btn" id="qeBtnSkip" onclick="QE.useSkip()" title="Bỏ qua câu này (Phím S hoặc Alt+S)">
          <span class="qe-tool-icon">⏭</span>
          <span>Bỏ qua</span>
          <kbd class="qe-tool-kbd">S</kbd>
        </button>
        <button class="qe-tool-btn" id="qeBtnHint" onclick="QE.useHint()" title="Gợi ý 3 cấp độ (Phím H hoặc Alt+H)">
          <span class="qe-tool-icon"></span>
          <span>Gợi ý</span>
          <span class="qe-tool-badge" id="qeHintBadge">0/3</span>
          <kbd class="qe-tool-kbd">H</kbd>
        </button>
        <button class="qe-tool-btn" id="qeBtnListen" onclick="QE.useListen()" title="Nghe phát âm (Phím L hoặc Alt+L)">
          <span class="qe-tool-icon"></span>
          <span>Nghe</span>
          <kbd class="qe-tool-kbd">L</kbd>
        </button>
      </div>
      <div class="qe-card" id="qeCard">
        <div class="qe-type-badge" id="qeBadge"> Trắc Nghiệm</div>
        <div class="qe-word-display" id="qeDisplay"></div>
        <div class="qe-phonetic" id="qePhonetic"></div>
        <div class="qe-context" id="qeContext"></div>

        <!-- Vùng hiển thị Gợi Ý 3 cấp (Hint Display Box) -->
        <div class="qe-hint-box" id="qeHintBox" style="display:none;"></div>

        <!-- ABCD -->
        <div class="qe-options" id="qeOptions">
          <button class="qe-opt" id="qeOpt0" onclick="QE.selectOpt(0)"><span class="qe-opt-key">1</span><span id="qeOpt0T"></span></button>
          <button class="qe-opt" id="qeOpt1" onclick="QE.selectOpt(1)"><span class="qe-opt-key">2</span><span id="qeOpt1T"></span></button>
          <button class="qe-opt" id="qeOpt2" onclick="QE.selectOpt(2)"><span class="qe-opt-key">3</span><span id="qeOpt2T"></span></button>
          <button class="qe-opt" id="qeOpt3" onclick="QE.selectOpt(3)"><span class="qe-opt-key">4</span><span id="qeOpt3T"></span></button>
        </div>
        <!-- Typing -->
        <div id="qeTyping" style="display:none;">
          <input type="text" id="qeTypeInput" class="qe-type-input" placeholder="Gõ từ vào đây..." autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" onkeydown="QE.typeKeydown(event)">
          <button class="qe-type-submit" onclick="QE.submitTyping()"><i class="fa-solid fa-paper-plane"></i> Xác nhận <kbd class="qe-kbd" style="color:rgba(255,255,255,0.8);background:rgba(255,255,255,0.15);border-color:rgba(255,255,255,0.3);">Enter</kbd></button>
          <div class="qe-type-hint" id="qeTypeHint"></div>
        </div>
        <!-- Scramble -->
        <div id="qeScramble" style="display:none;">
          <p style="font-size:13px;color:var(--study-text-muted);margin-bottom:8px;font-weight:700;">Gõ trực tiếp từ bàn phím hoặc bấm các ô chữ bên dưới:</p>
          <div class="qe-scr-answer" id="qeScrAnswer"></div>
          <div class="qe-scr-tiles" id="qeScrTiles"></div>
          <div class="qe-scr-btns">
            <button class="qe-scr-clear" onclick="QE.clearScramble()" title="Phím Esc">↩ Xóa hết <kbd class="qe-kbd" style="font-size:10px;margin-left:3px;">Esc</kbd></button>
            <button class="qe-scr-clear" onclick="QE.removeLastTile()" style="max-width:130px;" title="Phím Backspace">⌫ Xóa chữ <kbd class="qe-kbd" style="font-size:10px;margin-left:3px;">⌫</kbd></button>
            <button class="qe-scr-submit" onclick="QE.submitScramble()"><i class="fa-solid fa-check"></i> Xác nhận <kbd class="qe-kbd" style="color:rgba(255,255,255,0.8);background:rgba(255,255,255,0.15);border-color:rgba(255,255,255,0.3);font-size:10px;">Enter</kbd></button>
          </div>
          <div class="qe-kbd-hint" id="qeScrKbdHint" style="margin-top:10px;justify-content:center;">
            <span><kbd class="qe-kbd">A-Z</kbd> gõ trực tiếp</span>
            <span><kbd class="qe-kbd">⌫</kbd> xóa ký tự</span>
            <span><kbd class="qe-kbd">Esc</kbd> xóa hết</span>
            <span><kbd class="qe-kbd">Enter</kbd> xác nhận</span>
          </div>
        </div>
        <!-- Keyboard hint -->
        <div class="qe-kbd-hint" id="qeKbdHint">
          <span><kbd class="qe-kbd">1</kbd><kbd class="qe-kbd">2</kbd><kbd class="qe-kbd">3</kbd><kbd class="qe-kbd">4</kbd> chọn</span>
          <span><kbd class="qe-kbd">Space</kbd> tiếp tục</span>
          <span><kbd class="qe-kbd">S</kbd> bỏ qua</span>
          <span><kbd class="qe-kbd">H</kbd> gợi ý (3 lần)</span>
          <span><kbd class="qe-kbd">L</kbd> nghe</span>
        </div>
      </div>
    </div>

    <!-- Result Screen -->
    <div class="qe-result" id="qeResult" style="display:none;">
      <div class="qe-result-hero">
        <div class="qe-result-emoji" id="qeResEmoji"></div>
        <h2 class="qe-result-title" id="qeResTitle">Hoàn thành!</h2>
        <p class="qe-result-desc" id="qeResDesc"></p>
      </div>
      <div class="qe-result-top">
        <div class="qe-ring-wrap">
          <svg viewBox="0 0 140 140" width="140" height="140">
            <circle cx="70" cy="70" r="60" fill="none" stroke="var(--study-border)" stroke-width="10"/>
            <circle id="qeRingFill" cx="70" cy="70" r="60" fill="none" stroke="${ACCENT}" stroke-width="10"
                stroke-linecap="round" stroke-dasharray="377" stroke-dashoffset="377"
                style="transition:stroke-dashoffset 1s ease,stroke 0.5s;"/>
          </svg>
          <div class="qe-ring-text"><div class="qe-ring-pct" id="qeResPct">0%</div><div class="qe-ring-lbl">ĐỘ CHÍNH XÁC</div></div>
        </div>
        <div class="qe-stat-boxes">
          <div class="qe-stat-box"><div class="qe-stat-val" id="qeResC" style="color:#10b981">0</div><div class="qe-stat-lbl"> Đúng</div></div>
          <div class="qe-stat-box"><div class="qe-stat-val" id="qeResW" style="color:#ef4444">0</div><div class="qe-stat-lbl"> Sai</div></div>
          <div class="qe-stat-box"><div class="qe-stat-val" id="qeResS" style="color:#f59e0b">0</div><div class="qe-stat-lbl"> Điểm</div></div>
          <div class="qe-stat-box"><div class="qe-stat-val" id="qeResCB">0</div><div class="qe-stat-lbl"> Combo Max</div></div>
        </div>
      </div>

      <!-- Action buttons -->
      <div class="qe-result-actions">
        <button class="qe-btn-retry" id="qeRetryWrongBtn" onclick="QE.retryWrong()"> Ôn lại từ sai <span id="qeWrongN"></span></button>
        <button class="qe-btn-redo" onclick="QE.startQuiz()"> Làm lại</button>
        <a class="qe-btn-back" href="${BACK_URL}">← Về luyện tập</a>
      </div>

      <!-- Detail table -->
      <div class="qe-table-section">
        <div class="qe-table-hdr">
          <h3 class="qe-table-title"> Chi Tiết Từng Từ</h3>
          <div class="qe-filter-tabs">
            <button class="qe-filter-tab active" id="qeFAll" onclick="QE.filterResult('all')">Tất cả</button>
            <button class="qe-filter-tab" id="qeFC" onclick="QE.filterResult('correct')"> Đã thuộc</button>
            <button class="qe-filter-tab" id="qeFW" onclick="QE.filterResult('wrong')"> Chưa thuộc</button>
          </div>
        </div>
        <div class="qe-table-wrap">
          <table class="qe-table">
            <thead><tr><th>#</th><th>Từ</th><th>Nghĩa</th><th>Dạng câu</th><th>Kết quả</th><th>Điểm</th></tr></thead>
            <tbody id="qeTableBody"></tbody>
          </table>
        </div>
      </div>
    </div>

  </div><!-- /qe-main -->

  <!-- Feedback bar -->
  <div class="qe-feedback" id="qeFeedback">
    <div class="qe-fb-icon" id="qeFbIcon"></div>
    <div class="qe-fb-body">
      <div class="qe-fb-lbl" id="qeFbLbl">Chính xác!</div>
      <div class="qe-fb-ans" id="qeFbAns"></div>
    </div>
    <button class="qe-fb-next" onclick="QE.next()">Tiếp <i class="fa-solid fa-arrow-right"></i> <kbd class="qe-kbd" style="color:rgba(255,255,255,0.8);background:rgba(255,255,255,0.15);border-color:rgba(255,255,255,0.3);">Space</kbd></button>
  </div>

  <!-- Bonus pop -->
  <div class="qe-bonus" id="qeBonus"> x2 BONUS!</div>
  `;
  }

  /* ── Deck Loading ────────────────────────────────────────────────── */
  function loadDecks() {
    const decks = window.studyStorage?.getDecks(LANG) || [];
    const sel = document.getElementById('qeDeckSel');
    if (!sel) return;
    sel.innerHTML = '';
    if (!decks.length) {
      sel.innerHTML = '<option value="">— Chưa có bộ từ vựng —</option>';
      return;
    }
    decks.forEach(d => {
      const o = document.createElement('option');
      o.value = d.id;
      o.textContent = `${d.title} (${d.words.length} từ)`;
      sel.appendChild(o);
    });

    // Tự động khôi phục cài đặt thời gian trước đó người dùng đã chọn
    try {
      const savedTimer = localStorage.getItem('mhent_quiz_timer');
      const timerSel = document.getElementById('qeTimerSel');
      if (timerSel && savedTimer !== null && timerSel.querySelector(`option[value="${savedTimer}"]`)) {
        timerSel.value = savedTimer;
      }
      if (timerSel) {
        timerSel.onchange = function () {
          try { localStorage.setItem('mhent_quiz_timer', this.value); } catch (e) { }
        };
      }
    } catch (e) { }
  }

  /* ── Start Quiz ──────────────────────────────────────────────────── */
  function startQuiz(wordsOverride) {
    let src = wordsOverride;
    if (!src) {
      const deckId = document.getElementById('qeDeckSel')?.value;
      const deck = (deckId && window.studyStorage?.getDeckById(LANG, deckId))
        || window.studyStorage?.getDecks(LANG)?.[0];
      if (!deck?.words?.length) {
        window.studyUI?.showToast('Bộ từ vựng trống!', 'error'); return;
      }
      src = deck.words.filter(w => w.word && w.meaning);
    }
    if (src.length < 2) {
      window.studyUI?.showToast('Cần ít nhất 2 từ để tạo quiz!', 'error'); return;
    }
    allWords = src;
    const countSel = document.getElementById('qeCountSel')?.value || '20';
    const total = countSel === 'all' ? allWords.length : Math.min(parseInt(countSel), allWords.length);

    const timerSel = document.getElementById('qeTimerSel');
    const rawTimer = timerSel ? timerSel.value : (localStorage.getItem('mhent_quiz_timer') || '15');
    const parsedTimer = parseInt(rawTimer, 10);
    timerMaxSec = isNaN(parsedTimer) ? 15 : parsedTimer;
    timerEnabled = timerMaxSec > 0;
    try { localStorage.setItem('mhent_quiz_timer', String(timerMaxSec)); } catch (e) { }

    questions = buildQuestions(allWords, total);
    sessionLog = [];
    currentIdx = 0; score = 0; combo = 0; maxCombo = 0;
    correctCount = 0; wrongCount = 0; answered = false;
    hintTier = 0;
    currentHintMask = null;
    updateToolsUI();

    $('qeStart').style.display = 'none';
    $('qeResult').style.display = 'none';
    $('qeQuestion').style.display = 'block';
    $('qeHud').style.display = 'flex';
    $('qeFeedback').className = 'qe-feedback';
    updateHUD();
    loadQuestion();
  }

  /* ── Build Questions ─────────────────────────────────────────────── */
  function buildQuestions(words, total) {
    const shuffled = shuffle([...words]).slice(0, total);
    return shuffled.map(word => {
      const wfEntries = getValidWordFamily(word);
      const pool = USE_TYPES.slice();
      // Filter out invalid types for this word
      const valid = pool.filter(t => {
        if (t === 'scramble' && word.word.length < 2) return false;
        if (t === 'mcq_fill' && !word.example && USE_TYPES.length > 1) return false;
        if (t === 'mcq_word_form' && !wfEntries) return false;
        return true;
      });
      if (!valid.length) {
        const fallback = (USE_TYPES[0] && USE_TYPES[0] !== 'mcq_word_form') ? USE_TYPES[0] : 'mcq_meaning_word';
        valid.push(fallback);
      }
      let type = valid[Math.floor(Math.random() * valid.length)];
      if (type === 'mcq_word_form' && !wfEntries) {
        type = 'mcq_meaning_word';
      }

      if (type === 'mcq_word_form' && wfEntries) {
        // Pick a target entry whose value preferably differs from word.word
        const diffEntries = wfEntries.filter(e => norm(e.val) !== norm(word.word));
        const target = diffEntries.length
          ? diffEntries[Math.floor(Math.random() * diffEntries.length)]
          : wfEntries[Math.floor(Math.random() * wfEntries.length)];

        const correctAns = target.val;
        const seenNorm = new Set([norm(correctAns)]);
        const distractorArr = [];
        const addDistractor = (str) => {
          if (!str || typeof str !== 'string') return;
          const n = norm(str);
          if (!n || seenNorm.has(n)) return;
          seenNorm.add(n);
          distractorArr.push(str.trim());
        };

        // 1. Add other forms from word family
        wfEntries.forEach(e => addDistractor(e.val));
        // 2. Add root word if different
        addDistractor(word.word);
        // 3. If still less than 3, add other words from deck
        const otherWords = shuffle(words.filter(w => w.id !== word.id));
        for (const ow of otherWords) {
          if (distractorArr.length >= 3) break;
          addDistractor(ow.word);
        }
        const finalDistractors = distractorArr.slice(0, 3);
        const options = shuffle([correctAns, ...finalDistractors]);

        return {
          word,
          type: 'mcq_word_form',
          targetCat: target.cat,
          targetCatLabel: getCatName(target.cat),
          correctAns,
          options,
          distractors: finalDistractors.map(d => ({ word: d }))
        };
      }

      const distractors = shuffle(words.filter(w => w.id !== word.id)).slice(0, 3);
      return { word, type, distractors };
    });
  }

  /* ── Load Question ───────────────────────────────────────────────── */
  function loadQuestion() {
    if (currentIdx >= questions.length) { showResult(); return; }
    answered = false;
    hintTier = 0;
    currentHintMask = null;
    const hintBox = $('qeHintBox');
    if (hintBox) { hintBox.style.display = 'none'; hintBox.innerHTML = ''; }
    updateToolsUI();
    hideFeedback();
    const q = questions[currentIdx];
    renderQuestion(q);
    updateHUD();
    startTimer();
    if (q.type === 'mcq_listening' || q.type === 'type_listening') {
      setTimeout(() => speak(q.word.word), 450);
    }
  }

  /* ── Render Question ─────────────────────────────────────────────── */
  function renderQuestion(q) {
    const { word, type, distractors } = q;
    // Reset panels
    $('qeOptions').style.display = 'grid';
    $('qeTyping').style.display = 'none';
    $('qeScramble').style.display = 'none';
    $('qePhonetic').textContent = '';
    $('qeContext').textContent = '';
    // Re-animate card
    const card = $('qeCard');
    card.style.animation = 'none'; void card.offsetHeight; card.style.animation = '';

    const badge = $('qeBadge');
    const display = $('qeDisplay');
    display.className = 'qe-word-display';

    switch (type) {
      case 'mcq_meaning_word': {
        if (word.pos === 'phrasal_verb') badge.textContent = ' Nghĩa → Cụm Động Từ (ABCD)';
        else if (word.pos === 'collocation') badge.textContent = ' Nghĩa → Collocation (ABCD)';
        else badge.textContent = ' Nghĩa → Từ (ABCD)';
        display.style.fontSize = '1.7rem'; display.textContent = word.meaning;
        const posBadge = getPosBadgeLabel(word);
        if (posBadge) {
          $('qeContext').innerHTML = `<span class="qe-pos-pill"> Loại từ: <strong>${esc(posBadge)}</strong></span>`;
        }
        renderOpts(shuffle([word.word, ...distractors.map(d => d.word)]), word.word);
        $('qeKbdHint').style.display = 'flex';
        break;
      }

      case 'mcq_word_meaning': {
        if (word.pos === 'phrasal_verb') badge.textContent = ' Cụm Động Từ → Nghĩa (ABCD)';
        else if (word.pos === 'collocation') badge.textContent = ' Collocation → Nghĩa (ABCD)';
        else badge.textContent = ' Từ → Nghĩa (ABCD)';
        display.style.fontSize = '2.8rem';
        display.innerHTML = `${esc(word.word)} <button class="qe-listen-btn" onclick="QE.speakPulse(this,'${ea(word.word)}')" title="Nghe"></button>`;
        $('qePhonetic').textContent = word.phonetic || '';
        const posBadge = getPosBadgeLabel(word);
        if (posBadge) {
          $('qeContext').innerHTML = `<span class="qe-pos-pill"> Loại từ: <strong>${esc(posBadge)}</strong></span>`;
        }
        renderOpts(shuffle([word.meaning, ...distractors.map(d => d.meaning)]), word.meaning);
        $('qeKbdHint').style.display = 'flex';
        break;
      }

      case 'mcq_listening':
        badge.textContent = ' Nghe → Chọn Từ (ABCD)';
        display.style.fontSize = '1rem';
        display.innerHTML = `<button class="qe-listen-btn" id="qeBigListen" onclick="QE.speakPulse(this,'${ea(word.word)}')" style="font-size:1rem;padding:14px 28px;"> Nhấn để nghe lại</button>`;
        renderOpts(shuffle([word.word, ...distractors.map(d => d.word)]), word.word);
        $('qeKbdHint').style.display = 'flex'; break;

      case 'mcq_fill': {
        const posBadge = getPosBadgeLabel(word);
        if (word.pos === 'phrasal_verb') {
          badge.textContent = ' Điền Cụm Động Từ (Phrasal Verb)';
        } else if (word.pos === 'collocation') {
          badge.textContent = ' Điền Collocation (Cụm Cố Định)';
        } else {
          badge.textContent = ' Điền Từ Vào Câu (ABCD)';
        }
        display.classList.add('is-sentence');
        const blankObj = makeFillBlank(word.example, word);
        display.innerHTML = blankObj.html;

        let ctx = '';
        if (posBadge) {
          ctx += `<div style="margin-bottom:6px;"><span class="qe-pos-pill"> Loại từ cần điền: <strong>${esc(posBadge)}</strong></span></div>`;
        }
        if (word.exampleTrans) {
          ctx += `<div style="font-size:14px;color:var(--study-text-muted);font-weight:600;">${esc(word.exampleTrans)}</div>`;
        }
        $('qeContext').innerHTML = ctx;
        renderOpts(shuffle([word.word, ...distractors.map(d => d.word)]), word.word);
        $('qeKbdHint').style.display = 'flex'; break;
      }

      case 'mcq_word_form': {
        badge.textContent = '‍‍ Biến Đổi Dạng Từ (Word Form)';
        display.style.fontSize = '2.4rem';
        display.innerHTML = `
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span>${esc(word.word)}</span>
            <button class="qe-listen-btn" onclick="QE.speakPulse(this,'${ea(word.word)}')" title="Nghe từ gốc"></button>
          </div>
          <div style="font-size:14px;color:var(--study-text-muted);font-weight:700;">Từ gốc nghĩa là: <em>"${esc(word.meaning)}"</em></div>
        </div>
      `;
        if (word.phonetic) $('qePhonetic').textContent = word.phonetic;
        $('qeContext').innerHTML = `
        <div style="font-size:15px;font-weight:800;color:var(--study-text);margin-bottom:6px;">
          Hãy chọn dạng <span class="qe-pos-pill" style="font-size:13px;">${esc(q.targetCatLabel)}</span> của từ trên:
        </div>
      `;
        renderOpts(q.options, q.correctAns);
        $('qeKbdHint').style.display = 'flex';
        break;
      }

      case 'type_meaning': {
        if (word.pos === 'phrasal_verb') badge.textContent = ' Nghĩa → Gõ Cụm Động Từ';
        else if (word.pos === 'collocation') badge.textContent = ' Nghĩa → Gõ Collocation';
        else badge.textContent = ' Nghĩa → Gõ Từ';
        display.style.fontSize = '1.8rem'; display.textContent = word.meaning;
        const posBadge = getPosBadgeLabel(word);
        if (posBadge) {
          $('qeContext').innerHTML = `<span class="qe-pos-pill"> Loại từ: <strong>${esc(posBadge)}</strong></span>`;
        }
        showTyping(); $('qeKbdHint').style.display = 'none'; break;
      }

      case 'type_listening':
        badge.textContent = ' Nghe → Gõ Từ';
        display.style.fontSize = '1rem';
        display.innerHTML = `<button class="qe-listen-btn" onclick="QE.speakPulse(this,'${ea(word.word)}')" style="font-size:1rem;padding:14px 28px;"> Nhấn để nghe lại</button>`;
        showTyping(); $('qeKbdHint').style.display = 'none'; break;

      case 'scramble':
        badge.textContent = ' Sắp Xếp Chữ Cái';
        display.style.fontSize = '1.7rem'; display.textContent = word.meaning;
        $('qeOptions').style.display = 'none';
        $('qeScramble').style.display = 'block';
        $('qeKbdHint').style.display = 'none';
        buildScramble(word.word); break;
    }
  }

  function showTyping() {
    $('qeOptions').style.display = 'none';
    $('qeTyping').style.display = 'block';
    const inp = $('qeTypeInput');
    inp.value = ''; inp.className = 'qe-type-input'; inp.disabled = false;
    $('qeTypeHint').textContent = '';
    setTimeout(() => inp.focus(), 100);
  }

  /* ── ABCD Options ────────────────────────────────────────────────── */
  function renderOpts(options, correctAns) {
    for (let i = 0; i < 4; i++) {
      const btn = $(`qeOpt${i}`);
      btn.className = 'qe-opt'; btn.disabled = false;
      btn.dataset.correct = options[i] === correctAns ? '1' : '0';
      $(`qeOpt${i}T`).textContent = options[i] || '';
    }
  }

  function selectOpt(idx) {
    if (answered) return;
    answered = true; stopTimer();
    const btn = $(`qeOpt${idx}`);
    const ok = btn.dataset.correct === '1';
    for (let i = 0; i < 4; i++) {
      const b = $(`qeOpt${i}`); b.disabled = true;
      if (b.dataset.correct === '1') b.classList.add('correct');
      else if (i === idx && !ok) b.classList.add('wrong');
    }
    const q = questions[currentIdx];
    if (q.type === 'mcq_word_form') {
      handleResult(
        ok,
        q.word,
        ok
          ? `Chính xác! Dạng ${q.targetCatLabel} của "${q.word.word}" là "${q.correctAns}"`
          : `Đáp án đúng: ${q.correctAns} (${q.targetCatLabel})`
      );
    } else {
      handleResult(ok, q.word);
    }
  }

  /* ── Typing ──────────────────────────────────────────────────────── */
  function typeKeydown(e) {
    if (e.key === 'Enter') { e.preventDefault(); if (!answered) submitTyping(); else next(); }
  }

  function submitTyping() {
    if (answered) return;
    const inp = $('qeTypeInput');
    const val = inp.value.trim();
    if (!val) return;
    answered = true; stopTimer();
    const word = questions[currentIdx].word;

    let ok = norm(val) === norm(word.word);
    if (!ok && word.phonetic) {
      const cleanPhon = norm(word.phonetic.replace(/[\[\]\/\(\)\-–—]/g, ' '));
      const phonParts = word.phonetic.replace(/[\[\]\/\(\)]/g, ' ').split(/[\s\-–—]+/).map(p => norm(p)).filter(p => p.length >= 1);
      if (norm(val) === cleanPhon || phonParts.includes(norm(val))) {
        ok = true;
      }
    }

    inp.disabled = true;
    inp.className = 'qe-type-input ' + (ok ? 'correct' : 'wrong');
    const feedbackMsg = ok
      ? (norm(val) === norm(word.word) ? '' : `Chính xác! (${word.word} — ${word.phonetic || ''})`)
      : `Đáp án đúng: ${word.word}${word.phonetic ? ' ' + word.phonetic : ''}`;
    handleResult(ok, word, feedbackMsg);
  }

  /* ── Scramble ────────────────────────────────────────────────────── */
  function renderScramblePlaceholder() {
    const ansEl = $('qeScrAnswer');
    if (!ansEl) return;
    if (!scrambleAnswer.length) {
      if (!ansEl.querySelector('.qe-scr-placeholder')) {
        ansEl.innerHTML = '<span class="qe-scr-placeholder">Gõ từ bàn phím hoặc bấm các ô chữ bên dưới...</span>';
      }
    } else {
      const ph = ansEl.querySelector('.qe-scr-placeholder');
      if (ph) ph.remove();
    }
  }

  function buildScramble(wordStr) {
    const cleanChars = (wordStr || '').split('').filter(ch => ch.trim() !== '' && !/[.,!?;:\/\\()\[\]]/.test(ch));
    scrambleTileMap = shuffle(cleanChars).map((ch, i) => ({ ch, idx: i, used: false }));
    scrambleAnswer = [];
    const ansEl = $('qeScrAnswer');
    if (ansEl) {
      ansEl.innerHTML = '';
      ansEl.className = 'qe-scr-answer';
    }
    renderScramblePlaceholder();
    const tilesEl = $('qeScrTiles');
    if (tilesEl) {
      tilesEl.innerHTML = '';
      scrambleTileMap.forEach((t, i) => {
        const el = document.createElement('div');
        el.className = 'qe-tile'; el.textContent = t.ch;
        el.dataset.ti = i;
        el.addEventListener('click', () => addTile(i, el));
        tilesEl.appendChild(el);
      });
    }
  }

  function removeLastTile() {
    if (answered || !scrambleAnswer.length) return;
    const last = scrambleAnswer.pop();
    scrambleTileMap[last.ti].used = false;
    document.querySelector(`#qeScrTiles [data-ti="${last.ti}"]`)?.classList.remove('used');
    const ansEl = $('qeScrAnswer');
    if (ansEl) {
      const lastTileEl = ansEl.querySelector(`.qe-tile.ans[data-ti="${last.ti}"]`) || ansEl.lastElementChild;
      if (lastTileEl && !lastTileEl.classList.contains('qe-scr-placeholder')) {
        lastTileEl.remove();
      }
    }
    renderScramblePlaceholder();
  }

  function addTile(ti, el) {
    if (answered || scrambleTileMap[ti].used) return;
    const ansEl = $('qeScrAnswer');
    if (ansEl) {
      const ph = ansEl.querySelector('.qe-scr-placeholder');
      if (ph) ph.remove();
    }

    scrambleTileMap[ti].used = true;
    const tileDom = el || document.querySelector(`#qeScrTiles [data-ti="${ti}"]`);
    if (tileDom) tileDom.classList.add('used');
    scrambleAnswer.push({ ch: scrambleTileMap[ti].ch, ti });

    const tile = document.createElement('div');
    tile.className = 'qe-tile ans';
    tile.textContent = scrambleTileMap[ti].ch;
    tile.dataset.ti = ti;
    tile.addEventListener('click', () => {
      if (answered) return;
      scrambleTileMap[ti].used = false;
      document.querySelector(`#qeScrTiles [data-ti="${ti}"]`)?.classList.remove('used');
      const idx = scrambleAnswer.findIndex(a => a.ti === ti);
      if (idx !== -1) scrambleAnswer.splice(idx, 1);
      tile.remove();
      renderScramblePlaceholder();
    });
    if (ansEl) ansEl.appendChild(tile);
  }

  function clearScramble() {
    if (answered) return;
    scrambleAnswer = [];
    scrambleTileMap.forEach(t => t.used = false);
    document.querySelectorAll('#qeScrTiles .qe-tile').forEach(t => t.classList.remove('used'));
    const ansEl = $('qeScrAnswer');
    if (ansEl) ansEl.innerHTML = '';
    renderScramblePlaceholder();
  }

  function handleScrambleKey(keyChar) {
    if (answered) return false;
    if (!keyChar || typeof keyChar !== 'string') return false;
    const target = keyChar.toLowerCase();

    // Find first unused tile with matching character (case-insensitive)
    const matchIdx = scrambleTileMap.findIndex(t => !t.used && t.ch.toLowerCase() === target);
    if (matchIdx !== -1) {
      const el = document.querySelector(`#qeScrTiles [data-ti="${matchIdx}"]`);
      addTile(matchIdx, el);
      return true;
    } else {
      // Shake answer box as feedback that letter doesn't match available unused tiles
      const ansEl = $('qeScrAnswer');
      if (ansEl) {
        ansEl.classList.remove('shake');
        void ansEl.offsetWidth; // force reflow
        ansEl.classList.add('shake');
        setTimeout(() => ansEl.classList.remove('shake'), 350);
      }
      return false;
    }
  }

  function submitScramble() {
    if (answered) return;
    if (!scrambleAnswer.length) { window.studyUI?.showToast('Hãy chọn ít nhất một ô chữ!', 'error'); return; }
    answered = true; stopTimer();
    const userWord = scrambleAnswer.map(t => t.ch).join('');
    const word = questions[currentIdx].word;
    const ok = norm(userWord) === norm(word.word);
    $('qeScrAnswer').className = 'qe-scr-answer ' + (ok ? 'correct' : 'wrong');
    handleResult(ok, word, ok ? '' : `Đáp án đúng: ${word.word}`);
  }

  /* ── Result Handler ──────────────────────────────────────────────── */
  function handleResult(ok, word, msg) {
    let pts = 0, resultTag;
    if (ok) {
      correctCount++; combo++; if (combo > maxCombo) maxCombo = combo;
      pts = (timerEnabled && timerRemaining > timerMaxSec * 0.5) ? 20 : 10;
      if (pts === 20) showBonus();
      score += pts; resultTag = 'correct';
      window.studyUI?.playDing();
      showFeedback(true, word, msg || `${word.word} — ${word.meaning}`);
    } else {
      wrongCount++; combo = 0; pts = 0;
      resultTag = msg?.includes('Hết giờ') ? 'timeout' : msg?.includes('Bỏ qua') ? 'skip' : 'wrong';
      window.studyUI?.playWrong();
      showFeedback(false, word, msg || `Đáp án đúng: ${word.word}`);
    }
    updateCombo(); updateHUD();
    sessionLog.push({ word, type: questions[currentIdx].type, result: resultTag, pts });
  }

  /* ── Feedback ────────────────────────────────────────────────────── */
  function showFeedback(ok, word, msg) {
    const bar = $('qeFeedback');
    bar.className = 'qe-feedback show ' + (ok ? 'ok' : 'ng');
    $('qeFbIcon').textContent = ok ? '' : '';
    $('qeFbLbl').textContent = ok ? ' Chính xác!' : ' Chưa đúng rồi';
    $('qeFbAns').textContent = msg;
  }
  function hideFeedback() { $('qeFeedback').className = 'qe-feedback'; }

  function next() {
    if (!answered) return;
    currentIdx++;
    loadQuestion();
  }

  /* ── Timer ───────────────────────────────────────────────────────── */
  function startTimer() {
    stopTimer();
    const timerBox = $('qeTimer');
    if (!timerEnabled || timerMaxSec <= 0) {
      if (timerBox) timerBox.style.display = 'none';
      return;
    }
    if (timerBox) timerBox.style.display = 'block';

    timerRemaining = timerMaxSec;
    const num = $('qeTimerNum');
    const arc = $('qeTimerArc');
    const circ = 113.1;

    const updateDisplay = () => {
      try {
        const rem = Math.max(0, timerRemaining);
        if (num) num.textContent = rem;
        if (arc) {
          const offset = circ - (rem / timerMaxSec) * circ;
          arc.style.strokeDashoffset = `${offset}px`;
          arc.setAttribute('stroke-dashoffset', String(offset));
          const cls = 'qe-timer-arc' + (rem <= 5 ? ' danger' : rem <= timerMaxSec * 0.4 ? ' warn' : '');
          arc.setAttribute('class', cls);
        }
      } catch (err) {
        console.warn('Timer display update error:', err);
      }
    };

    updateDisplay();

    timerInterval = setInterval(() => {
      if (answered) {
        stopTimer();
        return;
      }
      timerRemaining--;
      updateDisplay();

      if (timerRemaining <= 0) {
        stopTimer();
        if (!answered) {
          answered = true;
          wrongCount++; combo = 0; updateCombo();
          window.studyUI?.playWrong();
          const word = questions[currentIdx].word;
          for (let i = 0; i < 4; i++) {
            const b = $(`qeOpt${i}`);
            if (b) {
              b.disabled = true;
              if (b.dataset.correct === '1') b.classList.add('correct');
            }
          }
          const inp = $('qeTypeInput'); if (inp) inp.disabled = true;
          const q = questions[currentIdx];
          const correctMsg = q.type === 'mcq_word_form'
            ? `⏰ Hết giờ! Đáp án đúng: ${q.correctAns} (${q.targetCatLabel})`
            : `⏰ Hết giờ! Đáp án đúng: ${word.word}`;
          showFeedback(false, word, correctMsg);
          sessionLog.push({ word, type: q.type, result: 'timeout', pts: 0 });
          updateToolsUI();
          updateHUD();
        }
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  /* ── HUD ─────────────────────────────────────────────────────────── */
  function updateHUD() {
    const total = questions.length;
    $('qeHudQ').textContent = `${Math.min(currentIdx + 1, total)}/${total}`;
    $('qeHudFill').style.width = `${(currentIdx / total) * 100}%`;
    $('qeHudScore').textContent = score;
  }
  function updateCombo() {
    $('qeComboN').textContent = combo;
    $('qeCombo').className = 'qe-combo' + (combo >= 3 ? ' hot' : '');
  }
  function showBonus() {
    const pop = $('qeBonus'); pop.classList.add('show');
    setTimeout(() => pop.classList.remove('show'), 1500);
  }

  /* ── Tools (Skip, Hint 3-tier, Listen) ────────────────────────────── */
  function updateToolsUI() {
    const skipBtn = $('qeBtnSkip');
    const hintBtn = $('qeBtnHint');
    const listenBtn = $('qeBtnListen');
    const hintBadge = $('qeHintBadge');

    if (skipBtn) skipBtn.disabled = answered;
    if (listenBtn) listenBtn.disabled = false;
    if (hintBadge) hintBadge.textContent = `${hintTier}/3`;
    if (hintBtn) {
      hintBtn.disabled = answered || hintTier >= 3;
      hintBtn.title = hintTier >= 3 ? 'Đã dùng tối đa 3 gợi ý' : `Gợi ý cấp ${hintTier + 1}/3 (Phím H)`;
    }
  }

  function useSkip() {
    const q = questions[currentIdx];
    if (!q || answered) return;
    answered = true;
    stopTimer();
    wrongCount++; combo = 0; updateCombo();
    window.studyUI?.playWrong();

    // Highlight correct answer
    for (let i = 0; i < 4; i++) {
      const b = $(`qeOpt${i}`);
      if (b) {
        b.disabled = true;
        if (b.dataset.correct === '1') b.classList.add('correct');
      }
    }
    const inp = $('qeTypeInput'); if (inp) inp.disabled = true;

    const correctMsg = q.type === 'mcq_word_form'
      ? `⏭ Đã bỏ qua — Đáp án đúng: ${q.correctAns} (${q.targetCatLabel})`
      : `⏭ Đã bỏ qua — Đáp án đúng: ${q.word.word}`;
    showFeedback(false, q.word, correctMsg);
    sessionLog.push({ word: q.word, type: q.type, result: 'skip', pts: 0 });
    updateToolsUI();
    updateHUD();
  }

  function useListen() {
    const q = questions[currentIdx];
    if (!q) return;
    const btn = $('qeBtnListen');
    if (btn) {
      btn.classList.add('pulsing');
      setTimeout(() => btn.classList.remove('pulsing'), 600);
    }
    speak(q.word.word);
  }

  function useHint() {
    const q = questions[currentIdx];
    if (!q || answered) return;
    if (hintTier >= 3) {
      window.studyUI?.showToast('Đã mở tối đa 3 gợi ý cho câu này!', 'info', 2000);
      return;
    }

    hintTier++;
    window.studyUI?.playDing();
    updateToolsUI();

    const hintBox = $('qeHintBox');
    if (!hintBox) return;
    hintBox.style.display = 'block';

    const rawWord = (q.type === 'mcq_word_form' ? q.correctAns : q.word.word) || '';
    let hintHdr = '';
    let hintBody = '';

    if (hintTier === 1) {
      if (q.type === 'mcq_word_form') {
        hintHdr = ' Gợi Ý 1/3: Dạng Từ & Ngữ Cảnh';
        hintBody = `
        <div class="qe-hint-content">Cần tìm dạng: <span class="qe-pos-pill">${esc(q.targetCatLabel)}</span> của từ <strong>"${esc(q.word.word)}"</strong></div>
        <div style="font-size:13px;color:var(--study-text-muted);margin-top:6px;">Từ gốc nghĩa là: "${esc(q.word.meaning)}"</div>
      `;
      } else {
        hintHdr = ' Gợi Ý 1/3: Ngữ Cảnh & Loại Từ (Part of Speech)';
        const posLabel = getPosBadgeLabel(q.word);
        const wfEntries = getValidWordFamily(q.word);
        let extraHint = '';
        if (posLabel) {
          extraHint += `<div style="margin-top:6px;"><span class="qe-pos-pill"> Loại từ: <strong>${esc(posLabel)}</strong></span></div>`;
        }
        if (wfEntries && wfEntries.length) {
          const familyStr = wfEntries.map(e => `${getCatShort(e.cat)}: <strong>${esc(e.val)}</strong>`).join(' · ');
          extraHint += `<div style="margin-top:5px;font-size:12px;color:var(--study-text-muted);">‍‍ Gia đình từ: ${familyStr}</div>`;
        }

        if (q.word.example) {
          const blankObj = makeFillBlank(q.word.example, q.word);
          hintBody = `
          <div class="qe-hint-content">${blankObj.html}</div>
          ${q.word.exampleTrans ? `<div style="font-size:13px;color:var(--study-text-muted);margin-top:4px;">${esc(q.word.exampleTrans)}</div>` : ''}
          ${extraHint}
        `;
        } else {
          hintBody = `
          <div class="qe-hint-content">Từ này mang ý nghĩa: <strong>"${esc(q.word.meaning)}"</strong></div>
          <div style="font-size:12.5px;color:var(--study-text-muted);margin-top:4px;">Độ dài từ: <strong>${rawWord.length}</strong> ký tự</div>
          ${extraHint}
        `;
        }
      }
    } else if (hintTier === 2) {
      // Lần 2: Blank word mà mỗi ký tự là một dấu gạch dưới _
      hintHdr = ' Gợi Ý 2/3: Cấu Trúc Ký Tự (Mỗi _ Là Một Chữ Cái)';
      const blankWord = rawWord.split('').map(c => {
        if (c.trim() === '') return '&nbsp;&nbsp;';
        return '_';
      }).join(' ');

      hintBody = `
      <div class="qe-hint-dashes">${blankWord}</div>
      <div style="font-size:12.5px;color:var(--study-text-muted);">Từ có <strong>${rawWord.trim().length}</strong> ký tự</div>
    `;
    } else if (hintTier === 3) {
      // Lần 3: Mở ngẫu nhiên 1/3 ký tự tại vị trí bất kỳ
      hintHdr = ' Gợi Ý 3/3: Mở Ngẫu Nhiên Ký Tự Gợi Ý';
      const chars = rawWord.split('');
      const nonSpaceIndices = [];
      chars.forEach((c, idx) => { if (c.trim() !== '') nonSpaceIndices.push(idx); });

      if (!currentHintMask) {
        const revealCount = Math.max(1, Math.ceil(nonSpaceIndices.length / 3));
        const shuffled = shuffle([...nonSpaceIndices]);
        currentHintMask = new Set(shuffled.slice(0, revealCount));
      }

      const revealedWord = chars.map((c, idx) => {
        if (c.trim() === '') return '&nbsp;&nbsp;';
        return currentHintMask.has(idx) ? `<span style="color:var(--qa);text-decoration:underline;">${esc(c)}</span>` : '_';
      }).join(' ');

      hintBody = `
      <div class="qe-hint-dashes">${revealedWord}</div>
      <div style="font-size:12.5px;color:var(--study-text-muted);">Đã mở sẵn ${currentHintMask.size} chữ cái vị trí ngẫu nhiên!</div>
    `;
    }

    hintBox.innerHTML = `
    <div class="qe-hint-badge-hdr">${hintHdr}</div>
    ${hintBody}
  `;
  }

  /* ── Show Results ────────────────────────────────────────────────── */
  function showResult() {
    stopTimer(); hideFeedback();
    $('qeQuestion').style.display = 'none';
    $('qeHud').style.display = 'none';

    const total = correctCount + wrongCount;
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const wrongList = sessionLog.filter(r => r.result !== 'correct');

    $('qeResPct').textContent = `${pct}%`;
    $('qeResC').textContent = correctCount;
    $('qeResW').textContent = wrongCount;
    $('qeResS').textContent = score;
    $('qeResCB').textContent = maxCombo;

    // Score ring
    setTimeout(() => {
      const ring = $('qeRingFill');
      ring.style.strokeDashoffset = 377 - (pct / 100) * 377;
      ring.style.stroke = pct >= 80 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444';
    }, 100);

    // Emoji/message
    let emoji, title, desc;
    if (pct >= 90) { emoji = ''; title = 'Xuất sắc!'; desc = 'Cậu đã làm chủ tất cả từ này rồi!'; }
    else if (pct >= 70) { emoji = ''; title = 'Tốt lắm!'; desc = 'Tiếp tục ôn để đạt hoàn hảo nhé!'; }
    else if (pct >= 50) { emoji = ''; title = 'Cố lên!'; desc = 'Còn vài từ cần ôn thêm chút nữa!'; }
    else { emoji = ''; title = 'Cần ôn thêm'; desc = 'Luyện đều đặn mỗi ngày sẽ tốt hơn!'; }
    $('qeResEmoji').textContent = emoji;
    $('qeResTitle').textContent = title;
    $('qeResDesc').textContent = desc;

    // Retry wrong button
    const retryBtn = $('qeRetryWrongBtn');
    if (wrongList.length > 0) {
      $('qeWrongN').textContent = `(${wrongList.length} từ)`;
      retryBtn.style.display = 'inline-flex';
      retryBtn._wrongWords = wrongList.map(r => r.word);
    } else {
      retryBtn.style.display = 'none';
    }

    // Build table
    buildResultTable();
    activeFilter = 'all';
    setFilterTab('all');

    $('qeResult').style.display = 'block';
    window.studyUI?.showToast(` Kết quả: ${pct}% — ${score} điểm!`, 'success', 4000);

    // Ghi nhận phiên học thực tế để duy trì/tăng chuỗi Streak
    if (window.studyStorage && typeof window.studyStorage.recordStudy === 'function') {
      window.studyStorage.recordStudy();
    }
  }

  function buildResultTable() {
    const tbody = $('qeTableBody');
    tbody.innerHTML = '';
    sessionLog.forEach((entry, i) => {
      const { word, type, result, pts } = entry;
      const isOk = result === 'correct';
      const badge =
        result === 'correct' ? '<span class="qe-badge ok"> Đã thuộc</span>' :
          result === 'timeout' ? '<span class="qe-badge tm">⏰ Hết giờ</span>' :
            result === 'skip' ? '<span class="qe-badge sk">⏭ Bỏ qua</span>' :
              '<span class="qe-badge ng"> Chưa thuộc</span>';
      const posLabel = getPosBadgeLabel(word);
      const wfEntries = getValidWordFamily(word);
      let wfSummary = '';
      if (wfEntries && wfEntries.length) {
        wfSummary = `<div class="qe-table-wf">‍‍ ${wfEntries.map(e => `${getCatShort(e.cat)}: ${esc(e.val)}`).join(' · ')}</div>`;
      }
      const tr = document.createElement('tr');
      tr.className = isOk ? 'row-correct' : 'row-wrong';
      tr.dataset.result = result;
      tr.innerHTML = `
      <td style="color:var(--study-text-muted);font-weight:700;">${i + 1}</td>
      <td>
        <div class="qe-word-cell">${esc(word.word)}<button class="qe-mini-listen" onclick="QE.speak('${ea(word.word)}')" title="Nghe"></button></div>
        ${posLabel ? `<div><span class="qe-table-pos-pill">${esc(posLabel)}</span></div>` : ''}
        ${word.phonetic ? `<div style="font-size:11px;color:var(--qa);margin-top:2px;">${esc(word.phonetic)}</div>` : ''}
        ${wfSummary}
      </td>
      <td style="color:var(--study-text-muted);font-size:13px;">${esc(word.meaning)}</td>
      <td style="font-size:12px;color:var(--study-text-muted);white-space:nowrap;">${TYPE_LABELS[type] || type}</td>
      <td>${badge}</td>
      <td style="font-weight:900;color:${isOk ? '#10b981' : 'var(--study-text-muted)'};">${pts > 0 ? '+' + pts : '—'}</td>
    `;
      tbody.appendChild(tr);
    });
    updateFilterCounts();
  }

  function filterResult(filter) {
    activeFilter = filter;
    setFilterTab(filter);
    document.querySelectorAll('#qeTableBody tr').forEach(tr => {
      const r = tr.dataset.result;
      if (filter === 'all') tr.classList.remove('hidden');
      else if (filter === 'correct') tr.classList.toggle('hidden', r !== 'correct');
      else tr.classList.toggle('hidden', r === 'correct');
    });
  }

  function setFilterTab(filter) {
    ['qeFAll', 'qeFC', 'qeFW'].forEach(id => $(`${id}`)?.classList.remove('active'));
    const map = { all: 'qeFAll', correct: 'qeFC', wrong: 'qeFW' };
    $(map[filter])?.classList.add('active');
  }

  function updateFilterCounts() {
    const total = sessionLog.length;
    const ok = sessionLog.filter(r => r.result === 'correct').length;
    const ng = total - ok;
    $('qeFAll').textContent = `Tất cả (${total})`;
    $('qeFC').textContent = ` Đã thuộc (${ok})`;
    $('qeFW').textContent = ` Chưa thuộc (${ng})`;
  }

  function retryWrong() {
    const wrongWords = $('qeRetryWrongBtn')._wrongWords;
    if (!wrongWords?.length) return;
    // Reset to start screen settings but pass wrong words directly
    startQuiz(wrongWords);
  }

  /* ── Keyboard ────────────────────────────────────────────────────── */
  function setupKeyboard() {
    document.addEventListener('keydown', e => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const isScrambleActive = $('qeScramble') && $('qeScramble').style.display !== 'none';
      const isOptionsActive = $('qeOptions') && $('qeOptions').style.display !== 'none';

      // When question is answered, Space or Enter goes to next question
      if (answered) {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          next();
        }
        return;
      }

      // ── SCRAMBLE MODE KEYBOARD ──────────────────────────────────────
      if (isScrambleActive) {
        if (e.code === 'Enter') {
          e.preventDefault();
          submitScramble();
          return;
        }
        if (e.code === 'Backspace') {
          e.preventDefault();
          removeLastTile();
          return;
        }
        if (e.code === 'Escape') {
          e.preventDefault();
          clearScramble();
          return;
        }
        // Alt shortcuts for tools during scramble (so S/H/L can be typed as letters)
        if (e.altKey) {
          if (e.code === 'KeyS') { e.preventDefault(); useSkip(); return; }
          if (e.code === 'KeyH') { e.preventDefault(); useHint(); return; }
          if (e.code === 'KeyL') { e.preventDefault(); useListen(); return; }
        }
        // Single character key pressed (A-Z, numbers, accents, etc.)
        if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key && e.key.length === 1 && e.key !== ' ') {
          e.preventDefault();
          handleScrambleKey(e.key);
          return;
        }
        return;
      }

      // ── OTHER MODES KEYBOARD ────────────────────────────────────────
      if (e.code === 'Space') {
        e.preventDefault();
      }
      else if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
        const idx = +e.code.slice(-1) - 1;
        if (!answered && isOptionsActive) selectOpt(idx);
      }
      else if (e.code === 'Enter') {
        // Handled when answered or inside input
      }
      else if (e.code === 'KeyL') useListen();
      else if (e.code === 'KeyH' && !answered) useHint();
      else if (e.code === 'KeyS' && !answered) useSkip();
    });
  }

  /* ── Smart Blank Generator for mcq_fill ──────────────────────────── */
  function makeFillBlank(example, wordObj) {
    const shortPos = getShortPos(wordObj.pos);
    const posBadgeHtml = shortPos ? ` <span class="qe-blank-pos" title="Loại từ cần điền">[${esc(shortPos)}]</span>` : '';
    const blankHtml = `<span class="qe-blank-fill">___________</span>${posBadgeHtml}`;
    if (!example) return { html: `${blankHtml} <span style="font-size:0.9em;opacity:0.85;">(${esc(wordObj.meaning || '')})</span>`, raw: `___________ (${wordObj.meaning || ''})` };

    const rawWord = (wordObj.word || '').trim();
    const phonetic = (wordObj.phonetic || '').replace(/[\[\]\/\-–—]/g, ' ').trim();
    const rxEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Check if string is predominantly Latin (English, Romaji, Pinyin, etc.)
    const isLatin = /^[a-zA-Z\s'-]+$/.test(rawWord);

    if (isLatin) {
      // 1. Exact English word match with word boundary
      const rxExact = new RegExp('\\b' + rxEsc(rawWord) + '\\b', 'i');
      if (rxExact.test(example)) {
        return {
          html: esc(example).replace(rxExact, blankHtml),
          raw: example.replace(rxExact, '___________')
        };
      }

      // 2. English inflected form (stem + suffixes like s, es, ed, ing, er, d)
      let stem = rawWord.toLowerCase();
      stem = stem.replace(/e$/, '').replace(/(?:ing|ies|es|ed|er|ly|s)$/, '');
      if (stem.length >= 3) {
        const rxInflected = new RegExp('\\b' + rxEsc(stem) + '[a-zA-Z]*\\b', 'i');
        if (rxInflected.test(example)) {
          return {
            html: esc(example).replace(rxInflected, blankHtml),
            raw: example.replace(rxInflected, '___________')
          };
        }
      }

      // 3. Fallback for Latin: match the entire word containing rawWord
      const rxWordContaining = new RegExp('\\b[a-zA-Z]*' + rxEsc(rawWord) + '[a-zA-Z]*\\b', 'i');
      if (rxWordContaining.test(example)) {
        return {
          html: esc(example).replace(rxWordContaining, blankHtml),
          raw: example.replace(rxWordContaining, '___________')
        };
      }
    } else {
      // CJK (Japanese, Korean, Chinese)
      // 1. Exact match of rawWord in example
      const rxExactCJK = new RegExp(rxEsc(rawWord));
      if (rxExactCJK.test(example)) {
        return {
          html: esc(example).replace(rxExactCJK, blankHtml),
          raw: example.replace(rxExactCJK, '___________')
        };
      }

      // 2. CJK Verb/Adjective root stripping (e.g. 食べる -> 食べ, 사랑하다 -> 사랑)
      const cjkRoot = rawWord.replace(/(?:하다|다|[うくぐすつぬぶむるい])$/, '');
      if (cjkRoot.length >= 1) {
        const rxCjkRoot = new RegExp(rxEsc(cjkRoot) + '[\u3040-\u309F\uAC00-\uD7AF]*');
        if (rxCjkRoot.test(example)) {
          return {
            html: esc(example).replace(rxCjkRoot, blankHtml),
            raw: example.replace(rxCjkRoot, '___________')
          };
        }
      }

      // 3. Phonetic/Furigana tokens (e.g. Kanji word with Hiragana reading in example)
      const phoneticTokens = phonetic.split(/\s+/).filter(t => t.length >= 2);
      for (const token of phoneticTokens) {
        const tokenRoot = token.replace(/(?:하다|다|[うくぐすつぬぶむるい])$/, '');
        const rxToken = new RegExp(rxEsc(tokenRoot.length >= 2 ? tokenRoot : token) + '[\u3040-\u309F\uAC00-\uD7AF]*');
        if (rxToken.test(example)) {
          return {
            html: esc(example).replace(rxToken, blankHtml),
            raw: example.replace(rxToken, '___________')
          };
        }
      }
    }

    // 4. Safe fallback: Prepend blank to example sentence
    return {
      html: `${blankHtml} ${esc(example)}`,
      raw: `___________ ${example}`
    };
  }

  /* ── Utils ───────────────────────────────────────────────────────── */
  function speak(text) { window.studySpeech?.speak(text, LANG); }
  function speakPulse(btn, text) {
    speak(text);
    btn.classList.add('pulsing');
    setTimeout(() => btn.classList.remove('pulsing'), 650);
  }
  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function norm(s) { return (s || '').trim().toLowerCase().replace(/\s+/g, ''); }
  function esc(s) { return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function ea(s) { return (s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;'); }
  function $(id) { return document.getElementById(id); }

  /* ── Init ────────────────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    injectCSS();
    renderApp();
    loadDecks();
    setupKeyboard();
  });

  /* ── Global API ──────────────────────────────────────────────────── */
  window.QE = {
    startQuiz, selectOpt, submitTyping, typeKeydown,
    clearScramble, removeLastTile, submitScramble, addTile, handleScrambleKey,
    next, useSkip, useListen, useHint, filterResult, retryWrong,
    speak, speakPulse
  };

})();
