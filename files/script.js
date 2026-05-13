/**
 * HeartCare Pet — script.js
 * Lógica principal do aplicativo educativo sobre Dirofilariose
 * 
 * Estrutura:
 *  1. Navegação entre telas (SPA)
 *  2. Módulo: Sintomas (checklist interativo + alerta)
 *  3. Módulo: Teste de Risco (quiz + resultado)
 *  4. Módulo: Lembrete Mensal (localStorage)
 *  5. Persistência de dados (localStorage)
 *  6. Bottom Nav sincronização
 */

'use strict';

// ════════════════════════════════════════════════
// 1. NAVEGAÇÃO — SPA (Single Page App)
// ════════════════════════════════════════════════

/** Exibe a tela com o ID especificado e oculta todas as demais */
function showScreen(targetId) {
  const allScreens = document.querySelectorAll('.screen');
  const targetScreen = document.getElementById(targetId);

  if (!targetScreen) {
    console.warn(`[HeartCare] Tela não encontrada: ${targetId}`);
    return;
  }

  // Oculta todas as telas
  allScreens.forEach(screen => {
    screen.classList.remove('active');
  });

  // Ativa a tela alvo
  targetScreen.classList.add('active');

  // Rola para o topo suavemente
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Atualiza a Bottom Nav
  syncBottomNav(targetId);

  // Salva a última tela visitada
  localStorage.setItem('hcp_last_screen', targetId);
}

/** Inicializa todos os botões de navegação */
function initNavigation() {
  // Seleciona todos os elementos com data-target (botões de nav e back)
  const navTriggers = document.querySelectorAll('[data-target]');

  navTriggers.forEach(trigger => {
    trigger.addEventListener('click', () => {
      const target = trigger.dataset.target;
      showScreen(target);
    });
  });
}

// ════════════════════════════════════════════════
// 2. BOTTOM NAV — Sincronização de estado ativo
// ════════════════════════════════════════════════

/** Atualiza qual botão da Bottom Nav está ativo */
function syncBottomNav(activeScreenId) {
  const navBtns = document.querySelectorAll('.bnav-btn');

  navBtns.forEach(btn => {
    const target = btn.dataset.target;
    btn.classList.toggle('active', target === activeScreenId);
  });
}

// ════════════════════════════════════════════════
// 3. MÓDULO SINTOMAS — Checklist interativo
// ════════════════════════════════════════════════

const SYMPTOM_THRESHOLDS = {
  medium: 2,  // 2+ sintomas → alerta médio
  high:   4,  // 4+ sintomas → alerta alto
};

const ALERT_MESSAGES = {
  medium: {
    title: '⚠️ Atenção!',
    message: 'Seu pet pode estar em risco. Marque uma consulta veterinária para avaliação preventiva.'
  },
  high: {
    title: '🚨 Alto Risco!',
    message: 'Seu pet apresenta vários sinais de alerta. Procure um veterinário IMEDIATAMENTE para avaliação.'
  }
};

/** Inicializa o módulo de sintomas */
function initSymptoms() {
  const checkboxes  = document.querySelectorAll('#symptom-checklist input[type="checkbox"]');
  const counterEl   = document.getElementById('symptom-count');
  const alertEl     = document.getElementById('symptom-alert');
  const alertTitle  = document.getElementById('alert-title');
  const alertMsg    = document.getElementById('alert-message');

  // Restaura estado salvo
  const savedSymptoms = JSON.parse(localStorage.getItem('hcp_symptoms') || '{}');

  checkboxes.forEach(checkbox => {
    const symptomKey = checkbox.id;

    // Restaura checkbox salvo
    if (savedSymptoms[symptomKey]) {
      checkbox.checked = true;
    }

    checkbox.addEventListener('change', () => {
      updateSymptomUI(checkboxes, counterEl, alertEl, alertTitle, alertMsg);
    });
  });

  // Atualiza UI com estado restaurado
  updateSymptomUI(checkboxes, counterEl, alertEl, alertTitle, alertMsg);
}

