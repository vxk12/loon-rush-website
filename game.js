// The taster on the start page: 20 seconds of the app's endless mode, then an invitation to the app.
// Sizes, speeds, difficulty and the "there is always a gap" check are the app's own numbers (MeteorRun.swift).

// ---------------- Rules: no drawing in here, game.test.js runs them in Node ----------------
var LoonRun = (function () {
  var W = 390, H = 844, LANE = H * 0.84, BALLOON = 28, HIT = BALLOON * 0.88, INSET = BALLOON + 18;
  var CORRIDOR = HIT * 2 + 26, CLOSE = 16, SLACK = 0.2;
  var SIZES = {
    small: { r: [13, 18], v: [400, 450], points: 5 },
    medium: { r: [22, 29], v: [300, 340], points: 10 },
    large: { r: [35, 43], v: [220, 255], points: 10 }
  };
  var SECONDS = 20, UNLOCK = { meteor: 1, ember: 4, slanted: 7 };

  function between(a, b) { return a + Math.random() * (b - a); }

  function settings(seconds) {
    // The app takes 7.5 seconds a level; here it is 2, so the taster shows more than the first minute's drizzle.
    var level = 1 + seconds / 2, t = 1 - Math.exp(-(level - 1) / 24);
    return { level: level, interval: 0.98 - 0.62 * t, speed: 0.74 + 0.38 * t, twice: 0.42 * t };
  }

  function create() {
    var run = { time: 0, rocks: [], next: 1.1 }, order = [];

    function nextImage() {
      if (!order.length) order = [0, 1, 2, 3, 4, 5, 6].sort(function () { return Math.random() - 0.5; });
      return order.pop();
    }
    function rock(kind, size, r, x, vx, vy) {
      return { kind: kind, points: SIZES[size].points, r: r, x: x, y: -10 - r, vx: vx, vy: vy,
               image: nextImage(), turn: between(0, 6.28), spin: between(-1, 1) * 30 / r, closest: Infinity, passed: false };
    }
    // When a rock is at the balloon's height, and how wide it is there.
    function crossing(o) {
      var t = (LANE - o.y) / o.vy, half = (o.r + BALLOON) / o.vy;
      var x = o.x + o.vx * t;
      return { from: t - half, to: t + half, left: x - o.r, right: x + o.r };
    }
    function widestGap(spans) {
      var cursor = 0, widest = 0;
      spans.sort(function (a, b) { return a.left - b.left; }).forEach(function (s) {
        widest = Math.max(widest, s.left - cursor);
        cursor = Math.max(cursor, s.right);
      });
      return Math.max(widest, W - cursor);
    }
    function leavesGap(o) {
      var mine = crossing(o);
      return widestGap(run.rocks.filter(function (q) { return !q.passed; }).map(crossing).filter(function (c) {
        return c.from < mine.to + SLACK && c.to > mine.from - SLACK;
      }).concat(mine)) >= CORRIDOR;
    }
    function pick(s) {
      var kinds = Object.keys(UNLOCK).filter(function (k) { return s.level >= UNLOCK[k]; });
      var weights = kinds.map(function (k) {
        if (k === "meteor") return 1;
        return 0.16 + 0.14 * Math.min(1, (s.level - UNLOCK[k]) / 10);
      });
      var roll = Math.random() * weights.reduce(function (a, b) { return a + b; });
      for (var i = 0; i < kinds.length; i++) if ((roll -= weights[i]) < 0) return kinds[i];
      return "meteor";
    }
    function spawn(kind, s) {
      var roll = Math.random();
      var size = kind === "ember" ? "small" : roll < 0.46 ? "small" : roll < 0.8 ? "medium" : "large";
      var r = between.apply(null, SIZES[size].r), speed = between.apply(null, SIZES[size].v) * s.speed * (kind === "ember" ? 1.45 : 1);
      for (var i = 0; i < 14; i++) {
        var o = rock(kind, size, r, between(r + 8, W - r - 8), 0, speed);
        if (kind === "slanted") {
          // Roll where it lands and work back to the start, so it always crosses the playing field.
          o.vx = (Math.random() < 0.5 ? 1 : -1) * speed * between(0.32, 0.5);
          o.x = Math.min(Math.max(o.x - o.vx * (LANE - o.y) / speed, -r), W + r);
        }
        if (leavesGap(o)) { run.rocks.push(o); return true; }
      }
      return false;
    }

    // Moves everything on by dt and says what happened: dodged rocks, or the hit that ends the run.
    run.step = function (dt, balloonX, harmless) {
      var events = [], s = settings(run.time);
      if (!harmless) {
        run.time += dt;
        run.next -= dt;
        if (run.next <= 0) {
          var kind = pick(s), placed = spawn(kind, s) || (kind !== "meteor" && spawn("meteor", s));
          if (placed && Math.random() < s.twice) spawn(pick(s), s);
          run.next = Math.max(run.next + (placed ? s.interval * between(0.82, 1.18) : 0.12), 0.05);
        }
      }
      run.rocks = run.rocks.filter(function (o) {
        o.y += o.vy * dt;
        o.turn += o.spin * dt;
        o.x += o.vx * dt;
        if (harmless) return o.y < H + o.r + 60;

        var space = Math.hypot(o.x - balloonX, o.y - LANE) - o.r - HIT;
        if (space < 0) { events.push({ hit: true, rock: o }); return false; }
        o.closest = Math.min(o.closest, space);
        if (!o.passed && o.y > LANE + BALLOON + o.r) {
          o.passed = true;
          events.push({ points: o.points, x: o.x, close: o.closest < CLOSE });
        }
        return o.y < H + o.r + 60 && o.x > -o.r - 90 && o.x < W + o.r + 90;
      });
      return events;
    };
    return run;
  }
  return { create: create, SECONDS: SECONDS, W: W, H: H, LANE: LANE, BALLOON: BALLOON, HIT: HIT, INSET: INSET };
})();
if (typeof module !== "undefined") module.exports = LoonRun;

