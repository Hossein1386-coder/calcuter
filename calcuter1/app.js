(() => {
  const el = (sel) => document.querySelector(sel);
  const els = (sel) => Array.from(document.querySelectorAll(sel));

  const subDisplay = el('#sub-display');
  const mainDisplay = el('#main-display');
  const historyList = el('#history-list');
  const clearHistoryBtn = el('#clear-history');
  const themeToggle = el('#theme-toggle');
  const bgCanvas = el('#bg');
  const copyBtn = el('#copy-result');
  const soundToggle = el('#sound-toggle');
  const tiltable = el('.tiltable');
  const sciToggle = el('#sci-toggle');
  const advGrid = el('#adv-grid');
  const micToggle = el('#mic-toggle');
  const modeToggle = el('#mode-toggle');

  let expression = '';
  let lastResult = '';
  const history = [];
  let soundOn = true;
  let ac;
  let isDeg = true;

  const setMain = (text) => {
    mainDisplay.textContent = text || '0';
  };

  const setSub = (text) => {
    subDisplay.textContent = text || '';
  };

  // Pretty number formatting for display
  const formatNumber = (value) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return String(value);
    const abs = Math.abs(value);
    if (abs !== 0 && (abs < 1e-6 || abs >= 1e12)) return value.toExponential(6);
    try { return value.toLocaleString('fa-IR', { maximumFractionDigits: 12 }); } catch (_) { return String(value); }
  };

  const appendToExpression = (token) => {
    expression += token;
    setMain(expression);
  };

  const isOperator = (c) => /[+\-*/]/.test(c);

  // Make number% into (number/100)
  const expandPercent = (expr) => expr.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');

  const sanitize = (expr) => {
    // Replace unicode operators shown in UI
    let e = expr.replace(/×/g, '*').replace(/÷/g, '/');
    e = expandPercent(e);
    // Only allow safe chars (digits, ops, parentheses, dot, spaces, letters for functions, π,e,!)
    if (!/^[0-9+\-*/().\sA-Za-zπe!^%]*$/.test(e)) return null;
    // Prevent dangerous sequences
    if (/([+\-*/]{2,})/.test(e)) return null;
    return e;
  };

  const evaluateExpression = () => {
    if (!expression) return;
    const prepared = prepareScientific(expression);
    const sanitized = sanitize(prepared);
    if (sanitized == null) {
      setSub('ورودی نامعتبر');
      return;
    }
    try {
      // eslint-disable-next-line no-new-func
      const result = Function(`"use strict";
        const DEG=${isDeg};
        const toRad = (x)=>DEG? (x*Math.PI/180): x;
        const fromRad = (x)=>DEG? (x*180/Math.PI): x;
        const SIN=(x)=>Math.sin(toRad(x));
        const COS=(x)=>Math.cos(toRad(x));
        const TAN=(x)=>Math.tan(toRad(x));
        const ASIN=(x)=>fromRad(Math.asin(x));
        const ACOS=(x)=>fromRad(Math.acos(x));
        const ATAN=(x)=>fromRad(Math.atan(x));
        const SINH=(x)=>Math.sinh(toRad(x));
        const COSH=(x)=>Math.cosh(toRad(x));
        const TANH=(x)=>Math.tanh(toRad(x));
        const ABS=Math.abs, FLOOR=Math.floor, CEIL=Math.ceil, ROUND=Math.round;
        const RAND=Math.random;
        const fact=(n)=>{n=Math.floor(Math.abs(n)); if(n>170)return Infinity; let r=1; for(let i=2;i<=n;i++) r*=i; return r;};
        return (${sanitized})`)();
      const fixed = Number.isFinite(result) ? +parseFloat(result.toFixed(12)) : 'خطا';
      if (fixed === 'خطا' || !Number.isFinite(fixed)) throw new Error('Invalid');
      history.unshift({ expr: expression, result: fixed });
      updateHistory();
      lastResult = String(fixed);
      setSub(expression + ' =');
      expression = lastResult;
      setMain(formatNumber(+lastResult));
      confettiBurst();
      haptic();
      savePrefs();
    } catch (e) {
      setSub('محاسبه ممکن نیست');
    }
  };

  const clearAll = () => {
    expression = '';
    setSub('');
    setMain('0');
  };

  const clearEntry = () => {
    expression = expression.slice(0, expression.lastIndexOf(' ')) || '';
    setMain(expression || '0');
  };

  const backspace = () => {
    expression = expression.slice(0, -1);
    setMain(expression || '0');
  };

  const toggleSign = () => {
    // Toggle sign of the last number
    const m = expression.match(/(.*?)(\d+(?:\.\d+)?)$/);
    if (!m) return;
    const before = m[1];
    const number = m[2];
    if (number.startsWith('-')) {
      expression = before + number.slice(1);
    } else {
      expression = before + '-' + number;
    }
    setMain(expression);
  };

  const addDecimal = () => {
    const parts = expression.split(/([+\-*/])/);
    const last = parts[parts.length - 1] || '';
    if (last.includes('.')) return;
    appendToExpression('.');
  };

  const pushToken = (token) => {
    if (/[0-9]/.test(token)) {
      appendToExpression(token);
      return;
    }
    if (token === '.') {
      addDecimal();
      return;
    }
    if (token === '(' || token === ')') {
      appendToExpression(token);
      return;
    }
    if (token === '%') {
      appendToExpression('%');
      return;
    }
    if (isOperator(token)) {
      if (!expression) return;
      const lastChar = expression.trim().slice(-1);
      if (isOperator(lastChar)) {
        expression = expression.slice(0, -1) + token;
      } else {
        appendToExpression(token);
      }
      setMain(expression);
      return;
    }
  };

  const updateHistory = () => {
    historyList.innerHTML = '';
    history.slice(0, 50).forEach((item) => {
      const li = document.createElement('li');
      li.className = 'history-item';
      const exprSpan = document.createElement('div');
      exprSpan.textContent = item.expr;
      const right = document.createElement('div');
      right.innerHTML = `<span class="eq-sign">=</span> ${item.result}`;
      li.appendChild(exprSpan);
      li.appendChild(right);
      li.addEventListener('click', () => {
        expression = String(item.result);
        setSub(item.expr + ' =');
        setMain(expression);
      });
      historyList.appendChild(li);
    });
    const count = document.getElementById('history-count');
    if (count) count.textContent = String(history.length);
  };

  // Button interactions
  els('[data-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      spawnRipple(btn);
      clickSound();
      const type = btn.dataset.type;
      const key = btn.dataset.key;
      switch (type) {
        case 'num':
          pushToken(key);
          break;
        case 'op':
          pushToken(key);
          break;
        case 'const':
          if (key === 'π') appendToExpression('π');
          if (key === 'e') appendToExpression('e');
          break;
        case 'fn':
          handleFunctionKey(key);
          break;
        case 'ctrl':
          if (key === 'C') clearAll();
          if (key === 'CE') clearEntry();
          if (key === 'BS') backspace();
          if (key === '+/-') toggleSign();
          if (key === '%') pushToken('%');
          break;
        case 'eq':
          evaluateExpression();
          break;
        case 'mem':
          handleMemory(key);
          break;
        default:
          break;
      }
    });
  });

  // Keyboard support
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (/^[0-9]$/.test(k)) { pushToken(k); return; }
    if (k === '.') { addDecimal(); return; }
    if (k === '(' || k === ')') { pushToken(k); return; }
    if (k === '%') { pushToken('%'); return; }
    if (k === '+' || k === '-' || k === '*' || k === '/') { pushToken(k); return; }
    if (k === 'Enter' || k === '=') { evaluateExpression(); e.preventDefault(); return; }
    if (k === 'Backspace') { backspace(); return; }
    if (k === 'Escape') { clearAll(); return; }
  });

  // History clear
  clearHistoryBtn?.addEventListener('click', () => {
    history.length = 0;
    updateHistory();
  });

  // Theme toggle
  themeToggle?.addEventListener('click', () => {
    document.body.classList.toggle('theme-light');
    savePrefs();
  });

  // Copy result
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(mainDisplay.textContent || '0');
      copyBtn.textContent = '✅';
      setTimeout(() => (copyBtn.textContent = '📋'), 800);
    } catch (_) {
      copyBtn.textContent = '❌';
      setTimeout(() => (copyBtn.textContent = '📋'), 800);
    }
  });

  // Mode toggle DEG/RAD
  modeToggle?.addEventListener('click', () => {
    isDeg = !isDeg;
    modeToggle.textContent = isDeg ? 'DEG' : 'RAD';
  });

  // Sound toggle
  soundToggle?.addEventListener('click', () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? '🔊' : '🔈';
    savePrefs();
  });

  // Ripple effect
  const spawnRipple = (btn) => {
    const r = document.createElement('span');
    r.className = 'ripple';
    const rect = btn.getBoundingClientRect();
    r.style.left = (rect.width / 2) + 'px';
    r.style.top = (rect.height / 2) + 'px';
    btn.appendChild(r);
    setTimeout(() => r.remove(), 500);
  };

  // Scientific helpers
  const handleFunctionKey = (key) => {
    switch (key) {
      case 'sin': appendToExpression('sin('); break;
      case 'cos': appendToExpression('cos('); break;
      case 'tan': appendToExpression('tan('); break;
      case 'asin': appendToExpression('asin('); break;
      case 'acos': appendToExpression('acos('); break;
      case 'atan': appendToExpression('atan('); break;
      case 'sinh': appendToExpression('sinh('); break;
      case 'cosh': appendToExpression('cosh('); break;
      case 'tanh': appendToExpression('tanh('); break;
      case 'log': appendToExpression('log('); break;
      case 'ln': appendToExpression('ln('); break;
      case '√': appendToExpression('√('); break;
      case 'x²': wrapLastNumberWith((x) => `(${x})^2`); break;
      case 'x³': wrapLastNumberWith((x) => `(${x})^3`); break;
      case '1/x': wrapLastNumberWith((x) => `1/(${x})`); break;
      case '!': wrapLastNumberWith((x) => `(${x})!`); break;
      case 'abs': wrapLastNumberWith((x)=> `ABS(${x})`); break;
      case 'floor': wrapLastNumberWith((x)=> `FLOOR(${x})`); break;
      case 'ceil': wrapLastNumberWith((x)=> `CEIL(${x})`); break;
      case 'round': wrapLastNumberWith((x)=> `ROUND(${x})`); break;
      case 'mod': appendToExpression(' mod '); break;
      case 'rand': appendToExpression('RAND()'); break;
      case '(': appendToExpression('('); break;
      case ')': appendToExpression(')'); break;
      default: break;
    }
  };

  const wrapLastNumberWith = (builder) => {
    const m = expression.match(/(.*?)([\d.]+|π|e)(?!.*[\d.πe])/);
    if (!m) return;
    const before = m[1];
    const num = m[2];
    expression = before + builder(num);
    setMain(expression);
  };

  const replacePower = (expr) => {
    let e = expr;
    const powRegex = /(\([^()]*\)|[\d.πe]+)\^(\([^()]*\)|[\d.πe]+)/;
    while (powRegex.test(e)) {
      e = e.replace(powRegex, 'Math.pow($1,$2)');
    }
    return e;
  };

  const replaceFactorial = (expr) => expr.replace(/(\([^()]*\)|[\d.πe]+)!/g, 'fact($1)');

  const prepareScientific = (expr) => {
    let e = expr;
    e = e.replace(/π/g, 'Math.PI');
    e = e.replace(/(?<![\dA-Za-z_])e(?![\dA-Za-z_])/g, 'Math.E');
    // function mapping to helper uppercase names to allow DEG/RAD
    e = e.replace(/asin\(/g, 'ASIN(')
         .replace(/acos\(/g, 'ACOS(')
         .replace(/atan\(/g, 'ATAN(')
         .replace(/sinh\(/g, 'SINH(')
         .replace(/cosh\(/g, 'COSH(')
         .replace(/tanh\(/g, 'TANH(')
         .replace(/sin\(/g, 'SIN(')
         .replace(/cos\(/g, 'COS(')
         .replace(/tan\(/g, 'TAN(')
         .replace(/log\(/g, 'Math.log10(')
         .replace(/ln\(/g, 'Math.log(')
         .replace(/√\(/g, 'Math.sqrt(')
         .replace(/ABS\(/g, 'ABS(')
         .replace(/FLOOR\(/g, 'FLOOR(')
         .replace(/CEIL\(/g, 'CEIL(')
         .replace(/ROUND\(/g, 'ROUND(')
         .replace(/RAND\(/g, 'RAND(');
    // mod keyword
    e = e.replace(/\bmod\b/g, '%');
    e = replacePower(e);
    e = replaceFactorial(e);
    return e;
  };

  // Confetti burst
  const confettiBurst = () => {
    const canvas = document.createElement('canvas');
    canvas.style.position = 'fixed';
    canvas.style.inset = '0';
    canvas.style.pointerEvents = 'none';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const colors = ['#00e1ff', '#a855f7', '#31ffa6', '#ff4d6d', '#ffd166'];
    const pieces = Array.from({ length: 120 }).map(() => ({
      x: window.innerWidth * 0.5 + (Math.random() - 0.5) * 120,
      y: window.innerHeight * 0.3 + (Math.random() - 0.5) * 80,
      vx: (Math.random() - 0.5) * 6,
      vy: Math.random() * -6 - 2,
      g: 0.25 + Math.random() * 0.15,
      s: 3 + Math.random() * 3,
      c: colors[Math.floor(Math.random() * colors.length)],
    }));
    let t = 0;
    const loop = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        p.vy += p.g; p.x += p.vx; p.y += p.vy;
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x, p.y, p.s, p.s);
      }
      t += 1;
      if (t < 80) requestAnimationFrame(loop); else canvas.remove();
    };
    loop();
  };

  const haptic = () => { try { navigator.vibrate?.(30); } catch (_) {} };

  // Scientific toggle
  sciToggle?.addEventListener('click', () => {
    const hidden = advGrid.hasAttribute('hidden');
    if (hidden) advGrid.removeAttribute('hidden'); else advGrid.setAttribute('hidden', '');
  });

  // Voice input
  let recognizer;
  micToggle?.addEventListener('click', () => {
    try {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { micToggle.textContent = '🚫'; setTimeout(()=> micToggle.textContent='🎤', 1200); return; }
      if (!recognizer) {
        recognizer = new SR();
        recognizer.lang = 'fa-IR';
        recognizer.interimResults = false;
        recognizer.maxAlternatives = 1;
        recognizer.onresult = (e) => {
          const transcript = e.results[0][0].transcript.trim();
          let t = transcript
            .replaceAll('جمع', '+').replaceAll('به علاوه', '+')
            .replaceAll('منهای', '-').replaceAll('تفریق', '-')
            .replaceAll('ضرب', '*').replaceAll('در', '*')
            .replaceAll('تقسیم', '/').replaceAll('قسمت بر', '/')
            .replaceAll('توان', '^')
            .replaceAll('باز', '(').replaceAll('بسته', ')');
          // convert Persian digits ۰-۹ to 0-9
          const persianDigits = {'۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};
          t = t.replace(/[۰-۹]/g, (d) => persianDigits[d] || d);
          const triggers = ['مساوی','برابر','نتیجه'];
          const shouldEval = triggers.some(k => transcript.includes(k)) || /[=＝]/.test(transcript);
          // remove words like مساوی if present
          t = t.replace(/مساوی|برابر|نتیجه/g, '');
          expression = (expression ? expression + '' : '') + t;
          setMain(expression);
          if (shouldEval) {
            evaluateExpression();
          }
        };
        recognizer.onerror = () => { micToggle.textContent = '❌'; setTimeout(()=> micToggle.textContent='🎤', 800); };
        recognizer.onend = () => { micToggle.textContent = '🎤'; };
      }
      if (micToggle.dataset.active === '1') {
        recognizer.stop();
        micToggle.dataset.active = '0';
        micToggle.textContent = '🎤';
      } else {
        recognizer.start();
        micToggle.dataset.active = '1';
        micToggle.textContent = '⏺';
      }
    } catch (_) { /* ignore */ }
  });

  // Persistence
  const savePrefs = () => {
    try {
      const prefs = { themeLight: document.body.classList.contains('theme-light'), soundOn };
      localStorage.setItem('calc_prefs', JSON.stringify(prefs));
      localStorage.setItem('calc_history', JSON.stringify(history.slice(0, 100)));
    } catch (_) {}
  };
  const loadPrefs = () => {
    try {
      const prefs = JSON.parse(localStorage.getItem('calc_prefs') || '{}');
      if (prefs.themeLight) document.body.classList.add('theme-light');
      if (typeof prefs.soundOn === 'boolean') { soundOn = prefs.soundOn; soundToggle && (soundToggle.textContent = soundOn ? '🔊' : '🔈'); }
      const hist = JSON.parse(localStorage.getItem('calc_history') || '[]');
      if (Array.isArray(hist)) { history.splice(0, history.length, ...hist); updateHistory(); }
    } catch (_) {}
  };

  // Memory
  let memory = 0;
  const handleMemory = (key) => {
    const current = parseFloat(mainDisplay.textContent.replace(/,/g, '')) || 0;
    if (key === 'MC') memory = 0;
    if (key === 'MR') { expression = String(memory); setMain(formatNumber(memory)); }
    if (key === 'M+') memory += current;
    if (key === 'M-') memory -= current;
  };

  // Click sound
  const clickSound = () => {
    if (!soundOn) return;
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.value = 650;
      g.gain.value = 0.06;
      o.connect(g);
      g.connect(ac.destination);
      const now = ac.currentTime;
      o.start(now);
      o.stop(now + 0.05);
    } catch (_) { /* ignore */ }
  };

  // 3D tilt
  tiltable?.addEventListener('mousemove', (e) => {
    const rect = tiltable.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (e.clientX - cx) / (rect.width / 2);
    const dy = (e.clientY - cy) / (rect.height / 2);
    const max = 6; // deg
    tiltable.style.setProperty('--ry', `${dx * max}deg`);
    tiltable.style.setProperty('--rx', `${-dy * max}deg`);
  });
  tiltable?.addEventListener('mouseleave', () => {
    tiltable.style.setProperty('--ry', '0deg');
    tiltable.style.setProperty('--rx', '0deg');
  });

  // Animated math icons background
  const startBg = () => {
    if (!bgCanvas) return;
    const ctx = bgCanvas.getContext('2d');
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    let w, h, vw, vh;
    const resize = () => {
      vw = window.innerWidth; vh = window.innerHeight;
      w = bgCanvas.width = Math.floor(vw * dpr);
      h = bgCanvas.height = Math.floor(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const symbols = ['+', '−', '×', '÷', '√', 'π', '∑', '∫', '∞', '≈', '≠', '≤', '≥', 'θ', 'φ'];
    const items = Array.from({ length: 80 }).map(() => ({
      x: Math.random() * vw,
      y: Math.random() * vh,
      vx: (Math.random() - 0.5) * 0.3,
      vy: 0.15 + Math.random() * 0.35,
      s: 22 + Math.random() * 34,
      r: Math.random() * Math.PI,
      rs: (Math.random() - 0.5) * 0.003,
      t: symbols[Math.floor(Math.random() * symbols.length)],
      c: Math.random() < 0.5 ? 'var(--accent)' : 'var(--accent-2)'
    }));
    const toColor = (cssVar) => getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
    const step = () => {
      ctx.clearRect(0, 0, vw, vh);
      ctx.save();
      items.forEach((it) => {
        it.x += it.vx; it.y += it.vy; it.r += it.rs;
        if (it.y - it.s > vh) { it.y = -20; it.x = Math.random() * vw; }
        if (it.x < -40) it.x = vw + 40; if (it.x > vw + 40) it.x = -40;
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.r);
        ctx.font = `600 ${it.s}px Inter, system-ui`;
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = toColor(it.c);
        ctx.fillText(it.t, 0, 0);
        ctx.globalAlpha = 0.18;
        ctx.strokeStyle = toColor('--text');
        ctx.lineWidth = 1.1;
        ctx.shadowColor = 'rgba(0,0,0,0.25)';
        ctx.shadowBlur = 4;
        ctx.strokeText(it.t, 0, 0);
        ctx.restore();
      });
      ctx.restore();
      requestAnimationFrame(step);
    };
    const onResize = () => resize();
    window.addEventListener('resize', onResize);
    step();
  };

  // Init
  clearAll();
  startBg();
  loadPrefs();
})();