/** Atualiza contagem, alerta e persiste dados de sintomas */
function updateSymptomUI(checkboxes, counterEl, alertEl, alertTitle, alertMsg) {
  let count = 0;
  const state = {};

  checkboxes.forEach(cb => {
    if (cb.checked) count++;
    state[cb.id] = cb.checked;
  });

  // Atualiza contador com animação
  counterEl.textContent = count;
  counterEl.style.transform = 'scale(1.3)';
  setTimeout(() => { counterEl.style.transform = 'scale(1)'; }, 200);

  // Determina nível de alerta
  if (count >= SYMPTOM_THRESHOLDS.high) {
    showSymptomAlert(alertEl, alertTitle, alertMsg, 'high');
  } else if (count >= SYMPTOM_THRESHOLDS.medium) {
    showSymptomAlert(alertEl, alertTitle, alertMsg, 'medium');
  } else {
    hideSymptomAlert(alertEl);
  }

  // Persiste no localStorage
  localStorage.setItem('hcp_symptoms', JSON.stringify(state));
}

/** Exibe o alerta de sintomas com o nível adequado */
function showSymptomAlert(alertEl, titleEl, msgEl, level) {
  const data = ALERT_MESSAGES[level];

  alertEl.classList.remove('hidden', 'level-medium', 'level-high');
  alertEl.classList.add(`level-${level}`);
  titleEl.textContent = data.title;
  msgEl.textContent   = data.message;

  // Re-trigger animation
  alertEl.style.animation = 'none';
  requestAnimationFrame(() => {
    alertEl.style.animation = '';
  });
}

/** Oculta o alerta de sintomas */
function hideSymptomAlert(alertEl) {
  alertEl.classList.add('hidden');
  alertEl.classList.remove('level-medium', 'level-high');
}

// ════════════════════════════════════════════════
// 4. MÓDULO TESTE DE RISCO — Quiz interativo
// ════════════════════════════════════════════════

/**
 * Sistema de pontuação:
 * Cada resposta gera pontos de risco (0, 1 ou 2)
 * Total máximo: 8 pontos (4 perguntas × 2 pontos)
 * 
 * 0–2 → Baixo
 * 3–5 → Médio  
 * 6–8 → Alto
 */
const RISK_SCORES = {
  // q1: usa antiparasitário?
  q1: { yes: 0, sometimes: 1, no: 2 },
  // q2: vive em área com mosquitos?
  q2: { no: 0, sometimes: 1, yes: 2 },
  // q3: já foi testado?
  q3: { yes: 0, old: 1, no: 2 },
  // q4: passa tempo ao ar livre?
  q4: { no: 0, sometimes: 1, yes: 2 },
};

const RISK_RESULTS = {
  low: {
    emoji:   '🟢',
    label:   'Baixo',
    css:     'low',
    gauge:   '25%',
    gaugeColor: '#059669',
    message: 'Ótimo! Seu pet parece bem protegido. Continue com o antiparasitário mensal e as consultas regulares para manter a proteção em dia.'
  },
  medium: {
    emoji:   '🟡',
    label:   'Médio',
    css:     'medium',
    gauge:   '60%',
    gaugeColor: '#D97706',
    message: 'Atenção: há alguns fatores de risco presentes. Converse com seu veterinário para revisar o protocolo preventivo do seu pet.'
  },
  high: {
    emoji:   '🔴',
    label:   'Alto',
    css:     'high',
    gauge:   '92%',
    gaugeColor: '#E53E3E',
    message: '⚠️ Risco elevado identificado! Consulte um veterinário imediatamente para realizar o teste de antígeno e avaliar a necessidade de prevenção urgente.'
  }
};

/** Estado atual do quiz */
let quizAnswers = {};

/** Inicializa o módulo do quiz de risco */
function initRiskQuiz() {
  const quizBtns = document.querySelectorAll('.quiz-btn');
  const resetBtn = document.getElementById('reset-quiz');

  // Restaura respostas salvas
  const savedAnswers = JSON.parse(localStorage.getItem('hcp_quiz') || '{}');
  if (Object.keys(savedAnswers).length > 0) {
    quizAnswers = savedAnswers;
    restoreQuizAnswers();
  }

  quizBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const question = btn.dataset.question;
      const value    = btn.dataset.value;

      handleQuizAnswer(question, value);
    });
  });

  // Botão de reset
  if (resetBtn) {
    resetBtn.addEventListener('click', resetQuiz);
  }
}

