// ===== Config da API =====
const API_BASE = 'http://localhost:3000';

// ===== Persistência local =====
const storage = {
  get(key, fallback = []) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
};

// ===== Estado =====
let currentEditIndex = null;

// ===== Cálculos =====
function calcIMC(peso, altura) {
  if (!peso || !altura || altura <= 0) return null;
  return peso / (altura * altura);
}
function classificaIMC(imc) {
  if (imc === null) return '—';
  if (imc < 18.5) return 'Abaixo do peso';
  if (imc < 24.9) return 'Peso normal';
  if (imc < 29.9) return 'Sobrepeso';
  return 'Obesidade';
}
function calcRCQ(cintura, quadril) {
  if (!cintura || !quadril || quadril <= 0) return null;
  return cintura / quadril;
}
function riscoRCQ(rcq, sexo) {
  if (rcq === null) return '—';
  const limite = sexo === 'feminino' ? 0.85 : 0.90;
  return rcq >= limite ? 'Maior risco' : 'Risco reduzido';
}
function calcTMB(sexo, peso, altura, idade) {
  if (!sexo || !peso || !altura || !idade) return null;
  const h = altura * 100;
  return sexo === 'masculino'
    ? 10 * peso + 6.25 * h - 5 * idade + 5
    : 10 * peso + 6.25 * h - 5 * idade - 161;
}
function fatorAtividade(nivel) {
  const mapa = { sedentario: 1.2, leve: 1.375, moderado: 1.55, intenso: 1.725 };
  return mapa[nivel] || 1.2;
}

// ===== DOM =====
const els = {
  // cadastro
  nome: document.getElementById('nome'),
  idade: document.getElementById('idade'),
  sexo: document.getElementById('sexo'),
  peso: document.getElementById('peso'),
  altura: document.getElementById('altura'),
  cintura: document.getElementById('cintura'),
  quadril: document.getElementById('quadril'),
  atividade: document.getElementById('atividade'),
  observacoes: document.getElementById('observacoes'),
  // dieta
  registroAlimentar: document.getElementById('registro-alimentar'),
  frequencia: document.getElementById('frequencia'),
  preferencias: document.getElementById('preferencias'),
  // bioquímica
  glicemia: document.getElementById('glicemia'),
  colesterol: document.getElementById('colesterol'),
  triglicerideos: document.getElementById('triglicerideos'),
  // resultados
  imc: document.getElementById('imc'),
  imcClass: document.getElementById('imc-class'),
  rcq: document.getElementById('rcq'),
  rcqRisco: document.getElementById('rcq-risco'),
  tmb: document.getElementById('tmb'),
  kcal: document.getElementById('kcal'),
  // ações
  btnCalcular: document.getElementById('btn-calcular'),
  btnSalvar: document.getElementById('btn-salvar'),
  btnNova: document.getElementById('btn-nova'),
  btnLimparHistorico: document.getElementById('btn-limpar-historico'),
  btnExportar: document.getElementById('btn-exportar'),
  // tabela
  tabelaHistoricoBody: document.querySelector('#tabela-historico tbody'),
  // config
  toggleTema: document.getElementById('toggle-tema'),
  fontSize: document.getElementById('font-size')
};

// ===== Visual das badges =====
function setBadgeStyle(el, classificacao) {
  if (!el) return;
  el.style.background = '#e7edf9';
  el.style.color = '#1e3a8a';
  const ok = ['Peso normal', 'Risco reduzido'];
  const warn = ['Abaixo do peso', 'Sobrepeso'];
  const danger = ['Obesidade', 'Maior risco'];
  if (ok.includes(classificacao)) { el.style.background = '#e7f5ea'; el.style.color = '#2e7d32'; }
  else if (warn.includes(classificacao)) { el.style.background = '#fff3e0'; el.style.color = '#b26a00'; }
  else if (danger.includes(classificacao)) { el.style.background = '#fde7e9'; el.style.color = '#b00020'; }
}

// ===== Atualiza resultados =====
function atualizarAntropometria() {
  const peso = parseFloat(els.peso.value);
  const altura = parseFloat(els.altura.value);
  const idade = parseInt(els.idade.value);
  const sexo = els.sexo.value;
  const cintura = parseFloat(els.cintura.value);
  const quadril = parseFloat(els.quadril.value);
  const nivel = els.atividade.value;

  const imcVal = calcIMC(peso, altura);
  const rcqVal = calcRCQ(cintura, quadril);
  const tmbVal = calcTMB(sexo, peso, altura, idade);
  const kcalVal = tmbVal ? tmbVal * fatorAtividade(nivel) : null;

  els.imc.textContent = imcVal ? imcVal.toFixed(2) : '—';
  const classIMC = classificaIMC(imcVal);
  els.imcClass.textContent = classIMC;
  setBadgeStyle(els.imcClass, classIMC);

  els.rcq.textContent = rcqVal ? rcqVal.toFixed(2) : '—';
  const risco = riscoRCQ(rcqVal, sexo);
  els.rcqRisco.textContent = risco;
  setBadgeStyle(els.rcqRisco, risco);

  els.tmb.textContent = tmbVal ? `${Math.round(tmbVal)} kcal` : '—';
  els.kcal.textContent = kcalVal ? `${Math.round(kcalVal)} kcal` : '—';
}

