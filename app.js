/* ============================================================
   Caregiver Handoff — application logic
   Plain script, no dependencies, no network calls.
   All data lives in localStorage on this device only.
   Sharing is the printed / PDF sheet only, previewed first.
   ============================================================ */
(function () {
  'use strict';

  var STORAGE_KEY = 'caregiver-handoff-v1';
  var PRINT_OPTS_KEY = 'caregiver-handoff-printopts';

  /* Backup files carry this product id and a format version, so a
     restore can be validated as really belonging to THIS app before
     it is allowed to replace anything. */
  var PRODUCT_ID = 'caregiver-handoff';
  var BACKUP_VERSION = 1;
  var SUPPORTED_BACKUP_VERSIONS = [1];

  var LIST_DEFS = {
    medications: {
      container: 'list-medications',
      emptyText: 'No medications added yet. Tap the button below to add the first one.',
      fields: [
        { key: 'name', label: 'Medication name', type: 'text', placeholder: 'e.g. Metformin', full: false },
        { key: 'dose', label: 'Dose', type: 'text', placeholder: 'e.g. 500 mg, one tablet', full: false },
        { key: 'time', label: 'Time given', type: 'text', placeholder: 'e.g. 8:00 a.m. and 8:00 p.m.', full: false },
        { key: 'notes', label: 'Notes', type: 'textarea', placeholder: 'e.g. With food. In the blue pill box.', full: true }
      ]
    },
    routine: {
      container: 'list-routine',
      emptyText: 'No routine steps yet. Add the day in order, starting with waking up.',
      fields: [
        { key: 'time', label: 'Time', type: 'text', placeholder: 'e.g. 7:00 a.m.', full: false },
        { key: 'activity', label: 'Activity', type: 'text', placeholder: 'e.g. Wake up, bathroom, wash up', full: false },
        { key: 'notes', label: 'Notes', type: 'textarea', placeholder: 'e.g. She likes tea first thing.', full: true }
      ]
    },
    contacts: {
      container: 'list-contacts',
      emptyText: 'No emergency contacts yet. Add family, neighbors, or friends who can help fast.',
      fields: [
        { key: 'name', label: 'Name', type: 'text', placeholder: 'e.g. Daniel Ellis', full: false },
        { key: 'relation', label: 'Relation', type: 'text', placeholder: 'e.g. Son', full: false },
        { key: 'phone', label: 'Phone', type: 'tel', placeholder: 'e.g. 555-014-3300', full: false, callLink: true },
        { key: 'notes', label: 'Notes', type: 'textarea', placeholder: 'e.g. Has a house key. Lives ten minutes away.', full: true }
      ]
    },
    appointments: {
      container: 'list-appointments',
      emptyText: 'No appointments yet. Add the next visits so nothing is missed.',
      fields: [
        { key: 'when', label: 'Date and time', type: 'text', placeholder: 'e.g. Tuesday, Dec 16 at 10:30 a.m.', full: false },
        { key: 'what', label: 'Appointment', type: 'text', placeholder: 'e.g. Dr. Patel, six-month checkup', full: false },
        { key: 'where', label: 'Where', type: 'text', placeholder: 'e.g. Valley Clinic, Suite 204', full: false },
        { key: 'transport', label: 'Who is taking them', type: 'text', placeholder: 'e.g. Daniel is driving', full: false }
      ]
    }
  };

  function emptyData() {
    return {
      recipient: { name: '', preferredName: '', dob: '', conditions: '', allergies: '', precautions: '', mobility: '', communication: '' },
      medical: { primaryDoctor: '', primaryDoctorPhone: '', specialists: '', pharmacy: '', pharmacyPhone: '', hospital: '', insurance: '' },
      notes: { important: '' },
      house: { wifiNetwork: '', pets: '', meals: '', other: '' },
      /* Private access details: stored on device, shown in the app,
         and deliberately NEVER included in the printed sheet. */
      access: { wifiPassword: '', alarmCode: '', locks: '' },
      medications: [], routine: [], contacts: [], appointments: []
    };
  }

  var SAMPLE = {
    recipient: {
      name: 'Margaret Ellis (sample)',
      preferredName: 'Peg',
      dob: 'March 4, 1948',
      conditions: 'Type 2 diabetes, mild dementia, arthritis in both knees.',
      allergies: 'Penicillin causes a rash. No peanuts.',
      precautions: 'High fall risk — use the gait belt for every transfer and never leave her standing alone. Swallowing: thin liquids only, and she must sit fully upright during meals.',
      mobility: 'Uses a walker inside the house. Needs a steady arm on stairs. Please do not let her drive.',
      communication: 'Hard of hearing in the left ear. Speak slowly, face her, and keep sentences short. Reading glasses are on the nightstand.'
    },
    medical: {
      primaryDoctor: 'Dr. Patel, Valley Family Clinic',
      primaryDoctorPhone: '555-014-2200',
      specialists: 'Dr. Rao, cardiology, 555-014-7788. Sees her every six months.',
      pharmacy: 'Main Street Pharmacy, corner of Main and 4th',
      pharmacyPhone: '555-014-9010',
      hospital: 'Valley General Hospital, 1200 Hospital Drive',
      insurance: 'Medicare card is in the top drawer of the dresser. A copy of the card is in the blue folder by the phone.'
    },
    notes: {
      important: 'She gets anxious after dark. A cup of tea and the radio on low help her settle. She loves the photo albums in the living room bookcase. Please lock the front door at night and leave the hallway light on.'
    },
    house: {
      wifiNetwork: 'EllisHome',
      pets: 'Biscuit, a small friendly dog. Feed him at 7 a.m. and 5 p.m., one scoop each time. Do not let him out the front door.',
      meals: 'Light breakfast, main meal at noon, light supper. Low-salt meals, please. Prepared food is labeled in the fridge.',
      other: 'Thermostat stays at 72. Laundry instructions are taped above the washer.'
    },
    access: {
      wifiPassword: 'SunnyDay-1948 (fictional sample)',
      alarmCode: '2468 (fictional sample)',
      locks: 'Spare key is under the blue flower pot by the back door. Garage code 7734 (fictional sample).'
    },
    medications: [
      { name: 'Metformin', dose: '500 mg, one tablet', time: '8:00 a.m. and 8:00 p.m.', notes: 'Always with food. Morning and evening slots of the blue pill box.', givenLog: {} },
      { name: 'Lisinopril', dose: '10 mg, one tablet', time: '8:00 a.m.', notes: 'For blood pressure. Morning slot of the blue pill box.', givenLog: {} },
      { name: 'Vitamin D3', dose: '1000 IU, one softgel', time: '8:00 a.m.', notes: 'With breakfast.', givenLog: {} }
    ],
    routine: [
      { time: '7:00 a.m.', activity: 'Wake up, bathroom, wash and dress', notes: 'She likes tea before breakfast.' },
      { time: '8:00 a.m.', activity: 'Breakfast and morning medications', notes: 'Oatmeal or eggs. No grapefruit.' },
      { time: '10:00 a.m.', activity: 'Short walk or time on the porch', notes: 'Walker, and stay on flat ground.' },
      { time: '12:00 p.m.', activity: 'Main meal', notes: 'Largest meal of the day.' },
      { time: '1:00 p.m.', activity: 'Rest and a nap', notes: 'Usually about an hour. Hallway light stays on.' },
      { time: '3:00 p.m.', activity: 'Snack, puzzles, or photo albums', notes: 'Favorite time of day. Visitors welcome.' },
      { time: '5:30 p.m.', activity: 'Light supper', notes: 'Then the evening news.' },
      { time: '8:00 p.m.', activity: 'Evening medication', notes: 'Metformin with a small snack.' },
      { time: '9:30 p.m.', activity: 'Ready for bed', notes: 'Lock the front door. Nightstand water glass filled.' }
    ],
    contacts: [
      { name: 'Daniel Ellis', relation: 'Son', phone: '555-014-3300', notes: 'Has a house key. Lives ten minutes away. Call him first.' },
      { name: 'Sarah Ellis', relation: 'Daughter', phone: '555-014-4411', notes: 'Call if Daniel does not answer. Handles medical questions.' },
      { name: 'Rosa Alvarez', relation: 'Neighbor, number 12', phone: '555-014-5522', notes: 'Has a spare key. Happy to sit with Peg any time.' }
    ],
    appointments: [
      { when: 'Tuesday, Dec 16 at 10:30 a.m.', what: 'Dr. Patel, six-month checkup', where: 'Valley Family Clinic, Suite 204', transport: 'Daniel is driving' },
      { when: 'Friday, Dec 19 at 2:00 p.m.', what: 'Blood draw, no fasting needed', where: 'Valley General lab, first floor', transport: 'Sarah is driving' }
    ]
  };

  /* ---------- data hygiene ----------
     normalize() rebuilds any parsed object (from localStorage, a
     backup file) into the exact known shape:
     unknown fields are dropped, missing fields default to ''. */
  function sanitizeGivenLog(log) {
    var clean = {};
    if (!log || typeof log !== 'object') return clean;
    Object.keys(log).forEach(function (day) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
      if (!Array.isArray(log[day])) return;
      var stamps = log[day].filter(function (t) {
        return typeof t === 'string' && /^\d{1,2}:\d{2}$/.test(t);
      });
      if (stamps.length) clean[day] = stamps;
    });
    return clean;
  }

  function normalize(parsed) {
    var base = emptyData();
    if (!parsed || typeof parsed !== 'object') return base;
    ['recipient', 'medical', 'notes', 'house', 'access'].forEach(function (g) {
      if (parsed[g] && typeof parsed[g] === 'object') {
        Object.keys(base[g]).forEach(function (k) {
          if (typeof parsed[g][k] === 'string') base[g][k] = parsed[g][k];
        });
      }
    });
    ['medications', 'routine', 'contacts', 'appointments'].forEach(function (g) {
      if (Array.isArray(parsed[g])) {
        base[g] = parsed[g].map(function (row) {
          var clean = {};
          LIST_DEFS[g].fields.forEach(function (f) {
            clean[f.key] = row && typeof row[f.key] === 'string' ? row[f.key] : '';
          });
          if (g === 'medications') clean.givenLog = sanitizeGivenLog(row && row.givenLog);
          return clean;
        });
      }
    });
    return base;
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyData();
      return normalize(JSON.parse(raw));
    } catch (e) {
      return emptyData();
    }
  }

  var data = load();
  var savedTimer = null;

  function save() {
    var warn = document.getElementById('save-warning');
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      if (warn) warn.hidden = true;
      var note = document.getElementById('saved-note');
      note.classList.add('show');
      clearTimeout(savedTimer);
      savedTimer = setTimeout(function () { note.classList.remove('show'); }, 1800);
    } catch (e) {
      /* Storage full or unavailable: the change lives only in memory
         for now. Warn visibly so the user can back up before losing it. */
      if (warn) warn.hidden = false;
    }
  }

  function getPath(path) {
    var parts = path.split('.');
    return data[parts[0]][parts[1]];
  }
  function setPath(path, value) {
    var parts = path.split('.');
    data[parts[0]][parts[1]] = value;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- scalar fields ---------- */
  function bindScalars() {
    var inputs = document.querySelectorAll('[data-bind]');
    inputs.forEach(function (input) {
      input.value = getPath(input.getAttribute('data-bind')) || '';
      if (input.dataset.bound) return; // refresh values only; never stack listeners
      input.dataset.bound = '1';
      input.addEventListener('input', function () {
        setPath(input.getAttribute('data-bind'), input.value);
        save();
      });
    });
  }

  /* Notes fields grow with their content so long notes never clip. */
  function autoGrow(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight + 4, 320) + 'px';
  }

  /* ---------- medication given log ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function nowTime() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtStamp(t) {
    var p = String(t).split(':');
    var h = parseInt(p[0], 10);
    var ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + p[1] + ' ' + ap;
  }
  function givenToday(row) {
    var log = row.givenLog;
    if (!log || typeof log !== 'object') return [];
    var arr = log[todayKey()];
    return Array.isArray(arr) ? arr : [];
  }

  function buildGivenBar(row) {
    var bar = document.createElement('div');
    bar.className = 'given-bar';
    function draw() {
      bar.innerHTML = '';
      var stamps = givenToday(row);
      var label = document.createElement('span');
      label.className = 'given-label';
      label.textContent = stamps.length
        ? 'Given today: ' + stamps.map(fmtStamp).join(', ')
        : 'Not marked given today yet.';
      var mark = document.createElement('button');
      mark.type = 'button';
      mark.className = 'btn-given';
      mark.textContent = '\u2713 Mark given';
      mark.addEventListener('click', function () {
        if (!row.givenLog || typeof row.givenLog !== 'object') row.givenLog = {};
        var key = todayKey();
        if (!Array.isArray(row.givenLog[key])) row.givenLog[key] = [];
        row.givenLog[key].push(nowTime());
        save();
        draw();
      });
      bar.appendChild(label);
      bar.appendChild(mark);
      if (stamps.length) {
        var undo = document.createElement('button');
        undo.type = 'button';
        undo.className = 'btn-undo';
        undo.textContent = 'Undo last';
        undo.addEventListener('click', function () {
          var key = todayKey();
          if (row.givenLog && Array.isArray(row.givenLog[key])) {
            row.givenLog[key].pop();
            if (!row.givenLog[key].length) delete row.givenLog[key];
          }
          save();
          draw();
        });
        bar.appendChild(undo);
      }
    }
    draw();
    return bar;
  }

  /* ---------- dynamic lists ---------- */
  function blankRow(name) {
    var row = {};
    LIST_DEFS[name].fields.forEach(function (f) { row[f.key] = ''; });
    if (name === 'medications') row.givenLog = {};
    return row;
  }

  function renderList(name) {
    var def = LIST_DEFS[name];
    var container = document.getElementById(def.container);
    container.innerHTML = '';
    var rows = data[name];

    if (!rows.length) {
      var empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML =
        '<svg aria-hidden="true"><use href="#i-plus"/></svg><p>' + esc(def.emptyText) + '</p>';
      container.appendChild(empty);
      return;
    }

    rows.forEach(function (row, idx) {
      var wrap = document.createElement('div');
      wrap.className = 'row-item';
      var grid = document.createElement('div');
      grid.className = 'grid';

      def.fields.forEach(function (f) {
        var label = document.createElement('label');
        label.className = 'field' + (f.full ? ' full' : '');
        var span = document.createElement('span');
        span.textContent = f.label;
        var input;
        if (f.type === 'textarea') {
          input = document.createElement('textarea');
          input.className = 'autogrow';
          input.rows = 2;
        } else {
          input = document.createElement('input');
          input.type = f.type;
        }
        input.value = row[f.key] || '';
        input.placeholder = f.placeholder || '';
        input.setAttribute('aria-label', f.label);
        input.addEventListener('input', function () {
          row[f.key] = input.value;
          save();
          if (f.type === 'textarea') autoGrow(input);
          updateCallLink(wrap, row); // live label + href (no-op outside contact rows)
        });
        label.appendChild(span);
        label.appendChild(input);
        grid.appendChild(label);
        if (f.type === 'textarea') setTimeout(function () { autoGrow(input); }, 0);

        if (f.callLink) {
          var link = document.createElement('a');
          link.className = 'call-link';
          link.setAttribute('aria-label', 'Call this contact');
          grid.appendChild(link);
          setTimeout(function () { updateCallLink(wrap, row); }, 0);
        }
      });

      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn-remove';
      remove.textContent = 'Remove';
      remove.addEventListener('click', function () {
        wrap.classList.add('leaving');
        setTimeout(function () {
          data[name].splice(idx, 1);
          renderList(name);
          save();
        }, 200);
      });

      wrap.appendChild(grid);
      if (name === 'medications') wrap.appendChild(buildGivenBar(row));
      wrap.appendChild(remove);
      container.appendChild(wrap);
    });
  }

  function updateCallLink(wrap, row) {
    var link = wrap.querySelector('.call-link');
    if (!link) return;
    var who = row.name && row.name.trim() ? row.name.trim() : 'this number';
    link.textContent = '\u260E Call ' + who;
    var digits = String(row.phone || '').replace(/[^0-9+]/g, '');
    if (digits.replace(/[^0-9]/g, '').length >= 7) {
      link.href = 'tel:' + digits;
      link.classList.add('on');
    } else {
      link.removeAttribute('href');
      link.classList.remove('on');
    }
  }

  function renderAllLists() {
    Object.keys(LIST_DEFS).forEach(renderList);
  }

  document.querySelectorAll('[data-add]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var name = btn.getAttribute('data-add');
      data[name].push(blankRow(name));
      renderList(name);
      save();
      var container = document.getElementById(LIST_DEFS[name].container);
      var last = container.querySelector('.row-item:last-child input');
      if (last) last.focus({ preventScroll: false });
    });
  });

  /* A record counts as NONEMPTY if anything at all has been entered:
     any scalar field (recipient, medical, notes, house, access) with
     non-whitespace text, any list row with any field filled, or any
     medication given-log entries. Replacing a nonempty record must
     always be confirmed first — a lone note or a single appointment
     is real data and must never be silently overwritten. */
  function recordHasContent(d) {
    var groups = ['recipient', 'medical', 'notes', 'house', 'access'];
    for (var i = 0; i < groups.length; i++) {
      var g = d[groups[i]];
      if (!g) continue;
      var gk = Object.keys(g);
      for (var j = 0; j < gk.length; j++) {
        if (typeof g[gk[j]] === 'string' && g[gk[j]].trim() !== '') return true;
      }
    }
    var lists = Object.keys(LIST_DEFS);
    for (var k = 0; k < lists.length; k++) {
      var rows = d[lists[k]] || [];
      for (var r = 0; r < rows.length; r++) {
        var row = rows[r];
        var fields = LIST_DEFS[lists[k]].fields;
        for (var f = 0; f < fields.length; f++) {
          var v = row[fields[f].key];
          if (typeof v === 'string' && v.trim() !== '') return true;
        }
        if (row.givenLog && Object.keys(row.givenLog).length) return true;
      }
    }
    return false;
  }

  /* ---------- actions ---------- */
  document.getElementById('btn-sample').addEventListener('click', function () {
    if (recordHasContent(data) && !window.confirm('Load the sample data? It will replace everything currently in the form, including any notes, appointments, or details you have entered.')) return;
    data = normalize(JSON.parse(JSON.stringify(SAMPLE)));
    bindScalars();
    renderAllLists();
    save();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('btn-clear').addEventListener('click', function () {
    if (!window.confirm('Clear everything? This removes all saved information from this device and cannot be undone.')) return;
    data = emptyData();
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    bindScalars();
    renderAllLists();
    save();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('handoff-form').addEventListener('submit', function (e) { e.preventDefault(); });

  /* ---------- backup validation ----------
     A backup is checked in order, BEFORE any replace is offered:
       1. the file parsed as JSON (done by the caller),
       2. the product id is THIS app's,
       3. the backup format version is one this app supports,
       4. the record shape is complete and correctly typed.
     Any failure returns a plain-language message and the current
     record is left completely untouched. */
  function validateRecordShape(rec) {
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return false;
    var blank = emptyData();
    var ok = true;
    ['recipient', 'medical', 'notes', 'house', 'access'].forEach(function (g) {
      var grp = rec[g];
      if (!grp || typeof grp !== 'object' || Array.isArray(grp)) { ok = false; return; }
      Object.keys(blank[g]).forEach(function (k) {
        if (typeof grp[k] !== 'string') ok = false;
      });
    });
    if (!ok) return false;
    ['medications', 'routine', 'contacts', 'appointments'].forEach(function (g) {
      if (!Array.isArray(rec[g])) { ok = false; return; }
      rec[g].forEach(function (row) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) { ok = false; return; }
        LIST_DEFS[g].fields.forEach(function (f) {
          if (typeof row[f.key] !== 'string') ok = false;
        });
        if (g === 'medications') {
          var log = row.givenLog;
          if (!log || typeof log !== 'object' || Array.isArray(log)) { ok = false; return; }
          Object.keys(log).forEach(function (day) {
            if (!Array.isArray(log[day])) { ok = false; return; }
            log[day].forEach(function (t) { if (typeof t !== 'string') ok = false; });
          });
        }
      });
    });
    return ok;
  }

  function validateBackup(parsed) {
    var NOT_A_BACKUP = 'That file does not look like a Caregiver Handoff backup. Nothing was changed.';
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, message: NOT_A_BACKUP };
    if (parsed.app !== PRODUCT_ID) {
      if (typeof parsed.app === 'string' && parsed.app) {
        return { ok: false, message: 'That file is a backup for a different app, not Caregiver Handoff. Nothing was changed.' };
      }
      return { ok: false, message: NOT_A_BACKUP };
    }
    if (typeof parsed.version !== 'number' || SUPPORTED_BACKUP_VERSIONS.indexOf(parsed.version) === -1) {
      if (typeof parsed.version === 'number' && parsed.version > BACKUP_VERSION) {
        return { ok: false, message: 'That backup was made with a newer version of Caregiver Handoff. Update this app, then try the restore again. Nothing was changed.' };
      }
      return { ok: false, message: 'That backup uses a format this app does not support. Nothing was changed.' };
    }
    if (!validateRecordShape(parsed.data)) {
      return { ok: false, message: 'That backup file is incomplete or damaged, so it cannot be restored. Nothing was changed.' };
    }
    return { ok: true, data: parsed.data };
  }

  /* ---------- backup export / import ---------- */
  document.getElementById('btn-backup').addEventListener('click', function () {
    var payload = { app: PRODUCT_ID, version: BACKUP_VERSION, exported: new Date().toISOString(), data: data };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'caregiver-handoff-backup-' + todayKey() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  });

  var fileInput = document.getElementById('file-restore');
  document.getElementById('btn-restore').addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    var file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    file.text().then(function (text) {
      var parsed;
      try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
      if (parsed === null) {
        window.alert('That file does not look like a Caregiver Handoff backup. Nothing was changed.');
        return;
      }
      /* Validate product, version, and record shape BEFORE any
         replace is offered. Every rejection leaves the current
         record completely untouched. */
      var verdict = validateBackup(parsed);
      if (!verdict.ok) {
        window.alert(verdict.message);
        return;
      }
      var when = 'an unknown date';
      if (parsed.exported) {
        var d = new Date(parsed.exported);
        if (!isNaN(d.getTime())) when = d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
      }
      /* Restore ALWAYS confirms (no content check): it replaces the
         entire current record, even one holding only a note or a
         single appointment. */
      if (!window.confirm('Restore the backup from ' + when + '? This replaces EVERYTHING currently in the app — the record you have now will be gone.')) return;
      data = normalize(verdict.data);
      bindScalars();
      renderAllLists();
      save();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }).catch(function () {
      window.alert('That file could not be read. Nothing was changed.');
    });
  });

  /* ---------- print options ---------- */
  var printOpts = { given: true };
  try {
    var po = JSON.parse(localStorage.getItem(PRINT_OPTS_KEY) || 'null');
    if (po && typeof po.given === 'boolean') printOpts.given = po.given;
  } catch (e) { /* defaults apply */ }
  var optGiven = document.getElementById('opt-given');
  optGiven.checked = printOpts.given;
  optGiven.addEventListener('change', function () {
    printOpts.given = optGiven.checked;
    try { localStorage.setItem(PRINT_OPTS_KEY, JSON.stringify(printOpts)); } catch (e) {}
  });

  /* ---------- handoff sheet (used by print + preview) ---------- */
  var PS_MARK =
    '<svg class="ps-mark" viewBox="0 0 48 48" aria-hidden="true">' +
    '<path d="M24 35.6C19.4 31.2 12.6 25.9 12.6 19.7c0-3.9 3-6.5 6.3-6.5 2.2 0 4.1 1.2 5.1 3.1.9-1.9 2.9-3.1 5.1-3.1 3.3 0 6.3 2.6 6.3 6.5 0 6.2-6.8 11.5-11.4 15.9z" fill="#0d746e"/>' +
    '<path d="M14.8 39.6Q24 44.2 33.2 39.6" fill="none" stroke="#d9a45b" stroke-width="2.4" stroke-linecap="round"/></svg>';

  function kv(label, value) {
    if (!value) return '';
    return '<div class="kv"><b>' + esc(label) + '</b><span>' + esc(value) + '</span></div>';
  }
  function para(value) {
    return value ? '<p>' + esc(value) + '</p>' : '';
  }
  function emptyLine(text) { return '<p class="empty">' + esc(text) + '</p>'; }

  /* headers: strings, or { t: text, cls: className } for column styling */
  function table(headers, rows) {
    if (!rows.length) return '';
    var out = '<table><thead><tr>';
    headers.forEach(function (h) {
      if (typeof h === 'string') out += '<th>' + esc(h) + '</th>';
      else out += '<th class="' + esc(h.cls || '') + '">' + esc(h.t) + '</th>';
    });
    out += '</tr></thead><tbody>';
    rows.forEach(function (cells) {
      out += '<tr>';
      cells.forEach(function (c, i) {
        var h = headers[i];
        var cls = (typeof h === 'object' && h.cls) ? ' class="' + esc(h.cls) + '"' : '';
        out += '<td' + cls + '>' + esc(c || '') + '</td>';
      });
      out += '</tr>';
    });
    return out + '</tbody></table>';
  }

  function psSec(title, inner, cls) {
    return '<section class="ps-sec' + (cls ? ' ' + cls : '') + '"><h2>' + esc(title) + '</h2>' + inner + '</section>';
  }

  function sheetHTML(d, includeGiven) {
    var r = d.recipient, m = d.medical, h = d.house;
    var name = r.name || 'Care Recipient';
    var now = new Date();
    var updated = now.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    var out = '';

    out += '<div class="ps-head"><div class="ps-brand">' + PS_MARK + '<div><h1>Caregiver Handoff</h1>' +
      '<p class="ps-meta">Care instructions and daily plan &middot; Printed ' + esc(updated) + '</p></div></div>' +
      '<div class="for">Care for<b>' + esc(name) + '</b>' +
      (r.preferredName ? 'Prefers to be called ' + esc(r.preferredName) : '') + '</div></div>' +
      '<div class="ps-goldrule"></div>';

    var emergency = '<p><b>Call 911 first</b> for any emergency, then call the contacts below.</p>';
    if (d.contacts.length) {
      emergency += table(['Name', 'Relation', { t: 'Phone', cls: 'c-phone' }, 'Notes'],
        d.contacts.map(function (c) { return [c.name, c.relation, c.phone, c.notes]; }));
    } else {
      emergency += emptyLine('No emergency contacts recorded.');
    }
    out += psSec('In an Emergency', emergency);

    var about = '';
    about += kv('Date of birth', r.dob);
    about += kv('Conditions', r.conditions);
    if (r.allergies) about += '<div class="alert"><b>Allergies:</b> ' + esc(r.allergies) + '</div>';
    if (r.precautions) about += '<div class="alert"><b>Critical precautions:</b> ' + esc(r.precautions) + '</div>';
    about += kv('Mobility', r.mobility);
    about += kv('Communication', r.communication);
    if (!r.dob && !r.conditions && !r.mobility && !r.communication && !r.allergies && !r.precautions) {
      about += emptyLine('No recipient details recorded yet.');
    }
    out += psSec('About ' + (r.preferredName || name), about);

    var meds = '';
    if (d.medications.length) {
      var showGiven = !!includeGiven && d.medications.some(function (x) { return givenToday(x).length > 0; });
      var medHeaders = ['Medication', 'Dose', 'Time', 'Notes'];
      if (showGiven) medHeaders.push('Given today');
      meds += table(medHeaders,
        d.medications.map(function (x) {
          var cells = [x.name, x.dose, x.time, x.notes];
          if (showGiven) cells.push(givenToday(x).map(fmtStamp).join(', '));
          return cells;
        }));
    } else meds += emptyLine('No medications recorded.');
    out += psSec('Medications', meds, 'flow');

    var routine = '';
    if (d.routine.length) {
      routine += table(['Time', 'Activity', 'Notes'],
        d.routine.map(function (x) { return [x.time, x.activity, x.notes]; }));
    } else routine += emptyLine('No routine recorded.');
    out += psSec('Daily Routine', routine, 'flow');

    var doctors = '';
    doctors += kv('Primary doctor', m.primaryDoctor + (m.primaryDoctorPhone ? ' \u2014 ' + m.primaryDoctorPhone : ''));
    doctors += kv('Specialists', m.specialists);
    doctors += kv('Pharmacy', m.pharmacy + (m.pharmacyPhone ? ' \u2014 ' + m.pharmacyPhone : ''));
    doctors += kv('Preferred hospital', m.hospital);
    doctors += kv('Insurance', m.insurance);
    if (!m.primaryDoctor && !m.specialists && !m.pharmacy && !m.hospital && !m.insurance) {
      doctors += emptyLine('No doctor or pharmacy details recorded.');
    }
    out += psSec('Doctors and Pharmacy', doctors);

    var appts = '';
    if (d.appointments.length) {
      appts += table(['When', 'Appointment', 'Where', 'Transport'],
        d.appointments.map(function (x) { return [x.when, x.what, x.where, x.transport]; }));
    } else appts += emptyLine('No appointments recorded.');
    out += psSec('Appointments', appts);

    out += psSec('Important Notes',
      d.notes.important ? para(d.notes.important) : emptyLine('No notes recorded.'));

    /* House Notes print from the non-secret fields only. The `access`
       group (Wi-Fi password, alarm code, locks/keys) is intentionally
       not referenced anywhere in this template: exclusion by design. */
    var house = '';
    house += kv('Wi-Fi network', h.wifiNetwork);
    house += kv('Pets', h.pets);
    house += kv('Meals and food', h.meals);
    house += kv('Other', h.other);
    if (!h.wifiNetwork && !h.pets && !h.meals && !h.other) {
      house += emptyLine('No house notes recorded.');
    }
    out += psSec('House Notes', house);

    /* Repeating footer: position:fixed repeats on every printed page in
       Chromium; @page margin boxes carry the page numbers where supported. */
    out += '<div class="ps-foot"><span class="ps-foot-brand">' + PS_MARK + 'Caregiver Handoff</span>' +
      '<span>Prepared ' + esc(updated) + ' &middot; Keep this sheet where the caregiver can find it.</span></div>';

    return out;
  }

  function buildPrintSheet() {
    document.getElementById('print-sheet').innerHTML = sheetHTML(data, printOpts.given);
  }

  /* The Print button opens the redacted preview first, so the user
     sees exactly what leaves the app before printing or saving PDF. */
  document.getElementById('btn-print').addEventListener('click', function () {
    openPreview();
  });
  window.addEventListener('beforeprint', buildPrintSheet);

  /* ---------- redacted handoff preview ----------
     Before anything leaves the app, the user sees exactly what the
     printed sheet includes (the access group is never in it).
     Sharing is the printed / PDF sheet only. */
  var previewDialog = document.getElementById('preview-dialog');
  var previewCard = previewDialog.querySelector('.modal-card');
  var previewReturnFocus = null;

  /* Focus management for the modal preview: focus moves into the
     dialog on open, Tab is trapped inside it, the background page is
     inert while it is open, Escape closes it, and focus returns to
     the control that opened it. */
  function setBackgroundInert(on) {
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el !== previewDialog) el.inert = on;
    });
  }

  function openPreview() {
    renderPreview();
    previewReturnFocus = document.activeElement;
    previewDialog.hidden = false;
    setBackgroundInert(true);
    previewCard.focus();
  }

  function closePreview() {
    previewDialog.hidden = true;
    setBackgroundInert(false);
    if (previewReturnFocus && document.contains(previewReturnFocus)) {
      previewReturnFocus.focus();
    }
    previewReturnFocus = null;
  }

  function previewFocusables() {
    var nodes = previewDialog.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), ' +
      'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    return Array.prototype.filter.call(nodes, function (el) {
      return el.getClientRects().length > 0;
    });
  }

  document.addEventListener('keydown', function (e) {
    if (previewDialog.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closePreview();
      return;
    }
    if (e.key !== 'Tab') return;
    var f = previewFocusables();
    if (!f.length) { e.preventDefault(); return; }
    var idx = f.indexOf(document.activeElement);
    if (e.shiftKey && idx <= 0) {
      e.preventDefault();
      f[f.length - 1].focus();
    } else if (!e.shiftKey && (idx === -1 || idx === f.length - 1)) {
      e.preventDefault();
      f[0].focus();
    }
  });

  function sectionStatus() {
    var r = data.recipient, m = data.medical;
    function counted(n, noun) {
      return n ? n + ' ' + noun + (n === 1 ? '' : 's') : 'none recorded';
    }
    var aboutBits = [r.dob, r.conditions, r.allergies, r.precautions, r.mobility, r.communication]
      .filter(function (v) { return !!v; }).length;
    var doctorBits = [m.primaryDoctor, m.specialists, m.pharmacy, m.hospital, m.insurance]
      .filter(function (v) { return !!v; }).length;
    var houseBits = [data.house.wifiNetwork, data.house.pets, data.house.meals, data.house.other]
      .filter(function (v) { return !!v; }).length;
    return [
      ['In an Emergency', counted(data.contacts.length, 'contact')],
      ['About ' + (r.preferredName || r.name || 'the recipient'), aboutBits ? 'included' : 'none recorded'],
      ['Medications', counted(data.medications.length, 'medication') + (printOpts.given ? ', with today\u2019s given times' : '')],
      ['Daily Routine', counted(data.routine.length, 'step')],
      ['Doctors and Pharmacy', doctorBits ? 'included' : 'none recorded'],
      ['Appointments', counted(data.appointments.length, 'appointment')],
      ['Important Notes', data.notes.important ? 'included' : 'none recorded'],
      ['House Notes', houseBits ? 'included' : 'none recorded']
    ];
  }

  function renderPreview() {
    document.getElementById('preview-sheet').innerHTML = sheetHTML(data, printOpts.given);
    var items = sectionStatus().map(function (s) {
      return '<li><b>' + esc(s[0]) + '</b> \u2014 ' + esc(s[1]) + '</li>';
    }).join('');
    document.getElementById('preview-summary').innerHTML =
      '<strong>The printed sheet includes:</strong><ul>' + items + '</ul>' +
      '<p class="excluded">Never included: Wi-Fi password, alarm code, locks and keys. Access codes never appear on this sheet, and the app never sends them anywhere.</p>';
  }

  document.getElementById('btn-preview-print').addEventListener('click', function () {
    buildPrintSheet();
    window.print();
  });
  document.getElementById('btn-preview-close').addEventListener('click', function () {
    closePreview();
  });
  previewDialog.addEventListener('click', function (e) {
    if (e.target === previewDialog) closePreview();
  });


  /* ---------- init ---------- */
  bindScalars();
  renderAllLists();
  buildPrintSheet();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* offline support unavailable; app still runs */ });
    });
  }
})();
