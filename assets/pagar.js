// Página de pago del cliente (demo). Todo es simulado.
const root = document.getElementById('pay');
const params = new URLSearchParams(location.search);
const charge = decodeCharge(params.get('d') || '');

const METHOD_INFO = {
  cmf: { ic: 'CMF', cls: 'ic-cmf', title: 'Tarjeta CMF', sub: 'Paga con tu tarjeta de crédito CMF, al contado o en cuotas' },
  tarjeta: { ic: 'VISA<br>MC', cls: 'ic-card', title: 'Tarjeta de crédito o débito', sub: 'Visa o Mastercard' },
  clave: { ic: 'CLAVE', cls: 'ic-clave', title: 'Clave', sub: 'Tarjeta de débito de tu banco' },
  ach: { ic: 'ACH', cls: 'ic-ach', title: 'Transferencia ACH', sub: 'Desde la banca en línea de tu banco' },
  yappy: { ic: 'Yappy', cls: 'ic-yappy', title: 'Yappy', sub: 'Paga desde tu celular' },
};

function localCharge() {
  if (!charge) return null;
  const s = loadState();
  return { s, ch: s.charges.find((c) => c.id === charge.id) };
}

function header() {
  return `<div class="pay-head">
    <div class="brand" style="justify-content:center"><div class="brand-mark">HP</div><b>${esc(charge.company)}</b></div>
    <div class="muted small">Pago para ${esc(charge.clientName)}</div>
    <div class="pay-amount">${fmtMoney(charge.amount)}</div>
    <div style="margin:.2rem 0 .3rem"><span class="badge ${charge.chargeType === 'abono' ? 'b-pendiente' : 'b-info'}">${esc(CHARGE_TYPES[charge.chargeType] || CHARGE_TYPES.pago_completo)}</span></div>
    <div class="muted">${esc(charge.concept)}${charge.externalRef ? ' · ' + esc(charge.externalRef) : ''} · Ref. ${esc(charge.id)}</div>
  </div>`;
}

const secure = '<div class="secure">🔒 Pago seguro · Tus datos viajan cifrados y no se guardan en este sitio</div>';

function showError(title, text) {
  root.innerHTML = `<div class="card" style="text-align:center;margin-top:2rem"><h2>${title}</h2><p class="muted">${text}</p></div>`;
}

function chooseMethod() {
  const local = localCharge();
  if (local && local.ch) {
    if (local.ch.status === 'pagado') return showReceipt(local.ch.paidMethod, local.ch.txn, local.ch.paidAt);
    if (local.ch.status === 'anulado') return showError('Este link fue anulado', 'Comunícate con tu gestor para recibir un link nuevo.');
    if (local.ch.status === 'procesando' && local.ch.paidMethod === 'ach') return achWaiting();
  }
  root.innerHTML = `${header()}
    <div class="card">
      <h2>¿Cómo quieres pagar?</h2>
      <div class="methods">${charge.methods.map((m) => `
        <button class="method" data-m="${m}"><div class="ic ${METHOD_INFO[m].cls}">${METHOD_INFO[m].ic}</div>
          <div><b>${METHOD_INFO[m].title}</b><span>${METHOD_INFO[m].sub}</span></div></button>`).join('')}</div>
    </div>${secure}`;
  root.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => FORMS[b.dataset.m]());
}

function formShell(title, body, btnLabel) {
  root.innerHTML = `${header()}
    <div class="card">
      <button class="back" id="back">← Cambiar método</button>
      <h2>${title}</h2>
      <form id="pf">${body}<button class="btn btn-primary btn-block" type="submit">${btnLabel}</button></form>
    </div>${secure}`;
  document.getElementById('back').onclick = chooseMethod;
}

