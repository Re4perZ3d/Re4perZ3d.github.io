// Amaterasu black-flame burst -> Yami Sukehiro dimension-slash reveal.
// Plays once per browser session on the homepage, skippable, respects
// prefers-reduced-motion. Sound is synthesized (no audio files needed) via
// the Web Audio API; browsers may block it on a cold load until a user
// gesture happens, which is why clicking the banner replays it on demand.
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fx = document.getElementById("introFx");
  if (!fx) return;
  if (reduce) { fx.parentNode.removeChild(fx); return; }

  var played = false;
  try { played = sessionStorage.getItem("introPlayed") === "1"; } catch (e) {}

  var canvas = fx.querySelector("canvas");
  var slash = fx.querySelector(".intro-slash");
  var kanji = fx.querySelector(".intro-kanji");
  var skipBtn = fx.querySelector(".intro-skip");
  var ctx = canvas.getContext("2d");

  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  resize();
  window.addEventListener("resize", resize);

  // ---- synthesized SFX ----
  var actx = null;
  function audioCtx() {
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
    }
    return actx;
  }
  function noiseBuffer(ac, dur) {
    var buf = ac.createBuffer(1, Math.max(1, (ac.sampleRate * dur) | 0), ac.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function playWhoosh() {
    var ac = audioCtx(); if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(function () {});
    var src = ac.createBufferSource(); src.buffer = noiseBuffer(ac, 0.9);
    var filt = ac.createBiquadFilter(); filt.type = "lowpass";
    filt.frequency.setValueAtTime(2200, ac.currentTime);
    filt.frequency.exponentialRampToValueAtTime(140, ac.currentTime + 0.85);
    var gain = ac.createGain(); gain.gain.setValueAtTime(0.0001, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.5, ac.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.9);
    src.connect(filt); filt.connect(gain); gain.connect(ac.destination);
    try { src.start(); src.stop(ac.currentTime + 0.9); } catch (e) {}
  }
  function playSlash() {
    var ac = audioCtx(); if (!ac) return;
    if (ac.state === "suspended") ac.resume().catch(function () {});
    var t0 = ac.currentTime;
    var osc = ac.createOscillator(); osc.type = "sawtooth";
    osc.frequency.setValueAtTime(1800, t0);
    osc.frequency.exponentialRampToValueAtTime(90, t0 + 0.18);
    var gain = ac.createGain(); gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.45, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
    osc.connect(gain); gain.connect(ac.destination);
    try { osc.start(t0); osc.stop(t0 + 0.24); } catch (e) {}

    var nsrc = ac.createBufferSource(); nsrc.buffer = noiseBuffer(ac, 0.12);
    var hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2500;
    var ng = ac.createGain(); ng.gain.setValueAtTime(0.35, t0);
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    nsrc.connect(hp); hp.connect(ng); ng.connect(ac.destination);
    try { nsrc.start(t0); } catch (e) {}
  }

  // ---- black-flame particle burst ----
  var particles = [], W = 0, H = 0, raf = null;
  function spawnBurst(n) {
    W = canvas.width; H = canvas.height;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var speed = 1.5 + Math.random() * 4.5;
      particles.push({
        x: W / 2, y: H / 2,
        vx: Math.cos(a) * speed * (0.3 + Math.random()),
        vy: Math.sin(a) * speed - Math.random() * 2,
        r: 10 + Math.random() * 46,
        life: 0, maxLife: 40 + Math.random() * 40,
        hue: Math.random() < 0.55 ? "28,16,22" : (Math.random() < 0.5 ? "247,118,142" : "255,120,40")
      });
    }
  }
  function tickParticles() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life++; p.x += p.vx; p.y += p.vy; p.vy -= 0.04; p.vx *= 0.985;
      var t = p.life / p.maxLife;
      if (t >= 1) { particles.splice(i, 1); continue; }
      var alpha = Math.sin(Math.PI * t);
      var grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      grad.addColorStop(0, "rgba(" + p.hue + "," + (0.9 * alpha) + ")");
      grad.addColorStop(0.6, "rgba(" + p.hue + "," + (0.35 * alpha) + ")");
      grad.addColorStop(1, "rgba(" + p.hue + ",0)");
      ctx.beginPath();
      ctx.fillStyle = grad;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function loop() {
    tickParticles();
    raf = requestAnimationFrame(loop);
  }

  function finish() {
    try { sessionStorage.setItem("introPlayed", "1"); } catch (e) {}
    cancelAnimationFrame(raf);
    fx.style.transition = "opacity .5s ease";
    fx.style.opacity = "0";
    document.body.classList.remove("intro-lock");
    setTimeout(function () { fx.hidden = true; }, 520);
  }

  function run() {
    fx.style.transition = "none";
    fx.style.opacity = "1";
    fx.hidden = false;
    fx.classList.remove("show-skip");
    slash.style.transition = "none";
    slash.style.clipPath = "polygon(0 0, 0 0, 0 0, 0 0)";
    kanji.style.transition = "none";
    kanji.style.opacity = "0";
    void fx.offsetWidth;

    document.body.classList.add("intro-lock");
    particles = [];
    resize();
    spawnBurst(26);
    playWhoosh();
    loop();
    setTimeout(function () { spawnBurst(16); }, 220);

    setTimeout(function () {
      kanji.style.transition = "opacity .25s ease";
      kanji.style.opacity = "1";
    }, 300);

    setTimeout(function () {
      playSlash();
      slash.style.transition = "clip-path .55s cubic-bezier(.65,0,.35,1)";
      requestAnimationFrame(function () {
        slash.style.clipPath = "polygon(-30% 160%, 160% -30%, 185% -5%, -55% 185%)";
      });
    }, 1050);

    setTimeout(function () { fx.classList.add("show-skip"); }, 1200);
    setTimeout(finish, 1750);
  }

  skipBtn.addEventListener("click", function (e) { e.stopPropagation(); finish(); });
  window.addEventListener("keydown", function handler() {
    if (!fx.hidden) finish();
    window.removeEventListener("keydown", handler);
  });

  if (!played) run();

  // click the ASCII banner to replay (also a reliable user-gesture path
  // for the sound, since autoplay audio can be blocked on first load)
  document.addEventListener("DOMContentLoaded", function () {
    var banner = document.querySelector(".banner");
    if (!banner) return;
    banner.style.cursor = "pointer";
    banner.title = "click to replay the intro";
    banner.addEventListener("click", function () {
      if (fx.hidden === false) return;
      run();
    });
  });
})();
