/* ============================================================
   Caregiver Handoff — application logic
   Plain script, no dependencies, no network calls.
   All data lives in localStorage on this device only.
   ============================================================ */
(function () {
  'use strict';

  var STORAGE_KEY = 'caregiver-handoff-v1';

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
      recipient: { name: '', preferredName: '', dob: '', conditions: '', allergies: '', mobility: '', communication: '' },
      medical: { primaryDoctor: '', primaryDoctorPhone: '', specialists: '', pharmacy: '', pharmacyPhone: '', hospital: '', insurance: '' },
      notes: { important: '' },
      house: { wifiNetwork: '', pets: '', meals: '', other: '' },
      /* Private access details: stored on device, shown in the app,
         and deliberately NEVER referenced by the print template. */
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
      { name: 'Metformin', dose: '500 mg, one tablet', time: '8:00 a.m. and 8:00 p.m.', notes: 'Always with food. Morning and evening slots of the blue pill box.' },
      { name: 'Lisinopril', dose: '10 mg, one tablet', time: '8:00 a.m.', notes: 'For blood pressure. Morning slot of the blue pill box.' },
      { name: 'Vitamin D3', dose: '1000 IU, one softgel', time: '8:00 a.m.', notes: 'With breakfast.' }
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

  var data = load();
  var savedTimer = null;

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyData();
      var parsed = JSON.parse(raw);
      var base = emptyData();
      for (var k in base) {
        if (parsed[k] !== undefined) base[k] = parsed[k];
      }
      return base;
    } catch (e) {
      return emptyData();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      var note = document.getElementById('saved-note');
      note.classList.add('show');
      clearTimeout(savedTimer);
      savedTimer = setTimeout(function () { note.classList.remove('show'); }, 1800);
    } catch (e) { /* storage unavailable: app still works for this session */ }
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

  /* ---------- dynamic lists ---------- */
  function blankRow(def) {
    var row = {};
    def.fields.forEach(function (f) { row[f.key] = ''; });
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
      data[name].push(blankRow(LIST_DEFS[name]));
      renderList(name);
      save();
      var container = document.getElementById(LIST_DEFS[name].container);
      var last = container.querySelector('.row-item:last-child input');
      if (last) last.focus({ preventScroll: false });
    });
  });

  /* ---------- actions ---------- */
  document.getElementById('btn-sample').addEventListener('click', function () {
    var hasContent = data.recipient.name || data.medications.length || data.contacts.length;
    if (hasContent && !window.confirm('Load the sample data? It will replace everything currently in the form.')) return;
    data = JSON.parse(JSON.stringify(SAMPLE));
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

  /* ---------- print sheet ---------- */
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

  function buildPrintSheet() {
    var r = data.recipient, m = data.medical, h = data.house;
    var name = r.name || 'Care Recipient';
    var now = new Date();
    var updated = now.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    var out = '';

    out += '<div class="ps-head"><div class="ps-brand">' + PS_MARK + '<div><h1>Caregiver Handoff</h1>' +
      '<p class="ps-meta">Care instructions and daily plan &middot; Updated ' + esc(updated) + '</p></div></div>' +
      '<div class="for">Care for<b>' + esc(name) + '</b>' +
      (r.preferredName ? 'Prefers to be called ' + esc(r.preferredName) : '') + '</div></div>' +
      '<div class="ps-goldrule"></div>';

    var emergency = '<p><b>Call 911 first</b> for any emergency, then call the contacts below.</p>';
    if (data.contacts.length) {
      emergency += table(['Name', 'Relation', { t: 'Phone', cls: 'c-phone' }, 'Notes'],
        data.contacts.map(function (c) { return [c.name, c.relation, c.phone, c.notes]; }));
    } else {
      emergency += emptyLine('No emergency contacts recorded.');
    }
    out += psSec('In an Emergency', emergency);

    var about = '';
    about += kv('Date of birth', r.dob);
    about += kv('Conditions', r.conditions);
    if (r.allergies) about += '<div class="alert"><b>Allergies:</b> ' + esc(r.allergies) + '</div>';
    about += kv('Mobility', r.mobility);
    about += kv('Communication', r.communication);
    if (!r.dob && !r.conditions && !r.mobility && !r.communication && !r.allergies) {
      about += emptyLine('No recipient details recorded yet.');
    }
    out += psSec('About ' + (r.preferredName || name), about);

    var meds = '';
    if (data.medications.length) {
      meds += table(['Medication', 'Dose', 'Time', 'Notes'],
        data.medications.map(function (x) { return [x.name, x.dose, x.time, x.notes]; }));
    } else meds += emptyLine('No medications recorded.');
    out += psSec('Medications', meds, 'flow');

    var routine = '';
    if (data.routine.length) {
      routine += table(['Time', 'Activity', 'Notes'],
        data.routine.map(function (x) { return [x.time, x.activity, x.notes]; }));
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
    if (data.appointments.length) {
      appts += table(['When', 'Appointment', 'Where', 'Transport'],
        data.appointments.map(function (x) { return [x.when, x.what, x.where, x.transport]; }));
    } else appts += emptyLine('No appointments recorded.');
    out += psSec('Appointments', appts);

    out += psSec('Important Notes',
      data.notes.important ? para(data.notes.important) : emptyLine('No notes recorded.'));

    /* House Notes print from the non-secret fields only. The `access`
       group (Wi-Fi password, alarm code, locks/keys) is intentionally
       not referenced anywhere in this template: exclusion by design. */
    var house = '';
    house += kv('Wi-Fi network', h.wifiNetwork);
    house += kv('Pets'.replace('pets', 'Pets'), h.pets);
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

    document.getElementById('print-sheet').innerHTML = out;
  }

  document.getElementById('btn-print').addEventListener('click', function () {
    buildPrintSheet();
    window.print();
  });
  window.addEventListener('beforeprint', buildPrintSheet);

  /* ---------- init ---------- */
  bindScalars();
  renderAllLists();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* offline support unavailable; app still runs */ });
    });
  }
})();
