// Homepage intro: a black flame (Amaterasu-style) rises and burns the 闇 glyph
// in, then a dark-cloaked dimension slash cuts the screen in two and the halves
// part to reveal the site.
//
// - Never plays automatically. It plays only when the visitor clicks the
//   username/prompt in the topbar (#introTrigger, wired site-wide — see the
//   bottom of this file for the homepage half and the small inline handler in
//   nav.html's page for the cross-page half, via sessionStorage "introRequested").
// - Any key, click or tap skips it. prefers-reduced-motion never sees it, and
//   neither do browsers without WebGL (the page just shows normally).
// - Fire, glyph, blade and the split are one WebGL fragment shader; embers and
//   impact sparks are an additive 2D canvas on top.
// - Sound: static/audio/sfx-flame.mp3 and static/audio/sfx-slash.mp3 if they
//   exist (paths come from data-sfx-* on #introFx), otherwise a synthesized
//   fallback. A synthesized sub-bass hit is always layered on the cut.
//   Browsers keep sound muted until the visitor has interacted with the site,
//   so a cold first visit is usually silent; the banner replay has sound.
// - Fires `intro:reveal` on document when the page is uncovered, so other
//   scripts (hero.js typing) can wait for it while window.__introRunning is true.
(function () {
  "use strict";

  var fx = document.getElementById("introFx");
  if (!fx) return;
  fx.style.animation = "none"; // cancel the CSS failsafe: this script is in charge now
  // <main> is its own stacking context (z-index 4), so the overlay has to live
  // directly under <body> to sit above the dock, nav and music button.
  if (fx.parentNode !== document.body) document.body.appendChild(fx);

  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var requested = false;
  try { requested = sessionStorage.getItem("introRequested") === "1"; } catch (e) {}

  var glCanvas = fx.querySelector(".intro-gl") || fx.querySelector("canvas");
  var sparkCanvas = fx.querySelector(".intro-sparks");
  var kanjiEl = fx.querySelector(".intro-kanji");
  var skipBtn = fx.querySelector(".intro-skip");
  var GLYPH = (kanjiEl && kanjiEl.textContent.trim()) || "闇";

  // ---------------------------------------------------------------- timeline (s)
  var T = {
    ignite: 0.12,  // first flames lick up from the bottom edge
    rise: 1.0,     // ...and reach full height this long after ignition
    glyphIn: 0.45, // 闇 starts burning in
    glyphDur: 0.5,
    gather: 1.3,   // fire dims as the darkness gathers
    blade: 1.48,   // blade enters
    sweep: 0.14,   // blade crosses the screen
    hold: 0.09,    // hit-stop after the cut
    part: 0.8,     // halves part and fade
    tail: 0.5      // embers settle over the revealed page
  };
  T.hit = T.blade + T.sweep;
  T.split = T.hit + T.hold;
  T.splitEnd = T.split + T.part;
  T.end = T.splitEnd + T.tail;
  T.mid = T.blade + T.sweep * 0.5; // blade tip crosses mid-screen: whoosh peak lands here

  var MAX_DIM = 1280; // longest side of the WebGL buffer, before quality scaling
  var GLYPH_FONT = '"Noto Serif JP","Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif CJK JP","Source Han Serif JP","MS Mincho",serif';

  // ---------------------------------------------------------------- shaders
  var VERT = "attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}";

  var FRAG = [
    "uniform vec2 uRes;",
    "uniform float uTime,uRise,uGlyph,uDim,uBlade,uBladeA,uCut,uGap,uSlide,uHeat,uFlash,uFade,uSeed;",
    "uniform vec2 uP0,uDir;",
    "uniform sampler2D uTex;",
    "const vec3 OXBLOOD=vec3(0.26,0.015,0.04);",
    "const vec3 DEEP=vec3(0.09,0.01,0.12);",
    "const vec3 CRIMSON=vec3(0.95,0.07,0.13);",
    "const vec3 HOT=vec3(1.0,0.72,0.58);",
    "const vec3 VIOLET=vec3(0.73,0.60,0.97);",
    "const vec3 COLD=vec3(0.93,0.91,1.0);",
    "float hash(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}",
    "float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.0-2.0*f);",
    "  return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),u.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),u.x),u.y);}",
    "const mat2 M=mat2(1.6,1.2,-1.2,1.6);",
    "float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<5;i++){v+=a*noise(p);p=M*p;a*=0.5;}return v;}",
    "float fbm3(vec2 p){float v=0.0,a=0.5;for(int i=0;i<3;i++){v+=a*noise(p);p=M*p;a*=0.5;}return v;}",

    // the burning scene at position q (height units, origin at screen centre, y up)
    "vec3 scene(vec2 q,float t){",
    "  float y=q.y+0.5;",
    "  vec2 fp=vec2(q.x*3.6*max(1.0,0.9*uRes.y/uRes.x),y*1.2);", // stretched tall: tongues, not hills (more of them on phones)
    "  vec2 w=vec2(fbm3(fp*1.1+vec2(0.0,-t*1.3)),fbm3(fp*1.1+vec2(4.7,-t*1.6)))-0.5;",
    "  float n=fbm(fp*2.3+w*1.5+vec2(0.0,-t*3.2));",
    "  float spread=1.0-0.6*(1.0-uRise)*min(abs(q.x)*1.2,1.0);", // centre ignites first
    "  float h=0.05+0.82*uRise*spread;",
    "  float yh=clamp(y/h,0.0,1.6);",
    "  float F=(1.0-y/h)*1.2+(n-0.5)*(0.55+1.7*yh);",               // solid base, tongues higher up
    "  F-=(noise(fp*vec2(5.0,3.0)+vec2(0.0,-t*5.0))-0.5)*0.35*yh;", // tips break into wisps
    "  F-=smoothstep(0.78,1.0,y)*0.8;",                             // no stray flames on the top edge
    "  vec2 kuv=vec2(q.x*uRes.y/uRes.x+0.5,y);",
    "  float pocket=texture2D(uTex,kuv).r*uGlyph;",
    "  float glyph=texture2D(uTex,kuv+vec2(n-0.5,w.x)*0.007).g*uGlyph;",
    "  float n2=noise(vec2(q.x*18.0,y*8.0-t*6.0));",
    "  float lick=texture2D(uTex,kuv+vec2((n2-0.5)*0.01,-0.022*n2)).g*uGlyph;", // short licks rising off the strokes
    "  F*=1.0-0.92*pocket;",
    "  F=max(F,max(glyph*(0.82+0.4*n),lick*0.6));",
    "  float e0=0.5,edge=abs(F-e0);",
    "  float rim=exp(-edge*42.0),core=exp(-edge*150.0);",
    "  float halo=smoothstep(e0-0.32,e0,F)*step(F,e0);",
    "  halo*=halo;",
    "  float body=smoothstep(e0,e0+0.05,F);",
    "  vec2 rs=q-vec2(0.0,-0.75);",
    "  float rays=0.5+0.5*noise(vec2(atan(rs.x,rs.y)*7.0,t*0.35));",
    "  float haze=uRise*(0.1+0.9*(1.0-smoothstep(0.0,0.95,y)))*rays;",
    "  vec3 col=OXBLOOD*haze*0.8+mix(DEEP,CRIMSON*0.45,halo)*halo*0.9+OXBLOOD*0.9*pocket*(1.0-body);",
    "  col+=CRIMSON*exp(-edge*10.0)*(1.0-body)*0.22*step(0.02,uRise);", // heat bloom around the rims
    // the body is black, but carries darker-red inner tongues so it reads as fire, not a silhouette
    "  float inner=exp(-abs(F-e0-0.16)*34.0)*0.42+exp(-abs(F-e0-0.36)*30.0)*0.26+exp(-abs(F-e0-0.6)*26.0)*0.14;",
    "  float vein=pow(1.0-abs(2.0*n-1.0),10.0)*0.3;",
    "  col=mix(col,CRIMSON*(inner+vein)*0.42+vec3(0.008,0.0,0.004),body);",
    "  float flick=0.6+0.8*noise(q*11.0+vec2(0.0,-t*5.0));",
    "  col+=(CRIMSON*rim*1.15+HOT*core*0.8)*flick*step(0.02,uRise);",
    "  return col;",
    "}",

    "void main(){",
    "  vec2 p=(gl_FragCoord.xy-0.5*uRes)/uRes.y;",
    "  vec2 N=vec2(-uDir.y,uDir.x);",
    "  vec2 rel=p-uP0;",
    "  float s=dot(rel,uDir),d=dot(rel,N),ad=abs(d),sd=d>=0.0?1.0:-1.0;",

    // inside the opened gap: the page shows through, only the torn edges glow
    "  if(uGap>0.0&&ad<uGap){",
    "    float g=exp(-(uGap-ad)*120.0)*uHeat;",
    "    float a=clamp(g*0.9,0.0,1.0)*uFade;",
    "    gl_FragColor=vec4(mix(VIOLET,COLD,uHeat)*a,a);",
    "    return;",
    "  }",

    "  vec3 col=scene(p-N*sd*uGap-uDir*sd*uSlide,uTime);",
    "  col*=1.0-0.6*uDim;",
    "  float inside=0.0;",

    // blade: a dark crescent wake behind a white-hot tip, with speed lines
    "  if(uBladeA>0.0){",
    "    float behind=uBlade-s;",
    "    if(behind>0.0){",
    "      float taper=clamp(behind/0.09,0.0,1.0)*exp(-behind*1.1);", // pointed nose, long fading wake
    "      float dc=d-0.11*behind*behind;",                  // the wake curls away: a crescent
    "      float sdf=abs(dc)-0.085*taper;",
    "      inside=(1.0-smoothstep(-0.0015,0.0015,sdf))*uBladeA;",
    "      float smear=noise(vec2(s*2.5-uBlade*2.5,d*170.0));",  // motion-blurred texture inside the cloak
    "      col=mix(col,vec3(0.004,0.0,0.012)+VIOLET*smear*smear*0.06*taper,inside);",
    "      float lit=dc>0.0?1.0:0.45;",                       // outer edge of the crescent catches more light
    "      col+=(COLD*exp(-abs(sdf)*700.0)*(0.35+0.65*taper)*1.3+VIOLET*exp(-abs(sdf)*90.0)*taper*0.3)*lit*uBladeA;",
    "      float band=0.0105,id=floor(d/band);",
    "      float fd=abs(fract(d/band)-0.5)*band;",
    "      float len=0.25+1.1*hash(vec2(id+7.0,uSeed));",
    "      float st=behind-0.04*hash(vec2(id,3.0));",
    "      float sl=step(0.87,hash(vec2(id,uSeed)))*step(0.0,st)*(1.0-smoothstep(0.0,len*0.8,st))*exp(-ad*5.0);",
    "      col+=mix(VIOLET,COLD,0.4)*sl*exp(-fd*1800.0)*1.1*uBladeA;",
    "    }",
    "    col+=COLD*exp(-length(vec2((s-uBlade+0.012)*0.6,d))*170.0)*1.3*uBladeA;", // glint on the tip
    "  }",

    // the cut: it ignites along its whole length a beat after the blade has passed
    "  float cut=uCut*(1.0-inside);",
    "  col+=(COLD*exp(-ad*1100.0)*1.8+VIOLET*exp(-ad*110.0)*0.7+CRIMSON*exp(-ad*22.0)*0.22)*cut;",

    // glowing edges of the parted halves, cooling from white to crimson
    "  if(uGap>0.0){",
    "    float e=ad-uGap;",
    "    vec3 ec=mix(CRIMSON*0.7,mix(VIOLET,COLD,uHeat),uHeat);",
    "    col+=ec*(exp(-e*900.0)*1.6+exp(-e*70.0)*0.45)*(0.3+uHeat);",
    "  }",
    "  col+=COLD*uFlash*0.18;",

    "  vec2 vq=p*vec2(uRes.y/uRes.x,1.0)*2.0;",
    "  col*=1.0-0.45*pow(length(vq)*0.72,2.4);",
    "  col=1.0-exp(-col*1.35);",
    "  col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+uTime*7.0)*43758.5453)-0.5)/160.0;", // dither
    "  gl_FragColor=vec4(max(col,0.0)*uFade,uFade);",
    "}"
  ].join("\n");

  var UNIFORMS = ["uRes", "uTime", "uRise", "uGlyph", "uDim", "uBlade", "uBladeA", "uCut", "uGap",
    "uSlide", "uHeat", "uFlash", "uFade", "uSeed", "uP0", "uDir", "uTex"];

  // ---------------------------------------------------------------- WebGL setup
  var gl = null, U = {}, tex = null, glyphCanvas = null, glLost = false;

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      if (window.console) console.warn("[intro] shader:", gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  function initGL() {
    if (gl) return true;
    if (!glCanvas || glLost) return false;
    var opts = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
      preserveDrawingBuffer: false, powerPreference: "high-performance" };
    try { gl = glCanvas.getContext("webgl", opts) || glCanvas.getContext("experimental-webgl", opts); } catch (e) { gl = null; }
    if (!gl) return false;

    var hp = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    var prec = hp && hp.precision > 0 ? "highp" : "mediump";
    var vs = compile(gl.VERTEX_SHADER, VERT);
    var fs = compile(gl.FRAGMENT_SHADER, "precision " + prec + " float;\n" + FRAG);
    if (!vs || !fs) { gl = null; return false; }
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one oversized triangle
    var loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    UNIFORMS.forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

    tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(U.uTex, 0);

    glCanvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      glLost = true;
      gl = null;
      if (running) finish(true);
    });
    return true;
  }

  // ---------------------------------------------------------------- sizing
  var W = 0, H = 0, GW = 0, GH = 0, SDPR = 1, quality = 1, small = false;
  var sctx = sparkCanvas ? sparkCanvas.getContext("2d") : null;

  function resize() { // measured on the canvas, which bleeds 16px past the screen for the shake
    W = glCanvas.clientWidth || window.innerWidth + 32;
    H = glCanvas.clientHeight || window.innerHeight + 32;
    small = Math.min(W, H) < 620;
    var dpr = window.devicePixelRatio || 1;
    var s = Math.min(Math.min(dpr, 2), MAX_DIM / Math.max(W, H)) * quality;
    var gw = Math.max(2, Math.round(W * s)), gh = Math.max(2, Math.round(H * s));
    if (gl && (gw !== GW || gh !== GH)) {
      GW = glCanvas.width = gw;
      GH = glCanvas.height = gh;
      gl.viewport(0, 0, GW, GH);
      if (running) drawGlyph();
    }
    if (sctx) {
      SDPR = Math.min(dpr, 2);
      sparkCanvas.width = Math.round(W * SDPR);
      sparkCanvas.height = Math.round(H * SDPR);
      sctx.setTransform(SDPR, 0, 0, SDPR, 0, 0);
    }
  }

  // Glyph texture, same size as the GL buffer. Red = wide blur (the clearing the
  // fire makes around the glyph), green = glyph with a soft edge (its body).
  // Blur is done with offset shadows because ctx.filter is not everywhere.
  function glyphPass(g, cx, cy, color, blur, times) {
    var off = g.canvas.width * 3 + 2000;
    g.shadowColor = color;
    g.shadowBlur = blur;
    g.shadowOffsetX = off;
    g.fillStyle = color;
    for (var i = 0; i < times; i++) g.fillText(GLYPH, cx - off, cy);
    g.shadowColor = "transparent";
    g.shadowBlur = 0;
    g.shadowOffsetX = 0;
  }

  function drawGlyph() {
    if (!gl || !GW) return;
    glyphCanvas = glyphCanvas || document.createElement("canvas");
    glyphCanvas.width = GW;
    glyphCanvas.height = GH;
    var g = glyphCanvas.getContext("2d");
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#000";
    g.fillRect(0, 0, GW, GH);
    var size = Math.min(GH * 0.4, GW * 0.7);
    g.font = "900 " + Math.round(size) + "px " + GLYPH_FONT;
    g.textAlign = "center";
    g.textBaseline = "middle";
    var cx = GW / 2, cy = GH * 0.47;
    g.globalCompositeOperation = "lighter";
    glyphPass(g, cx, cy, "rgb(255,0,0)", size * 0.22, 3);
    glyphPass(g, cx, cy, "rgb(0,255,0)", size * 0.014, 2);
    g.fillStyle = "rgb(0,255,0)";
    g.fillText(GLYPH, cx, cy);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphCanvas);
  }

  // Noto Serif JP Black, subset to just the glyph (a few KB) from Google Fonts,
  // which the site already uses. System Mincho fonts are the fallback.
  var fontState = null;
  function loadGlyphFont() {
    if (fontState || !document.fonts || !document.fonts.load) return;
    fontState = "loading";
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@900&display=block&text=" + encodeURIComponent(GLYPH);
    link.onload = function () {
      document.fonts.load('900 100px "Noto Serif JP"', GLYPH).then(function () {
        fontState = "ready";
        if (running && elapsed() < T.blade) drawGlyph(); // swap in if it arrives before the cut
      }, function () { fontState = "failed"; });
    };
    link.onerror = function () { fontState = "failed"; };
    document.head.appendChild(link);
  }

  // ---------------------------------------------------------------- audio
  var AC = window.AudioContext || window.webkitAudioContext;
  var A = { ctx: null, out: null, verb: null, bus: null, recs: {}, state: {} };
  var SFX = {
    flame: fx.getAttribute("data-sfx-flame") || "/audio/sfx-flame.mp3",
    slash: fx.getAttribute("data-sfx-slash") || "/audio/sfx-slash.mp3"
  };

  function audioInit() {
    if (A.ctx || !AC) return A.ctx;
    try {
      var ac = new AC();
      var comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5;
      comp.attack.value = 0.002; comp.release.value = 0.2;
      var out = ac.createGain();
      out.gain.value = 0.85;
      out.connect(comp);
      comp.connect(ac.destination);
      var verb = ac.createConvolver();
      verb.buffer = impulse(ac, 2.2, 3.2);
      var vg = ac.createGain();
      vg.gain.value = 0.32;
      verb.connect(vg);
      vg.connect(out);
      A.ctx = ac; A.out = out; A.verb = verb;
    } catch (e) { A.ctx = null; }
    return A.ctx;
  }

  function impulse(ac, dur, decay) {
    var len = (ac.sampleRate * dur) | 0, b = ac.createBuffer(2, len, ac.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  // onset = first 10 ms window above about -36 dBFS, peak = loudest window
  function analyse(buf) {
    var d = buf.getChannelData(0), sr = buf.sampleRate, win = Math.max(1, (sr * 0.01) | 0);
    var best = 0, at = 0, onset = -1;
    for (var i = 0; i + win <= d.length; i += win) {
      var sum = 0;
      for (var j = i; j < i + win; j++) sum += d[j] * d[j];
      var rms = Math.sqrt(sum / win);
      if (onset < 0 && rms > 0.016) onset = i;
      if (rms > best) { best = rms; at = i; }
    }
    return { buf: buf, onset: Math.max(0, onset) / sr, peak: (at + win / 2) / sr };
  }

  function loadSfx(name) {
    if (!A.ctx || A.state[name]) return;
    A.state[name] = "loading";
    fetch(SFX[name]).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.arrayBuffer();
    }).then(function (ab) {
      return new Promise(function (res, rej) { A.ctx.decodeAudioData(ab, res, rej); });
    }).then(function (buf) {
      A.recs[name] = analyse(buf);
      A.state[name] = "ok";
    }).catch(function () { A.state[name] = "missing"; });
  }

  function audible() { return A.ctx && A.ctx.state === "running" && A.bus; }

  function route(node, dry, wet) {
    var g = A.ctx.createGain();
    g.gain.value = dry;
    node.connect(g);
    g.connect(A.bus);
    if (wet) {
      var w = A.ctx.createGain();
      w.gain.value = wet;
      node.connect(w);
      w.connect(A.verb);
    }
  }

  function env(param, pts) { // [[time, value], ...] exponential ramps after the first point
    param.setValueAtTime(pts[0][1], pts[0][0]);
    for (var i = 1; i < pts.length; i++) param.exponentialRampToValueAtTime(pts[i][1], pts[i][0]);
  }

  function playRec(rec, when, offset, gain, wet) {
    var src = A.ctx.createBufferSource();
    src.buffer = rec.buf;
    var g = A.ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    route(g, 1, wet);
    src.start(when, Math.max(0, offset));
  }

  function noiseBuf(dur, brown) {
    var ac = A.ctx, n = (ac.sampleRate * dur) | 0, b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), last = 0;
      for (var i = 0; i < n; i++) {
        var w = Math.random() * 2 - 1;
        if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; } else d[i] = w;
      }
    }
    return b;
  }

  // fallback flame: brown-noise roar through an opening low-pass, plus crackle
  function synthFlame(t) {
    var ac = A.ctx, sr = ac.sampleRate, dur = 1.7, n = (sr * dur) | 0;
    var roar = ac.createBufferSource();
    roar.buffer = noiseBuf(dur, true);
    var lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 0.9;
    env(lp.frequency, [[t, 160], [t + 0.22, 2600], [t + 1.5, 650]]);
    var rg = ac.createGain();
    env(rg.gain, [[t, 0.0001], [t + 0.16, 1.0], [t + 0.8, 0.45], [t + 1.65, 0.0001]]);
    roar.connect(lp); lp.connect(rg); route(rg, 0.9, 0.25);

    var cb = ac.createBuffer(2, n, sr);
    for (var c = 0; c < 2; c++) {
      var k = cb.getChannelData(c), left = 0, amp = 0;
      for (var i = 0; i < n; i++) {
        if (left <= 0 && Math.random() < 0.0006) { left = (sr * (0.002 + Math.random() * 0.006)) | 0; amp = 0.2 + Math.random() * 0.8; }
        if (left > 0) { k[i] = (Math.random() * 2 - 1) * amp; amp *= 0.995; left--; }
      }
    }
    var crack = ac.createBufferSource();
    crack.buffer = cb;
    var hp = ac.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1800;
    var cg = ac.createGain();
    env(cg.gain, [[t, 0.0001], [t + 0.1, 0.5], [t + 0.9, 0.3], [t + 1.6, 0.0001]]);
    crack.connect(hp); hp.connect(cg); route(cg, 0.6, 0.2);

    roar.start(t); crack.start(t);
  }

  // fallback blade: band-passed noise sweeping up then down, then a metallic ring
  function synthSlash(t) { // loudest at t + 0.065
    var ac = A.ctx;
    var src = ac.createBufferSource();
    src.buffer = noiseBuf(0.45, false);
    var bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.4;
    env(bp.frequency, [[t, 700], [t + 0.07, 5200], [t + 0.3, 1400]]);
    var g = ac.createGain();
    env(g.gain, [[t, 0.0001], [t + 0.065, 1.1], [t + 0.34, 0.0001]]);
    src.connect(bp); bp.connect(g); route(g, 1, 0.35);
    src.start(t);
    [1320, 2460, 3290, 4710, 6150].forEach(function (f, i) {
      var o = ac.createOscillator();
      o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004);
      var og = ac.createGain();
      env(og.gain, [[t + 0.06, 0.0001], [t + 0.07, 0.07 / (1 + i * 0.3)], [t + 0.6 + Math.random() * 0.3, 0.0001]]);
      o.connect(og); route(og, 0.8, 0.5);
      o.start(t + 0.06); o.stop(t + 1);
    });
  }

  // always: sub-bass drop + body thump on the cut
  function synthHit(t) {
    var ac = A.ctx;
    var o = ac.createOscillator();
    env(o.frequency, [[t, 120], [t + 0.45, 38]]);
    var og = ac.createGain();
    env(og.gain, [[t, 0.0001], [t + 0.008, 0.95], [t + 0.75, 0.0001]]);
    o.connect(og); route(og, 1, 0.3);
    o.start(t); o.stop(t + 0.8);
    var nz = ac.createBufferSource();
    nz.buffer = noiseBuf(0.14, false);
    var lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    var ng = ac.createGain();
    env(ng.gain, [[t, 0.6], [t + 0.12, 0.0001]]);
    nz.connect(lp); lp.connect(ng); route(ng, 0.7, 0.4);
    nz.start(t);
  }

  var cues;
  function resetCues() { cues = { flame: false, slash: false, hit: false }; }

  // called every frame with the timeline position e (seconds)
  function soundCues(e) {
    if (!audible()) return;
    var now = A.ctx.currentTime;
    if (!cues.flame && e >= T.ignite - 0.02) {
      var late = Math.max(0, e - T.ignite);
      if (late > 0.6) cues.flame = true; // still not decoded: let this one go
      else if (A.state.flame === "ok") { cues.flame = true; playRec(A.recs.flame, now, A.recs.flame.onset + late, 0.9, 0.2); }
      else if (A.state.flame === "missing") { cues.flame = true; synthFlame(now); }
    }
    if (!cues.slash) {
      var rec = A.state.slash === "ok" ? A.recs.slash : null;
      if (rec || A.state.slash === "missing") {
        var off = rec ? rec.onset : 0;
        var lead = rec ? rec.peak - off : 0.065; // start-to-loudest of the sound
        if (e >= T.mid - lead - 0.05) {
          cues.slash = true;
          var when = now + (T.mid - e) - lead;
          if (when < now) { off += now - when; when = now; }
          if (rec) playRec(rec, when, off, 1, 0.3);
          else synthSlash(when - off); // late: start the synth earlier in its own time
        }
      }
    }
    if (!cues.hit && e >= T.hit - 0.03) {
      cues.hit = true;
      synthHit(now + Math.max(0, T.hit - e));
    }
  }

  function newBus() {
    if (!A.ctx) return;
    A.bus = A.ctx.createGain();
    A.bus.connect(A.out);
  }

  function silence() {
    if (!A.bus) return;
    try { A.bus.gain.setTargetAtTime(0, A.ctx.currentTime, 0.04); } catch (e) {}
    A.bus = null;
  }

  // background music (#bgm, music.js) is ducked while the intro plays
  var bgm = document.getElementById("bgm"), bgmVol = null;
  function duck(on) {
    if (!bgm) return;
    if (on && !bgm.paused && bgmVol === null) { bgmVol = bgm.volume; bgm.volume = bgmVol * 0.2; }
    else if (!on && bgmVol !== null) { bgm.volume = bgmVol; bgmVol = null; }
  }

  // ---------------------------------------------------------------- embers + sparks
  var parts = [];

  // embers start inside the flame band, not only at the bottom edge
  function spawnEmbers(count, rise) {
    for (var i = 0; i < count; i++) {
      parts.push({
        x: Math.random() * W, y: H * (1.02 - Math.random() * 0.55 * rise),
        vx: (Math.random() - 0.5) * 80, vy: -(90 + Math.random() * 260) * (0.6 + rise),
        age: 0, life: 0.6 + Math.random() * 1.1, size: 1.1 + Math.random() * 2.6,
        ph: Math.random() * 6.28, cold: false
      });
    }
  }

  // burst along the cut, flung out to both sides and along the blade's travel
  function spawnSparks(geo) {
    var n = small ? 90 : 160;
    for (var i = 0; i < n; i++) {
      var s = (Math.random() * 2 - 1) * geo.R;
      var px = W / 2 + (geo.p0[0] + geo.dir[0] * s) * H;
      var py = H / 2 - (geo.p0[1] + geo.dir[1] * s) * H;
      if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
      var side = Math.random() < 0.5 ? -1 : 1;
      var vn = (300 + Math.random() * 1000) * side, vt = -150 + Math.random() * 1050;
      parts.push({
        x: px, y: py,
        vx: geo.nrm[0] * vn + geo.dir[0] * vt, vy: -(geo.nrm[1] * vn + geo.dir[1] * vt),
        age: 0, life: 0.3 + Math.random() * 0.55, size: 0.9 + Math.random() * 1.5,
        ph: 0, cold: true
      });
    }
  }

  function stepParts(dt) {
    var dragS = Math.exp(-3.2 * dt), dragE = Math.exp(-0.3 * dt);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.age += dt;
      if (p.age >= p.life) { parts.splice(i, 1); continue; }
      if (p.cold) { p.vx *= dragS; p.vy = p.vy * dragS + 900 * dt; }
      else { p.vx += Math.sin(p.age * 5 + p.ph) * 520 * dt; p.vx *= dragE; p.vy *= dragE; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  // soft glow sprites, drawn once, stamped under each particle
  var glowWarm = null, glowCold = null;
  function glowSprite(rgb) {
    var c = document.createElement("canvas");
    c.width = c.height = 64;
    var g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(" + rgb + ",0.55)");
    gr.addColorStop(0.35, "rgba(" + rgb + ",0.18)");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return c;
  }

  function drawParts() {
    if (!sctx) return;
    sctx.clearRect(0, 0, W, H);
    if (!parts.length) return;
    glowWarm = glowWarm || glowSprite("255,60,40");
    glowCold = glowCold || glowSprite("190,160,255");
    sctx.globalCompositeOperation = "lighter";
    sctx.lineCap = "round";
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], t = p.age / p.life;
      var a = Math.pow(1 - t, 1.2) * (p.cold ? 1 : 0.65 + 0.35 * Math.sin(p.age * 40 + p.ph));
      var r, g, b;
      if (p.cold) { r = 235 - 20 * t; g = 225 - 180 * t; b = 255 - 120 * t; } // white -> violet -> crimson
      else { r = 255; g = 170 - 120 * t; b = 120 - 80 * t; }                   // orange-white -> deep red
      var gs = p.size * (p.cold ? 7 : 9);
      sctx.globalAlpha = a;
      sctx.drawImage(p.cold ? glowCold : glowWarm, p.x - gs / 2, p.y - gs / 2, gs, gs);
      sctx.globalAlpha = 1;
      var k = p.cold ? 0.022 : 0.014; // sparks streak, embers are hot points with a short tail
      sctx.beginPath();
      sctx.moveTo(p.x, p.y);
      sctx.lineTo(p.x - p.vx * k, p.y - p.vy * k);
      sctx.strokeStyle = "rgba(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + "," + a.toFixed(3) + ")";
      sctx.lineWidth = p.size * (p.cold ? 1 : 0.8);
      sctx.stroke();
    }
    sctx.globalCompositeOperation = "source-over";
  }

  // ---------------------------------------------------------------- run loop
  var running = false, raf = 0, t0 = 0, last = 0, frames = 0, slowFrames = 0;
  var geo = null, sparked = false, revealed = false, emberAcc = 0, seed = 0;

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function smooth(a, b, x) { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); }
  function elapsed() { return (performance.now() - t0) / 1000; }

  function geometry() {
    var asp = W / H;
    var ang = (asp >= 1 ? 24 : 32) * Math.PI / 180; // descending left to right
    var dir = [Math.cos(ang), -Math.sin(ang)];
    var R = 0.5 * Math.sqrt(asp * asp + 1);         // half the screen diagonal, in height units
    return { dir: dir, nrm: [-dir[1], dir[0]], p0: [0, 0.03], R: R, sStart: -R - 0.02, sEnd: R + 0.25 };
  }

  function reveal() {
    if (revealed) return;
    revealed = true;
    root.classList.remove("intro-lock");
    window.__introRunning = false;
    try { document.dispatchEvent(new CustomEvent("intro:reveal")); } catch (e) {}
  }

  function frame() {
    if (!running) return;
    var now = performance.now();
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    var e = (now - t0) / 1000;

    // drop resolution once if the first frames are slow
    if (++frames > 3 && frames < 16 && dt > 0.026) slowFrames++;
    if (frames === 16 && slowFrames > 6 && quality > 0.6) { quality *= 0.7; resize(); }

    if (e >= T.end) { finish(false); return; }

    var rise = 1 - Math.pow(1 - clamp01((e - T.ignite) / T.rise), 3);
    var glyph = smooth(T.glyphIn, T.glyphIn + T.glyphDur, e);
    var dim = smooth(T.gather, T.blade, e) * (e < T.hit ? 1 : clamp01(1 - (e - T.hit) / 0.05));
    var u = clamp01((e - T.blade) / T.sweep);
    var tip = geo.sStart + (geo.sEnd - geo.sStart) * Math.pow(u, 1.25);
    var bladeA = e < T.blade ? 0 : e < T.hit ? 1 : clamp01(1 - (e - T.hit) / T.hold);
    var flash = e < T.hit ? 0 : Math.exp(-(e - T.hit) / 0.045);
    var heat = e < T.hit ? 1 : Math.min(1, Math.exp(-(e - T.hit) / 0.35));
    var cut = e >= T.hit && e < T.split ? 1 + 0.6 * flash : 0;
    var v = clamp01((e - T.split) / T.part);
    var gap = e < T.split ? 0 : 0.006 + (geo.R + 0.15) * Math.pow(v, 2.3);
    var fade = 1 - smooth(0.5, 1, v);
    var tf = e < T.hit ? e : e < T.split ? T.hit : e - T.hold; // flames freeze during the hit-stop

    if (gl) {
      gl.uniform2f(U.uRes, GW, GH);
      gl.uniform1f(U.uTime, tf);
      gl.uniform1f(U.uRise, rise);
      gl.uniform1f(U.uGlyph, glyph);
      gl.uniform1f(U.uDim, dim);
      gl.uniform1f(U.uBlade, tip);
      gl.uniform1f(U.uBladeA, bladeA);
      gl.uniform1f(U.uCut, cut);
      gl.uniform1f(U.uGap, gap);
      gl.uniform1f(U.uSlide, gap * 0.45);
      gl.uniform1f(U.uHeat, heat);
      gl.uniform1f(U.uFlash, flash);
      gl.uniform1f(U.uFade, fade);
      gl.uniform1f(U.uSeed, seed);
      gl.uniform2f(U.uP0, geo.p0[0], geo.p0[1]);
      gl.uniform2f(U.uDir, geo.dir[0], geo.dir[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (frames === 1) fx.classList.add("is-live"); // GL is painting: drop the CSS black
    }

    // embers while the fire burns, one burst of sparks on the cut
    if (e > T.ignite && e < T.split) {
      emberAcc += dt * (small ? 70 : 140) * rise;
      var k = emberAcc | 0;
      emberAcc -= k;
      if (parts.length < (small ? 220 : 420)) spawnEmbers(k, rise);
    }
    if (!sparked && e >= T.hit) { sparked = true; spawnSparks(geo); }
    stepParts(dt);
    drawParts();

    // camera shake: a low rumble on ignition, a hard jolt on the cut
    var amp = 0;
    if (e > T.ignite && e < T.ignite + 0.35) amp = 2.5 * (1 - (e - T.ignite) / 0.35);
    if (e >= T.hit) amp = 13 * Math.exp(-(e - T.hit) / 0.11);
    if (amp > 0.3) {
      fx.style.setProperty("--sx", ((Math.random() * 2 - 1) * amp).toFixed(1) + "px");
      fx.style.setProperty("--sy", ((Math.random() * 2 - 1) * amp).toFixed(1) + "px");
    } else {
      fx.style.removeProperty("--sx");
      fx.style.removeProperty("--sy");
    }

    if (e >= 0.35) fx.classList.add("show-skip");
    if (e >= T.split) reveal();
    if (e >= T.split + 0.3) fx.style.pointerEvents = "none";
    soundCues(e);

    raf = requestAnimationFrame(frame);
  }

  function run() {
    if (running || !initGL()) return false;
    running = true;
    revealed = false;

    fx.hidden = false;
    fx.style.pointerEvents = "";
    fx.classList.remove("is-leaving", "show-skip", "is-live");
    root.classList.add("intro-lock");
    resize();
    drawGlyph(); // every run, so a web font that arrived late is used on replays
    geo = geometry();
    seed = Math.random() * 100;
    parts = [];
    emberAcc = 0;
    sparked = false;
    frames = slowFrames = 0;
    loadGlyphFont();

    if (audioInit()) {
      newBus();
      loadSfx("flame");
      loadSfx("slash");
      if (A.ctx.state === "suspended") A.ctx.resume().catch(function () {});
    }
    resetCues();
    duck(true);

    window.__introRunning = true;
    t0 = last = performance.now();
    raf = requestAnimationFrame(frame);
    return true;
  }

  function finish(fast) {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    reveal();
    duck(false);
    if (fast) silence(); // a natural finish lets the reverb tail ring out
    function hide() {
      fx.hidden = true;
      fx.classList.remove("is-leaving", "show-skip", "is-live");
      fx.style.removeProperty("--sx");
      fx.style.removeProperty("--sy");
      parts = [];
      if (sctx) sctx.clearRect(0, 0, W, H);
    }
    if (fast) {
      fx.classList.add("is-leaving");
      setTimeout(hide, 240);
    } else hide();
  }

  function skip() {
    if (running && elapsed() > 0.3) finish(true);
  }

  // ---------------------------------------------------------------- wiring
  function bail() { // no intro this time: make sure nothing stays covered
    fx.hidden = true;
    root.classList.remove("intro-lock");
    window.__introRunning = false;
  }

  if (reduce) { fx.parentNode.removeChild(fx); return; }

  if (skipBtn) skipBtn.addEventListener("click", function (e) { e.stopPropagation(); skip(); });
  fx.addEventListener("pointerdown", function (e) {
    if (e.target !== skipBtn) skip();
  });
  window.addEventListener("keydown", function (e) {
    if (!running || e.altKey || e.ctrlKey || e.metaKey || e.key === "Shift" || e.key === "Tab") return;
    skip();
  });
  // a gesture during the intro unlocks sound for the replay
  ["pointerdown", "keydown"].forEach(function (type) {
    window.addEventListener(type, function () {
      if (A.ctx && A.ctx.state === "suspended") A.ctx.resume().catch(function () {});
    }, true);
  });
  window.addEventListener("resize", function () {
    if (!running) return;
    resize();
    geo = geometry();
  });

  // Arriving here via a click on #introTrigger from another page: the click
  // handler below (present on every page) couldn't run the effect itself
  // (this script only loads on the homepage), so it left a flag instead.
  // Consume it and play immediately — this *is* a user gesture (the browser
  // treats the navigation it caused as one), so sound is allowed too.
  if (requested) {
    try { sessionStorage.removeItem("introRequested"); } catch (e) {}
    if (!run()) bail();
  } else {
    bail(); // stay hidden until the visitor asks for it
  }

  // the username/prompt in the topbar is the trigger. On the homepage itself
  // a click here is a user gesture, so it can always play sound.
  var trigger = document.getElementById("introTrigger");
  if (trigger) {
    trigger.classList.add("intro-trigger");
    trigger.addEventListener("click", function (e) {
      e.preventDefault();
      if (running) return;
      if (audioInit() && A.ctx.state === "suspended") A.ctx.resume().catch(function () {});
      run();
    });
  }
})();
