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
// 6. INICIALIZAÇÃO
// ════════════════════════════════════════════════

/** Ponto de entrada da aplicação */
function init() {
  // Inicializa navegação
  initNavigation();

  // Inicializa módulos
  initSymptoms();
  initRiskQuiz();
  initReminder();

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
