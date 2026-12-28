/* ── RESUMEN PÚBLICO DEL AVANCE · Apps SST de Compliance Pro ──
   Las secciones con datos de personas (supervisiones, inspecciones, inducciones, mantenimientos)
   solo las lee la responsable con sesión. Para que la portada pública siga mostrando el avance del
   plan anual, se publica una copia en  edificios/{id}/publico/{sección}  con SOLO la fecha y el
   periodo de cada actividad: sin nombres, cédulas, fotos, firmas, teléfonos ni textos.

   Uso (en el <head>, después de sst-auth.js):
     <script src="resumen-publico.js" data-edificio="convivienda-1"></script>
   - SSTPublico.ruta(id, sección): ruta a leer. Con sesión, la original; sin sesión, la copia pública.
   - Al iniciar sesión en la página, la copia pública se actualiza sola (una vez por visita).
   Las reglas de la base solo aceptan en "publico" los campos de CAMPOS. */
(function () {
    'use strict';
    var NODOS = ['supervisiones', 'inspecciones', 'inducciones', 'mantenimientos'];
    // Solo lo que usan las portadas para contar el avance por mes. Nada de texto libre (tipo, estado...).
    var CAMPOS = ['fecha', 'fechaActividad', 'date', 'periodo', 'mes', 'año', 'anio', 'timestamp', 'fechaCreacion'];
    var script = document.currentScript;
    var edificio = script && script.dataset.edificio;

    function conSesion() { return !!(window.sstAuth && window.sstAuth.usuario); }

    function ruta(id, nodo) {
        var publica = !conSesion() && NODOS.indexOf(nodo) !== -1;
        return 'edificios/' + id + '/' + (publica ? 'publico/' : '') + nodo;
    }

    /* Deja solo los campos permitidos (texto o número; nunca objetos como fotos o listas de asistentes). */
    function limpiar(reg) {
        var o = {};
        if (!reg || typeof reg !== 'object') return o;
        CAMPOS.forEach(function (c) {
            var v = reg[c];
            if (v !== undefined && v !== null && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')) {
                o[c] = typeof v === 'string' ? v.slice(0, 40) : v;
            }
        });
        return o;
    }

    /* Lee las secciones reales (requiere sesión) y reescribe la copia pública del edificio. */
    function publicar(db, id) {
        return Promise.all(NODOS.map(function (n) { return db.ref('edificios/' + id + '/' + n).once('value'); }))
            .then(function (snaps) {
                var copia = { actualizado: Date.now() };
                NODOS.forEach(function (n, i) {
                    var v = snaps[i].val() || {};
                    var salida = {};
                    Object.keys(v).forEach(function (k) {
                        if (v[k] && typeof v[k] === 'object') {
                            var l = limpiar(v[k]);
                            if (Object.keys(l).length) salida[k] = l;
                        }
                    });
                    copia[n] = salida;
                });
                return db.ref('edificios/' + id + '/publico').set(copia);
            });
    }

    window.SSTPublico = { ruta: ruta, limpiar: limpiar, publicar: publicar, NODOS: NODOS, CAMPOS: CAMPOS };

    var hecho = false;
    document.addEventListener('sst-auth', function (e) {
        if (!e.detail || hecho || !edificio || !window.firebase || !firebase.apps.length) return;
        hecho = true;
        publicar(firebase.database(), edificio)
            .then(function () { console.log('Resumen público actualizado:', edificio); })
            .catch(function (err) { hecho = false; console.warn('No se pudo actualizar el resumen público:', err && err.message); });
    });
})();
