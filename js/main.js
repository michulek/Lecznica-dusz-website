{
  const $ = (id) => document.getElementById(id);
  const MAIL = "lecznicadusz.dzwiekoterapia@gmail.com";

  const menu = $("menu"), nav = $("nav");
  const toggle = (open) => {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
    menu.textContent = open ? "Zamknij" : "Menu";
  };
  menu.addEventListener("click", () => toggle(!nav.classList.contains("open")));
  nav.addEventListener("click", (e) => e.target.closest("a") && toggle(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) { toggle(false); menu.focus(); }
  });

  // Dane z panelu: terminy i ceny. Znacznik czasu omija pamięć podręczną przeglądarki.
  const plik = window.LD_DANE || "dane/strona.js";
  const dane = document.createElement("script");
  dane.src = plik + (plik.includes("?") ? "&" : "?") + "t=" + Date.now();
  dane.onload = () => {
    document.querySelectorAll("[data-cena]").forEach((e) => {
      const c = window.LECZNICA.ceny[e.dataset.cena];
      if (c) e.textContent = c;
    });
    if ($("najblizsze")) kalendarz(window.LECZNICA);
  };
  dane.onerror = () => {
    if ($("dni")) $("dni").innerHTML = "<li>Nie udało się wczytać terminów. Zadzwoń: 570 107 175.</li>";
  };
  document.head.append(dane);

  function kalendarz(TERMINY) {
    const pad = (n) => String(n).padStart(2, "0");
    const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const day = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const fmt = (d, o) => d.toLocaleDateString("pl-PL", o);
    const long = (k) => fmt(day(k), { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    // Aktualny czas w Polsce, niezależnie od strefy odwiedzającego
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Warsaw", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    const today = `${p.year}-${p.month}-${p.day}`;
    const now = `${today} ${p.hour}:${p.minute}`;

    // Zajęcia, które jeszcze się nie rozpoczęły, w danym dniu
    const on = (k) => {
      const dow = day(k).getDay() || 7;
      const weekly = TERMINY.coTydzien.filter((z) => z.dzien === dow && !TERMINY.odwolane.includes(`${k}|${z.id}`));
      return [...weekly, ...TERMINY.dodatkowe.filter((z) => z.data === k)]
        .filter((z) => `${k} ${z.godzina}` > now)
        .sort((a, b) => a.godzina.localeCompare(b.godzina));
    };

    const MONTHS = 6; // na ile miesięcy naprzód można przeglądać kalendarz
    const start = day(today), next = [];
    for (let i = 0; i < 31 * MONTHS && next.length < 4; i++) {
      const k = key(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
      if (on(k).length) next.push(k);
    }

    if (next[0]) $("najblizsze").textContent =
      `${fmt(day(next[0]), { weekday: "long", day: "numeric", month: "long" })}, ${on(next[0])[0].godzina}`;
    else $("najblizsze").textContent = "terminy podamy wkrótce";
    if (!$("kalendarz")) return; // na podstronie Kontakt wystarczy najbliższy termin

    let sel = next[0];
    let shift = 0;
    if (sel) shift = (day(sel).getFullYear() - start.getFullYear()) * 12 + day(sel).getMonth() - start.getMonth();

    const draw = () => {
      $("dni").innerHTML = next.map((k) => {
        const z = on(k)[0], d = day(k);
        return `<li><button type="button" data-k="${k}" aria-pressed="${k === sel}"><span class="d">${d.getDate()}</span>
          <span><b>${fmt(d, { weekday: "long" })}, ${fmt(d, { day: "numeric", month: "long" })}</b><span>${esc(z.nazwa)}</span></span>
          <span class="h">${esc(z.godzina)}</span></button></li>`;
      }).join("") || "<li>Nowe terminy podamy wkrótce. Zadzwoń, a umówimy się indywidualnie.</li>";

      const first = new Date(start.getFullYear(), start.getMonth() + shift, 1);
      const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      const cells = Array((first.getDay() || 7) - 1).fill("<td></td>");
      for (let n = 1; n <= count; n++) {
        const k = key(new Date(first.getFullYear(), first.getMonth(), n));
        const cls = k === today ? "today" : k < today ? "past" : "";
        const z = on(k);
        cells.push(`<td class="${cls}">${z.length
          ? `<button type="button" data-k="${k}" aria-pressed="${k === sel}" aria-label="${long(k)}, godzina ${esc(z[0].godzina)}">${n}</button>` : n}</td>`);
      }
      while (cells.length % 7) cells.push("<td></td>");
      let rows = "";
      for (let i = 0; i < cells.length; i += 7) rows += `<tr>${cells.slice(i, i + 7).join("")}</tr>`;
      $("mies").innerHTML = rows;
      $("mnazwa").textContent = fmt(first, { month: "long", year: "numeric" });
      $("wstecz").disabled = shift === 0;
      $("dalej").disabled = shift === MONTHS - 1;

      if (sel) {
        const z = on(sel);
        $("wybor").textContent = `${long(sel)}, ${z.map((x) => `${x.godzina} (${x.nazwa})`).join(", ")}`;
        const t = `Zapis na zajęcia: ${long(sel)}, godz. ${z[0].godzina}`;
        const b = `Dzień dobry,\r\n\r\nchcę zapisać się na zajęcia: ${long(sel)}, godz. ${z[0].godzina}.\r\n\r\nImię i nazwisko:\r\nTelefon:\r\nLiczba osób:\r\n`;
        $("zapisz").href = `mailto:${MAIL}?subject=${encodeURIComponent(t)}&body=${encodeURIComponent(b)}`;
      } else $("wybor").textContent = "Brak zaplanowanych zajęć";
    };

    $("kalendarz").addEventListener("click", (e) => {
      const b = e.target.closest("[data-k]");
      if (!b) return;
      const inMonth = !!b.closest("#mies");
      sel = b.dataset.k;
      const d = day(sel);
      shift = (d.getFullYear() - start.getFullYear()) * 12 + d.getMonth() - start.getMonth();
      draw();
      document.querySelector(`${inMonth ? "#mies" : "#dni"} [data-k="${sel}"]`)?.focus();
    });
    $("caly").addEventListener("click", (e) => {
      const all = document.querySelector(".month").classList.toggle("all");
      e.target.setAttribute("aria-expanded", all);
      e.target.textContent = all ? "Zwiń kalendarz" : "Pokaż cały kalendarz";
    });
    $("wstecz").addEventListener("click", () => { shift--; draw(); });
    $("dalej").addEventListener("click", () => { shift++; draw(); });
    draw();

    const dni = ["", "poniedziałki", "wtorki", "środy", "czwartki", "piątki", "soboty", "niedziele"];
    const godziny = {};
    TERMINY.coTydzien.forEach((z) => { (godziny[z.godzina] ||= new Set()).add(dni[z.dzien]); });
    $("stale").textContent = Object.entries(godziny)
      .map(([g, d]) => `${[...d].join(", ").replace(/, ([^,]*)$/, " i $1")}, ${g}`).join("; ") || "obecnie brak";
  }

  // Kontakt: formularz niczego nie zapisuje ani nie wysyła sam, tylko przygotowuje e-mail
  const form = $("formularz");
  if (form) {
    const wart = (id) => $(id).value.trim();
    const temat = () => form.querySelector("[name=temat]:checked");
    const status = (t) => { $("f-status").textContent = t; };
    const wyjazd = () => { $("f-wyjazd").hidden = temat().value !== "wyjazd"; };
    form.addEventListener("change", wyjazd);
    wyjazd();

    const list = () => {
      const w = temat().value === "wyjazd";
      const pola = [["Miejscowość", w && wart("f-miasto")], ["Liczba osób", w && wart("f-osoby")],
        ["Planowany termin", w && wart("f-termin")], ["Telefon", wart("f-tel")]];
      return {
        tytul: temat().nextElementSibling.textContent + ": zapytanie ze strony",
        tresc: ["Dzień dobry,", "", wart("f-tresc"), "",
          ...pola.filter((x) => x[1]).map(([n, v]) => `${n}: ${v}`), "", "Pozdrawiam,", wart("f-imie")]
          .join("\n").replace(/\n{3,}/g, "\n\n")
      };
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const l = list();
      location.href = `mailto:${MAIL}?subject=${encodeURIComponent(l.tytul)}&body=${encodeURIComponent(l.tresc.replace(/\n/g, "\r\n"))}`;
      status(`Wyślij wiadomość w swojej poczcie. Jeśli się nie otworzyła, skopiuj treść i wyślij ją na ${MAIL}.`);
    });
    $("f-kopiuj").addEventListener("click", async () => {
      if (!form.reportValidity()) return;
      try {
        await navigator.clipboard.writeText(list().tresc);
        status(`Skopiowano. Wklej treść do wiadomości na adres ${MAIL}.`);
      } catch {
        status("Przeglądarka nie pozwoliła skopiować treści. Zaznacz ją i skopiuj ręcznie.");
      }
    });
    $("mapa-pokaz").addEventListener("click", () => {
      const m = document.createElement("iframe");
      m.src = "https://www.google.com/maps?q=Przejazdowa+10,+42-280+Cz%C4%99stochowa&hl=pl&z=15&output=embed";
      m.title = "Mapa: ul. Przejazdowa 10, Częstochowa";
      $("mapa").replaceChildren(m);
    });
  }
}
