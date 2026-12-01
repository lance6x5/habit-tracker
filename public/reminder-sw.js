/*
 * Extra service-worker handlers, imported by the Workbox-generated sw.js.
 *
 * - periodicsync: when the browser grants Periodic Background Sync (installed
 *   Chromium PWAs only), read habits from IndexedDB and notify about daily /
 *   weekday habits whose reminder time has passed and that aren't done yet.
 *   The browser controls how often this runs; it is best effort, not a push.
 *   ("N times per week" habits are only reminded while the app is open.)
 * - notificationclick: focus or open the app.
 *
 * Keep DB_NAME / STORE in sync with src/lib/db.js. Dates are local calendar
 * days, exactly like src/lib/dates.js.
 */
/* eslint-env serviceworker */
(function () {
  var DB_NAME = 'habit-tracker';
  var STORE = 'habits';

  function pad(n) { return String(n).padStart(2, '0'); }
  function localToday(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function localTime(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function weekdayOf(iso) {
    var p = iso.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
  }

  function readHabits() {
    return new Promise(function (resolve) {
      var req = indexedDB.open(DB_NAME);
      req.onerror = function () { resolve([]); };
      req.onsuccess = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) { db.close(); return resolve([]); }
        var getAll = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
        getAll.onsuccess = function () { db.close(); resolve(getAll.result || []); };
        getAll.onerror = function () { db.close(); resolve([]); };
      };
    });
  }

  async function checkDue() {
    if (self.Notification && Notification.permission !== 'granted') return;
    var now = new Date();
    var date = localToday(now);
    var time = localTime(now);
    var habits = await readHabits();
    var due = habits.filter(function (h) {
      if (h.archived || !h.reminder || h.reminder > time || !h.schedule) return false;
      var target = h.kind === 'check' ? 1 : (h.target || 1);
      var entry = h.log && h.log[date];
      if (entry && entry.value >= target) return false;
      if (h.schedule.type === 'daily') return true;
      if (h.schedule.type === 'weekdays') return h.schedule.days.indexOf(weekdayOf(date)) !== -1;
      return false;
    });
    if (due.length === 0) return;
    var title = due.length === 1 ? 'Time for: ' + due[0].name : due.length + ' habits still to do today';
    var body = due.length === 1 ? 'One tap in Daystack to log it.' : due.slice(0, 3).map(function (h) { return h.name; }).join(', ');
    // Same tag as the in-app reminder, so repeats replace rather than stack.
    await self.registration.showNotification(title, { body: body, tag: 'daystack-reminder', icon: 'icon-192.png', badge: 'icon.svg' });
  }

  self.addEventListener('periodicsync', function (event) {
    if (event.tag === 'daystack-reminder-check') event.waitUntil(checkDue());
  });

  self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
        for (var i = 0; i < list.length; i++) {
          if ('focus' in list[i]) return list[i].focus();
        }
        return self.clients.openWindow(self.registration.scope);
      })
    );
  });
})();