// ===== Helpers =====
function safeNumber(text) {
  if (!text) return null;
  const clean = String(text).replace(/[^\d.-]/g, '');
  const num = parseFloat(clean);
  return Number.isFinite(num) ? num : null;
}
function fmt(v) {
  return v === null || v === undefined || v === '' ? '—' : v;
}
function clean(obj) {
  // substitui undefined por null para evitar erros de SQL NOT NULL sem defaults
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v === undefined ? null : v]));
}

// ===== Coleta =====
function coletarRegistro() {
  return clean({
    data_iso: new Date().toISOString(), // usar snake_case para casar com SQL
    nome: (els.nome.value || '').trim(),
    idade: parseInt(els.idade.value) || null,
    sexo: els.sexo.value || null,
    peso: parseFloat(els.peso.value) || null,
    altura: parseFloat(els.altura.value) || null,
    cintura: parseFloat(els.cintura.value) || null,
    quadril: parseFloat(els.quadril.value) || null,
    atividade: els.atividade.value || 'sedentario',
    observacoes: (els.observacoes.value || '').trim(),
    imc: safeNumber(els.imc.textContent),
    imc_class: els.imcClass.textContent || '—',
    rcq: safeNumber(els.rcq.textContent),
    rcq_risco: els.rcqRisco.textContent || '—',
    tmb: safeNumber(els.tmb.textContent),
    kcal: safeNumber(els.kcal.textContent),
    dieta: (els.registroAlimentar.value || '').trim(),
    frequencia: els.frequencia.value || 'regular',
    preferencias: (els.preferencias.value || '').trim(),
    glicemia: parseFloat(els.glicemia.value) || null,
    colesterol: parseFloat(els.colesterol.value) || null,
    triglicerideos: parseFloat(els.triglicerideos.value) || null
  });
}

// ===== Validação =====
function validarRegistro(registro) {
  if (!registro.nome || !registro.idade || !registro.peso || !registro.altura) {
    alert('Preencha nome, idade, peso e altura antes de salvar.');
    return false;
  }
  return true;
}

