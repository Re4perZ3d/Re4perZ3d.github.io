// Background-music toggle: off by default, remembers the viewer's choice.
// baseof.html only renders the button, the <audio> and this script when
// static/audio/bgm.mp3 exists at build time, so no request is made otherwise.
(function () {
  var btn = document.getElementById("musicToggle");
  var audio = document.getElementById("bgm");
  if (!btn || !audio) return;

  {
    var wantsPlaying = false;
    try { wantsPlaying = localStorage.getItem("bgmPlaying") === "1"; } catch (e) {}

    function setState(playing) {
      btn.classList.toggle("playing", playing);
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
      btn.title = playing ? "Pause background music" : "Play background music";
      try { localStorage.setItem("bgmPlaying", playing ? "1" : "0"); } catch (e) {}
    }

    btn.addEventListener("click", function () {
      if (audio.paused) {
        audio.volume = 0.35;
        audio.play().then(function () { setState(true); }).catch(function () { setState(false); });
      } else {
        audio.pause();
        setState(false);
      }
    });

    // Respect the stored choice, but browsers block audio with sound from
    // auto-starting without a gesture, so this will usually just arm it —
    // the user still needs one click the first time per browser.
    if (wantsPlaying) {
      audio.volume = 0.35;
      audio.play().then(function () { setState(true); }).catch(function () { setState(false); });
    }
  }
})();
