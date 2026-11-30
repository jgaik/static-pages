const grid = document.querySelector("#calendar-grid");
const slider = document.querySelector("#zoom-slider");
const controls = document.querySelector("#day-view-controls");
const hint = document.querySelector("#view-hint");
const status = document.querySelector("#calendar-status");
const yearLabel = document.querySelector("#calendar-year");
const previousButton = document.querySelector("#previous-day");
const nextButton = document.querySelector("#next-day");
const gridButton = document.querySelector("#show-grid");

let selectedDay = 1;
let touchStartX = null;
let suppressClickUntil = 0;
const currentYear = new Date().getFullYear();

yearLabel.textContent = currentYear;

function isDayOpen(day) {
  const today = new Date();
  return today.getMonth() === 11 && today.getDate() >= day;
}

function updateDayView() {
  const dayView = Number(slider.value) === 100;
  document.body.classList.toggle("day-view", dayView);
  controls.hidden = !dayView;
  hint.textContent = dayView
    ? `Day ${selectedDay} of 24`
    : "Pick a window to see its surprise.";

  for (const door of grid.children) {
    door.hidden = dayView && Number(door.dataset.day) !== selectedDay;
  }

  if (dayView) {
    grid.querySelector(`[data-day="${selectedDay}"]`)?.focus({ preventScroll: true });
  }
}

function setSelectedDay(day) {
  selectedDay = ((day - 1 + 24) % 24) + 1;
  updateDayView();
}

for (let day = 1; day <= 24; day += 1) {
  const opened = isDayOpen(day);
  const door = document.createElement("button");
  door.className = `door${opened ? "" : " is-locked"}`;
  door.type = "button";
  door.dataset.day = day;
  door.setAttribute("aria-label", opened
    ? `Day ${day}, open`
    : `Day ${day}, locked until December ${day}`);
  door.innerHTML = `
    <span class="day-number">${String(day).padStart(2, "0")}</span>
    <span class="day-label">${opened ? "Window open" : `Opens Dec ${day}`}</span>
  `;

  door.addEventListener("click", () => {
    if (Date.now() < suppressClickUntil) return;
    setSelectedDay(day);
    if (opened) {
      slider.value = "100";
      updateDayView();
      status.textContent = `Day ${day} is open.`;
    } else {
      status.textContent = `Day ${day} opens on December ${day}.`;
    }
  });

  door.addEventListener("pointerdown", (event) => {
    touchStartX = event.clientX;
  });

  door.addEventListener("pointerup", (event) => {
    if (!document.body.classList.contains("day-view") || touchStartX === null) {
      touchStartX = null;
      return;
    }
    const swipeDistance = event.clientX - touchStartX;
    if (Math.abs(swipeDistance) > 45) {
      suppressClickUntil = Date.now() + 500;
      setSelectedDay(selectedDay + (swipeDistance < 0 ? 1 : -1));
    }
    touchStartX = null;
  });

  grid.append(door);
}

slider.addEventListener("input", updateDayView);
previousButton.addEventListener("click", () => setSelectedDay(selectedDay - 1));
nextButton.addEventListener("click", () => setSelectedDay(selectedDay + 1));
gridButton.addEventListener("click", () => {
  slider.value = "0";
  updateDayView();
  grid.querySelector(`[data-day="${selectedDay}"]`)?.focus({ preventScroll: true });
});

document.addEventListener("keydown", (event) => {
  if (!document.body.classList.contains("day-view")) return;
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    setSelectedDay(selectedDay - 1);
  }
  if (event.key === "ArrowRight") {
    event.preventDefault();
    setSelectedDay(selectedDay + 1);
  }
  if (event.key === "Escape") {
    event.preventDefault();
    slider.value = "0";
    updateDayView();
  }
});

function updateGridColumns() {
  const maxColumns = window.innerWidth <= 500 ? 3 : window.innerWidth <= 760 ? 4 : 6;
  const zoom = Number(slider.value) / 100;
  const minColumns = Math.min(3, maxColumns);
  grid.style.setProperty("--columns", Math.round(maxColumns - (maxColumns - minColumns) * zoom));
}

slider.addEventListener("input", updateGridColumns);
window.addEventListener("resize", updateGridColumns);
updateGridColumns();
updateDayView();
