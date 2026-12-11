/* ==========================================================================
   PALMilyang Celebrasyon 2026 — app logic
   Public raffle page + local-only organizer dashboard.
   No network calls. All data stays in this browser's localStorage.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------- constants ------------------------------- */

  const STORAGE_KEY = "palmilyang.celebrayson.v1";
  const PRICE = 100;
  const DRAW_AT = Date.parse("2026-12-28T00:00:00+08:00"); // start of draw day, Manila
  const DATE_LOCALE = "en-PH";
  const TZ = "Asia/Manila";

  const amountFmt = new Intl.NumberFormat(DATE_LOCALE, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
  // A thin space keeps the peso sign clear of the first digit in the serif face.
  const peso = { format: function (value) { return "₱\u2009" + amountFmt.format(value); } };
  const timeFmt = new Intl.DateTimeFormat(DATE_LOCALE, {
    timeZone: TZ,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
  const dateFmt = new Intl.DateTimeFormat(DATE_LOCALE, {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* --------------------------------- state --------------------------------- */

  function defaultState() {
    return {
      version: 1,
      config: { prefix: "PC26-", start: 1, digits: 4, next: 1, free: [] },
      buyers: [],
      draws: []
    };
  }

  let storageOK = true;
  let state = defaultState();

  function readStore() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageOK = true;
    } catch (err) {
      storageOK = false;
      setStatus("Could not save to this browser's storage. Export a JSON backup now — changes may be lost on refresh.", true);
    }
  }

  function normalize(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== "object") return base;

    const config = Object.assign({}, base.config, raw.config || {});
    config.prefix = String(config.prefix == null ? "PC26-" : config.prefix).slice(0, 12);
    config.start = clampInt(config.start, 1, 1, 999999);
    config.digits = clampInt(config.digits, 4, 1, 8);
    config.next = clampInt(config.next, config.start, 1, 9999999);

    const seen = new Set();
    const buyers = [];
    const list = Array.isArray(raw.buyers) ? raw.buyers : [];

    list.forEach(function (b, index) {
      if (!b || typeof b !== "object") return;
      const tickets = [];
      if (Array.isArray(b.tickets)) {
        b.tickets.forEach(function (n) {
          const num = Math.floor(Number(n));
          if (!isFinite(num) || num < 1 || seen.has(num)) return;
          seen.add(num);
          tickets.push(num);
        });
      }
      tickets.sort(function (a, c) { return a - c; });
      buyers.push({
        id: String(b.id || "b" + Date.now() + "-" + index + "-" + Math.random().toString(36).slice(2, 7)),
        name: String(b.name || "Unnamed buyer").slice(0, 80),
        contact: String(b.contact || "").slice(0, 40),
        seller: String(b.seller || "").slice(0, 60),
        tickets: tickets,
        qty: tickets.length,
        paid: Boolean(b.paid),
        notes: String(b.notes || "").slice(0, 160),
        createdAt: isNaN(new Date(b.createdAt).getTime()) ? new Date().toISOString() : b.createdAt,
        updatedAt: isNaN(new Date(b.updatedAt || b.createdAt).getTime()) ? new Date().toISOString() : (b.updatedAt || b.createdAt)
      });
    });

    const draws = [];
    if (Array.isArray(raw.draws)) {
      raw.draws.forEach(function (d) {
        if (!d || typeof d !== "object") return;
        const num = Math.floor(Number(d.ticketNumber));
        if (!isFinite(num) || num < 1) return;
        draws.push({
          id: String(d.id || "d" + Date.now() + "-" + Math.random().toString(36).slice(2, 7)),
          at: isNaN(new Date(d.at).getTime()) ? new Date().toISOString() : d.at,
          ticketNumber: num,
          buyerName: String(d.buyerName || d.name || "Unknown buyer"),
          seller: String(d.seller || ""),
          paid: d.paid !== false
        });
      });
    }

    const maxTicket = buyers.reduce(function (max, b) {
      return b.tickets.length ? Math.max(max, b.tickets[b.tickets.length - 1]) : max;
    }, 0);

    config.next = Math.max(config.next, config.start, maxTicket + 1);
    const free = Array.isArray(config.free) ? config.free : [];
    config.free = free
      .map(function (n) { return Math.floor(Number(n)); })
      .filter(function (n) { return isFinite(n) && n >= config.start && n < config.next && !seen.has(n); })
      .sort(function (a, c) { return a - c; });

    return { version: 1, config: config, buyers: buyers, draws: draws };
  }

  function clampInt(value, fallback, min, max) {
    const num = Math.floor(Number(value));
    if (!isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  }

  /* ------------------------------- helpers -------------------------------- */

  function $(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function pad(n) {
    return String(n).padStart(state.config.digits, "0");
  }

  function ticketLabel(n) {
    return state.config.prefix + pad(n);
  }

  function shortLabel(n) {
    return pad(n);
  }

  function allTickets() {
    const out = [];
    state.buyers.forEach(function (b) {
      b.tickets.forEach(function (n) { out.push(n); });
    });
    return out;
  }

  function usedSet() {
    return new Set(allTickets());
  }

  function peekNumber() {
    if (state.config.free.length) return state.config.free[0];
    return state.config.next;
  }

  function allocate(count) {
    const used = usedSet();
    const picked = [];
    let guard = 0;
    while (picked.length < count && guard < 1000000) {
      guard += 1;
      let n;
      if (state.config.free.length) {
        state.config.free.sort(function (a, c) { return a - c; });
        n = state.config.free.shift();
        if (n < state.config.start || used.has(n)) continue;
      } else {
        n = state.config.next;
        state.config.next += 1;
        if (used.has(n)) continue;
      }
      used.add(n);
      picked.push(n);
    }
    return picked.sort(function (a, c) { return a - c; });
  }

  function release(numbers) {
    numbers.forEach(function (n) {
      if (!state.config.free.includes(n)) state.config.free.push(n);
    });
    state.config.free.sort(function (a, c) { return a - c; });
  }

  function ticketsSummary(tickets) {
    if (!tickets.length) return "—";
    if (tickets.length === 1) return ticketLabel(tickets[0]);
    const contiguous = tickets.every(function (n, i) {
      return i === 0 || n === tickets[i - 1] + 1;
    });
    if (contiguous) {
      return ticketLabel(tickets[0]) + " – " + shortLabel(tickets[tickets.length - 1]);
    }
    if (tickets.length <= 3) return tickets.map(ticketLabel).join(", ");
    return tickets.slice(0, 2).map(ticketLabel).join(", ") + " +" + (tickets.length - 2);
  }

  function totals() {
    let issued = 0;
    let paidTickets = 0;
    state.buyers.forEach(function (b) {
      issued += b.tickets.length;
      if (b.paid) paidTickets += b.tickets.length;
    });
    return {
      issued: issued,
      paid: paidTickets,
      unpaid: issued - paidTickets,
      collected: paidTickets * PRICE,
      outstanding: (issued - paidTickets) * PRICE,
      buyers: state.buyers.length,
      paidBuyers: state.buyers.filter(function (b) { return b.paid; }).length
    };
  }

  function paidTickets() {
    const out = [];
    state.buyers.forEach(function (b) {
      if (!b.paid) return;
      b.tickets.forEach(function (n) { out.push({ number: n, buyer: b }); });
    });
    return out;
  }

  /* ---------------------------- view switching ----------------------------- */

  const viewPublic = $("view-public");
  const viewOrganizer = $("view-organizer");
  const viewButtons = Array.prototype.slice.call(document.querySelectorAll("[data-view]"));

  function setView(view, pushHash) {
    const isOrg = view === "organizer";
    viewPublic.hidden = isOrg;
    viewOrganizer.hidden = !isOrg;
    document.body.classList.toggle("organizer-open", isOrg);
    viewButtons.forEach(function (btn) {
      const active = btn.dataset.view === view;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    document.title = isOrg
      ? "Organizer — PALMilyang Celebrasyon 2026"
      : "PALMilyang Celebrasyon 2026 — A New Year Raffle for a Cause | JCI Tagum Palm City";

    if (isOrg) {
      renderOrganizer();
    }

    if (pushHash) {
      try {
        const hash = isOrg ? "#organizer" : "#top";
        window.history.replaceState(null, "", hash);
      } catch (err) { /* file:// may refuse; view still changes */ }
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  viewButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setView(btn.dataset.view, true);
    });
  });

  window.addEventListener("hashchange", function () {
    const hash = (window.location.hash || "").toLowerCase();
    if (hash === "#organizer") setView("organizer", false);
    else if (hash === "#top") setView("public", false);
  });

  /* ------------------------------- countdown ------------------------------- */

  const cd = {
    days: $("cd-days"),
    hours: $("cd-hours"),
    mins: $("cd-mins"),
    secs: $("cd-secs"),
    note: $("countdown-note")
  };

  function tickCountdown() {
    const diff = DRAW_AT - Date.now();
    if (diff <= 0) {
      cd.days.textContent = "0";
      cd.hours.textContent = "00";
      cd.mins.textContent = "00";
      cd.secs.textContent = "00";
      cd.note.textContent = "It is draw day. Good luck to every ticket holder!";
      return;
    }
    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    cd.days.textContent = String(days);
    cd.hours.textContent = String(hours).padStart(2, "0");
    cd.mins.textContent = String(mins).padStart(2, "0");
    cd.secs.textContent = String(secs).padStart(2, "0");
  }

  tickCountdown();
  window.setInterval(tickCountdown, 1000);

  /* ----------------------------- copy message ------------------------------ */

  const copyBtn = $("copy-msg");
  const copyStatus = $("copy-status");

  function legacyCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  copyBtn.addEventListener("click", function () {
    const text = $("reservation-message").textContent;
    const done = function () {
      copyStatus.textContent = "Copied. Paste it into Messenger and fill in your details.";
      window.setTimeout(function () { copyStatus.textContent = ""; }, 5000);
    };
    const failed = function () {
      copyStatus.textContent = "Copy did not work here. Select the message text and copy it manually.";
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () {
        if (legacyCopy(text)) { done(); } else { failed(); }
      });
    } else if (legacyCopy(text)) {
      done();
    } else {
      failed();
    }
  });

  /* --------------------------- organizer elements -------------------------- */

  const form = $("buyer-form");
  const fName = $("f-name");
  const fContact = $("f-contact");
  const fSeller = $("f-seller");
  const fQty = $("f-qty");
  const fNotes = $("f-notes");
  const fPaid = $("f-paid");
  const formAmount = $("form-amount");
  const formError = $("form-error");
  const formMode = $("form-mode");
  const btnSave = $("btn-save");
  const btnCancelEdit = $("btn-cancel-edit");
  const formTitle = $("form-title");

  const cPrefix = $("c-prefix");
  const cStart = $("c-start");
  const cPad = $("c-pad");
  const nextPreview = $("next-preview");
  const settingsNote = $("settings-note");

  const searchInput = $("f-search");
  const filterSelect = $("f-filter");
  const buyersBody = $("buyers-body");
  const listEmpty = $("list-empty");
  const listTotal = $("list-total");
  const shownCount = $("shown-count");
  const totalCount = $("total-count");
  const shownAmount = $("shown-amount");
  const listCount = $("list-count");

  const drawRoll = $("draw-roll");
  const drawSub = $("draw-sub");
  const drawEligible = $("draw-eligible");
  const drawList = $("draw-list");
  const drawEmpty = $("draw-empty");
  const btnDraw = $("btn-draw");
  const btnUndoDraw = $("btn-undo-draw");

  const dataStatus = $("data-status");
  const toast = $("winner-toast");

  let editingId = null;
  let rolling = false;

  /* ------------------------------- rendering ------------------------------- */

  function setStatus(message, isError) {
    dataStatus.textContent = message;
    dataStatus.style.color = isError ? "#ffb3ad" : "";
  }

  function renderAll() {
    renderKpis();
    renderBuyerTable();
    renderDraws();
    renderSettingsInputs();
    renderPreview();
    renderEligible();
  }

  function renderKpis() {
    const t = totals();
    $("kpi-issued").textContent = String(t.issued);
    $("kpi-paid").textContent = String(t.paid);
    $("kpi-collected").textContent = peso.format(t.collected);
    $("kpi-outstanding").textContent = peso.format(t.outstanding);
    $("kpi-buyers").textContent = t.buyers + (t.buyers === 1 ? " buyer" : " buyers");
    $("kpi-unpaid").textContent = t.unpaid + (t.unpaid === 1 ? " unpaid ticket" : " unpaid tickets");
  }

  function filteredBuyers() {
    const q = searchInput.value.trim().toLowerCase();
    const mode = filterSelect.value;
    return state.buyers.filter(function (b) {
      if (mode === "paid" && !b.paid) return false;
      if (mode === "unpaid" && b.paid) return false;
      if (!q) return true;
      const haystack = [
        b.name, b.contact, b.seller, b.notes,
        b.tickets.join(" "),
        b.tickets.map(function (n) { return ticketLabel(n); }).join(" ").toLowerCase(),
        b.tickets.map(shortLabel).join(" ")
      ].join(" ").toLowerCase();
      return haystack.indexOf(q) !== -1;
    });
  }

  function renderBuyerTable() {
    const rows = filteredBuyers();
    const t = totals();

    buyersBody.innerHTML = rows.map(function (b) {
      const amount = peso.format(b.tickets.length * PRICE);
      const ticketsTitle = b.tickets.map(ticketLabel).join(", ");
      return '' +
        '<tr data-id="' + esc(b.id) + '">' +
          '<td data-label="Ticket no."><span class="ticket-cell" title="' + esc(ticketsTitle) + '">' + esc(ticketsSummary(b.tickets)) + '</span>' +
            (b.tickets.length > 1 ? '<span class="buyer-contact">' + b.tickets.length + ' tickets</span>' : '') +
          '</td>' +
          '<td data-label="Buyer"><span class="buyer-name">' + esc(b.name) + '</span>' +
            (b.contact ? '<span class="buyer-contact">' + esc(b.contact) + '</span>' : '') +
          '</td>' +
          '<td data-label="Seller">' + (b.seller ? esc(b.seller) : '<span class="buyer-contact">—</span>') + '</td>' +
          '<td data-label="Qty" class="num">' + b.tickets.length + '</td>' +
          '<td data-label="Amount" class="num">' + esc(amount) + '</td>' +
          '<td data-label="Paid">' +
            '<button type="button" class="status-pill ' + (b.paid ? "is-paid" : "is-unpaid") + '" ' +
              'data-action="toggle-paid" data-id="' + esc(b.id) + '" ' +
              'aria-pressed="' + (b.paid ? "true" : "false") + '" ' +
              'aria-label="' + esc(b.paid ? "Mark " + b.name + " as unpaid" : "Mark " + b.name + " as paid") + '">' +
              (b.paid ? "Paid" : "Unpaid") +
            '</button>' +
          '</td>' +
          '<td data-label="Notes" class="notes-cell">' + (b.notes ? esc(b.notes) : "—") + '</td>' +
          '<td data-label="Actions" class="no-print">' +
            '<div class="row-actions">' +
              '<button type="button" class="icon-btn" data-action="edit" data-id="' + esc(b.id) + '" aria-label="Edit ' + esc(b.name) + '">' +
                '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m13 6 4 4" stroke="currentColor" stroke-width="1.8"/></svg>' +
              '</button>' +
              '<button type="button" class="icon-btn danger" data-action="delete" data-id="' + esc(b.id) + '" aria-label="Delete ' + esc(b.name) + '">' +
                '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>' +
              '</button>' +
            '</div>' +
          '</td>' +
        '</tr>';
    }).join("");

    const none = rows.length === 0;
    listEmpty.hidden = !none;
    listEmpty.textContent = state.buyers.length === 0
      ? "No buyer records yet. Add the first buyer above and their ticket numbers are issued automatically."
      : "No records match this search or filter.";

    listTotal.hidden = state.buyers.length === 0;
    shownCount.textContent = String(rows.length);
    totalCount.textContent = String(state.buyers.length);
    const shown = rows.reduce(function (sum, b) { return sum + b.tickets.length * PRICE; }, 0);
    shownAmount.textContent = peso.format(shown);

    listCount.textContent = t.buyers === 0
      ? "No records yet"
      : t.buyers + (t.buyers === 1 ? " record" : " records") + " · " + t.issued + " tickets issued";
  }

  function renderDraws() {
    const draws = state.draws.slice().sort(function (a, b) {
      const da = safeDate(a.at);
      const db = safeDate(b.at);
      return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
    });
    drawEmpty.hidden = draws.length !== 0;
    drawList.innerHTML = draws.map(function (d) {
      return '<li class="draw-item">' +
        '<span><span class="di-ticket">' + esc(ticketLabel(d.ticketNumber)) + '</span> ' +
        '<span class="di-name">' + esc(d.buyerName) + '</span></span>' +
        '<span class="di-time">' + esc(fmtTime(d.at)) + '</span>' +
      '</li>';
    }).join("");
    btnUndoDraw.hidden = draws.length === 0;
  }

  function renderSettingsInputs() {
    cPrefix.value = state.config.prefix;
    cStart.value = String(state.config.start);
    cPad.value = String(state.config.digits);
  }

  function renderPreview() {
    nextPreview.textContent = ticketLabel(peekNumber());
  }

  function renderEligible() {
    const t = totals();
    const defaultSub = "Every paid ticket number is in the drum. Unpaid tickets are never drawn.";
    drawEligible.textContent = t.paid === 0
      ? "No paid tickets yet — mark a buyer as paid to enter them."
      : t.paid + (t.paid === 1 ? " paid ticket" : " paid tickets") + " in the drum.";
    if (t.paid > 0 && drawSub.style.color) {
      drawSub.style.color = "";
      if (drawSub.textContent.indexOf("No paid tickets") === 0) drawSub.textContent = defaultSub;
    }
  }

  function renderOrganizer() {
    renderAll();
  }

  /* ------------------------------ ticket form ------------------------------ */

  function updateAmount() {
    const qty = clampInt(fQty.value, 1, 1, 999);
    formAmount.innerHTML = "Amount due: <strong>" + esc(peso.format(qty * PRICE)) + "</strong>" +
      (qty > 1 ? ' <span class="tiny">(' + qty + " × " + peso.format(PRICE) + ")</span>" : "");
  }

  fQty.addEventListener("input", updateAmount);
  updateAmount();

  function resetForm() {
    editingId = null;
    form.reset();
    fQty.value = "1";
    fPaid.checked = false;
    formError.textContent = "";
    formMode.textContent = "New record";
    formTitle.textContent = "Add a buyer";
    btnSave.textContent = "Issue tickets";
    btnCancelEdit.hidden = true;
    updateAmount();
  }

  function startEdit(id) {
    const buyer = state.buyers.find(function (b) { return b.id === id; });
    if (!buyer) return;
    editingId = id;
    fName.value = buyer.name;
    fContact.value = buyer.contact;
    fSeller.value = buyer.seller;
    fQty.value = String(buyer.tickets.length || 1);
    fNotes.value = buyer.notes;
    fPaid.checked = buyer.paid;
    formMode.textContent = "Editing " + buyer.name;
    formTitle.textContent = "Edit buyer";
    btnSave.textContent = "Save changes";
    btnCancelEdit.hidden = false;
    formError.textContent = "";
    updateAmount();
    form.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
    fName.focus({ preventScroll: true });
    fName.select();
  }

  btnCancelEdit.addEventListener("click", function () {
    resetForm();
    fName.focus();
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    formError.textContent = "";

    const name = fName.value.trim();
    const qty = clampInt(fQty.value, 0, 0, 999);
    const contact = fContact.value.trim();
    const seller = fSeller.value.trim();
    const notes = fNotes.value.trim();
    const paid = fPaid.checked;

    if (!name) {
      formError.textContent = "Add the buyer's name — it goes on the ticket record.";
      fName.focus();
      return;
    }
    if (!qty || qty < 1) {
      formError.textContent = "Quantity must be at least 1 ticket.";
      fQty.focus();
      return;
    }

    if (editingId) {
      const buyer = state.buyers.find(function (b) { return b.id === editingId; });
      if (!buyer) { resetForm(); return; }
      const diff = qty - buyer.tickets.length;
      if (diff > 0) {
        buyer.tickets = buyer.tickets.concat(allocate(diff)).sort(function (a, b) { return a - b; });
      } else if (diff < 0) {
        const removed = buyer.tickets.splice(buyer.tickets.length + diff, -diff);
        release(removed);
      }
      buyer.name = name.slice(0, 80);
      buyer.contact = contact.slice(0, 40);
      buyer.seller = seller.slice(0, 60);
      buyer.notes = notes.slice(0, 160);
      buyer.paid = paid;
      buyer.qty = buyer.tickets.length;
      buyer.updatedAt = new Date().toISOString();
      save();
      resetForm();
      renderAll();
      setStatus("Saved changes to " + buyer.name + ".");
      return;
    }

    const tickets = allocate(qty);
    state.buyers.push({
      id: "b" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
      name: name.slice(0, 80),
      contact: contact.slice(0, 40),
      seller: seller.slice(0, 60),
      tickets: tickets,
      qty: tickets.length,
      paid: paid,
      notes: notes.slice(0, 160),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    save();
    renderAll();

    const issued = tickets.map(ticketLabel).join(", ");
    setStatus("Issued " + (tickets.length === 1 ? "ticket " : tickets.length + " tickets ") + issued + " to " + name + ".");

    const keptSeller = seller;
    resetForm();
    fSeller.value = keptSeller;
    fName.focus();
  });

  /* ------------------------------ row actions ------------------------------ */

  buyersBody.addEventListener("click", function (event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const id = button.dataset.id;
    const buyer = state.buyers.find(function (b) { return b.id === id; });
    if (!buyer) return;

    if (button.dataset.action === "toggle-paid") {
      buyer.paid = !buyer.paid;
      buyer.updatedAt = new Date().toISOString();
      save();
      renderAll();
      setStatus(buyer.name + " marked " + (buyer.paid ? "paid" : "unpaid") + ".");
    } else if (button.dataset.action === "edit") {
      startEdit(id);
    } else if (button.dataset.action === "delete") {
      const tickets = buyer.tickets.slice();
      askConfirm({
        title: "Delete this record?",
        copy: buyer.name + " — " + buyer.tickets.length + " ticket" + (buyer.tickets.length === 1 ? "" : "s") +
          " (" + tickets.map(ticketLabel).join(", ") + "). Those ticket numbers go back into the pool and may be issued to a later buyer.",
        okLabel: "Delete record",
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        const index = state.buyers.findIndex(function (b) { return b.id === id; });
        if (index === -1) return;
        const removed = state.buyers.splice(index, 1)[0];
        release(removed.tickets);
        if (editingId === id) resetForm();
        save();
        renderAll();
        setStatus("Deleted " + removed.name + ".");
      });
    }
  });

  /* ---------------------------- numbering settings -------------------------- */

  function previewFromInputs() {
    const prefix = cPrefix.value;
    const start = clampInt(cStart.value, 1, 1, 999999);
    const digits = clampInt(cPad.value, 4, 1, 8);
    const usableFree = state.config.free.filter(function (n) { return n >= start; });
    const candidate = usableFree.length ? usableFree[0] : Math.max(start, state.config.next);
    nextPreview.textContent = prefix + String(candidate).padStart(digits, "0");
  }

  [cPrefix, cStart, cPad].forEach(function (input) {
    input.addEventListener("input", previewFromInputs);
    input.addEventListener("change", previewFromInputs);
  });

  $("btn-save-settings").addEventListener("click", function () {
    const start = clampInt(cStart.value, 1, 1, 999999);
    const digits = clampInt(cPad.value, 4, 1, 8);
    const prefix = cPrefix.value;

    state.config.prefix = prefix;
    state.config.digits = digits;
    state.config.start = start;
    if (start > state.config.next) state.config.next = start;
    state.config.free = state.config.free.filter(function (n) { return n >= start; });

    save();
    renderAll();
    settingsNote.textContent = "Numbering saved. The next new ticket will be " + ticketLabel(peekNumber()) + ".";
    setStatus("Ticket numbering saved.");
  });

  /* ------------------------------ search/filter ------------------------------ */

  searchInput.addEventListener("input", renderBuyerTable);
  filterSelect.addEventListener("change", renderBuyerTable);

  /* --------------------------------- draw ---------------------------------- */

  function randomInt(max) {
    if (window.crypto && window.crypto.getRandomValues) {
      const buffer = new Uint32Array(1);
      const limit = Math.floor(0xffffffff / max) * max;
      let value;
      do {
        window.crypto.getRandomValues(buffer);
        value = buffer[0];
      } while (value >= limit);
      return value % max;
    }
    return Math.floor(Math.random() * max);
  }

  function hideToast() {
    toast.hidden = true;
  }

  function showToast(ticket, name) {
    $("winner-ticket").textContent = ticket;
    $("winner-name").textContent = name;
    toast.hidden = false;
    window.setTimeout(hideToast, 6000);
  }

  btnDraw.addEventListener("click", function () {
    if (rolling) return;
    const pool = paidTickets();
    if (pool.length === 0) {
      drawRoll.textContent = "— — —";
      drawRoll.classList.remove("is-winner");
      drawSub.textContent = "No paid tickets yet. Mark a buyer as paid before drawing a winner.";
      drawSub.style.color = "#ffb3ad";
      drawEligible.textContent = "The draw only uses paid tickets.";
      return;
    }
    drawSub.style.color = "";

    const winner = pool[randomInt(pool.length)];
    const winnerLabel = ticketLabel(winner.number);

    const finish = function () {
      rolling = false;
      btnDraw.disabled = false;
      drawRoll.classList.remove("is-rolling");
      drawRoll.classList.add("is-winner");
      drawRoll.textContent = winnerLabel;
      drawSub.textContent = "Winner: " + winner.buyer.name + ". Recorded with a timestamp below.";
      drawSub.style.color = "";

      state.draws.push({
        id: "d" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
        at: new Date().toISOString(),
        ticketNumber: winner.number,
        buyerName: winner.buyer.name,
        seller: winner.buyer.seller,
        paid: true
      });
      save();
      renderDraws();
      renderEligible();
      showToast(winnerLabel, winner.buyer.name);
    };

    if (reduceMotion.matches) {
      drawRoll.textContent = winnerLabel;
      finish();
      return;
    }

    rolling = true;
    btnDraw.disabled = true;
    drawRoll.classList.remove("is-winner");
    drawRoll.classList.add("is-rolling");
    drawSub.textContent = "Drawing from " + pool.length + " paid tickets…";
    drawRoll.setAttribute("aria-live", "off");

    const started = Date.now();
    const duration = 1700;
    const timer = window.setInterval(function () {
      const sample = pool[randomInt(pool.length)];
      drawRoll.textContent = ticketLabel(sample.number);
      if (Date.now() - started >= duration) {
        window.clearInterval(timer);
        drawRoll.setAttribute("aria-live", "polite");
        finish();
      }
    }, 70);
  });

  btnUndoDraw.addEventListener("click", function () {
    if (!state.draws.length) return;
    const last = state.draws[state.draws.length - 1];
    askConfirm({
      title: "Undo the last draw?",
      copy: "This removes " + ticketLabel(last.ticketNumber) + " (" + last.buyerName + ") from the recorded draws. Use it only to correct a mistaken draw.",
      okLabel: "Undo draw",
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      state.draws.pop();
      save();
      renderDraws();
      setStatus("Last draw removed.");
    });
  });

  /* ------------------------------- CSV export ------------------------------- */

  function csvCell(value) {
    const text = value == null ? "" : String(value);
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function download(filename, content, type) {
    const blob = new Blob([content], { type: type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function safeDate(value) {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  function fmtTime(value) {
    const d = safeDate(value);
    return d ? timeFmt.format(d) : "—";
  }

  function stamp() {
    const parts = dateFmt.formatToParts(new Date());
    const map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    return map.year + "-" + map.month + "-" + map.day;
  }

  $("btn-csv").addEventListener("click", function () {
    if (!state.buyers.length) {
      setStatus("There are no buyer records to export yet.", true);
      return;
    }
    const header = ["Ticket numbers", "Buyer", "Contact", "Seller / agent", "Quantity", "Amount (PHP)", "Paid", "Notes", "Recorded"];
    const rows = state.buyers.map(function (b) {
      return [
        b.tickets.map(ticketLabel).join(" "),
        b.name,
        b.contact,
        b.seller,
        b.tickets.length,
        b.tickets.length * PRICE,
        b.paid ? "Paid" : "Unpaid",
        b.notes,
        fmtTime(b.createdAt)
      ].map(csvCell).join(",");
    });
    const csv = "\ufeff" + header.map(csvCell).join(",") + "\r\n" + rows.join("\r\n") + "\r\n";
    download("palmilyang-tickets-" + stamp() + ".csv", csv, "text/csv;charset=utf-8");
    setStatus("CSV exported: " + state.buyers.length + " buyer records.");
  });

  /* ------------------------------ JSON backup ------------------------------- */

  $("btn-json").addEventListener("click", function () {
    const backup = {
      app: "palmilyang-celebrayson",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state
    };
    download("palmilyang-backup-" + stamp() + ".json", JSON.stringify(backup, null, 2), "application/json");
    setStatus("JSON backup exported. Keep it somewhere safe.");
  });

  const fileImport = $("file-import");
  $("btn-import").addEventListener("click", function () { fileImport.click(); });

  fileImport.addEventListener("change", function () {
    const file = fileImport.files && fileImport.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function () {
      let parsed = null;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch (err) {
        setStatus("That file is not valid JSON. Use a backup exported from this page.", true);
        fileImport.value = "";
        return;
      }
      const payload = parsed && parsed.data ? parsed.data : parsed;
      if (!payload || !Array.isArray(payload.buyers)) {
        setStatus("That backup has no buyer records in it. Nothing was changed.", true);
        fileImport.value = "";
        return;
      }

      const next = normalize(payload);
      askConfirm({
        title: "Replace all data?",
        copy: "This restores " + next.buyers.length + " buyer records" + (next.draws.length ? " and " + next.draws.length + " recorded draws" : "") +
          ". Everything currently in this browser is replaced.",
        okLabel: "Restore backup",
        danger: true
      }).then(function (ok) {
        if (!ok) {
          setStatus("Import cancelled. Nothing was changed.");
          fileImport.value = "";
          return;
        }
        state = next;
        save();
        resetForm();
        searchInput.value = "";
        filterSelect.value = "all";
        renderAll();
        setStatus("Restored " + state.buyers.length + " buyer records from the backup.");
        fileImport.value = "";
      });
    };
    reader.onerror = function () {
      setStatus("That file could not be read. Nothing was changed.", true);
      fileImport.value = "";
    };
    reader.readAsText(file);
  });

  /* -------------------------------- clear all ------------------------------- */

  $("btn-clear").addEventListener("click", function () {
    askConfirm({
      title: "Clear all data?",
      copy: "This deletes every buyer, every issued ticket and every recorded draw from this browser. Your ticket numbering settings stay. This cannot be undone.",
      requireText: "DELETE",
      okLabel: "Clear everything",
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      const config = state.config;
      state = defaultState();
      state.config.prefix = config.prefix;
      state.config.digits = config.digits;
      state.config.start = config.start;
      state.config.next = config.start;
      state.config.free = [];
      save();
      resetForm();
      searchInput.value = "";
      filterSelect.value = "all";
      drawRoll.textContent = "— — —";
      drawRoll.classList.remove("is-winner", "is-rolling");
      drawSub.textContent = "Every paid ticket number is in the drum. Unpaid tickets are never drawn.";
      hideToast();
      renderAll();
      setStatus("All buyer and draw data cleared.");
    });
  });

  /* ------------------------------- print list ------------------------------- */

  const printHead = document.createElement("div");
  printHead.className = "print-head";
  printHead.style.display = "none";
  printHead.innerHTML = '<strong>JCI Tagum Palm City — PALMilyang Celebrasyon 2026</strong><br>Buyer and ticket list · printed ' +
    esc(timeFmt.format(new Date())) + ' · ' + esc(peso.format(totals().collected)) + ' collected';
  const listPanel = $("list-title").closest(".panel");
  listPanel.insertBefore(printHead, listPanel.firstChild);

  $("btn-print").addEventListener("click", function () {
    printHead.innerHTML = '<strong>JCI Tagum Palm City — PALMilyang Celebrasyon 2026</strong><br>Buyer and ticket list · ' +
      esc(timeFmt.format(new Date())) + ' · ' + esc(totals().issued) + ' tickets · ' +
      esc(peso.format(totals().collected)) + ' collected · ' + esc(peso.format(totals().outstanding)) + ' outstanding';
    window.print();
  });

  /* --------------------------------- dialog -------------------------------- */

  const dialog = $("confirm-dialog");
  const dlgTitle = $("confirm-title");
  const dlgCopy = $("confirm-copy");
  const dlgLabel = $("confirm-label");
  const dlgInput = $("confirm-input");
  const dlgHint = $("confirm-hint");
  const dlgError = $("confirm-error");
  const dlgOk = $("confirm-ok");
  const dlgCancel = $("confirm-cancel");

  let dialogRequest = null;

  function askConfirm(options) {
    return new Promise(function (resolve) {
      if (dialogRequest) {
        dialogRequest.resolve(false);
        dialogRequest = null;
      }
      dialogRequest = { resolve: resolve, requireText: options.requireText || null };

      dlgTitle.textContent = options.title;
      dlgCopy.textContent = options.copy;
      dlgOk.textContent = options.okLabel || "Confirm";
      dlgError.textContent = "";
      dlgOk.disabled = Boolean(options.requireText);

      if (options.requireText) {
        dlgLabel.hidden = false;
        dlgInput.hidden = false;
        dlgHint.hidden = false;
        dlgLabel.innerHTML = 'Type <strong>' + esc(options.requireText) + "</strong> to confirm";
        dlgInput.value = "";
        dlgInput.setAttribute("aria-label", "Type " + options.requireText + " to confirm");
      } else {
        dlgLabel.hidden = true;
        dlgInput.hidden = true;
        dlgHint.hidden = true;
        dlgInput.value = "";
      }

      if (!dialog.open) dialog.showModal();
      if (options.requireText) {
        dlgInput.focus();
      } else {
        document.getElementById("confirm-cancel").focus();
      }
    });
  }

  function closeDialog(result) {
    if (dialogRequest) {
      const resolve = dialogRequest.resolve;
      dialogRequest = null;
      resolve(result);
    }
    if (dialog.open) dialog.close();
  }

  dlgInput.addEventListener("input", function () {
    if (!dialogRequest || !dialogRequest.requireText) return;
    const match = dlgInput.value.trim() === dialogRequest.requireText;
    dlgOk.disabled = !match;
    dlgError.textContent = dlgInput.value && !match ? "Type " + dialogRequest.requireText + " exactly to enable this." : "";
  });

  dlgInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && dialogRequest && dialogRequest.requireText && !dlgOk.disabled) {
      event.preventDefault();
      closeDialog(true);
    }
  });

  dlgOk.addEventListener("click", function () {
    if (dlgOk.disabled) return;
    closeDialog(true);
  });
  dlgCancel.addEventListener("click", function () { closeDialog(false); });
  dialog.addEventListener("cancel", function (event) {
    event.preventDefault();
    closeDialog(false);
  });
  dialog.addEventListener("close", function () {
    if (dialogRequest) {
      dialogRequest.resolve(false);
      dialogRequest = null;
    }
  });
  dialog.addEventListener("click", function (event) {
    if (event.target === dialog) closeDialog(false);
  });

  /* ---------------------------------- init --------------------------------- */

  function initialize() {
    const saved = readStore();
    if (saved) {
      state = normalize(saved);
    } else {
      state = defaultState();
    }

    renderSettingsInputs();
    renderAll();
    resetForm();

    if (!storageOK) {
      setStatus("This browser is blocking local storage, so records cannot be saved between visits. Export JSON backups as you go.", true);
    }

    const hash = (window.location.hash || "").toLowerCase();
    if (hash === "#organizer") {
      setView("organizer", false);
    } else {
      setView("public", false);
    }

    window.addEventListener("beforeprint", function () {
      if (totals().buyers) {
        printHead.innerHTML = '<strong>JCI Tagum Palm City — PALMilyang Celebrasyon 2026</strong><br>Buyer and ticket list · ' +
          esc(timeFmt.format(new Date())) + ' · ' + esc(totals().issued) + ' tickets · ' +
          esc(peso.format(totals().collected)) + ' collected · ' + esc(peso.format(totals().outstanding)) + ' outstanding';
      }
    });
  }

  initialize();
})();
