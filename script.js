const STORAGE_KEY = "screenTimeManagerData";

function loadAppData() {
  try {
    const savedData = localStorage.getItem(STORAGE_KEY);
    return savedData ? JSON.parse(savedData) : {};
  } catch (error) {
    return {};
  }
}

function saveAppData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    return false;
  }
}

const appData = loadAppData();
const darkModeToggle = document.getElementById("dark-mode-toggle");
const themeStatus = document.getElementById("theme-status");

function applyDarkMode(enabled) {
  document.body.classList.toggle("dark-mode", enabled);
  darkModeToggle.checked = enabled;
}

applyDarkMode(appData.darkMode === true);

darkModeToggle.addEventListener("change", () => {
  const previousSetting = appData.darkMode === true;
  appData.darkMode = darkModeToggle.checked;
  applyDarkMode(appData.darkMode);

  if (!saveAppData(appData)) {
    appData.darkMode = previousSetting;
    applyDarkMode(previousSetting);
    themeStatus.textContent = "Could not save your theme setting on this device.";
    return;
  }

  themeStatus.textContent = "";
});

if (!appData.appIcons || typeof appData.appIcons !== "object") {
  appData.appIcons = {};
}
const legacyRestrictedApps = Array.isArray(appData.restrictedApps)
  ? appData.restrictedApps
  : [];

if (!Array.isArray(appData.apps)) {
  appData.apps = [...legacyRestrictedApps];
} else {
  legacyRestrictedApps.forEach((appName) => {
    if (!appData.apps.some((savedName) => savedName.toLowerCase() === appName.toLowerCase())) {
      appData.apps.push(appName);
    }
  });
}

if (!Array.isArray(appData.appLimits)) {
  appData.appLimits = [];
  if (Number.isInteger(appData.dailyLimitMinutes) && appData.dailyLimitMinutes > 0) {
    legacyRestrictedApps.forEach((appName) => {
      appData.appLimits.push({
        appName,
        dailyMinutes: appData.dailyLimitMinutes,
      });
    });
  }
}

const trackerPage = document.getElementById("tracker-page");
const effectsPage = document.getElementById("effects-page");

function showCurrentPage() {
  const showingEffects = window.location.hash === "#screen-time-effects";
  trackerPage.hidden = showingEffects;
  effectsPage.hidden = !showingEffects;
}

window.addEventListener("hashchange", showCurrentPage);
showCurrentPage();

const startButton = document.getElementById("start-tracking");
const trackingStatus = document.getElementById("tracking-status");
const resetTrackingButton = document.getElementById("reset-tracking");
const resetAllDataButton = document.getElementById("reset-all-data");
const resetStatus = document.getElementById("reset-status");

let trackingStart = appData.trackingStart || null;
let timerId = null;

function formatElapsed(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function showTrackingTime() {
  if (!trackingStart) {
    return;
  }

  trackingStatus.textContent =
    `Tracking started: ${formatElapsed(Date.now() - trackingStart)}`;
}

function startTracking() {
  if (trackingStart) {
    return;
  }

  trackingStart = Date.now();
  appData.trackingStart = trackingStart;
  saveAppData(appData);
  showTrackingTime();
  timerId = setInterval(showTrackingTime, 1000);
  startButton.disabled = true;
  startButton.textContent = "Tracking started";
}

startButton.addEventListener("click", startTracking);

if (trackingStart) {
  showTrackingTime();
  timerId = setInterval(showTrackingTime, 1000);
  startButton.disabled = true;
  startButton.textContent = "Tracking started";
}

resetTrackingButton.addEventListener("click", () => {
  if (!window.confirm("Reset the tracking timer? Your apps, goals, rewards, and settings will stay saved.")) {
    return;
  }

  const previousTrackingStart = appData.trackingStart;
  delete appData.trackingStart;
  if (!saveAppData(appData)) {
    appData.trackingStart = previousTrackingStart;
    resetStatus.textContent = "Could not reset tracking. Your saved data is unchanged.";
    return;
  }

  trackingStart = null;
  clearInterval(timerId);
  timerId = null;
  trackingStatus.textContent = "Tracking has been reset.";
  startButton.disabled = false;
  startButton.textContent = "Start tracking";
  resetStatus.textContent = "Tracking reset. Your other saved data is unchanged.";
});

resetAllDataButton.addEventListener("click", () => {
  if (!window.confirm("Delete all saved data, including your apps, icons, goals, limits, rewards, and dark mode setting? This cannot be undone.")) {
    return;
  }

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    resetStatus.textContent = "Could not delete saved data from this device.";
    return;
  }

  window.location.reload();
});

