// CONFIGURAÇÕES GERAIS
const TEMP_REAL = 500.0;
const TOLERANCIA = 10.0;

// ESTADO DOS SENSORES
// false = Funcionando bem
// true = Falha injetada
let faults = {
    A: false,
    B: false,
    C: false
};

// Controle de Reintegração (se está recuperando H-State)
let recovering = {
    A: false,
    B: false,
    C: false
};

// --- FUNÇÕES AUXILIARES ---

// Adicionar mensagem ao Log do Operador
function adicionarLog(mensagem) {
    const lista = document.getElementById('system-logs');
    if (!lista) return;

    const item = document.createElement('li');
    let hora = new Date().toLocaleTimeString();
    item.innerText = `[${hora}] ${mensagem}`;

    // Adiciona no topo
    lista.insertBefore(item, lista.firstChild);

    // Limite de logs para não travar a tela
    if (lista.children.length > 50) {
        lista.removeChild(lista.lastChild);
    }
}

// Gerar leitura dos sensores
function lerSensor(sensorId) {
    // Se estiver falhando
    if (faults[sensorId]) {
        // Retorna valor absurdo (Babbling Idiot / Falha de Valor)
        return (Math.random() * 3000) + 2000;
    }
    // Se estiver em recuperação (H-State)
    else if (recovering[sensorId]) {
        return null; // Não produz dado válido ainda
    }
    // Se estiver normal
    else {
        let ruido = (Math.random() * 4) - 2;
        return TEMP_REAL + ruido;
    }
}

// --- CONTROLE DE FALHAS E REINTEGRAÇÃO ---

function toggleFault(sensorId) {
    const box = document.getElementById(`box-${sensorId.toLowerCase()}`);
    const btn = document.getElementById(`btn-${sensorId.toLowerCase()}`);
    const statusDiv = document.getElementById(`status-${sensorId.toLowerCase()}`);

    // Se o sensor está em reintegração, não faz nada
    if (recovering[sensorId]) return;

    if (!faults[sensorId]) {
        // --- INJETAR FALHA ---
        faults[sensorId] = true;

        // Atualiza Visual
        box.classList.add('sensor-fault');
        btn.innerText = "REPARAR SENSOR";
        btn.style.backgroundColor = "#44aa44"; // Verde para convidar ao reparo
        statusDiv.innerText = "ERRO - VALOR INVÁLIDO";

        adicionarLog(`⚠️ ALERTA: Sensor ${sensorId} apresentou falha crítica!`);
    } else {
        // --- INICIAR REPARO (REINTEGRAÇÃO) ---
        // Aqui simulamos o conceito de H-State e Ground State do Kopetz

        faults[sensorId] = false; // Tira o erro lógico
        recovering[sensorId] = true; // Entra em modo de recuperação

        // Visual de "Carregando"
        box.classList.remove('sensor-fault');
        box.classList.add('sensor-sync');

        btn.disabled = true;
        btn.innerText = "Recuperando H-State...";
        statusDiv.innerText = "SINCRONIZANDO...";

        document.getElementById(`val-${sensorId.toLowerCase()}`).innerText = "---";

        adicionarLog(`🔄 INFO: Iniciando reintegração do Sensor ${sensorId}... (Copiando H-State)`);

        // Simula o tempo necessário para copiar o estado dos vizinhos (3 segundos)
        setTimeout(() => {
            recovering[sensorId] = false;
            box.classList.remove('sensor-sync');

            btn.innerText = "INJETAR FALHA";
            btn.style.backgroundColor = "#ff4444";
            btn.disabled = false;
            statusDiv.innerText = "OK";

            adicionarLog(`✅ SUCESSO: Sensor ${sensorId} reintegrado e operacional.`);
        }, 3000);
    }
}

// --- LÓGICA TMR (Executada a cada segundo) ---

function executarTMR(valA, valB, valC) {
    const voterBox = document.getElementById('voter-box');
    const systemMsg = document.getElementById('system-msg');

    // Filtra apenas valores numéricos (ignora sensores em recuperação que retornam null)
    let leituras = [];
    if (typeof valA === 'number') leituras.push(valA);
    if (typeof valB === 'number') leituras.push(valB);
    if (typeof valC === 'number') leituras.push(valC);

    // Precisa de pelo menos 2 sensores para haver consenso
    if (leituras.length < 2) {
        voterBox.className = "voter-display status-danger";
        systemMsg.innerText = "ERRO: DADOS INSUFICIENTES PARA VOTAÇÃO!";
        return "PARADA DE EMERGÊNCIA";
    }

    // Busca Consensos (Pares que concordam dentro da tolerância)
    let consensos = [];

    // Função auxiliar para checar par
    const checarPar = (v1, v2) => {
        if (typeof v1 === 'number' && typeof v2 === 'number') {
            return Math.abs(v1 - v2) < TOLERANCIA;
        }
        return false;
    };

    if (checarPar(valA, valB)) consensos.push([valA, valB]);
    if (checarPar(valA, valC)) consensos.push([valA, valC]);
    if (checarPar(valB, valC)) consensos.push([valB, valC]);

    // LÓGICA DE DECISÃO
    if (consensos.length > 0) {
        // Calcula média do primeiro consenso encontrado (simplificado)
        let par = consensos[0];
        let media = (par[0] + par[1]) / 2;

        // Verifica estado geral para colorir a caixa
        let sensoresComProblema = 0;
        if (faults.A || recovering.A) sensoresComProblema++;
        if (faults.B || recovering.B) sensoresComProblema++;
        if (faults.C || recovering.C) sensoresComProblema++;

        if (sensoresComProblema === 0) {
            voterBox.className = "voter-display status-safe";
            systemMsg.innerText = "SISTEMA SEGURO - CONSENSO TOTAL";
        } else {
            voterBox.className = "voter-display status-masked";
            systemMsg.innerText = `ALERTA: OPERANDO COM REDUNDÂNCIA REDUZIDA`;
        }

        return media.toFixed(1) + "°C";
    } else {
        // Nenhum sensor concorda com o outro
        voterBox.className = "voter-display status-danger";
        systemMsg.innerText = "PERIGO: DIVERGÊNCIA TOTAL (SEM CONSENSO)";
        return "ERRO CRÍTICO";
    }
}