// ===== Salvar (POST /avaliacoes) =====
async function salvarAvaliacao() {
  const registro = coletarRegistro();
  if (!validarRegistro(registro)) return;

  try {
    const resp = await fetch(`${API_BASE}/avaliacoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registro)
    });

    if (!resp.ok) {
      const errText = await resp.text();
      console.error('Falha na rota /avaliacoes:', resp.status, errText);
      alert(`Erro ao salvar no banco (HTTP ${resp.status}). Verifique o servidor e a rota /avaliacoes.`);
      return;
    }

    const data = await resp.json();
    alert(data.message || 'Avaliação salva no banco!');

    const historico = storage.get('avaliacoes', []);
    if (currentEditIndex !== null) {
      // mantém a data original no histórico ao editar
      registro.data_iso = historico[currentEditIndex]?.data_iso || registro.data_iso;
      historico[currentEditIndex] = registro;
      currentEditIndex = null;
      els.btnSalvar && (els.btnSalvar.innerHTML = '<i class="fa-solid fa-save"></i> Salvar avaliação completa');
    } else {
      historico.push(registro);
    }
    storage.set('avaliacoes', historico);
    renderHistorico();
  } catch (err) {
    console.error('Erro de rede/CORS:', err);
    alert('Erro ao salvar no banco. Verifique se o servidor está rodando e com CORS habilitado.');
  }
}

// ===== Histórico =====
function renderHistorico() {
  const historico = storage.get('avaliacoes', []);
  els.tabelaHistoricoBody.innerHTML = '';

  historico.forEach((item, index) => {
    const tr = document.createElement('tr');
    const dataBr = item.data_iso
      ? new Date(item.data_iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
      : '—';
    const dietaResumo = item.dieta
      ? (item.dieta.length > 30 ? item.dieta.slice(0, 30) + '…' : item.dieta)
      : '—';

    tr.innerHTML = `
      <td>${dataBr}</td>
      <td>${item.nome || '—'}</td>
      <td>${fmt(item.imc)}</td>
      <td>${item.imc_class || '—'}</td>
      <td>${fmt(item.rcq)}</td>
      <td>${fmt(item.tmb)}</td>
      <td>${fmt(item.kcal)}</td>
      <td>${fmt(item.glicemia)}</td>
      <td>${fmt(item.colesterol)}</td>
      <td>${fmt(item.triglicerideos)}</td>
      <td title="${item.dieta || ''}">${dietaResumo}</td>
      <td>
        <button class="btn edit" data-index="${index}">
          <i class="fa-solid fa-pen"></i> Editar
        </button>
      </td>
    `;
    els.tabelaHistoricoBody.appendChild(tr);
  });

  els.tabelaHistoricoBody.querySelectorAll('.btn.edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = parseInt(btn.getAttribute('data-index'), 10);
      editarAvaliacao(i);
    });
  });
}

// ===== Editar =====
function editarAvaliacao(index) {
  const historico = storage.get('avaliacoes', []);
  const item = historico[index];
  if (!item) return;

  currentEditIndex = index;

  els.nome.value = item.nome || '';
  els.idade.value = item.idade ?? '';
  els.sexo.value = item.sexo || 'masculino';
  els.peso.value = item.peso ?? '';
  els.altura.value = item.altura ?? '';
  els.cintura.value = item.cintura ?? '';
  els.quadril.value = item.quadril ?? '';
  els.atividade.value = item.atividade || 'sedentario';
  els.observacoes.value = item.observacoes || '';

  els.registroAlimentar.value = item.dieta || '';
  els.frequencia.value = item.frequencia || 'regular';
  els.preferencias.value = item.preferencias || '';

  els.glicemia.value = item.glicemia ?? '';
  els.colesterol.value = item.colesterol ?? '';
  els.triglicerideos.value = item.triglicerideos ?? '';

  els.imc.textContent = item.imc ?? '—';
  els.imcClass.textContent = item.imc_class || '—';
  els.rcq.textContent = item.rcq ?? '—';
  els.rcqRisco.textContent = item.rcq_risco || '—';
  els.tmb.textContent = item.tmb ? `${item.tmb} kcal` : '—';
  els.kcal.textContent = item.kcal ? `${item.kcal} kcal` : '—';

  els.btnSalvar && (els.btnSalvar.innerHTML = '<i class="fa-solid fa-save"></i> Atualizar avaliação');

  window.scrollTo({ top: 0, behavior: 'smooth' });
  els.nome && els.nome.focus();
}

// ===== Nova avaliação =====
function novaAvaliacao() {
  els.nome.value = '';
  els.idade.value = '';
  els.sexo.value = 'masculino';
  els.peso.value = '';
  els.altura.value = '';
  els.cintura.value = '';
  els.quadril.value = '';
  els.atividade.value = 'sedentario';
  els.observacoes.value = '';

  els.registroAlimentar.value = '';
  els.frequencia.value = 'regular';
  els.preferencias.value = '';

  els.glicemia.value = '';
  els.colesterol.value = '';
  els.triglicerideos.value = '';

  els.imc.textContent = '—';
  els.imcClass.textContent = '—';
  els.rcq.textContent = '—';
  els.rcqRisco.textContent = '—';
  els.tmb.textContent = '—';
  els.kcal.textContent = '—';

  currentEditIndex = null;
  els.btnSalvar && (els.btnSalvar.innerHTML = '<i class="fa-solid fa-save"></i> Salvar avaliação completa');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== Limpar histórico =====
function limparHistorico() {
  if (!confirm('Tem certeza que deseja limpar todo o histórico?')) return;
  storage.set('avaliacoes', []);
  currentEditIndex = null;
  els.btnSalvar && (els.btnSalvar.innerHTML = '<i class="fa-solid fa-save"></i> Salvar avaliação completa');
  renderHistorico();
}

// ===== Exportar JSON =====
function exportarJSON() {
  const dados = storage.get('avaliacoes', []);
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `historico-nutriapp-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ===== Preferências =====
function aplicarTemaEscuro(escuro) {
  document.documentElement.classList.toggle('dark', !!escuro);
  storage.set('pref_tema_escuro', !!escuro);
}
function aplicarFonte(px) {
  document.documentElement.style.setProperty('font-size', `${px}px`);
  storage.set('pref_font', px);
}

// ===== Inicialização =====
function init() {
  const temaEscuro = storage.get('pref_tema_escuro', false);
  aplicarTemaEscuro(temaEscuro);
  const fonte = storage.get('pref_font', 16);
  aplicarFonte(fonte);
  els.fontSize && (els.fontSize.value = fonte);

  renderHistorico();

  els.btnCalcular && els.btnCalcular.addEventListener('click', () => {
    if (!els.peso.value || !els.altura.value || !els.idade.value) {
      alert('Preencha peso, altura e idade antes de calcular.');
      return;
    }
    atualizarAntropometria();
    alert('Resultados calculados com sucesso!');
  });

  els.btnSalvar && els.btnSalvar.addEventListener('click', salvarAvaliacao);
  els.btnNova && els.btnNova.addEventListener('click', novaAvaliacao);
  els.btnLimparHistorico && els.btnLimparHistorico.addEventListener('click', limparHistorico);
  els.btnExportar && els.btnExportar.addEventListener('click', exportarJSON);

  els.toggleTema && els.toggleTema.addEventListener('click', () => {
    const atual = storage.get('pref_tema_escuro', false);
    aplicarTemaEscuro(!atual);
  });
  els.fontSize && els.fontSize.addEventListener('input', (e) => {
    aplicarFonte(parseInt(e.target.value, 10));
  });
}
document.addEventListener('DOMContentLoaded', init);