/** Processa uma resposta do quiz */
function handleQuizAnswer(question, value) {
  quizAnswers[question] = value;

  // Atualiza visual dos botões
  const groupBtns = document.querySelectorAll(`.quiz-btn[data-question="${question}"]`);
  groupBtns.forEach(btn => {
    btn.classList.remove('selected-yes', 'selected-no', 'selected-sometimes', 'selected-old');
    btn.removeAttribute('disabled');

    if (btn.dataset.value === value) {
      btn.classList.add(`selected-${value}`);
    }
    btn.setAttribute('disabled', 'true');
  });

  // Marca o card como respondido
  const card = groupBtns[0]?.closest('.quiz-card');
  if (card) card.classList.add('answered');

  // Salva no localStorage
  localStorage.setItem('hcp_quiz', JSON.stringify(quizAnswers));

  // Se todas as perguntas foram respondidas, mostra resultado
  const totalQuestions = document.querySelectorAll('.quiz-options').length;
  if (Object.keys(quizAnswers).length === totalQuestions) {
    setTimeout(() => showRiskResult(), 400);
  }
}

/** Restaura visualmente as respostas salvas */
function restoreQuizAnswers() {
  Object.entries(quizAnswers).forEach(([question, value]) => {
    const groupBtns = document.querySelectorAll(`.quiz-btn[data-question="${question}"]`);
    groupBtns.forEach(btn => {
      btn.setAttribute('disabled', 'true');
      if (btn.dataset.value === value) {
        btn.classList.add(`selected-${value}`);
      }
    });
    const card = groupBtns[0]?.closest('.quiz-card');
    if (card) card.classList.add('answered');
  });

  // Mostra resultado se completo
  const totalQuestions = document.querySelectorAll('.quiz-options').length;
  if (Object.keys(quizAnswers).length === totalQuestions) {
    showRiskResult();
  }
}

/** Calcula e exibe o resultado do teste de risco */
function showRiskResult() {
  let totalScore = 0;

  // Soma pontuação
  Object.entries(quizAnswers).forEach(([question, value]) => {
    const score = RISK_SCORES[question]?.[value] ?? 0;
    totalScore += score;
  });

  // Determina nível
  let level;
  if (totalScore <= 2)      level = 'low';
  else if (totalScore <= 5) level = 'medium';
  else                      level = 'high';

  const result = RISK_RESULTS[level];

  // Atualiza UI
  const resultEl   = document.getElementById('risk-result');
  const gaugeEl    = document.getElementById('risk-gauge-fill');
  const emojiEl    = document.getElementById('risk-emoji');
  const levelEl    = document.getElementById('risk-level');
  const messageEl  = document.getElementById('risk-message');

  resultEl.classList.remove('hidden');
  emojiEl.textContent  = result.emoji;
  levelEl.textContent  = result.label;
  levelEl.className    = `risk-level ${result.css}`;
  messageEl.textContent = result.message;

  // Animação da barra
  gaugeEl.style.width = '0%';
  gaugeEl.style.background = result.gaugeColor;
  setTimeout(() => { gaugeEl.style.width = result.gauge; }, 100);

  // Rola até o resultado
  setTimeout(() => {
    resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 200);

  // Salva resultado
  localStorage.setItem('hcp_risk_result', level);
}

/** Reinicia o quiz */
function resetQuiz() {
  quizAnswers = {};
  localStorage.removeItem('hcp_quiz');
  localStorage.removeItem('hcp_risk_result');

  // Reseta botões
  const allQuizBtns = document.querySelectorAll('.quiz-btn');
  allQuizBtns.forEach(btn => {
    btn.classList.remove('selected-yes', 'selected-no', 'selected-sometimes', 'selected-old');
    btn.removeAttribute('disabled');
  });

  // Reseta cards
  document.querySelectorAll('.quiz-card').forEach(card => {
    card.classList.remove('answered');
  });

  // Oculta resultado
  const resultEl = document.getElementById('risk-result');
  if (resultEl) resultEl.classList.add('hidden');

  // Rola ao topo da seção
  document.getElementById('quiz-container')?.scrollIntoView({ behavior: 'smooth' });
}

// ════════════════════════════════════════════════
// 5. MÓDULO LEMBRETE MENSAL — localStorage
// ════════════════════════════════════════════════

/** Inicializa o lembrete mensal */
function initReminder() {
  const reminderBtn    = document.getElementById('btn-reminder');
  const reminderStatus = document.getElementById('reminder-status');

  if (!reminderBtn) return;

  // Verifica se lembrete já está ativo
  const reminderData = JSON.parse(localStorage.getItem('hcp_reminder') || 'null');
  if (reminderData?.active) {
    updateReminderUI(reminderBtn, reminderStatus, reminderData);
  }

  reminderBtn.addEventListener('click', () => {
    toggleReminder(reminderBtn, reminderStatus);
  });
}

/** Ativa ou desativa o lembrete mensal */
function toggleReminder(btn, statusEl) {
  const existing = JSON.parse(localStorage.getItem('hcp_reminder') || 'null');

  if (existing?.active) {
    // Desativa
    localStorage.removeItem('hcp_reminder');
    btn.textContent = '🔔 Ativar lembrete mensal';
    statusEl.textContent = 'Ative o lembrete para nunca esquecer a dose do antiparasitário!';
    statusEl.style.opacity = '0.9';
  } else {
    // Ativa
    const now  = new Date();
    const next = new Date(now);
    next.setMonth(next.getMonth() + 1);

    const data = {
      active: true,
      activatedAt: now.toISOString(),
      nextReminder: next.toISOString(),
    };

    localStorage.setItem('hcp_reminder', JSON.stringify(data));
    updateReminderUI(btn, statusEl, data);

    // Feedback visual
    btn.style.transform = 'scale(0.95)';
    setTimeout(() => { btn.style.transform = ''; }, 150);

    alert(
      '✅ Lembrete ativado!\n\n' +
      '📅 Próxima dose: ' + next.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }) + '\n\n' +
      'Dica: Marque também no calendário do seu celular para garantir!\n' +
      'Consulte sempre seu veterinário sobre o medicamento correto.'
    );
  }
}

