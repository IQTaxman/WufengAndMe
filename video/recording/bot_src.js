(() => {
  const KEY = { left: ['a', 'KeyA'], right: ['d', 'KeyD'], up: ['w', 'KeyW'], down: ['s', 'KeyS'] };
  const held = { left: false, right: false, up: false, down: false };
  function setMove(name, on) {
    if (held[name] === on) return;
    held[name] = on;
    const k = KEY[name];
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k[0], code: k[1], bubbles: true }));
  }
  function stopMove() { setMove('left', false); setMove('right', false); setMove('up', false); setMove('down', false); }
  function tap(key, code) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key, code, bubbles: true }));
  }

  const BOT = window.__bot = {
    running: false, finished: false, timedOut: false, startDelayMs: 2600,
    t0: 0, pressedStart: false, cardT: 0, lastAtk: 0, lastSkill: 0,
    log: [], errors: [], status: {}, lastKey: '',
    t2Start: 0, knocks: 0, lastFly: null,
    skill: '', avoid: '', dodgeUntil: 0, avX: 1, avZ: 1,
    terraJumped: false, terraJumpAt: 0, introShiftDone: false,
    meteorTurn: 0, metX: 0, metZ: 0, meteorWas: false, meteorHits: 0
  };
  function note(msg) {
    const t = ((performance.now() - BOT.t0) / 1000).toFixed(2);
    BOT.log.push(t + ' ' + msg);
    if (BOT.log.length > 400) BOT.log.shift();
  }

  function engage(q, tx, tz) {
    const dx = tx - q.p.x, dz = tz - q.p.z;
    const adx = Math.abs(dx), adz = Math.abs(dz);
    const now = performance.now();
    if (adx <= 0.84 && adz <= 0.42) {
      stopMove();
      if (dx < -0.05 && q.p.face > 0) tap('a', 'KeyA');
      else if (dx > 0.05 && q.p.face < 0) tap('d', 'KeyD');
      if (now - BOT.lastAtk > 200) { BOT.lastAtk = now; tap('j', 'KeyJ'); }
      if (now - BOT.lastSkill > 260) { BOT.lastSkill = now; tap('l', 'KeyL'); }
    } else {
      setMove('left', false); setMove('right', false);
      if (adx > 0.7) setMove(dx > 0 ? 'right' : 'left', true);
      setMove('up', false); setMove('down', false);
      if (adz > 0.28) setMove(dz > 0 ? 'down' : 'up', true);
    }
  }
  function runRight() { stopMove(); setMove('right', true); }

  // 2A: cross the road, but whenever a car is within punch reach, stop and launch it.
  function do2A(q, now) {
    if (!BOT.t2Start) BOT.t2Start = now;
    const cars = q.traffic || [];
    if (BOT.lastFly) {
      for (let i = 0; i < cars.length; i++) {
        if (cars[i].fly && !BOT.lastFly[i]) { BOT.knocks++; note('2A car#' + i + ' knocked flying (' + BOT.knocks + ')'); }
      }
    }
    BOT.lastFly = cars.map(function (c) { return !!c.fly; });
    let cand = null, candDx = 9;
    if (now - BOT.t2Start < 16000) {
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        if (c.fly) continue;
        const dx = c.x - q.p.x, dz = c.z - q.p.z;
        if (dx >= -0.2 && dx <= 1.22 && Math.abs(dz) <= 1.35 && Math.abs(dx) < candDx) { cand = c; candDx = Math.abs(dx); }
      }
    }
    if (cand) {
      stopMove();
      if (q.p.face !== 1) tap('d', 'KeyD');
      if (now - BOT.lastAtk > 200) { BOT.lastAtk = now; tap('j', 'KeyJ'); }
      BOT.status.mode = '2A-punch';
    } else {
      runRight();
      BOT.status.mode = 'run2A';
    }
  }

  // 3B: react to Astra's cast. Only the cast type is exposed by __qaState,
  // so each dodge is a short scripted evade timed from the cast start:
  //   sol   - fireball lands on predicted spot after ~1.35s: run along z.
  //   luna  - moon beam locks one axis after ~1.3s: run diagonally off the line.
  //   terra - ground spikes after ~1.4s: jump once mid-way (airborne avoids all).
  function dodgeSkill(q, t3, now) {
    const active = t3.activeSkill || '';
    if (active && active !== BOT.skill) {
      BOT.skill = active;
      BOT.terraJumped = false;
      if (active === 'sol') {
        BOT.avoid = 'sol'; BOT.dodgeUntil = now + 1700;
        BOT.avZ = q.p.z > 1.0 ? -1 : 1;
        note('dodge sol (z ' + BOT.avZ + ')');
      } else if (active === 'luna') {
        BOT.avoid = 'luna'; BOT.dodgeUntil = now + 1950;
        BOT.avX = q.p.x > 46.5 ? -1 : 1;
        BOT.avZ = q.p.z > 0.9 ? -1 : 1;
        note('dodge luna (' + BOT.avX + ',' + BOT.avZ + ')');
      } else if (active === 'terra') {
        BOT.avoid = 'terra'; BOT.dodgeUntil = now + 1650; BOT.terraJumpAt = now + 820;
        note('dodge terra (jump)');
      }
    }
    if (!active) BOT.skill = '';
    if (BOT.avoid && now < BOT.dodgeUntil) {
      const k = BOT.avoid;
      if (k === 'sol') {
        if (q.p.z < -0.45 && BOT.avZ < 0) BOT.avZ = 1;
        if (q.p.z > 2.25 && BOT.avZ > 0) BOT.avZ = -1;
        stopMove(); setMove(BOT.avZ < 0 ? 'up' : 'down', true);
      } else if (k === 'luna') {
        if (q.p.x < 43.7 && BOT.avX < 0) BOT.avX = 1;
        if (q.p.x > 49.3 && BOT.avX > 0) BOT.avX = -1;
        if (q.p.z < -0.45 && BOT.avZ < 0) BOT.avZ = 1;
        if (q.p.z > 2.25 && BOT.avZ > 0) BOT.avZ = -1;
        stopMove();
        setMove(BOT.avX > 0 ? 'right' : 'left', true);
        setMove(BOT.avZ < 0 ? 'up' : 'down', true);
      } else {
        stopMove();
        if (!BOT.terraJumped && now >= BOT.terraJumpAt) {
          BOT.terraJumped = true;
          tap('k', 'KeyK');
          note('jump over spikes');
        }
      }
      BOT.status.mode = 'dodge-' + k;
      return true;
    }
    if (BOT.avoid && now >= BOT.dodgeUntil) BOT.avoid = '';
    return false;
  }

  // 3B half HP: 15s full-screen meteor shower. Keep moving on a zigzag pattern
  // (re-picking direction every ~0.3-0.55s so targeted meteors miss) and spam
  // Shift dash (0.24s invincibility, 0.6s cooldown) whenever it is ready.
  function dodgeMeteor(q, now) {
    if (!BOT.meteorWas) { BOT.meteorWas = true; BOT.meteorTurn = 0; note('meteor phase start'); }
    if (now >= BOT.meteorTurn) {
      BOT.meteorTurn = now + 300 + Math.random() * 240;
      BOT.metX = q.p.x < 45.2 ? 1 : q.p.x > 48.2 ? -1 : (Math.random() < 0.5 ? 1 : -1);
      BOT.metZ = q.p.z < 0.2 ? 1 : q.p.z > 1.9 ? -1 : (Math.random() < 0.5 ? 1 : -1);
      if (Math.random() < 0.3) { if (Math.random() < 0.5) BOT.metZ = 0; else BOT.metX = 0; }
    }
    stopMove();
    if (BOT.metX) setMove(BOT.metX > 0 ? 'right' : 'left', true);
    if (BOT.metZ) setMove(BOT.metZ > 0 ? 'down' : 'up', true);
    if (q.p.dodgeCD <= 0 && q.p.onGround) tap('Shift', 'ShiftLeft');
    BOT.status.mode = 'dodge-meteor';
    return true;
  }

  function tick() {
    if (!BOT.running || BOT.finished) return;
    try {
      const now = performance.now();
      if (!BOT.t0) BOT.t0 = now;
      if (now - BOT.t0 < BOT.startDelayMs) { BOT.status.mode = 'wait_title'; return; }
      if (!BOT.pressedStart) { BOT.pressedStart = true; tap('j', 'KeyJ'); note('press J start'); return; }
      if (now - BOT.t0 > 300000) { BOT.timedOut = true; BOT.finished = true; note('TIMEOUT'); stopMove(); return; }

      const q = window.__qaState();
      const sa = !!window.STORY_ACTIVE;
      const trans = !!(q.trans && q.trans.active);
      const cut = !!q.cut;
      const t3 = q.threeB || {};
      const cine = t3.cine || '';
      const ending = !!(q.ending && q.ending.active);
      const a = t3.astra || {};

      BOT.status = {
        mode: '', stage: q.stage, sa, trans, cut, cine, ending,
        card: !!(q.ending && q.ending.card),
        px: +q.p.x.toFixed(2), pz: +q.p.z.toFixed(2), hp: +q.p.hp.toFixed(0),
        pel: q.pel && q.pel.hp, gem: q.gem && q.gem.hp,
        oneB: q.oneB && q.oneB.unlocked, twoA: q.twoA && q.twoA.unlocked,
        twoB: q.twoB && (q.twoB.phase + (q.twoB.cleared ? '/C' : '')),
        car2B: q.car2B && (q.car2B.hp + (q.car2B.active ? '/A' : '')),
        haiku: q.haiku && (q.haiku.hp + ':' + q.haiku.state),
        threeA: q.threeA && q.threeA.cleared,
        threeB: [t3.entered, t3.started, t3.cleared].map(Boolean).join('/'),
        astra: a.hp + ':' + a.state,
        skill: t3.activeSkill || '',
        knocks: BOT.knocks,
        meteor: t3.meteor ? (t3.meteor.active ? 'run' : (t3.meteor.done ? 'done' : 'idle')) + ' h' + t3.meteor.hits + ' l' + t3.meteor.left : ''
      };
      const key = [q.stage, sa, trans, cut, cine, ending, q.oneB && q.oneB.unlocked, q.twoA && q.twoA.unlocked, q.twoB && q.twoB.phase, q.twoB && q.twoB.cleared, q.threeA && q.threeA.cleared, t3.entered, t3.started, t3.cleared].join('|');
      if (key !== BOT.lastKey) { BOT.lastKey = key; note('state ' + key); }

      if (ending) {
        stopMove();
        BOT.status.mode = 'ending';
        if (q.ending.card) {
          if (!BOT.cardT) BOT.cardT = now;
          if (now - BOT.cardT > 4200) { BOT.finished = true; note('finished'); }
        } else BOT.cardT = 0;
        return;
      }
      if (sa || trans || cut || cine) {
        stopMove();
        BOT.status.mode = sa ? 'story' : trans ? 'transition' : cut ? 'cutscene' : 'cine';
        return;
      }

      const st = q.stage;
      if (st === '1A') {
        if (q.oneB.unlocked) { BOT.status.mode = 'exit1A'; runRight(); }
        else { BOT.status.mode = 'fight1A'; engage(q, -3.0, 0.45); }
      } else if (st === '1B') {
        if (q.twoA.unlocked) { BOT.status.mode = 'exit1B'; runRight(); }
        else if (q.gem && q.gem.hp > 0 && q.gem.state === 'walk') { BOT.status.mode = 'fight1B'; engage(q, q.gem.x, q.gem.z); }
        else { BOT.status.mode = 'wait1B'; stopMove(); }
      } else if (st === '2A') {
        do2A(q, now);
      } else if (st === '2B') {
        if (q.twoB.cleared) { BOT.status.mode = 'exit2B'; runRight(); }
        else if (q.twoB.phase === 'car' && q.car2B && q.car2B.hp > 0) { BOT.status.mode = 'fight2B-car'; engage(q, q.car2B.x, q.car2B.z); }
        else {
          const g = (q.enemies || []).filter(function (e) { return e.model === 'grok' && e.hp > 0 && e.state === 'walk'; })[0];
          if (g) { BOT.status.mode = 'fight2B'; engage(q, g.x, g.z); }
          else { BOT.status.mode = 'wait2B'; stopMove(); }
        }
      } else if (st === '3A') {
        if (q.threeA.cleared) { BOT.status.mode = 'exit3A'; runRight(); }
        else if (q.haiku && q.haiku.hp > 0 && q.haiku.state === 'walk') { BOT.status.mode = 'fight3A'; engage(q, q.haiku.x, q.haiku.z); }
        else { BOT.status.mode = 'wait3A'; stopMove(); }
      } else if (st === '3B') {
        const met = t3.meteor || {};
        if (!met.active && BOT.meteorWas) { BOT.meteorWas = false; note('meteor phase end, hits taken=' + (met.hits || 0)); }
        if (t3.cleared || (a && a.hp <= 0)) { BOT.status.mode = 'wait3B-clear'; stopMove(); }
        else if (!t3.entered) { BOT.status.mode = 'wait3B-enter'; stopMove(); }
        else if (a && a.state === 'walk' && !BOT.introShiftDone) { BOT.introShiftDone = true; stopMove(); tap('Shift', 'ShiftLeft'); note('dodge intro fireball'); BOT.status.mode = 'dodge-intro'; }
        else if (met.active) { dodgeMeteor(q, now); }
        else if (a && a.hp > 0 && a.state === 'walk') {
          if (!dodgeSkill(q, t3, now)) { BOT.status.mode = 'fight3B'; engage(q, a.x, a.z); }
        } else { BOT.status.mode = 'wait3B-fight'; stopMove(); }
      } else { BOT.status.mode = 'unknown:' + st; stopMove(); }
    } catch (e) {
      BOT.errors.push(String((e && e.stack) || e));
      if (BOT.errors.length > 20) BOT.errors.shift();
    }
  }
  BOT.start = function () { BOT.t0 = performance.now(); BOT.running = true; BOT._timer = setInterval(tick, 50); tick(); };
  BOT.stop = function () { BOT.running = false; clearInterval(BOT._timer); stopMove(); };
})();