const FORMS = {
  cmf() {
    formShell('Tarjeta CMF', `
      <p class="muted" style="margin-top:0">Ingresa el correo y la cédula registrados en tu cuenta CMF.</p>
      <div class="field"><label>Correo electrónico</label><input required type="email" autocomplete="email" value="cliente@ejemplo.com"></div>
      <div class="field"><label>Cédula</label><input required value="0-000-0000"></div>
      <div class="field"><label>Forma de pago</label><select id="plan">
        <option value="1">Al contado · ${fmtMoney(charge.amount)}</option>
        ${[3, 6, 12].map((n) => `<option value="${n}">${n} cuotas de ${fmtMoney(charge.amount / n)}</option>`).join('')}
      </select></div>
      <p class="muted small">Demo: las cuotas y condiciones reales dependen del producto CMF del cliente.</p>`, `Pagar con Tarjeta CMF`);
    document.getElementById('pf').onsubmit = (e) => { e.preventDefault(); processing('cmf', 'Validando con CMF… te enviaremos un código para confirmar.'); };
  },
  tarjeta() {
    formShell('Tarjeta de crédito o débito', `
      <div class="field"><label>Número de tarjeta</label><input required inputmode="numeric" value="4111 1111 1111 1111"></div>
      <div class="field"><label>Nombre en la tarjeta</label><input required value="${esc(charge.clientName)}"></div>
      <div class="grid-2">
        <div class="field"><label>Vencimiento</label><input required value="12/29"></div>
        <div class="field"><label>CVV</label><input required inputmode="numeric" value="123"></div>
      </div>
      <p class="muted small">Demo: los datos ya vienen llenos con una tarjeta de prueba.</p>`, `Pagar ${fmtMoney(charge.amount)}`);
    document.getElementById('pf').onsubmit = (e) => { e.preventDefault(); processing('tarjeta', 'Procesando el pago con tu banco…'); };
  },
  clave() {
    formShell('Clave', `
      <p class="muted" style="margin-top:0">En el sistema real te llevamos a la <b>página segura de Clave (Telered)</b>, donde ingresas
        el número de tu tarjeta Clave, el vencimiento y tus datos. Tus datos de tarjeta nunca pasan por este sitio.</p>
      <p class="muted small">Demo: el pago se simula sin salir de esta página.</p>`, `Pagar ${fmtMoney(charge.amount)} con Clave`);
    document.getElementById('pf').onsubmit = (e) => { e.preventDefault(); processing('clave', 'Conectando con Clave…'); };
  },
  ach() { achInstructions(); },
  yappy() {
    formShell('Yappy', `
      <p class="muted">Ingresa tu número de celular registrado en Yappy. Te llegará una notificación para aprobar el pago.</p>
      <div class="field"><label>Celular</label><input required inputmode="tel" value="6000-0000"></div>`, 'Enviar solicitud a Yappy');
    document.getElementById('pf').onsubmit = (e) => { e.preventDefault(); processing('yappy', 'Abre tu app Yappy y aprueba el pago…'); };
  },
};

// ---------- ACH: el cliente nos transfiere desde su banca en línea (nunca debitamos su cuenta) ----------
const copyBtn = (value) => `<button type="button" class="btn btn-sm" data-copy="${esc(value)}">Copiar</button>`;
const RECEIPT_STATUS = { pendiente: 'En revisión', confirmado: 'Confirmado', rechazado: 'Rechazado' };

function wireCopy() {
  root.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = '¡Copiado!'; } catch (e) { b.textContent = b.dataset.copy; }
    setTimeout(() => (b.textContent = 'Copiar'), 1500);
  }));
}

function achInstructions() {
  const a = ACH_ACCOUNT;
  const row = (label, value, copy) => `<div><span class="muted">${label}</span><span><b>${esc(value)}</b>${copy ? ' ' + copyBtn(copy) : ''}</span></div>`;
  root.innerHTML = `${header()}
    <div class="card"><button class="back" id="back">← Cambiar método</button>
      <h2 style="margin-bottom:.2rem">Pago por ACH</h2>
      <p class="muted" style="margin-top:0">Transfiere desde la banca en línea de tu banco. Nosotros no debitamos tu cuenta.</p>
      <ol class="steps">
        <li>Ingresa a tu <b>banca en línea</b> y selecciona <b>Transferencias a terceros</b> (ACH).</li>
        <li>Agrega esta cuenta como beneficiario:
          <div class="receipt" style="margin-top:.5rem">
            ${row('Banco', a.bank)}${row('A nombre de', a.beneficiary)}${row('Tipo de cuenta', a.type)}${row('Número de cuenta', a.number, a.number)}
          </div></li>
        <li>Transfiere el <b>monto exacto</b>: <b>${fmtMoney(charge.amount)}</b> ${copyBtn(Number(charge.amount).toFixed(2))}</li>
        <li>En la <b>descripción o comentario</b> de la transferencia escribe este código:
          <div class="refbox"><span>${esc(achCode(charge.id))}</span>${copyBtn(achCode(charge.id))}</div>
          <div class="small muted">Con el código y el monto exacto identificamos tu pago.</div></li>
      </ol>
      <p class="small muted"><b>Consideración:</b> las transferencias ACH pueden tardar hasta 2 días hábiles en reflejarse.</p>
      <h3 style="margin:1.2rem 0 .2rem">Cuando hayas transferido</h3>
      ${receiptFields('Ya hice la transferencia')}
      <p class="muted small">Demo: datos de cuenta ficticios.</p></div>${secure}`;
  document.getElementById('back').onclick = chooseMethod;
  bindReceipt('Ya hice la transferencia');
  wireCopy();
}