/** Atualiza a UI do lembrete com os dados salvos */
function updateReminderUI(btn, statusEl, data) {
  const nextDate = new Date(data.nextReminder);
  const formatted = nextDate.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  btn.textContent = '🔕 Cancelar lembrete';
  statusEl.innerHTML = `✅ Lembrete <strong>ativo</strong>! Próxima dose: <strong>${formatted}</strong>`;
}

// ════════════════════════════════════════════════
// 6. MÓDULO DIAGRAMA CIRCULAR — CICLO
// ════════════════════════════════════════════════

const CYCLE_STAGES = [
  {
    label:     'L1',
    emoji:     '🐕',
    title:     'Cão Infectado',
    color:     '#2563EB',
    colorPale: '#DBEAFE',
    trackPct:  0.2,   // 20% da trilha preenchida
    desc:      'Um cão com dirofilariose possui microfilárias (larvas L1 microscópicas) circulando no sangue. Ao picar esse cão, o mosquito ingere as larvas junto com o sangue.',
  },
  {
    label:     'L2',
    emoji:     '🦟',
    title:     'Larvas se Desenvolvem no Mosquito',
    color:     '#D97706',
    colorPale: '#FEF3C7',
    trackPct:  0.4,
    desc:      'Dentro do mosquito (Culex spp. e outros), as microfilárias L1 amadurecem para L2 em poucos dias. O processo ocorre nos tubos de Malpighi do inseto.',
  },
  {
    label:     'L3',
    emoji:     '🦟',
    title:     'Fase Infectante — Mosquito pica novo cão',
    color:     '#E53E3E',
    colorPale: '#FEE2E2',
    trackPct:  0.6,
    desc:      'Em 10 a 14 dias as larvas atingem o estágio L3, a fase infectante. O mosquito pica um cão saudável e deposita as larvas L3 na pele durante a picada.',
  },
  {
    label:     'L4',
    emoji:     '🐕',
    title:     'Migração no Novo Cão',
    color:     '#059669',
    colorPale: '#D1FAE5',
    trackPct:  0.8,
    desc:      'No novo hospedeiro, as larvas L3 penetram pela pele, entram na corrente sanguínea e evoluem para L4. Continuam migrando em direção ao coração e pulmões por cerca de 6 meses.',
  },
  {
    label:     'L5',
    emoji:     '🫀',
    title:     'Vermes Adultos no Coração',
    color:     '#7C3AED',
    colorPale: '#EDE9FE',
    trackPct:  1.0,
    desc:      'As larvas L4 chegam ao coração direito e artérias pulmonares, crescem até vermes adultos (L5) de até 30 cm. Vivem 5–7 anos, atingem maturidade sexual e liberam microfilárias — reiniciando o ciclo.',
  },
];

