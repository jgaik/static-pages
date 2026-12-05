const grid = document.querySelector("#calendar-grid");
const status = document.querySelector("#calendar-status");
const yearLabel = document.querySelector("#calendar-year");
const modal = document.querySelector("#window-modal");
const modalKicker = document.querySelector("#modal-kicker");
const modalTitle = document.querySelector("#modal-title");
const modalMessage = document.querySelector("#modal-message");
const modalClose = modal.querySelector(".modal-close");
const bookoffMap = modal.querySelector(".bookoff-map");

const modalLink = document.createElement("a");
modalLink.className = "modal-link";
modalLink.target = "_blank";
modalLink.rel = "noopener noreferrer";
modalLink.hidden = true;
modalLink.style.cssText = "display:inline-block;margin-top:14px;padding:10px 18px;border:1px solid #f5d58f;border-radius:999px;background:#183d32;color:#fffaf0;font:700 0.88rem Arial,sans-serif;letter-spacing:.04em;text-decoration:none";
modalMessage.insertAdjacentElement("afterend", modalLink);

const today = new Date();
const currentYear = today.getFullYear();
const storageKey = `christmas-calendar-opened-${currentYear}`;
const layoutKey = `christmas-calendar-layout-${currentYear}`;
const locationKey = `christmas-calendar-locations-${currentYear}`;
const decemberSixMapsUrl = "https://www.google.com/maps?q=%E7%94%B0%E5%A5%88%E7%94%BA%2C+%E9%9D%92%E8%91%89%E5%8C%BA%2C+%E6%A8%AA%E6%B5%9C%E5%B8%82%2C+%E7%A5%9E%E5%A5%88%E5%B7%9D%E7%9C%8C%2C+Japan&z=17&output=embed";
let openedWindows = new Set();
let lastFocusedDoor = null;

try {
  const savedWindows = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(savedWindows)) {
    openedWindows = new Set(
      savedWindows.map(Number).filter((day) => day >= 1 && day <= 24),
    );
  }
} catch {
  openedWindows = new Set();
}

function saveOpenedWindows() {
  localStorage.setItem(
    storageKey,
    JSON.stringify([...openedWindows].sort((a, b) => a - b)),
  );
}

yearLabel.textContent = currentYear;

function isDayOpen(day) {
  if (today.getMonth() !== 11) return false;
  return today.getDate() >= day;
}

const officialApiBase = "https://as.blue.asp.appirits.com/bookoff2/search.json";

async function loadOfficialLocations(prefecture, callbackName) {
  const params = new URLSearchParams({
    limit: "100",
    facet: "false",
    sort: "store_kana asc",
    hl: "false",
    opt_prefecture: prefecture,
    opt_and_or: "and",
    callback: callbackName,
  });

  return new Promise((resolve, reject) => {
    window[callbackName] = (data) => {
      delete window[callbackName];
      script.remove();
      resolve(data.result?.items || []);
    };

    const script = document.createElement("script");
    script.src = `${officialApiBase}?${params}`;
    script.onerror = () => {
      delete window[callbackName];
      script.remove();
      reject(new Error("Could not load official BookOff locations."));
    };
    document.head.append(script);
  });
}

async function getOfficialLocations() {
  try {
    const saved = JSON.parse(localStorage.getItem(locationKey) || "null");
    if (
      Array.isArray(saved) &&
      saved.length === 24 &&
      new Set(saved.map((item) => item.id)).size === 24
    ) {
      return saved;
    }
  } catch {}

  const [tokyoItems, kanagawaItems] = await Promise.all([
    loadOfficialLocations("13_東京都", "bookoffTokyoCallback"),
    loadOfficialLocations("14_神奈川県", "bookoffKanagawaCallback"),
  ]);

  const locations = [...tokyoItems, ...kanagawaItems]
    .filter((item) => item.title && item.text)
    .map((item) => ({
      id: item.id,
      name: item.title,
      area: item.text.trim(),
      lat: item.lat,
      lng: item.lon,
      officialUrl: `https://www.bookoff.co.jp/shop/${item.url}`,
    }))
    .filter(
      (location, index, all) =>
        all.findIndex((item) => item.id === location.id) === index,
    );

  let seed = currentYear * 31337 + 24;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let index = locations.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [locations[index], locations[swapIndex]] = [
      locations[swapIndex],
      locations[index],
    ];
  }

  const assignments = locations.slice(0, 24);
  localStorage.setItem(locationKey, JSON.stringify(assignments));
  return assignments;
}

const locationAssignmentsPromise = getOfficialLocations();

