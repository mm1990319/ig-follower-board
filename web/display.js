(function () {
  "use strict";

  var count = document.getElementById("count");
  var account = document.getElementById("account");
  var status = document.getElementById("status");
  var updated = document.getElementById("updated");
  var pending = false;
  var messages = {
    ready: "已同步",
    stale: "等候下一次更新",
    unconfigured: "尚未連接 Instagram",
    unavailable: "暫時無法更新",
    offline: "目前無法連線",
    preview: "預覽｜示範數字"
  };

  function pad(number) {
    return number < 10 ? "0" + number : String(number);
  }

  function taipeiTime(value) {
    var date = new Date(Date.parse(value) + 8 * 60 * 60 * 1000);
    return (date.getUTCMonth() + 1) + "/" + date.getUTCDate() + " " +
      pad(date.getUTCHours()) + ":" + pad(date.getUTCMinutes());
  }

  function render(data) {
    var label = messages[data.status] || messages.unavailable;
    if (status.textContent !== label) status.textContent = label;
    status.className = "status" + (data.status === "ready" ? " good" :
      data.status === "preview" ? "" : " issue");

    if (typeof data.count === "number") {
      var formatted = String(data.count).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      if (count.textContent !== formatted) count.textContent = formatted;
      count.className = "count" + (formatted.length > 11 ? " tight" : formatted.length > 7 ? " fit" : "");
      if (data.username) account.textContent = "@" + data.username;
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
    render({ status: "preview", count: 12486, username: "demo", updatedAt: new Date().toISOString() });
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