/** Estágio atual selecionado no diagrama */
let cycleActiveStage = null;

/** Inicializa o módulo do diagrama de ciclo */
function initCycleDiagram() {
  const nodes = document.querySelectorAll('.cycle-node');
  if (!nodes.length) return;

  nodes.forEach(node => {
    node.addEventListener('click', () => {
      const idx = parseInt(node.dataset.stage, 10);
      selectCycleStage(idx);
    });
  });

  // Botões prev/next
  document.getElementById('cycle-prev-btn')?.addEventListener('click', () => {
    if (cycleActiveStage === null) return;
    const prev = (cycleActiveStage - 1 + CYCLE_STAGES.length) % CYCLE_STAGES.length;
    selectCycleStage(prev);
  });
  document.getElementById('cycle-next-btn')?.addEventListener('click', () => {
    if (cycleActiveStage === null) return;
    const next = (cycleActiveStage + 1) % CYCLE_STAGES.length;
    selectCycleStage(next);
  });
}

/** Seleciona e exibe um estágio do ciclo */
function selectCycleStage(idx) {
  const stage   = CYCLE_STAGES[idx];
  const nodes   = document.querySelectorAll('.cycle-node');
  const CIRCUM  = 628; // 2π × r100

  cycleActiveStage = idx;

  // ── Atualiza nós ──
  nodes.forEach((n, i) => {
    n.classList.toggle('active', i === idx);
    // Cor de fundo do nó ativo
    n.style.background    = i === idx ? stage.colorPale : '';
    n.style.borderColor   = i === idx ? stage.color     : '';
  });

  // ── Trilha colorida ──
  const trackEl = document.getElementById('cycle-track-active');
  if (trackEl) {
    const filled = Math.round(CIRCUM * stage.trackPct);
    trackEl.style.strokeDashoffset = CIRCUM - filled;
    trackEl.style.stroke = stage.color;
  }

  // ── Centro ──
  const centerIcon = document.getElementById('cycle-center-icon');
  const centerHint = document.getElementById('cycle-center-hint');
  if (centerIcon) centerIcon.textContent = stage.emoji;
  if (centerHint) centerHint.textContent = stage.label;

  // ── Painel de detalhes ──
  const emptyEl  = document.getElementById('cycle-detail-empty');
  const cardEl   = document.getElementById('cycle-detail-card');
  if (emptyEl) emptyEl.classList.add('hidden');
  if (cardEl)  cardEl.classList.remove('hidden');

  document.getElementById('cycle-detail-emoji').textContent  = stage.emoji;
  document.getElementById('cycle-detail-badge').textContent  = stage.label;
  document.getElementById('cycle-detail-badge').style.background = stage.color;
  document.getElementById('cycle-detail-title').textContent  = stage.title;
  document.getElementById('cycle-detail-desc').textContent   = stage.desc;
  if (cardEl) cardEl.style.borderColor = stage.color;

  // ── Dots de navegação ──
  const dotsEl = document.getElementById('cycle-nav-dots');
  if (dotsEl) {
    dotsEl.innerHTML = '';
    CYCLE_STAGES.forEach((_, i) => {
      const dot = document.createElement('span');
      dot.className = 'cycle-nav-dot' + (i === idx ? ' active' : '');
      dot.style.background = i === idx ? stage.color : '';
      dotsEl.appendChild(dot);
    });
  }

  // ── Re-trigger animação do card ──
  if (cardEl) {
    cardEl.style.animation = 'none';
    requestAnimationFrame(() => { cardEl.style.animation = ''; });
  }
}

// ════════════════════════════════════════════════
// 7. MÓDULO QUIZ DE CONHECIMENTO
// ════════════════════════════════════════════════