async function openModal(day) {
  lastFocusedDoor = grid.querySelector(`[data-day="${day}"]`);
  modalKicker.textContent = `December ${day} · ${currentYear}`;
  modalTitle.textContent = String(day).padStart(2, "0");

  if (day === 6) {
    modalMessage.textContent =
      "Make room for yourself this December. Your curiosity and wellbeing matter, too.";
    modalLink.href = "https://omgyes.com/";
    modalLink.textContent = "Explore OMGYES";
    modalLink.hidden = false;
    modalLink.style.display = "inline-block";
    bookoffMap.title = "Google Maps location: Tanacho, Aoba Ward, Yokohama";
    bookoffMap.src = decemberSixMapsUrl;
    status.textContent = "Day 6: a moment for yourself, with a Google Maps location.";
  } else {
    const locationAssignments = await locationAssignmentsPromise;
    const location = locationAssignments[(day - 1) % locationAssignments.length];
    if (!location) return;

    modalMessage.textContent = `${location.name} — ${location.area}`;
    modalLink.hidden = true;
    modalLink.style.display = "none";
    bookoffMap.title = "BookOff locations in Tokyo and Kanagawa";
    bookoffMap.src = `https://www.google.com/maps?q=${location.lat},${location.lng}&z=17&output=embed`;
    status.textContent = `Day ${day}: ${location.name}.`;
  }

  modal.hidden = false;
  document.body.classList.add("modal-open");
  modalClose.focus();
}

function closeModal() {
  modal.hidden = true;
  document.body.classList.remove("modal-open");
  lastFocusedDoor?.focus({ preventScroll: true });
}

function getShuffledDays() {
  try {
    const savedLayout = JSON.parse(localStorage.getItem(layoutKey) || "null");
    if (
      Array.isArray(savedLayout) &&
      savedLayout.length === 24 &&
      new Set(savedLayout).size === 24 &&
      savedLayout.every((day) => Number.isInteger(day) && day >= 1 && day <= 24)
    ) {
      return savedLayout;
    }
  } catch {}

  const shuffled = Array.from({ length: 24 }, (_, index) => index + 1);
  let seed = currentYear * 1009 + 2026;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ];
  }

  localStorage.setItem(layoutKey, JSON.stringify(shuffled));
  return shuffled;
}

for (const day of getShuffledDays()) {
  const opened = isDayOpen(day) || openedWindows.has(day);
  const windowOpened = openedWindows.has(day);
  const palette = ["is-red", "is-green", "is-gold", "is-blue"];
  const paletteClass =
    day === 6 || day === 24 ? "" : palette[(day - 1) % palette.length];
  const door = document.createElement("button");
  door.className = `door ${paletteClass}${opened ? "" : " is-locked"}${windowOpened ? " is-opened" : ""}${day === 6 || day === 24 ? " is-golden" : ""}`;
  door.type = "button";
  door.dataset.day = day;
  door.setAttribute(
    "aria-label",
    windowOpened
      ? `Day ${day}, opened; open surprise`
      : opened
        ? `Day ${day}, open window`
        : `Day ${day}, locked until December ${day}`,
  );

  door.innerHTML = `
    <span class="door-content">
      <span class="day-number">${String(day).padStart(2, "0")}</span>
      ${windowOpened ? `<span class="door-map-preview" aria-hidden="true"><span class="map-pin"><span>${String(day).padStart(2, "0")}</span></span></span>` : ""}
    </span>
  `;

  door.addEventListener("click", () => {
    if (opened) {
      if (!openedWindows.has(day)) {
        openedWindows.add(day);
        saveOpenedWindows();
        door.classList.add("is-opened");
        door
          .querySelector(".door-content")
          ?.insertAdjacentHTML(
            "beforeend",
            `<span class="door-map-preview" aria-hidden="true"><span class="map-pin"><span>${String(day).padStart(2, "0")}</span></span></span>`,
          );
        door.setAttribute("aria-label", `Day ${day}, opened; open surprise`);
        status.textContent = `Day ${day} window opened. Click again to see the surprise.`;
      } else {
        openModal(day);
      }
    } else {
      status.textContent = `Day ${day} opens on December ${day}.`;
      door.classList.remove("is-shaking");
      void door.offsetWidth;
      door.classList.add("is-shaking");
    }
  });

  grid.append(door);
}

modal.addEventListener("click", (event) => {
  if (event.target.closest("[data-close-modal]")) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeModal();
});

window.addEventListener("beforeunload", () => {
  saveOpenedWindows();
});
