(function () {
  "use strict";

  var count = document.getElementById("count");
  var announcement = document.getElementById("count-announcement");
  var account = document.getElementById("account");
  var profile = document.getElementById("profile");
  var avatar = document.getElementById("profile-image");
  var initial = document.getElementById("profile-initial");
  var status = document.getElementById("status");
  var updated = document.getElementById("updated");
  var milestone = document.getElementById("milestone");
  var target = document.getElementById("milestone-target");
  var remaining = document.getElementById("milestone-remaining");
  var forecast = document.getElementById("milestone-forecast");
  var progress = document.getElementById("milestone-progress");
  var fill = document.getElementById("milestone-fill");
  var base = document.getElementById("milestone-base");
  var end = document.getElementById("milestone-end");
  var pending = false;
  var previousCount = null;
  var previousUsername = "";
  var avatarPath = "";
  var topFlipMs = 140;
  var bottomFlipMs = 160;
  var digitStepMs = topFlipMs + bottomFlipMs + 30;
  var messages = {
    ready: "已同步",
    stale: "等候下一次更新",
    unconfigured: "尚未連接 Instagram",
    unavailable: "暫時無法更新",
    offline: "目前無法連線",
    preview: "預覽｜示範數字"
  };

  avatar.onload = function () { avatar.hidden = false; };
  avatar.onerror = function () { avatar.hidden = true; };

  function pad(number) {
    return number < 10 ? "0" + number : String(number);
  }

  function taipeiTime(value) {
    var date = new Date(Date.parse(value) + 8 * 60 * 60 * 1000);
    return (date.getUTCMonth() + 1) + "/" + date.getUTCDate() + " " +
      pad(date.getUTCHours()) + ":" + pad(date.getUTCMinutes());
  }

  function integer(value) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function addFlap(tile, className, value) {
    var flap = document.createElement("span");
    var face = document.createElement("span");
    flap.className = "flap " + className;
    face.textContent = value;
    flap.appendChild(face);
    tile.appendChild(flap);
    return flap;
  }

  function animateDigit(tile, before, after, delay) {
    tile.className += " digit-changing";
    tile.style.animationDelay = delay + topFlipMs + bottomFlipMs + "ms";
    addFlap(tile, "flap-old-bottom", before);
    var top = addFlap(tile, "flap-old-top", before);
    top.style.animationDelay = delay + "ms";
    top.style.animationDuration = topFlipMs + "ms";
    var bottom = addFlap(tile, "flap-new-bottom", after);
    bottom.style.animationDelay = delay + topFlipMs + "ms";
    bottom.style.animationDuration = bottomFlipMs + "ms";
    window.setTimeout(function () {
      while (tile.children.length > 1) tile.removeChild(tile.lastChild);
    }, delay + digitStepMs);
  }

  function renderCount(value, username) {
    if (previousCount === value && previousUsername === username) return 0;
    var formatted = integer(value);
    var oldDigits = previousCount === null ? "" : String(previousCount);
    var place = String(value).length;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var flip = oldDigits && previousUsername === username && !reduced;
    var sequenceMs = 0;
    var tiles = document.createDocumentFragment();
    for (var i = 0; i < formatted.length; i += 1) {
      var digit = document.createElement("span");
      var character = formatted.charAt(i);
      if (character === ",") {
        digit.className = "separator";
        digit.textContent = character;
      } else {
        place -= 1;
        var glyph = document.createElement("span");
        var before = oldDigits.charAt(oldDigits.length - place - 1) || " ";
        digit.className = "digit";
        glyph.className = "glyph";
        glyph.textContent = character;
        digit.appendChild(glyph);
        if (flip) {
          animateDigit(digit, before, character, sequenceMs);
          sequenceMs += digitStepMs;
        }
      }
      tiles.appendChild(digit);
    }
    count.textContent = "";
    count.appendChild(tiles);
    count.className = "count" + (formatted.length > 11 ? " tight" : formatted.length > 7 ? " fit" : "");
    announcement.textContent = formatted;
    previousCount = value;
    previousUsername = username;
    return sequenceMs;
  }

  function dateText(value) {
    return value.replace(/-/g, "/");
  }

  function renderProfile(data) {
    if (!data.username) return;
    if (account.textContent !== "@" + data.username) {
      account.textContent = "@" + data.username;
      initial.textContent = data.username.charAt(0).toUpperCase();
      avatar.hidden = true;
      avatar.removeAttribute("src");
      avatarPath = "";
    }
    if (/^avatar-[a-f0-9]{12}\.(jpg|png)$/.test(data.avatar || "") && avatarPath !== data.avatar) {
      avatarPath = data.avatar;
      avatar.src = "./" + avatarPath;
    }
    profile.hidden = false;
  }

  function renderMilestone(data, sequenceMs) {
    var result = data.milestone;
    var upper = result ? result.target : (Math.floor(data.count / 1000) + 1) * 1000;
    var percent = result ? result.progress : data.count % 1000 / 10;
    target.textContent = integer(upper);
    remaining.textContent = integer(upper - data.count);
    base.textContent = integer(upper - 1000);
    end.textContent = integer(upper);
    fill.style.width = percent + "%";
    progress.setAttribute("aria-valuenow", percent);
    forecast.textContent = result && result.earliest ?
      "預估 " + dateText(result.earliest) +
        (result.latest && result.latest !== result.earliest ? "－" + dateText(result.latest) : "") + " 達成" :
      "依目前速度暫無法預估";
    if (sequenceMs) {
      fill.style.animationDelay = sequenceMs + "ms";
      milestone.classList.add("pulse");
      window.setTimeout(function () { milestone.classList.remove("pulse"); }, sequenceMs + 950);
    }
  }

  function render(data) {
    var label = messages[data.status] || messages.unavailable;
    if (status.textContent !== label) status.textContent = label;

    if (typeof data.count === "number") {
      var sequenceMs = renderCount(data.count, data.username);
      renderMilestone(data, sequenceMs);
      renderProfile(data);
      if (data.updatedAt) updated.textContent = "最後更新 " + taipeiTime(data.updatedAt);
    }
  }

  function read() {
    if (pending || document.hidden) return;
    pending = true;

    var xhr = new XMLHttpRequest();
    xhr.open("GET", "./followers.json?ts=" + Date.now(), true);
    xhr.timeout = 14000;
    xhr.onload = function () {
      pending = false;
      if (xhr.status === 404) {
        render({ status: "unconfigured" });
        return;
      }
      try {
        var data = JSON.parse(xhr.responseText);
        var timestamp = Date.parse(data.updatedAt);
        if (xhr.status !== 200 || typeof data.count !== "number" || !isFinite(timestamp)) {
          render({ status: "unavailable" });
          return;
        }
        data.status = Date.now() - timestamp > 45 * 60 * 1000 ? "stale" : "ready";
        render(data);
      } catch (error) {
        render({ status: "unavailable" });
      }
    };
    xhr.onerror = xhr.ontimeout = function () {
      pending = false;
      render({ status: "offline" });
    };
    xhr.send();
  }

  if (window.location.search === "?demo=1") {
    var sample = {
      status: "preview", count: 8421, username: "demo", updatedAt: new Date().toISOString(),
      milestone: { target: 9000, progress: 42.1, earliest: "2026-12-14", latest: "2026-12-22" }
    };
    render(sample);
    window.setTimeout(function () {
      sample.count = 8428;
      sample.milestone.progress = 42.8;
      render(sample);
    }, 1100);
    return;
  }

  read();
  // The page reads the published snapshot. Only GitHub Actions queries Meta.
  window.setInterval(read, 60000);
  window.addEventListener("online", read);
  window.addEventListener("offline", function () { render({ status: "offline" }); });
  window.addEventListener("pageshow", read);
  document.addEventListener("visibilitychange", read);
})();
