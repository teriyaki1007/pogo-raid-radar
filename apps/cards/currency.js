/* Currency switch for the Card Research page.
   Rates as of 27 Dec 2026: 1 USD = 7.8440 HKD = 161.97 JPY.
   Each .money element is converted from the currency its text was written in. */
(function () {
  "use strict";

  var HKD_PER_USD = 7.844;
  var JPY_PER_USD = 161.97;
  var KEY = "cards-currency";
  var CHOICES = ["original", "USD", "JPY", "HKD"];

  function toUSD(amount, from) {
    if (from === "USD") return amount;
    if (from === "JPY") return amount / JPY_PER_USD;
    if (from === "HKD") return amount / HKD_PER_USD;
    return NaN;
  }

  function convert(amount, from, to) {
    var usd = toUSD(amount, from);
    if (to === "USD") return usd;
    if (to === "JPY") return usd * JPY_PER_USD;
    if (to === "HKD") return usd * HKD_PER_USD;
    return NaN;
  }

  // "about ¥16,800–17,200" / "$949.95–$1,095" / "HK$970"
  function parse(text) {
    var t = text.replace(/\s+/g, " ").trim();
    var about = /^about /i.test(t);
    if (about) t = t.slice(6).trim();
    var from = null;
    if (t.indexOf("HK$") === 0) from = "HKD";
    else if (t.indexOf("$") === 0) from = "USD";
    else if (t.indexOf("¥") === 0) from = "JPY";
    if (!from) return null;
    var parts = t.split(/\s*[–-]\s*/);
    if (parts.length > 2) return null;
    var nums = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].replace(/HK\$|\$|¥/g, "").replace(/,/g, "").trim();
      if (!/^\d+(\.\d+)?$/.test(p)) return null;
      nums.push({ value: Number(p), cents: /\.\d/.test(p) });
    }
    return { about: about, from: from, nums: nums };
  }

  function group(n, decimals) {
    return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  function formatOne(value, to, sourceHadCents, sourceCur) {
    if (to === "JPY") return group(Math.round(value), 0);
    if (to === "USD") {
      // Keep cents when the source was written with cents, or when converting from yen/HKD.
      var cents = sourceHadCents || sourceCur !== "USD";
      return cents ? group(value, 2) : group(Math.round(value), 0);
    }
    // HKD: whole dollars from 100 up; under 100, 2 decimals unless the result is a whole number.
    var two = Math.round(value * 100) / 100;
    if (two >= 100) return group(Math.round(value), 0);
    if (Math.abs(two - Math.round(two)) < 1e-9) return group(Math.round(two), 0);
    return group(two, 2);
  }

  var SYMBOL = { USD: "$", JPY: "¥", HKD: "HK$" };

  function render(parsed, to) {
    var pieces = parsed.nums.map(function (n) {
      return formatOne(convert(n.value, parsed.from, to), to, n.cents, parsed.from);
    });
    var text = SYMBOL[to] + pieces.join("–");
    return parsed.about ? "about " + text : text;
  }

  var items = [];

  function apply(choice) {
    var converted = choice !== "original";
    document.documentElement.setAttribute("data-currency", choice);
    items.forEach(function (item) {
      if (!converted || item.parsed.from === choice) {
        item.el.textContent = item.original;
      } else {
        item.el.textContent = render(item.parsed, choice);
      }
    });
    var buttons = document.querySelectorAll("#currency-switch button[data-currency]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-currency") === choice ? "true" : "false");
    }
  }

  function saved() {
    try {
      var v = localStorage.getItem(KEY);
      return CHOICES.indexOf(v) >= 0 ? v : "original";
    } catch (e) {
      return "original";
    }
  }

  function init() {
    var box = document.getElementById("currency-switch");
    if (!box) return;
    var els = document.querySelectorAll(".money");
    for (var i = 0; i < els.length; i++) {
      // The grey HK$ equivalents are hidden once a currency is chosen.
      if (els[i].closest(".hk")) continue;
      var original = els[i].textContent;
      var parsed = parse(original);
      if (!parsed) continue;
      items.push({ el: els[i], original: original, parsed: parsed });
    }
    box.hidden = false;
    box.addEventListener("click", function (ev) {
      var btn = ev.target.closest("button[data-currency]");
      if (!btn) return;
      var choice = btn.getAttribute("data-currency");
      apply(choice);
      try { localStorage.setItem(KEY, choice); } catch (e) {}
    });
    apply(saved());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  // Exposed for checks.
  window.CardCurrency = { parse: parse, render: render, convert: convert };
})();