// Número de confirmación y/o captura: el botón solo se habilita con al menos uno de los dos
function receiptFields(label) {
  return `<form id="rf">
      <p class="small muted" style="margin-top:0">Para confirmar tu pago necesitamos el <b>número de confirmación</b> que te dio tu banco,
        una <b>captura</b> del comprobante, o ambos.</p>
      <div class="field"><label>Número de confirmación</label><input id="num" maxlength="60" autocomplete="off" placeholder="Ej. 123456789"></div>
      <div class="field"><label>Captura o comprobante (imagen o PDF, máx. 5 MB)</label>
        <input id="file" type="file" accept="image/png,image/jpeg,image/webp,application/pdf"></div>
      <div id="err"></div>
      <button class="btn btn-primary btn-block" type="submit" id="send" disabled>${label}</button>
      <p class="small muted" id="hint" style="text-align:center">Escribe el número de confirmación o adjunta la captura para continuar.</p>
    </form>`;
}

// En la demo la imagen se reduce y se guarda en el navegador (en el sistema real va al servidor)
function shrinkImage(file) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) return resolve(null);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(img.src);
      resolve(cv.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = () => resolve(null);
    img.src = URL.createObjectURL(file);
  });
}

function bindReceipt(label) {
  const num = document.getElementById('num');
  const fileIn = document.getElementById('file');
  const btn = document.getElementById('send');
  const hint = document.getElementById('hint');
  const ready = () => Boolean(num.value.trim() || fileIn.files[0]);
  const update = () => { btn.disabled = !ready(); hint.style.display = ready() ? 'none' : ''; };
  num.oninput = update;
  fileIn.onchange = update;
  document.getElementById('rf').onsubmit = async (e) => {
    e.preventDefault();
    const err = document.getElementById('err');
    const file = fileIn.files[0];
    if (!ready()) return update();
    if (file && file.size > 5 * 1024 * 1024) { err.innerHTML = '<p class="pay-error">El archivo pesa más de 5 MB.</p>'; return; }
    if (file && !/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(file.type)) { err.innerHTML = '<p class="pay-error">Solo se aceptan imágenes (PNG, JPG, WEBP) o PDF.</p>'; return; }
    btn.disabled = true; btn.textContent = 'Enviando…';
    const local = localCharge();
    if (local && local.ch) {
      const s = local.s;
      s.receipts = s.receipts || [];
      const at = new Date().toISOString();
      const id = Math.max(0, ...s.receipts.map((r) => r.id)) + 1;
      s.receipts.push({ id, chargeId: local.ch.id, number: num.value.trim(), file: file ? await shrinkImage(file) : null,
        fileName: file ? file.name : '', status: 'pendiente', note: '', at });
      Object.assign(local.ch, { status: 'procesando', paidMethod: 'ach' });
      s.audit.push({ at, user: 'Cliente', action: 'Reportó transferencia ACH', detail: `${local.ch.id}${num.value.trim() ? ' · n.º ' + num.value.trim() : ''}${file ? ' · con captura' : ''}` });
      try { saveState(s); } catch (ex) { /* sin espacio: se guarda sin la imagen */ }
    }
    achWaiting();
  };
}

function achReceiptForm() {
  root.innerHTML = `${header()}
    <div class="card"><button class="back" id="back">← Volver</button>
      <h2>Enviar otro comprobante</h2>${receiptFields('Enviar comprobante')}</div>${secure}`;
  document.getElementById('back').onclick = achWaiting;
  bindReceipt('Enviar comprobante');
}