// --- ATUALIZAÇÃO DA BARRA DE SAÚDE ---
function atualizarHealthBar() {
    let sensoresVivos = 3;

    // Consideramos "Morto" se estiver com falha ou recuperando
    if (faults.A || recovering.A) sensoresVivos--;
    if (faults.B || recovering.B) sensoresVivos--;
    if (faults.C || recovering.C) sensoresVivos--;

    const healthBar = document.getElementById('health-bar');

    if (sensoresVivos === 3) {
        healthBar.style.width = "100%";
        healthBar.style.backgroundColor = "#00ff00";
        healthBar.innerText = "Saúde do Cluster: 100% (Robusto)";
    } else if (sensoresVivos === 2) {
        healthBar.style.width = "66%";
        healthBar.style.backgroundColor = "#ffcc00"; // Laranja/Amarelo
        healthBar.innerText = "Saúde do Cluster: 66% (Tolerando Falha)";
    } else if (sensoresVivos === 1) {
        healthBar.style.width = "33%";
        healthBar.style.backgroundColor = "#ff4444";
        healthBar.innerText = "Saúde do Cluster: 33% (CRÍTICO - SEM REDUNDÂNCIA)";
    } else {
        healthBar.style.width = "100%"; // Cheia mas vermelha
        healthBar.style.backgroundColor = "#ff0000";
        healthBar.innerText = "FALHA TOTAL DO CLUSTER";
    }
}

// --- FALHA TRANSIENTE (GLITCH) ---
function triggerGlitch(sensorId) {
    // Se já estiver falhando ou recuperando, ignora
    if (faults[sensorId] || recovering[sensorId]) return;

    adicionarLog(`⚡ GLITCH: Interferência detectada no Sensor ${sensorId}!`);

    // Injeta a falha temporariamente
    faults[sensorId] = true;

    // Atualiza visual (sem mudar o botão de reparo, pois é temporário)
    const box = document.getElementById(`box-${sensorId.toLowerCase()}`);
    const statusDiv = document.getElementById(`status-${sensorId.toLowerCase()}`);

    box.classList.add('sensor-fault');
    statusDiv.innerText = "ERRO TRANSIENTE";

    // O Auto-Reparo (A natureza da falha transiente é desaparecer)
    setTimeout(() => {
        faults[sensorId] = false;
        box.classList.remove('sensor-fault');
        statusDiv.innerText = "OK";
        adicionarLog(`✨ INFO: Sensor ${sensorId} estabilizado (Falha Transiente).`);
    }, 2000); // Dura 2 segundos
}

// --- LOOP PRINCIPAL (1 SEGUNDO) ---
setInterval(() => {
    // 1. Ler Sensores
    let va = lerSensor('A');
    let vb = lerSensor('B');
    let vc = lerSensor('C');

    // 2. Atualizar Displays Individuais
    const atualizaDisplay = (id, val, rec) => {
        const el = document.getElementById(`val-${id}`);
        if (rec) el.innerText = "---";
        else el.innerText = val.toFixed(1) + "°C";
    };

    // Só atualiza o número se não estiver falhando feio (pra não ficar piscando loucamente, opcional)
    // Mas aqui vamos mostrar o valor louco se tiver falha
    if (!recovering.A) document.getElementById('val-a').innerText = va.toFixed(1) + "°C";
    if (!recovering.B) document.getElementById('val-b').innerText = vb.toFixed(1) + "°C";
    if (!recovering.C) document.getElementById('val-c').innerText = vc.toFixed(1) + "°C";

    // 3. Executar Votador
    let resultadoFinal = executarTMR(va, vb, vc);
    document.getElementById('final-val').innerText = resultadoFinal;

    // 4. Atualizar Barra de Saúde
    atualizarHealthBar();

}, 1000);

// Log inicial
adicionarLog("ℹ️ Sistema TMR iniciado. Monitorando sensores...");