const appNameInput = document.getElementById("app-name");
const appIconInput = document.getElementById("app-icon");
const addAppButton = document.getElementById("add-app");
const appStatus = document.getElementById("app-status");
const appList = document.getElementById("app-list");
const limitAppSelect = document.getElementById("limit-app");
const limitAppIcon = document.getElementById("limit-app-icon");
const dailyLimitInput = document.getElementById("daily-limit");
const setLimitButton = document.getElementById("set-limit");
const limitStatus = document.getElementById("limit-status");
const appLimitList = document.getElementById("app-limit-list");
const countdownDisplays = new Map();
let countdownIntervalId = null;

function refreshAppSelect(select) {
  const selectedApp = select.value;
  select.replaceChildren();

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = appData.apps.length ? "Choose an app" : "Add an app first";
  select.appendChild(placeholder);

  appData.apps.forEach((appName) => {
    const option = document.createElement("option");
    option.value = appName;
    option.textContent = appName;
    select.appendChild(option);
  });

  if (appData.apps.includes(selectedApp)) {
    select.value = selectedApp;
  }

  const preview = select === limitAppSelect
    ? limitAppIcon
    : document.getElementById("goal-app-icon");
  previewAppIcon(select, preview);
}

function previewAppIcon(select, image) {
  const icon = appData.appIcons[select.value];
  image.hidden = !icon;
  if (icon) {
    image.src = icon;
  } else {
    image.removeAttribute("src");
  }
}

function showApps() {
  appList.replaceChildren();

  appData.apps.forEach((appName) => {
    const listItem = document.createElement("li");
    const icon = appData.appIcons[appName];
    if (icon) {
      const image = document.createElement("img");
      image.className = "app-icon";
      image.src = icon;
      image.alt = "";
      image.setAttribute("aria-hidden", "true");
      listItem.appendChild(image);
    }

    const name = document.createElement("span");
    name.textContent = appName;
    listItem.appendChild(name);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-app";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", `Delete ${appName}`);
    deleteButton.addEventListener("click", () => deleteApp(appName));
    listItem.appendChild(deleteButton);

    appList.appendChild(listItem);
  });

  refreshAppSelect(limitAppSelect);
  refreshAppSelect(document.getElementById("goal-app"));
}

function deleteApp(appName) {
  const deletingSelectedLimit = limitAppSelect.value === appName;
  const previousApps = appData.apps;
  const previousAppIcons = appData.appIcons;
  const previousAppLimits = appData.appLimits;
  const previousRestrictedApps = appData.restrictedApps;
  const previousGoals = appData.goals;

  appData.apps = appData.apps.filter((savedName) => savedName !== appName);
  delete appData.appIcons[appName];
  appData.appLimits = appData.appLimits.filter((limit) => limit.appName !== appName);
  if (Array.isArray(appData.restrictedApps)) {
    appData.restrictedApps = appData.restrictedApps.filter((savedName) => savedName !== appName);
  }
  if (Array.isArray(appData.goals)) {
    appData.goals = appData.goals.filter((goal) => goal.appName !== appName);
  }

  if (!saveAppData(appData)) {
    appData.apps = previousApps;
    appData.appIcons = previousAppIcons;
    appData.appLimits = previousAppLimits;
    appData.restrictedApps = previousRestrictedApps;
    appData.goals = previousGoals;
    appStatus.textContent = "Could not delete the app from this device. Try again.";
    return;
  }

  appStatus.textContent = `${appName} and its saved goals and limits were deleted.`;
  showApps();
  showSavedLimits();
  showGoals();
  if (deletingSelectedLimit) {
    dailyLimitInput.value = "";
    limitStatus.textContent = "";
  }
}

function saveNewApp(appName, iconData) {
  appData.apps.push(appName);
  if (iconData) {
    appData.appIcons[appName] = iconData;
  }

  if (!saveAppData(appData)) {
    appData.apps.pop();
    delete appData.appIcons[appName];
    appStatus.textContent = "Could not save this app on the device. Try a smaller icon image.";
    return;
  }

  appNameInput.value = "";
  appIconInput.value = "";
  appStatus.textContent = `${appName} added.`;
  showApps();
}