const KQUIZ_QUESTIONS = [
  {
    emoji: '🦟',
    question: 'Como a dirofilariose é transmitida para os cães?',
    options: [
      'Contato direto entre cães doentes e saudáveis',
      'Picada de mosquito infectado',
      'Água ou comida contaminada',
      'Pelo ar, em ambientes fechados',
    ],
    correct: 1,
    explanation: 'O mosquito (Culex spp.) é o intermediário obrigatório. Ele pica um cão infectado e deposita as larvas em um cão saudável na próxima picada.',
  },
  {
    emoji: '🫀',
    question: 'Onde o verme Dirofilaria immitis vive no corpo do cão?',
    options: [
      'No fígado e rins',
      'No intestino delgado',
      'No coração direito e artérias pulmonares',
      'Na pele e tecido subcutâneo',
    ],
    correct: 2,
    explanation: 'Os vermes adultos se alojam no coração direito e nas artérias pulmonares, podendo viver por 5 a 7 anos no hospedeiro.',
  },
  {
    emoji: '📏',
    question: 'Qual o tamanho que o verme adulto pode atingir?',
    options: [
      'Até 5 cm',
      'Até 15 cm',
      'Até 30 cm',
      'Até 50 cm',
    ],
    correct: 2,
    explanation: 'O Dirofilaria immitis é um verme filiforme que pode atingir até 30 cm de comprimento — impressionante e muito perigoso!',
  },
  {
    emoji: '💊',
    question: 'Qual a frequência correta do antiparasitário preventivo?',
    options: [
      'Uma vez por ano',
      'A cada 6 meses',
      'Mensalmente',
      'Apenas no verão',
    ],
    correct: 2,
    explanation: 'O antiparasitário preventivo deve ser administrado mensalmente para garantir proteção contínua contra a dirofilariose.',
  },
  {
    emoji: '🩺',
    question: 'Qual exame detecta vermes adultos com alta precisão?',
    options: [
      'Hemograma completo',
      'Teste de antígeno',
      'Exame de urina',
      'Raio-X simples',
    ],
    correct: 1,
    explanation: 'O teste de antígeno detecta proteínas produzidas pelos vermes adultos fêmeas, sendo o método mais preciso de diagnóstico.',
  },
  {
    emoji: '⏱️',
    question: 'Em quanto tempo as larvas amadurecem dentro do mosquito?',
    options: [
      '1 a 2 dias',
      '10 a 14 dias',
      '1 mês',
      '6 meses',
    ],
    correct: 1,
    explanation: 'Dentro do mosquito, as microfilárias levam de 10 a 14 dias para amadurecer até larvas infectantes (L3), prontas para infectar um novo hospedeiro.',
  },
  {
    emoji: '🐱',
    question: 'Sobre gatos e dirofilariose, qual afirmação é correta?',
    options: [
      'Gatos são completamente imunes à doença',
      'Gatos têm maior risco que cães',
      'Gatos podem ser infectados, mas com menor frequência',
      'Gatos transmitem a doença para cães',
    ],
    correct: 2,
    explanation: 'Gatos podem ser infectados, mas os cães são os hospedeiros naturais e estão em maior risco. Em gatos, costuma haver menos vermes.',
  },
  {
    emoji: '🚨',
    question: 'Qual sintoma indica dirofilariose em estágio mais avançado?',
    options: [
      'Tosse leve ocasional',
      'Cansaço após exercícios intensos',
      'Barriga distendida por acúmulo de líquido',
      'Perda leve de apetite',
    ],
    correct: 2,
    explanation: 'A barriga distendida (ascite) indica acúmulo de líquido abdominal, sinal de doença cardiovascular grave e estágio avançado.',
  },
];

const KQUIZ_BADGES = [
  { min: 0, max: 3, emoji: '📚', label: 'Iniciante',        color: '#E53E3E', desc: 'Ainda há muito a aprender! Explore as seções do site para proteger melhor o seu pet.' },
  { min: 4, max: 5, emoji: '🐾', label: 'Em Progresso',     color: '#D97706', desc: 'Você já sabe o básico! Revise as seções de prevenção e sintomas para completar seu conhecimento.' },
  { min: 6, max: 7, emoji: '🛡️', label: 'Guardião do Pet',  color: '#059669', desc: 'Ótimo! Você está bem informado sobre como proteger o coração do seu melhor amigo.' },
  { min: 8, max: 8, emoji: '🏆', label: 'Expert HeartCare', color: '#7C3AED', desc: 'Parabéns! Você domina o tema. Seu pet tem um guardião de verdade!' },
];

