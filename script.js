// Paste the Google Apps Script Web app URL here. While it says PASTE_URL_HERE, the form shows "Coming soon".
const FORM_ENDPOINT = "https://script.google.com/macros/s/AKfycbwaNO9s2-K1YdYbxH5ZW3zxMjbK500OFlIpqLVbAUMh95CiVbIIJhFr1AdojJ2mrwSc/exec";

(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---- scroll reveal ---- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---- hero parallax (transform only, rAF) ---- */
  const hero = document.querySelector(".hero");
  if (!reduce && hero) {
    let ticking = false;
    addEventListener("scroll", () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        const p = Math.min(1, scrollY / hero.offsetHeight);
        hero.style.setProperty("--p", p.toFixed(3));
        ticking = false;
      });
    }, { passive: true });
  }

  /* ---- lazy video source ---- */
  const vio = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const v = e.target; v.src = v.dataset.src; v.preload = "metadata"; vio.unobserve(v);
    });
  }, { rootMargin: "300px" });
  document.querySelectorAll("video[data-src]").forEach((v) => vio.observe(v));


  /* ---- agent cards: one open at a time ---- */
  const cards = [...document.querySelectorAll(".card")];
  let openCard = null;
  const typeTimers = new WeakMap();

  function startPreview(card) {
    const v = card.querySelector("video");
    if (v) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); }
    const t = card.querySelector(".typed");
    if (t) {
      clearInterval(typeTimers.get(t));
      const text = t.dataset.text;
      if (reduce) { t.textContent = text; return; }
      let i = 0; t.textContent = "";
      typeTimers.set(t, setInterval(() => {
        t.textContent = text.slice(0, ++i);
        if (i >= text.length) clearInterval(typeTimers.get(t));
      }, 38));
    }
  }
  function stopPreview(card) {
    const v = card.querySelector("video");
    if (v) v.pause();
    const t = card.querySelector(".typed");
    if (t) clearInterval(typeTimers.get(t));
  }
  function setOpen(card, on) {
    if (on && openCard && openCard !== card) setOpen(openCard, false);
    card.classList.toggle("open", on);
    card.setAttribute("aria-expanded", String(on));
    if (on) { openCard = card; startPreview(card); }
    else { if (openCard === card) openCard = null; stopPreview(card); card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg"); }
  }

  cards.forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest(".btn-get")) return;
      if (finePointer) { setOpen(card, true); return; }
      setOpen(card, !card.classList.contains("open"));
    });
    card.addEventListener("keydown", (e) => {
      if (e.target !== card) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(card, !card.classList.contains("open")); }
      if (e.key === "Escape") setOpen(card, false);
    });
    if (finePointer) {
      card.addEventListener("mouseenter", () => setOpen(card, true));
      card.addEventListener("mouseleave", () => setOpen(card, false));
      if (!reduce) {
        card.addEventListener("pointermove", (e) => {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          card.style.setProperty("--ry", (x * 7).toFixed(2) + "deg");
          card.style.setProperty("--rx", (-y * 6).toFixed(2) + "deg");
        });
      }
    }
  });

  /* ---- phone: no hover, so the card in the middle of the screen opens by itself ---- */
  if (!finePointer) {
    document.querySelectorAll(".play-hint").forEach((h) => { h.hidden = true; });
    const seen = new Map();
    const pick = () => {
      let best = null, bestRatio = 0;
      seen.forEach((r, c) => { if (r > bestRatio) { bestRatio = r; best = c; } });
      if (best && best !== openCard) setOpen(best, true);
      if (!best && openCard) setOpen(openCard, false);
    };
    const mid = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) seen.set(e.target, e.intersectionRatio); else seen.delete(e.target); });
      pick();
    }, { rootMargin: "-35% 0px -35% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] });
    cards.forEach((c) => mid.observe(c));
  }

  /* ---- get it: bottom sheet / modal ---- */
  const dlg = document.getElementById("get");
  const form = dlg.querySelector(".get-form");
  const done = dlg.querySelector(".done");
  const msg = form.querySelector(".msg");
  const sendBtn = form.querySelector(".btn-send");
  let agent = "";

  document.querySelectorAll(".btn-get").forEach((b) => b.addEventListener("click", () => {
    agent = b.dataset.agent;
    form.hidden = false; done.hidden = true; msg.textContent = ""; msg.className = "msg";
    sendBtn.disabled = false;
    dlg.showModal();
    if (finePointer) form.email.focus();
  }));
  dlg.querySelectorAll(".close").forEach((b) => b.addEventListener("click", () => dlg.close()));
  dlg.querySelector(".again").addEventListener("click", () => {
    done.hidden = true; form.hidden = false; say("", true); sendBtn.disabled = false;
    form.email.focus();
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  const say = (t, ok) => { msg.textContent = t; msg.className = ok ? "msg ok" : "msg"; };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = form.email.value.trim();
    if (!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(email)) { say("That email doesn't look right. Check it and try again."); form.email.focus(); return; }
    if (!form.consent.checked) { say("Tick the box so I'm allowed to send it to you."); return; }
    if (!FORM_ENDPOINT || FORM_ENDPOINT === "PASTE_URL_HERE") { say("Coming soon. The agents will be ready to send in a moment.", true); return; }

    sendBtn.disabled = true; sendBtn.textContent = "Sending…"; say("", true);
    const data = {
      email, agent,
      business: form.business.value,
      consent: form.consent.checked,
      page: location.origin + location.pathname,
      website: form.website.value,
    };
    try {
      await fetch(FORM_ENDPOINT, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(data) });
      form.hidden = true; done.hidden = false;
      form.reset();
    } catch (err) {
      say("Couldn't send. Check your connection and try again.");
    } finally {
      sendBtn.disabled = false; sendBtn.textContent = "Send it to me";
    }
  });
})();
