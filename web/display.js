(function () {
  "use strict";

  var count = document.getElementById("count");
  var clock = document.getElementById("clock");
  var clockDate = document.getElementById("clock-date");
  var mainDisplay = document.getElementById("main-display");
  var announcement = document.getElementById("count-announcement");
  var account = document.getElementById("account");
  var profile = document.getElementById("profile");
  var avatar = document.getElementById("profile-image");
  var initial = document.getElementById("profile-initial");
  var status = document.getElementById("status");
  var updated = document.getElementById("updated");
  var landscapeUpdated = document.getElementById("landscape-updated");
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
  var previousClock = "";
  var weekDays = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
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

  function taipeiDate(timestamp) {
    return new Date(timestamp + 8 * 60 * 60 * 1000);
  }

  function hourMinute(date) {
    return pad(date.getUTCHours()) + ":" + pad(date.getUTCMinutes());
  }

  function taipeiTime(value) {
    var date = taipeiDate(Date.parse(value));
    return (date.getUTCMonth() + 1) + "/" + date.getUTCDate() + " " + hourMinute(date);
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

  function animateDigit(tile, before, after, delay, highlight) {
    if (highlight) {
      tile.className += " digit-changing";
      tile.style.setProperty("--digit-glow-start", (delay + topFlipMs) + "ms");
      tile.style.setProperty("--digit-glow-end", (delay + topFlipMs + bottomFlipMs) + "ms");
    }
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

  function renderTiles(container, formatted, oldDigits, flipAll) {
    var place = formatted.replace(/[:,]/g, "").length;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var flip = oldDigits && !reduced;
    var sequenceMs = 0;
    var tiles = document.createDocumentFragment();
    for (var i = 0; i < formatted.length; i += 1) {
      var digit = document.createElement("span");
      var character = formatted.charAt(i);
      digit.setAttribute("aria-hidden", "true");
      if (character === "," || character === ":") {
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
        if (flip && (flipAll || before !== character)) {
          animateDigit(digit, before, character, sequenceMs, flipAll);
          sequenceMs += digitStepMs;
        }
      }
      tiles.appendChild(digit);
    }
    container.textContent = "";
    container.appendChild(tiles);
    return sequenceMs;
  }

  function renderCount(value, username) {
    if (previousCount === value && previousUsername === username) return 0;
    var formatted = integer(value);
    var places = String(value).length;
    var oldDigits = previousCount !== null && previousUsername === username ? String(previousCount) : "";
    var sequenceMs = renderTiles(count, formatted, oldDigits, true);
    mainDisplay.style.setProperty("--follower-digits", places);
    mainDisplay.style.setProperty("--follower-separators", formatted.length - places);
    count.className = "count" + (formatted.length > 11 ? " tight" : formatted.length > 7 ? " fit" : "");
    announcement.textContent = formatted;
    previousCount = value;
    previousUsername = username;
    return sequenceMs;
  }

  function renderClock() {
    var date = taipeiDate(Date.now());
    var time = hourMinute(date);
    var dateText = date.getUTCFullYear() + "/" + (date.getUTCMonth() + 1) + "/" +
      date.getUTCDate() + " " + weekDays[date.getUTCDay()];
    if (clockDate.textContent !== dateText) clockDate.textContent = dateText;
    if (previousClock === time) return;
    renderTiles(clock, time, previousClock.replace(":", ""), false);
    clock.setAttribute("datetime", time);
    clock.setAttribute("aria-label", "目前台北時間 " + time);
    previousClock = time;
  }

  function tickClock() {
    if (!document.hidden) renderClock();
    window.setTimeout(tickClock, 60000 - Date.now() % 60000 + 30);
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
      progress.style.setProperty("--progress-sweep-delay", sequenceMs + "ms");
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
      if (data.updatedAt) {
        var lastUpdate = "最後更新 " + taipeiTime(data.updatedAt);
        updated.textContent = lastUpdate;
        landscapeUpdated.textContent = lastUpdate;
      }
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

  tickClock();
  window.addEventListener("pageshow", renderClock);
  document.addEventListener("visibilitychange", renderClock);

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