/** Estado interno do quiz de conhecimento */
let kquizState = {
  fase: 'intro',   // 'intro' | 'quiz' | 'resultado'
  atual: 0,
  respostas: [],   // true/false por questão
  selecionada: null,
};

/** Inicializa o módulo do quiz de conhecimento */
function initKnowledgeQuiz() {
  const startBtn = document.getElementById('kquiz-start-btn');
  const nextBtn  = document.getElementById('kquiz-next-btn');
  const resetBtn = document.getElementById('kquiz-reset-btn');

  if (startBtn) startBtn.addEventListener('click', startKnowledgeQuiz);
  if (nextBtn)  nextBtn.addEventListener('click', nextKnowledgeQuestion);
  if (resetBtn) resetBtn.addEventListener('click', resetKnowledgeQuiz);
}

/** Inicia o quiz */
function startKnowledgeQuiz() {
  kquizState = { fase: 'quiz', atual: 0, respostas: [], selecionada: null };

  document.getElementById('kquiz-intro').classList.add('hidden');
  document.getElementById('kquiz-result').classList.add('hidden');
  document.getElementById('kquiz-question').classList.remove('hidden');

  renderKnowledgeQuestion();
}

/** Renderiza a pergunta atual */
function renderKnowledgeQuestion() {
  const q       = KQUIZ_QUESTIONS[kquizState.atual];
  const total   = KQUIZ_QUESTIONS.length;
  const score   = kquizState.respostas.filter(Boolean).length;
  const pct     = (kquizState.atual / total) * 100;
  const letters = ['A', 'B', 'C', 'D'];

  // Progresso
  document.getElementById('kquiz-progress-label').textContent = `Pergunta ${kquizState.atual + 1} de ${total}`;
  document.getElementById('kquiz-score-label').textContent    = `✅ ${score} correta${score !== 1 ? 's' : ''}`;
  document.getElementById('kquiz-progress-fill').style.width  = pct + '%';

  // Pergunta
  document.getElementById('kquiz-q-emoji').textContent = q.emoji;
  document.getElementById('kquiz-q-text').textContent  = q.question;

  // Opções
  const optionsEl = document.getElementById('kquiz-options');
  optionsEl.innerHTML = '';
  q.options.forEach((text, idx) => {
    const btn = document.createElement('button');
    btn.className = 'kquiz-opt-btn';
    btn.innerHTML = `
      <span class="kquiz-opt-letter">${letters[idx]}</span>
      <span class="kquiz-opt-text">${text}</span>
      <span class="kquiz-opt-mark"></span>
    `;
    btn.addEventListener('click', () => selectKnowledgeAnswer(idx));
    optionsEl.appendChild(btn);
  });

  // Oculta explicação e botão avançar
  document.getElementById('kquiz-explanation').classList.add('hidden');
  const nextBtn = document.getElementById('kquiz-next-btn');
  nextBtn.classList.add('hidden');
  kquizState.selecionada = null;
}

/** Processa a seleção de uma resposta */
function selectKnowledgeAnswer(idx) {
  if (kquizState.selecionada !== null) return;
  kquizState.selecionada = idx;

  const q       = KQUIZ_QUESTIONS[kquizState.atual];
  const correta = idx === q.correct;
  const buttons = document.querySelectorAll('.kquiz-opt-btn');

  // Feedback visual nas opções
  buttons.forEach((btn, i) => {
    btn.setAttribute('disabled', 'true');
    const mark = btn.querySelector('.kquiz-opt-mark');
    if (i === q.correct) {
      btn.classList.add('kquiz-correct');
      mark.textContent = '✅';
    } else if (i === idx && !correta) {
      btn.classList.add('kquiz-wrong');
      mark.textContent = '❌';
    }
  });

  // Salva resposta
  kquizState.respostas.push(correta);

  // Exibe explicação
  const explicacaoEl = document.getElementById('kquiz-explanation');
  document.getElementById('kquiz-explanation-title').textContent = correta ? '✅ Correto!' : '❌ Incorreto!';
  document.getElementById('kquiz-explanation-text').textContent  = q.explanation;
  explicacaoEl.classList.remove('hidden');

  // Atualiza e exibe botão avançar
  const nextBtn  = document.getElementById('kquiz-next-btn');
  const isUltima = kquizState.atual + 1 >= KQUIZ_QUESTIONS.length;
  nextBtn.textContent = isUltima ? 'Ver Resultado 🏁' : 'Próxima Pergunta →';
  nextBtn.classList.remove('hidden');

  // Atualiza placar no header
  const score = kquizState.respostas.filter(Boolean).length;
  document.getElementById('kquiz-score-label').textContent = `✅ ${score} correta${score !== 1 ? 's' : ''}`;
}

