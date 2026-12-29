// Hakerl der Anleitung auf diesem Gerät merken und den Fortschritt unten anzeigen.
(function(){
  var KEY = (document.body && document.body.getAttribute('data-speicher')) || 'rohling-esp32-anleitung';
  var boxes = Array.prototype.slice.call(document.querySelectorAll('.check input[type=checkbox]'));
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch(e) { saved = {}; }
  function show(){
    var done = boxes.filter(function(b){ return b.checked; }).length;
    var bar = document.getElementById('fortschrittBar'), txt = document.getElementById('fortschrittText');
    if(bar) bar.style.width = (boxes.length ? Math.round(done / boxes.length * 100) : 0) + '%';
    if(txt) txt.textContent = done + ' von ' + boxes.length + ' erledigt';
  }
  boxes.forEach(function(b){
    if(saved[b.id]) b.checked = true;
    b.addEventListener('change', function(){
      saved[b.id] = b.checked;
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch(e) {}
      show();
    });
  });
  var reset = document.getElementById('hakerlLoeschen');
  if(reset) reset.addEventListener('click', function(){
    boxes.forEach(function(b){ b.checked = false; });
    saved = {};
    try { localStorage.removeItem(KEY); } catch(e) {}
    show();
  });
  show();
})();
