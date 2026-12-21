// ---- 31. Sound for the void ----
// An original effect synthesized in the browser (no audio file): a rising
// breath, a deep impact when the void opens, a drone inside it, and a falling
// sweep on release. The choice to mute is remembered on this browser.
(function () {
  var AC = window.AudioContext || window.webkitAudioContext;
  var KEY = "dxMuted", ctx, master, noiseBuf, live = [];

  function muted() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
  function ready() {
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      var limiter = ctx.createDynamicsCompressor();
      master = ctx.createGain();
      master.gain.value = muted() ? 0 : 0.5;
      master.connect(limiter);
      limiter.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    return true;
  }
  // gain envelope from [[time, level], ...], times relative to t
  function env(t, points) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    points.forEach(function (p) { g.gain.exponentialRampToValueAtTime(Math.max(p[1], 0.0001), t + p[0]); });
    g.connect(master);
    return g;
  }
  function tone(type, f0, f1, t, dur, out) {
    var o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(out);
    o.start(t); o.stop(t + dur + 0.05);
    live.push(o);
  }
  function noise(f0, f1, q, t, dur, out) {
    var n = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    n.buffer = noiseBuf; n.loop = true;
    f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    n.connect(f); f.connect(out);
    n.start(t); n.stop(t + dur + 0.05);
    live.push(n);
  }

  var drone = null, hitAt = 0;
  function open(delay) {
    if (!ready()) return;
    var t = ctx.currentTime + 0.03, hit = t + delay;
    hitAt = hit;
    if (delay > 0) {
      noise(180, 5200, 1.4, t, delay, env(t, [[delay * 0.92, 0.4], [delay, 0.0001]]));
      tone("sine", 48, 190, t, delay, env(t, [[delay * 0.9, 0.35], [delay, 0.0001]]));
    }
    tone("sine", 125, 27, hit, 2.2, env(hit, [[0.012, 1], [2.2, 0.0001]]));
    noise(1400, 70, 0.6, hit, 1.5, env(hit, [[0.01, 0.6], [1.5, 0.0001]]));
    [392, 587.3, 880, 1318.5].forEach(function (f, i) {
      tone("sine", f, f * 1.003, hit + 0.12 * i, 3.6, env(hit + 0.12 * i, [[0.03, 0.09], [3.6, 0.0001]]));
    });
    drone = ctx.createGain();
    drone.gain.setValueAtTime(0, hit);
    drone.gain.linearRampToValueAtTime(0.13, hit + 2.5);
    drone.connect(master);
    [55, 55.4, 82.5, 164.6].forEach(function (f, i) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = i < 2 ? "triangle" : "sine";
      o.frequency.value = f;
      g.gain.value = i < 2 ? 1 : 0.45;
      o.connect(g); g.connect(drone);
      o.start(hit);
      live.push(o);
    });
  }
  function close() {
    if (!ctx) return;
    // drop whatever is still scheduled, so leaving early never booms afterwards
    var t = ctx.currentTime, old = live, d = drone;
    live = []; drone = null;
    if (d) {
      d.gain.cancelScheduledValues(t);
      d.gain.setTargetAtTime(0, t, 0.12);
    }
    old.forEach(function (n) { try { n.stop(t + (t < hitAt ? 0 : 0.4)); } catch (e) {} });
    noise(3200, 140, 1.1, t, 0.65, env(t, [[0.05, 0.3], [0.65, 0.0001]]));
    tone("sine", 240, 42, t, 0.6, env(t, [[0.03, 0.35], [0.6, 0.0001]]));
    live = [];
  }
  function setMuted(m) {
    try { localStorage.setItem(KEY, m ? "1" : "0"); } catch (e) {}
    if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.04);
  }
  window.__dxSound = { open: open, close: close, muted: muted, setMuted: setMuted, supported: !!AC };
})();