// ---------------- The phone on the page ----------------
if (typeof document !== "undefined") (function () {
  var W = LoonRun.W, H = LoonRun.H, LANE = LoonRun.LANE, R = LoonRun.BALLOON, INSET = LoonRun.INSET;
  var phone = document.querySelector(".phone.play"), canvas = phone.querySelector("canvas"), ctx = canvas.getContext("2d");
  var scoreText = phone.querySelector(".score"), finalTexts = phone.querySelectorAll(".final");
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = "ready", run = LoonRun.create(), score = 0, clock = 0, last = 0, frame = 0;
  var x = W / 2, target = x, tilt = 0, lag = 0, keys = {}, smoke = [], bits = [], labels = [], overIn = 0, lift = 0;

  var art = {}, ready = null;
  function load() {
    return ready = ready || Promise.all(["game-fire", "game-rocks", "game-smoke", "skin-phoenix"].map(function (name) {
      return new Promise(function (done) {
        var img = art[name] = new Image();
        img.onload = img.onerror = done;
        img.src = "img/" + name + ".webp";
      });
    }));
  }
  function draw(name, sx, sy, sw, sh, dx, dy, dw, dh) {
    if (art[name] && art[name].naturalWidth) ctx.drawImage(art[name], sx, sy, sw, sh, dx, dy, dw, dh);
  }

  function setState(next) { state = phone.dataset.state = next; }
  function showScore() {
    scoreText.textContent = score;
    finalTexts.forEach(function (el) { el.textContent = score; });
  }

  function start() {
    load().then(function () {
      if (state === "running") return;
      if (state !== "paused") {
        run = LoonRun.create(); score = 0; x = target = W / 2; tilt = lag = 0; smoke = []; bits = []; labels = [];
      }
      keys = {};
      setState("running");
      showScore();
      last = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    });
  }
  function pause() {
    if (state !== "running") return;
    setState("paused");
    phone.querySelector(".again").focus({ preventScroll: true });
  }
  function pop(rock) {
    setState("popped");
    overIn = 1;
    for (var i = 0; i < 26; i++) {
      var a = Math.random() * 6.28, v = 80 + Math.random() * 260, stone = i % 3 === 0;
      bits.push({ x: stone ? rock.x : x, y: stone ? rock.y : LANE, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, turn: a, spin: 6 - Math.random() * 12,
                  size: stone ? 14 + Math.random() * 14 : 5 + Math.random() * 8, stone: stone, image: rock.image, age: 0,
                  color: ["#FF5A2B", "#D9201A", "#FFC24A"][i % 3 ? i % 2 : 2] });
    }
  }
  // Time is up: the balloon flies on, out of the picture, and the cover invites into the app.
  function flyOn() { setState("flying"); overIn = 1; lift = 0; }
  function finish() {
    setState(state === "flying" ? "done" : "over");
    showScore();
    if (state === "over") phone.querySelector(".again").focus({ preventScroll: true });
  }

  // ---------------- One frame ----------------
  function advance(dt) {
    clock += dt;
    var playing = state === "running";
    if (playing) {
      target = Math.min(Math.max(target + ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 560 * dt, INSET), W - INSET);
      var before = x;
      x += (target - x) * (1 - Math.exp(-dt / 0.07));
      var speed = (x - before) / dt;
      tilt += (Math.max(-0.075, Math.min(0.075, speed * 0.00011)) - tilt) * (1 - Math.exp(-dt / 0.22));
      lag += (Math.max(-26, Math.min(26, -speed * 0.05)) - lag) * (1 - Math.exp(-dt / 0.12));
    }
    if (state === "flying") lift += (200 + lift * 3) * dt;
    run.step(dt, x, !playing).forEach(function (e) {
      if (e.hit) { if (state === "running") pop(e.rock); return; }
      if (state !== "running") return;
      score += e.points;
      labels.push({ x: Math.min(Math.max(e.x, 34), W - 34), text: "+" + e.points, close: e.close, age: 0 });
    });
    if (state === "running") {
      showScore();
      if (run.time >= LoonRun.SECONDS) flyOn();
    }
    run.rocks.forEach(function (o) {
      o.puff = (o.puff || 0) + dt;
      if (o.puff < 0.16) return;
      o.puff = 0;
      var s = Math.hypot(o.vx, o.vy), back = o.r * (1.5 + Math.random() * 0.6);
      smoke.push({ x: o.x - o.vx / s * back + (Math.random() - 0.5) * o.r * 0.7, y: o.y - o.vy / s * back, size: o.r * (1.3 + Math.random() * 0.5),
                   image: Math.floor(Math.random() * 3), turn: Math.random() * 6.28, age: 0, life: 1 + Math.random() * 0.4 });
    });
    smoke = smoke.filter(function (p) { return (p.age += dt) < p.life; });
    labels = labels.filter(function (l) { return (l.age += dt) < 0.75; });
    bits = bits.filter(function (b) {
      b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
      return (b.age += dt) < 1;
    });
  }

  function paint() {
    var k = canvas.width / W;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (state === "popped" && !calm) { var shake = Math.max(0, overIn - 0.7) * 30; ctx.translate(Math.sin(clock * 70) * shake, Math.cos(clock * 83) * shake); }

    smoke.forEach(function (p) {
      var f = p.age / p.life, size = p.size * (1 + 1.3 * (1 - (1 - f) * (1 - f)));
      ctx.globalAlpha = 0.26 * Math.min(1, p.age / 0.15) * (1 - f);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.turn);
      draw("game-smoke", p.image * 64, 0, 64, 64, -size / 2, -size / 2, size, size);
      ctx.restore();
    });
    ctx.globalAlpha = 1;

    // The way is clear once the time is up.
    ctx.globalAlpha = state === "flying" ? Math.max(0, overIn * 3 - 2) : state === "done" ? 0 : 1;
    run.rocks.forEach(function (o) {
      var body = o.r * 1.08, side = body / 0.36, k = body / 32, cell = (Math.floor(clock * 30) + o.image * 5) % 24;
      var quick = Math.min(1, Math.max(0, (Math.hypot(o.vx, o.vy) / 380 - 0.65) / 1.25));
      var tall = (0.46 + 0.14 * quick) * Math.min(1, Math.max(0.65, Math.sqrt(30 / o.r)));
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.save();
      ctx.rotate(Math.atan2(-o.vx, o.vy));
      ctx.scale(k * 0.88, k * tall);
      draw("game-fire", cell % 8 * 120, Math.floor(cell / 8) * 244, 120, 244, -60, -200, 120, 244);
      ctx.restore();
      ctx.rotate(o.turn);
      draw("game-rocks", o.image * 200, 0, 200, 200, -side / 2, -side / 2, side, side);
      ctx.restore();
    });

    ctx.globalAlpha = 1;

    if (state !== "popped" && state !== "over" && state !== "done") {
      ctx.save();
      ctx.translate(x, LANE - (state === "flying" ? lift : 0) + Math.sin(clock / 2.4 * 6.28) * 2.2);
      ctx.rotate(tilt);
      ctx.strokeStyle = "rgb(235 235 235 / 0.75)"; ctx.lineWidth = 1.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(0, R * 1.6);
      ctx.bezierCurveTo(Math.sin(clock * 2) * 3, R * 2.2, lag + 4, R * 2.7, lag * 1.4 + Math.sin(clock * 1.7) * 4, R * 3.4);
      ctx.stroke();
      draw("skin-phoenix", 0, 0, 320, 423, -R, -R, R * 2, R * 2 * 423 / 320);
      ctx.restore();
    }

    bits.forEach(function (b) {
      ctx.save(); ctx.globalAlpha = 1 - b.age * b.age; ctx.translate(b.x, b.y); ctx.rotate(b.turn);
      if (b.stone) draw("game-rocks", b.image * 200, 0, 200, 200, -b.size, -b.size, b.size * 2, b.size * 2);
      else { ctx.fillStyle = b.color; ctx.beginPath(); ctx.moveTo(-b.size, -b.size * 0.5); ctx.quadraticCurveTo(0, -b.size, b.size, 0); ctx.quadraticCurveTo(0, b.size * 0.2, -b.size * 0.6, b.size * 0.8); ctx.fill(); }
      ctx.restore();
    });

    ctx.textAlign = "center";
    labels.forEach(function (l) {
      var y = LANE - R - 22 - l.age * 34;
      ctx.globalAlpha = Math.min(1, (0.75 - l.age) * 3);
      ctx.fillStyle = l.close ? "#FFDE66" : "#fff";
      ctx.font = "800 " + (l.text === "+5" ? 15 : 18) + "px ui-rounded, 'SF Pro Rounded', system-ui, sans-serif";
      ctx.fillText(l.text, l.x, y);
      if (l.close) { ctx.font = "900 20px ui-rounded, 'SF Pro Rounded', system-ui, sans-serif"; ctx.fillText(document.documentElement.lang === "de" ? "KNAPP!" : "CLOSE!", l.x, y - 20); }
    });
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    var dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    // Small steps, so nothing jumps through the balloon when a frame takes long.
    for (var left = dt; left > 0.0001; left -= 1 / 60) advance(Math.min(left, 1 / 60));
    paint();
    if ((state === "popped" || state === "flying") && (overIn -= dt) <= 0) finish();
    if (state === "running" || state === "popped" || state === "flying") frame = requestAnimationFrame(loop);
  }

  // ---------------- Steering ----------------
  // Touch as in the app: the balloon moves by as much as the finger does, wherever it touches.
  var finger = null, fingerX = 0;
  function steer(by) { target = Math.min(Math.max(target + by, INSET), W - INSET); }
  phone.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" || state !== "running" || finger !== null) return;
    finger = e.pointerId; fingerX = e.clientX;
    phone.setPointerCapture(e.pointerId);
  });
  phone.addEventListener("pointermove", function (e) {
    if (e.pointerId !== finger) return;
    steer((e.clientX - fingerX) * W / phone.clientWidth);
    fingerX = e.clientX;
  });
  ["pointerup", "pointercancel"].forEach(function (type) {
    phone.addEventListener(type, function (e) { if (e.pointerId === finger) finger = null; });
  });
  // A mouse has no finger to put down: the balloon goes where the pointer is.
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse" || state !== "running") return;
    var box = phone.getBoundingClientRect();
    target = 0; steer((e.clientX - box.left) * W / box.width);
  });
  window.addEventListener("keydown", function (e) {
    if (state !== "running") return;
    if (e.key === "Escape") pause();
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { keys[e.key] = true; e.preventDefault(); }
  });
  window.addEventListener("keyup", function (e) { keys[e.key] = false; });

  phone.querySelector(".again").addEventListener("click", start);
  document.addEventListener("visibilitychange", function () { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);
  new IntersectionObserver(function (entries) { if (!entries[entries.length - 1].isIntersecting) pause(); }, { threshold: 0.4 }).observe(phone);

  // The pictures load once the phone is about to come into view, not with the page.
  new IntersectionObserver(function (entries, me) {
    if (entries.some(function (e) { return e.isIntersecting; })) { me.disconnect(); load().then(paint); }
  }, { rootMargin: "800px" }).observe(phone);
  new ResizeObserver(function () {
    var density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(phone.clientWidth * density);
    canvas.height = Math.round(phone.clientHeight * density);
    paint();
  }).observe(phone);

  document.querySelector(".go-play").addEventListener("click", function (e) {
    // Not through the address: the part after # holds the language.
    e.preventDefault();
    phone.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    phone.querySelector(".again").focus({ preventScroll: true });
  });
  showScore();
})();