function achWaiting() {
  const local = localCharge();
  if (local && local.ch && local.ch.status === 'pagado') return showReceipt(local.ch.paidMethod, local.ch.txn, local.ch.paidAt);
  const list = local ? (local.s.receipts || []).filter((r) => r.chargeId === charge.id).sort((a, b) => b.at.localeCompare(a.at)) : [];
  const last = list[0];
  root.innerHTML = `${header()}<div class="card" style="text-align:center">
    <div class="success-ic" style="background:var(--primary-soft);color:var(--primary)">⏳</div>
    <h2>Estamos verificando tu pago</h2>
    <p class="muted">Confirmaremos tu pago cuando la transferencia llegue a nuestra cuenta (puede tardar hasta 2 días hábiles).
      Puedes cerrar esta página: te enviaremos el comprobante.</p>
    ${last && last.status === 'rechazado' ? `<p class="pay-error" style="text-align:left">Tu último comprobante fue rechazado${last.note ? ': ' + esc(last.note) : ''}. Puedes enviar otro.</p>` : ''}
    ${list.length ? `<div class="receipt" style="text-align:left">${list.map((r) => `<div><span class="muted">${fmtDate(r.at, true)}</span>
      <span>${r.number ? 'N.º ' + esc(r.number) : ''}${r.fileName ? (r.number ? ' · ' : '') + 'captura' : ''} · <b>${RECEIPT_STATUS[r.status]}</b></span></div>`).join('')}</div>` : ''}
    <p class="muted small" style="margin-top:1rem">Demo: entra al panel como Supervisor → <b>Conciliación ACH</b> para confirmar o rechazar este comprobante.</p>
    <button class="btn btn-block" id="refresh">Actualizar estado</button>
    <button class="back" id="another" style="margin-top:.75rem">Enviar otro comprobante</button>
    <button class="back" id="again" style="margin-top:.5rem">Ver de nuevo los datos para transferir</button></div>${secure}`;
  document.getElementById('refresh').onclick = () => {
    const l = localCharge();
    if (l && l.ch && l.ch.status === 'pendiente') return achInstructions();
    achWaiting();
  };
  document.getElementById('another').onclick = achReceiptForm;
  document.getElementById('again').onclick = achInstructions;
}

function processing(method, text) {
  root.innerHTML = `${header()}<div class="card" style="text-align:center"><div class="spinner"></div><p><b>${text}</b></p><p class="muted small">No cierres esta página.</p></div>`;
  setTimeout(() => {
    const txn = 'TXN-' + Math.floor(100000 + Math.random() * 900000);
    const at = new Date().toISOString();
    const local = localCharge();
    if (local && local.ch) {
      Object.assign(local.ch, { status: 'pagado', paidMethod: method, txn, paidAt: at });
      local.s.audit.push({ at, user: 'Sistema', action: 'Pago confirmado', detail: `${local.ch.id} vía ${METHODS[method]} · ${txn}` });
      saveState(local.s);
    }
    showReceipt(method, txn, at);
  }, method === 'yappy' ? 3000 : 2200);
}

function showReceipt(method, txn, at) {
  root.innerHTML = `${header()}
    <div class="card" style="text-align:center">
      <div class="success-ic">✓</div>
      <h2>¡Pago recibido!</h2>
      <p class="muted">Gracias, ${esc(charge.clientName.split(' ')[0])}. Te enviamos el comprobante por WhatsApp y correo.</p>
      <div class="receipt" style="text-align:left;margin-top:1rem">
        <div><span class="muted">Referencia</span><b>${esc(charge.id)}</b></div>
        <div><span class="muted">Tipo</span><b>${esc(CHARGE_TYPES[charge.chargeType] || CHARGE_TYPES.pago_completo)}</b></div>
        ${charge.externalRef ? `<div><span class="muted">Documento</span><b>${esc(charge.externalRef)}</b></div>` : ''}
        <div><span class="muted">Transacción</span><b>${esc(txn)}</b></div>
        <div><span class="muted">Método</span><b>${esc(METHODS[method])}</b></div>
        <div><span class="muted">Fecha</span><b>${fmtDate(at, true)}</b></div>
        <div><span class="muted">Monto</span><b>${fmtMoney(charge.amount)}</b></div>
      </div>
      <button class="btn btn-block" style="margin-top:1rem" onclick="window.print()">Descargar comprobante</button>
    </div>${secure}`;
}

if (!charge) showError('Link inválido', 'Este link de pago no es válido o está incompleto. Pide a tu gestor que te lo reenvíe.');
else chooseMethod();