addAppButton.addEventListener("click", () => {
  const appName = appNameInput.value.trim();

  if (!appName) {
    appStatus.textContent = "Enter an app name.";
    return;
  }

  if (appData.apps.some((savedName) => savedName.toLowerCase() === appName.toLowerCase())) {
    appStatus.textContent = "That app is already in your list.";
    return;
  }

  const iconFile = appIconInput.files[0];
  if (!iconFile) {
    saveNewApp(appName);
    return;
  }

  const supportedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
  if (!supportedTypes.includes(iconFile.type)) {
    appStatus.textContent = "Choose a PNG, JPEG, WebP, or GIF image.";
    return;
  }

  if (iconFile.size > 500000) {
    appStatus.textContent = "Choose an icon image smaller than 500 KB.";
    return;
  }

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    if (typeof reader.result !== "string") {
      appStatus.textContent = "Could not read that icon image.";
      return;
    }
    saveNewApp(appName, reader.result);
  });
  reader.addEventListener("error", () => {
    appStatus.textContent = "Could not read that icon image.";
  });
  reader.readAsDataURL(iconFile);
});

limitAppSelect.addEventListener("change", () => previewAppIcon(limitAppSelect, limitAppIcon));

function showSavedLimits() {
  appLimitList.replaceChildren();
  countdownDisplays.clear();

  appData.appLimits.forEach((appLimit) => {
    const listItem = document.createElement("li");
    listItem.className = "app-limit-item";

    const description = document.createElement("span");
    description.textContent =
      `${appLimit.appName}: ${appLimit.dailyMinutes} minutes per day`;
    listItem.appendChild(description);

    const countdown = document.createElement("span");
    countdown.className = "app-countdown";
    countdown.setAttribute("role", "timer");
    countdownDisplays.set(appLimit.appName, countdown);
    listItem.appendChild(countdown);

    const startButton = document.createElement("button");
    startButton.type = "button";
    startButton.className = "countdown-button";
    startButton.textContent =
      appLimit.countdownEndsAt > Date.now() ? "Restart countdown" : "Start countdown";
    startButton.addEventListener("click", () => startAppCountdown(appLimit));
    listItem.appendChild(startButton);

    appLimitList.appendChild(listItem);
  });

  updateCountdowns();
  keepCountdownsUpdated();
}

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateCountdowns() {
  appData.appLimits.forEach((appLimit) => {
    const countdown = countdownDisplays.get(appLimit.appName);
    if (!countdown) {
      return;
    }

    const remaining = appLimit.countdownEndsAt
      ? appLimit.countdownEndsAt - Date.now()
      : 0;
    if (remaining > 0) {
      countdown.textContent = `Time left: ${formatCountdown(remaining)}`;
    } else if (appLimit.countdownEndsAt) {
      countdown.textContent = "Time's up";
    } else {
      countdown.textContent = "Countdown not started";
    }
  });
}

function keepCountdownsUpdated() {
  const hasActiveCountdown = appData.appLimits.some(
    (appLimit) => appLimit.countdownEndsAt > Date.now(),
  );

  if (hasActiveCountdown && countdownIntervalId === null) {
    countdownIntervalId = setInterval(() => {
      updateCountdowns();
      keepCountdownsUpdated();
    }, 1000);
  } else if (!hasActiveCountdown && countdownIntervalId !== null) {
    clearInterval(countdownIntervalId);
    countdownIntervalId = null;
  }
}

function startAppCountdown(appLimit) {
  const previousEndTime = appLimit.countdownEndsAt;
  appLimit.countdownEndsAt = Date.now() + appLimit.dailyMinutes * 60 * 1000;

  if (!saveAppData(appData)) {
    if (previousEndTime === undefined) {
      delete appLimit.countdownEndsAt;
    } else {
      appLimit.countdownEndsAt = previousEndTime;
    }
    limitStatus.textContent = "Could not save this countdown on your device.";
    return;
  }

  limitStatus.textContent = `${appLimit.appName}'s countdown started.`;
  showSavedLimits();
}

limitAppSelect.addEventListener("change", () => {
  const savedLimit = appData.appLimits.find(
    (appLimit) => appLimit.appName === limitAppSelect.value,
  );
  dailyLimitInput.value = savedLimit ? savedLimit.dailyMinutes : "";
});

