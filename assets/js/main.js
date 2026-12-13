/* KEYZIT v2 — interactions (Lenis + GSAP ScrollTrigger, avec repli sans librairie) */
(function () {
  "use strict";

  var doc = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGsap = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  doc.classList.add(reduced || !hasGsap ? "reduced" : "js");

  /* ---------- Menu ---------- */
  var lenis = null;
  var menuBtn = document.querySelector("[data-menu-toggle]");
  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    if (menuBtn) {
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.textContent = open ? "Fermer" : "Menu";
    }
    var m = document.getElementById("menu");
    if (m) m.setAttribute("aria-hidden", open ? "false" : "true");
    if (lenis) { open ? lenis.stop() : lenis.start(); } else document.body.style.overflow = open ? "hidden" : "";
    updateHeader();
  }
  if (menuBtn) menuBtn.addEventListener("click", function () { setMenu(!document.body.classList.contains("menu-open")); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.body.classList.contains("menu-open")) setMenu(false); });
  document.querySelectorAll(".menu a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });

  /* ---------- Header : masquage + couleur selon le fond ---------- */
  var header = document.querySelector(".header");
  var darkZones = document.querySelectorAll("[data-dark]");
  var lastY = 0;
  function updateHeader() {
    if (!header) return;
    var probe = header.getBoundingClientRect().height / 2;
    var dark = false;
    darkZones.forEach(function (z) { var r = z.getBoundingClientRect(); if (r.top <= probe && r.bottom >= probe) dark = true; });
    header.classList.toggle("on-dark", dark && !document.body.classList.contains("menu-open"));
  }
  function onScroll(y) {
    if (header) header.classList.toggle("is-scrolled", y > 30);
    lastY = y;
    updateHeader();
  }
  updateHeader();

  /* ---------- Onglets (carte) ---------- */
  document.querySelectorAll("[data-tabs]").forEach(function (root) {
    var tabs = root.querySelectorAll("[data-tab]");
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var k = tab.getAttribute("data-tab");
        tabs.forEach(function (t) { var on = t === tab; t.classList.toggle("is-active", on); t.setAttribute("aria-selected", on ? "true" : "false"); });
        root.querySelectorAll("[data-panel]").forEach(function (p) { p.classList.toggle("is-active", p.getAttribute("data-panel") === k); });
      });
    });
  });

  /* ---------- Carte : animation à l'entrée dans l'écran ---------- */
  document.querySelectorAll(".mapsec .map").forEach(function (m) {
    if (!("IntersectionObserver" in window)) { m.classList.add("is-in"); return; }
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { m.classList.add("is-in"); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(m);
  });

  /* ---------- YouTube au clic ---------- */
  document.querySelectorAll("[data-yt]").forEach(function (el) {
    el.addEventListener("click", function () {
      var f = document.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + el.getAttribute("data-yt") + "?autoplay=1&rel=0";
      f.title = el.getAttribute("aria-label") || "YouTube";
      f.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      f.allowFullscreen = true;
      el.innerHTML = ""; el.appendChild(f); el.style.cursor = "default";
    }, { once: true });
  });

  /* ---------- Reel : les artistes défilent de 1/4 à 4/4 au scroll ---------- */
  var reel = document.querySelector("[data-reel]");
  if (reel) {
    var vids = reel.querySelectorAll("video");
    var items = reel.querySelectorAll(".reel__item");
    var names = reel.querySelectorAll(".reel__name [data-i]");
    var cur = reel.querySelector(".reel__count .cur");
    var fills = reel.querySelectorAll(".reel__steps b");
    var n = vids.length, idx = -1, inView = false;
    function show(i) {
      if (i === idx) return;
      idx = i;
      vids.forEach(function (v, j) {
        var on = j === idx;
        v.classList.toggle("is-active", on);
        if (on && inView) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else if (!on) v.pause();
      });
      items.forEach(function (it, j) { it.classList.toggle("is-active", j === idx); });
      names.forEach(function (el, j) { el.hidden = j !== idx; });
      if (cur) cur.textContent = idx + 1;
      if (window.gsap && !reduced && names[idx]) window.gsap.fromTo(names[idx], { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .7, ease: "expo.out" });
    }
    function progress() {
      var r = reel.getBoundingClientRect();
      var total = r.height - window.innerHeight;
      var k = Math.min(Math.max(-r.top / total, 0), 0.9999);
      inView = r.top < window.innerHeight && r.bottom > 0;
      var seg = k * n;
      show(Math.floor(seg));
      fills.forEach(function (f, j) { f.style.transform = "scaleX(" + Math.min(Math.max(seg - j, 0), 1) + ")"; });
      var v = vids[idx];
      if (v) { if (inView && v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else if (!inView && !v.paused) v.pause(); }
    }
    items.forEach(function (it, j) {
      it.addEventListener("click", function (e) {
        if (it.classList.contains("is-active")) return; // 2e clic : ouvre la fiche
        e.preventDefault();
        var r = reel.getBoundingClientRect();
        var y = window.scrollY + r.top + (r.height - window.innerHeight) * ((j + 0.5) / n);
        if (lenis) lenis.scrollTo(y); else window.scrollTo({ top: y, behavior: "smooth" });
      });
    });
    (function loop() { progress(); requestAnimationFrame(loop); })();
  }

  /* ---------- Aperçu image au survol des listes ---------- */
  var preview = document.querySelector(".preview");
  if (preview && window.matchMedia("(hover: hover)").matches) {
    var pimg = preview.querySelector("img");
    var px = 0, py = 0, tx = 0, ty = 0;
    window.addEventListener("mousemove", function (e) { tx = e.clientX; ty = e.clientY; }, { passive: true });
    (function loop() {
      px += (tx - px) * 0.18; py += (ty - py) * 0.18;
      preview.style.left = px + "px"; preview.style.top = py + "px";
      requestAnimationFrame(loop);
    })();
    document.querySelectorAll("[data-preview]").forEach(function (row) {
      row.addEventListener("mouseenter", function () { pimg.src = row.getAttribute("data-preview"); preview.classList.add("is-visible"); });
      row.addEventListener("mouseleave", function () { preview.classList.remove("is-visible"); });
    });
  }

  /* ---------- Visuels génératifs ---------- */
  function Visual(el) {
    var type = el.getAttribute("data-visual");
    var ink = el.classList.contains("visual--ink");
    var fg = ink ? "255,255,255" : "0,0,0";
    var accent = "0,159,227";
    var c = document.createElement("canvas");
    el.appendChild(c);
    var ctx = c.getContext("2d");
    var w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), on = false, start = performance.now();
    function size() { var r = el.getBoundingClientRect(); w = r.width; h = r.height; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size();
    window.addEventListener("resize", size);

    // Sphère de points (distribution)
    var pts = [];
    if (type === "distribution") {
      var N = 1100, ga = Math.PI * (3 - Math.sqrt(5));
      for (var i = 0; i < N; i++) {
        var y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), th = ga * i;
        pts.push([Math.cos(th) * rr, y, Math.sin(th) * rr, Math.random() < 0.035]);
      }
    }
    // Barres (production)
    var bars = [];
    if (type === "production") for (var b = 0; b < 64; b++) bars.push({ v: 0, s: Math.random() * 10, f: 0.6 + Math.random() * 1.6 });

    function draw(now) {
      var t = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      if (type === "distribution") {
        var R = Math.min(w, h) * 0.38, cx = w / 2, cy = h / 2, a = t * 0.18, tilt = 0.35;
        var ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i];
          var x = p[0] * ca - p[2] * sa, z = p[0] * sa + p[2] * ca;
          var y = p[1] * ct - z * st; z = p[1] * st + z * ct;
          var depth = (z + 1) / 2;
          var r = 0.6 + depth * 1.5;
          ctx.fillStyle = p[3] ? "rgba(" + accent + "," + (0.35 + depth * 0.65) + ")" : "rgba(" + fg + "," + (0.08 + depth * 0.8) + ")";
          ctx.beginPath(); ctx.arc(cx + x * R, cy + y * R, p[3] ? r * 1.8 : r, 0, 6.283); ctx.fill();
        }
      } else if (type === "edition") {
        var L = 22, pad = h * 0.14;
        for (var l = 0; l < L; l++) {
          var base = pad + (h - pad * 2) * (l / (L - 1));
          var acc = l === 13;
          ctx.strokeStyle = acc ? "rgba(" + accent + ",1)" : "rgba(" + fg + "," + (0.25 + 0.5 * Math.sin(l / L * Math.PI)) + ")";
          ctx.lineWidth = acc ? 1.6 : 1;
          ctx.beginPath();
          for (var xx = 0; xx <= w; xx += 4) {
            var u = xx / w;
            var env = Math.sin(u * Math.PI);
            var yy = base + env * (Math.sin(u * 7 + t * 0.9 + l * 0.35) * 14 + Math.sin(u * 15 - t * 1.3 + l * 0.6) * 6) * (h / 420);
            xx === 0 ? ctx.moveTo(xx, yy) : ctx.lineTo(xx, yy);
          }
          ctx.stroke();
        }
      } else if (type === "production") {
        var n = bars.length, gap = w * 0.004, bw = (w * 0.8 - gap * (n - 1)) / n, x0 = w * 0.1, mid = h / 2;
        for (var k = 0; k < n; k++) {
          var bb = bars[k];
          var target = (0.15 + 0.85 * Math.pow(Math.abs(Math.sin(t * bb.f + bb.s) * Math.sin(t * 0.7 + k * 0.22)), 1.4)) * Math.sin((k + 0.5) / n * Math.PI);
          bb.v += (target - bb.v) * 0.12;
          var bh = Math.max(2, bb.v * h * 0.62);
          ctx.fillStyle = (k > n * 0.58 && k < n * 0.66) ? "rgba(" + accent + ",1)" : "rgba(" + fg + ",.88)";
          ctx.fillRect(x0 + k * (bw + gap), mid - bh / 2, bw, bh);
        }
      } else if (type === "communication") {
        var ox = w * 0.5, oy = h * 0.5, maxR = Math.hypot(w, h) * 0.6, rings = 14, period = 6;
        for (var q = 0; q < rings; q++) {
          var ph = ((t / period) + q / rings) % 1;
          var rad = ph * maxR;
          ctx.strokeStyle = "rgba(" + fg + "," + (0.75 * (1 - ph)) + ")";
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(ox, oy, rad, 0, 6.283); ctx.stroke();
        }
        var pulse = 6 + Math.sin(t * 2.4) * 2;
        ctx.fillStyle = "rgba(" + accent + ",1)";
        ctx.beginPath(); ctx.arc(ox, oy, pulse, 0, 6.283); ctx.fill();
      }
    }
    function loop(now) { if (!on) return; draw(now); requestAnimationFrame(loop); }
    if (reduced) { draw(start + 4000); return; }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        var was = on; on = en[0].isIntersecting;
        if (on && !was) { size(); requestAnimationFrame(loop); }
      }, { rootMargin: "100px" }).observe(el);
    } else { on = true; requestAnimationFrame(loop); }
  }
  document.querySelectorAll("[data-visual]").forEach(function (el) { Visual(el); });

  if (!hasGsap || reduced) {
    window.addEventListener("scroll", function () { onScroll(window.scrollY); }, { passive: true });
    return;
  }

  /* ====================== GSAP ====================== */
  var gsap = window.gsap;
  gsap.registerPlugin(window.ScrollTrigger);

  if (typeof window.Lenis !== "undefined") {
    lenis = new window.Lenis({ duration: 1.1, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); } });
    lenis.on("scroll", function (e) { window.ScrollTrigger.update(); onScroll(e.scroll); });
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("href");
        if (id.length < 2) { e.preventDefault(); lenis.scrollTo(0); return; }
        var t = document.querySelector(id);
        if (t) { e.preventDefault(); lenis.scrollTo(t, { offset: -90 }); }
      });
    });
  } else {
    window.addEventListener("scroll", function () { onScroll(window.scrollY); }, { passive: true });
  }

  /* Lignes : découpe puis apparition ligne par ligne */
  function splitLines(el) {
    var html = el.innerHTML.trim();
    var words = html.split(/\s+(?![^<]*>)/);
    el.innerHTML = words.map(function (w) { return '<span class="wt" style="display:inline-block">' + w + "</span>"; }).join(" ");
    var lines = [], top = null, line = [];
    el.querySelectorAll(".wt").forEach(function (s) {
      var t = s.offsetTop;
      if (top === null || Math.abs(t - top) > 4) { if (line.length) lines.push(line); line = []; top = t; }
      line.push(s.innerHTML);
    });
    if (line.length) lines.push(line);
    el.innerHTML = lines.map(function (l) { return '<span class="ln"><span>' + l.join(" ") + "</span></span>"; }).join("");
    return el.querySelectorAll(".ln > span");
  }
  function runLines() {
    document.querySelectorAll("[data-lines]").forEach(function (el) {
      var inner = splitLines(el);
      var now = el.hasAttribute("data-now");
      gsap.to(inner, {
        y: 0, duration: 1, ease: "expo.out", stagger: 0.09, delay: now ? 0.1 : 0,
        scrollTrigger: now ? null : { trigger: el, start: "top 90%" }
      });
    });
    window.ScrollTrigger.refresh();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(runLines); else window.addEventListener("load", runLines);

  gsap.utils.toArray("[data-reveal]").forEach(function (el) {
    var inHero = !!el.closest(".vhero, .reel, .phero");
    gsap.to(el, { opacity: 1, y: 0, duration: 1, ease: "expo.out", delay: parseFloat(el.getAttribute("data-delay") || 0), scrollTrigger: inHero ? null : { trigger: el, start: "top 92%" } });
  });

  gsap.utils.toArray("[data-stagger]").forEach(function (group) {
    var kids = group.children;
    gsap.set(kids, { opacity: 0, y: 30 });
    window.ScrollTrigger.batch(kids, { start: "top 94%", onEnter: function (b) { gsap.to(b, { opacity: 1, y: 0, duration: .9, ease: "expo.out", stagger: 0.06 }); } });
  });

  /* Texte qui passe du gris au noir au scroll */
  document.querySelectorAll("[data-fill]").forEach(function (el) {
    el.classList.add("fill");
    el.innerHTML = el.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + "</span>"; }).join(" ");
    var color = getComputedStyle(el).color;
    gsap.to(el.querySelectorAll(".w"), { color: color === "rgb(255, 255, 255)" ? "#fff" : "#000", stagger: 0.05, ease: "none", scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 50%", scrub: true } });
  });

  /* Parallaxe légère des médias */
  gsap.utils.toArray("[data-parallax] > img").forEach(function (img) {
    gsap.fromTo(img, { scale: 1.12, yPercent: -4 }, { yPercent: 4, ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
  });

  /* Compteurs */
  document.querySelectorAll("[data-count]").forEach(function (el) {
    var target = parseFloat(el.getAttribute("data-count")), tpl = el.textContent, o = { v: 0 };
    gsap.to(o, { v: target, duration: 1.8, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 92%" },
      onUpdate: function () { el.textContent = tpl.replace(String(target), Math.round(o.v)); }, onComplete: function () { el.textContent = tpl; } });
  });

  window.addEventListener("load", function () { window.ScrollTrigger.refresh(); });
})();