/** Avança para a próxima pergunta ou exibe resultado */
function nextKnowledgeQuestion() {
  kquizState.atual++;

  if (kquizState.atual < KQUIZ_QUESTIONS.length) {
    renderKnowledgeQuestion();
    document.getElementById('screen-quiz')
      .querySelector('.screen-body')
      .scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    showKnowledgeResult();
  }
}

/** Calcula e exibe o resultado final */
function showKnowledgeResult() {
  const score = kquizState.respostas.filter(Boolean).length;
  const total = KQUIZ_QUESTIONS.length;
  const pct   = Math.round((score / total) * 100);
  const badge = KQUIZ_BADGES.find(b => score >= b.min && score <= b.max);

  // Oculta pergunta, exibe resultado
  document.getElementById('kquiz-question').classList.add('hidden');
  const resultEl = document.getElementById('kquiz-result');
  resultEl.classList.remove('hidden');

  // Preenche resultado
  document.getElementById('kquiz-result-emoji').textContent  = badge.emoji;
  document.getElementById('kquiz-result-badge').textContent  = badge.label;
  document.getElementById('kquiz-result-badge').style.background = badge.color;
  document.getElementById('kquiz-result-score').textContent  = `Você acertou ${score} de ${total} perguntas`;
  document.getElementById('kquiz-result-desc').textContent   = badge.desc;
  document.getElementById('kquiz-result-pct').textContent    = pct + '%';

  // Barra animada
  const barFill = document.getElementById('kquiz-result-bar-fill');
  barFill.style.width      = '0%';
  barFill.style.background = badge.color;
  setTimeout(() => { barFill.style.width = pct + '%'; }, 100);

  // Grid de resumo
  const grid = document.getElementById('kquiz-resume-grid');
  grid.innerHTML = '';
  KQUIZ_QUESTIONS.forEach((q, i) => {
    const item = document.createElement('div');
    item.className = 'kquiz-resume-item';
    const acertou = kquizState.respostas[i];
    item.style.background = acertou ? 'var(--green-pale)' : 'var(--coral-pale)';
    item.title = q.question;
    item.innerHTML = `${acertou ? '✅' : '❌'} ${q.emoji}`;
    grid.appendChild(item);
  });

  // Rola ao topo
  window.scrollTo({ top: 0, behavior: 'smooth' });
  kquizState.fase = 'resultado';
}

/** Reinicia o quiz de conhecimento */
function resetKnowledgeQuiz() {
  kquizState = { fase: 'intro', atual: 0, respostas: [], selecionada: null };

  document.getElementById('kquiz-result').classList.add('hidden');
  document.getElementById('kquiz-question').classList.add('hidden');
  document.getElementById('kquiz-intro').classList.remove('hidden');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ════════════════════════════════════════════════
// 8. INICIALIZAÇÃO
// ════════════════════════════════════════════════

/** Ponto de entrada da aplicação */
function init() {
  // Inicializa navegação
  initNavigation();

  // Inicializa módulos
  initSymptoms();
  initRiskQuiz();
  initReminder();
  initCycleDiagram();
  initKnowledgeQuiz();

  // Restaura última tela visitada (opcional — comente se preferir sempre iniciar na home)
  // const lastScreen = localStorage.getItem('hcp_last_screen');
  // if (lastScreen && document.getElementById(lastScreen)) {
  //   showScreen(lastScreen);
  // }

  // Garante que home está ativa na inicialização
  showScreen('screen-home');

  console.log('✅ HeartCare Pet inicializado com sucesso!');
}

// Aguarda o DOM estar pronto
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