setLimitButton.addEventListener("click", () => {
  const dailyLimit = Number(dailyLimitInput.value);
  const appName = limitAppSelect.value;

  if (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 1440) {
    limitStatus.textContent = "Enter a limit from 1 to 1440 minutes.";
    return;
  }

  if (!appName) {
    limitStatus.textContent = "Choose an app from your list first.";
    return;
  }

  const existingLimit = appData.appLimits.find(
    (appLimit) => appLimit.appName === appName,
  );
  if (existingLimit) {
    if (existingLimit.dailyMinutes !== dailyLimit) {
      delete existingLimit.countdownEndsAt;
    }
    existingLimit.dailyMinutes = dailyLimit;
  } else {
    appData.appLimits.push({ appName, dailyMinutes: dailyLimit });
  }

  const restrictedApps = Array.isArray(appData.restrictedApps)
    ? appData.restrictedApps
    : [];
  if (!restrictedApps.includes(appName)) {
    restrictedApps.push(appName);
  }

  appData.dailyLimitMinutes = dailyLimit;
  appData.restrictedApps = restrictedApps;
  saveAppData(appData);
  limitStatus.textContent = `${appName}'s daily limit is set to ${dailyLimit} minutes.`;
  showSavedLimits();
});

showApps();
showSavedLimits();

const goalScreenTimeInput = document.getElementById("goal-screen-time");
const goalDurationInput = document.getElementById("goal-duration");
const goalAppSelect = document.getElementById("goal-app");
const goalAppIcon = document.getElementById("goal-app-icon");
const addGoalButton = document.getElementById("add-goal");
const goalStatus = document.getElementById("goal-status");
const goalList = document.getElementById("goal-list");
const rewardsStatus = document.getElementById("rewards-status");

goalAppSelect.addEventListener("change", () => previewAppIcon(goalAppSelect, goalAppIcon));

if (!Array.isArray(appData.goals)) {
  appData.goals = [];
}

if (!Number.isInteger(appData.rewardPoints) || appData.rewardPoints < 0) {
  appData.rewardPoints = 0;
}

function showGoals() {
  goalList.replaceChildren();

  appData.goals.forEach((goal) => {
    const listItem = document.createElement("li");
    const description = document.createElement("span");
    description.textContent =
      `${goal.appName || "All apps"}: stay under ${goal.dailyMinutes} minutes a day for ${goal.durationDays} days`;
    listItem.appendChild(description);

    if (goal.completed) {
      const completedLabel = document.createElement("span");
      completedLabel.className = "goal-completed";
      completedLabel.textContent = "Completed";
      listItem.appendChild(completedLabel);
    } else {
      const completeButton = document.createElement("button");
      completeButton.type = "button";
      completeButton.textContent = "Mark complete";
      completeButton.addEventListener("click", () => {
        if (goal.completed) {
          return;
        }

        goal.completed = true;
        appData.rewardPoints += 1;
        saveAppData(appData);
        showGoals();
      });
      listItem.appendChild(completeButton);
    }

    goalList.appendChild(listItem);
  });

  const bonusHours = Math.floor(appData.rewardPoints / 10);
  const bonusMinutes = bonusHours * 60;
  const hourLabel = bonusHours === 1 ? "hour" : "hours";
  rewardsStatus.textContent =
    `${appData.rewardPoints} points · ${bonusMinutes} minutes (${bonusHours} ${hourLabel}) of bonus screen time`;
}

addGoalButton.addEventListener("click", () => {
  const appName = goalAppSelect.value;
  const dailyMinutes = Number(goalScreenTimeInput.value);
  const durationDays = Number(goalDurationInput.value);

  if (!appName) {
    goalStatus.textContent = "Choose an app from your list first.";
    return;
  }

  if (!Number.isInteger(dailyMinutes) || dailyMinutes < 1 || dailyMinutes > 1440) {
    goalStatus.textContent = "Enter a daily screen time from 1 to 1440 minutes.";
    return;
  }

  if (!Number.isInteger(durationDays) || durationDays < 1) {
    goalStatus.textContent = "Enter a duration of at least 1 day.";
    return;
  }

  appData.goals.push({ appName, dailyMinutes, durationDays, completed: false });
  saveAppData(appData);
  goalScreenTimeInput.value = "";
  goalDurationInput.value = "";
  goalStatus.textContent = "Goal added.";
  showGoals();
});

showGoals();
