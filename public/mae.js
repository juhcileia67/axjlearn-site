'use strict';
/* Mãe, como faz? — guias cotidianos + acesso a ajuda oficial.
   Não aciona socorro automaticamente, não promete sigilo absoluto nem atendimento humano próprio. */
(function () {
  const G = (id, area, title, time, desc, steps, tips) => ({ id, area, title, time, desc, steps, tips });
  const novos = [
    G('higiene-basica-sem-vergonha','Higiene e cuidados','Higiene básica sem vergonha','6 min','Banho, dentes, desodorante e roupa limpa explicados com calma, para qualquer idade.',
      ['No banho, molhe o corpo, passe sabonete principalmente em axilas, pés, virilha e atrás das orelhas, enxágue e seque bem as dobras.','Escove os dentes com uma quantidade pequena de pasta, em movimentos suaves, incluindo a língua; fio dental ajuda entre os dentes.','Desodorante vai na axila limpa e seca. Se arder sempre ou der coceira forte, pare e procure orientação de saúde.','Troque roupa íntima todo dia e deixe secar em local ventilado. Roupa úmida guardada cria cheiro e irritação.'],
      ['Higiene é cuidado, não prova de valor: ninguém é “sujo” por não ter aprendido.','Dor, ferida, corrimento com cheiro forte, coceira intensa ou febre precisam de posto de saúde, não só de dica caseira.']),
    G('puberdade-corpo-mudando','Puberdade e corpo','Puberdade: meu corpo está mudando','8 min','Pelos, espinhas, menstruação, ereções, voz e humor: o que costuma ser parte do crescimento e quando pedir ajuda.',
      ['Na puberdade os hormônios mudam o corpo em ritmos diferentes: pelos, suor com mais cheiro, espinhas, crescimento e mudanças de humor são comuns.','Quem menstrua pode usar absorvente externo, interno ou coletor conforme conforto e orientação; troque com frequência e lave as mãos antes e depois.','Ereções e sonhos molhados podem acontecer sem vontade própria; isso, sozinho, não é doença nem vergonha.','Ninguém deve tocar seu corpo sem permissão, pedir foto íntima ou guardar segredo que machuca. Conte a um adulto de confiança ou use os canais oficiais abaixo.'],
      ['Comparar seu ritmo com o dos outros costuma enganar: corpos amadurecem em tempos diferentes.','Dor forte, sangramento muito intenso, desmaio, ferida ou medo de alguém exigem ajuda de saúde/proteção, não espera.']),
    G('organizar-quarto-e-rotina','Organização e casa','Organizar quarto e rotina sem travar','7 min','Um jeito pequeno de arrumar espaço e dia quando tudo parece bagunça demais.',
      ['Pegue só o lixo primeiro, com uma sacola. Não tente resolver o quarto inteiro de uma vez.','Depois junte roupa suja num lugar e roupa limpa em outro. Superfícies livres já mudam a sensação do ambiente.','Escolha três tarefas do dia e coloque na ordem: uma rápida, uma importante e uma de cuidado com você.','Termine guardando cada coisa num lugar fixo simples: documento numa pasta, chave sempre no mesmo gancho, carregador perto da cama.'],
      ['Arrumar 10 minutos conta. Perfeição não é o objetivo.','Se a bagunça vem de tristeza ou cansaço que não passa, isso também merece cuidado e conversa, não bronca.']),
    G('primeiro-emprego-sem-experiencia','Primeiro emprego','Primeiro emprego sem experiência','8 min','Como se apresentar, o que levar e como reconhecer vaga segura.',
      ['Liste o que você já fez mesmo sem carteira assinada: cuidar de criança, vender algo, ajudar em casa/loja, curso, voluntariado. Isso mostra responsabilidade.','Monte currículo de uma página com nome, contato, objetivo, escolaridade, experiências e habilidades. Não invente curso nem experiência.','Antes de ir, confirme endereço, horário, nome da empresa e leve documento. Avise alguém de confiança onde vai.','Desconfie de vaga que pede dinheiro, foto íntima, documento original retido ou encontro em lugar isolado.'],
      ['Não saber tudo no primeiro dia é normal; perguntar e anotar é sinal de cuidado.','Guarde comprovantes e leia antes de assinar. Se não entender, peça tempo e ajuda.']),
    G('dinheiro-primeiras-responsabilidades','Dinheiro e responsabilidades','Dinheiro: primeiras responsabilidades','7 min','Conta, cartão, empréstimo e promessa de ganho fácil explicados sem sermão.',
      ['Anote quanto entra e quanto já está comprometido antes de gastar. Dinheiro “livre” é só o que sobra depois das contas.','Cartão de crédito não é dinheiro extra: cada compra vira conta futura, e atraso pode gerar juros altos.','Empréstimo só faz sentido com valor total, prazo e parcela claros por escrito. Pressa para assinar é sinal de alerta.','Promessa de lucro garantido, Pix para “liberar prêmio” ou pedido de senha/código é golpe até prova em contrário.'],
      ['Guardar um pouco, mesmo pouco, cria margem para imprevisto.','Se a dívida apertou, procure o credor oficial e serviços públicos de defesa do consumidor; não pague intermediário desconhecido.']),
    G('relacionamentos-e-limites','Relacionamentos e convivência','Relacionamentos e limites','7 min','Como dizer não, perceber controle e conversar sem se anular.',
      ['Limite pode ser simples: “não quero”, “preciso de tempo”, “não mexa no meu celular”. Você não precisa justificar até a outra pessoa concordar.','Ciúme que controla roupa, amizades, senha, localização e dinheiro não é prova de amor.','Numa conversa difícil, diga o fato, o efeito em você e o pedido: “quando grita, eu travo; preciso que fale sem gritar”.','Se há medo, ameaça, empurrão, foto íntima exigida ou perseguição, procure ajuda oficial e uma pessoa segura.'],
      ['Consentimento pode mudar: sim antes não obriga sim depois.','Você pode gostar de alguém e ainda assim sair de uma relação que machuca.']),
    G('emocao-dificil-primeiros-passos','Emoções e dificuldades','Quando a emoção aperta: primeiros passos','6 min','Respirar, nomear o que sente e escolher o próximo passo pequeno, sem fingir que está tudo bem.',
      ['Pare e apoie os pés no chão. Solte o ar devagar algumas vezes, sem forçar respiração profunda se isso piorar.','Nomeie com uma palavra: medo, vergonha, raiva, tristeza, cansaço. Nomear não resolve tudo, mas organiza o próximo passo.','Beba água, coma algo simples se estiver há muito tempo sem comer e afaste-se de discussão por alguns minutos se for seguro.','Conte para alguém de confiança ou procure posto de saúde/CAPS da sua cidade se o sofrimento se repete ou atrapalha dormir, estudar e viver.'],
      ['Pedir ajuda não é fraqueza nem exagero.','Se houver risco imediato de se machucar ou machucar alguém, ligue 190 ou procure emergência/serviço de saúde mais próximo.']),
    G('direitos-protecao-seguranca','Direitos, proteção e segurança','Direitos, proteção e segurança','8 min','O que fazer diante de violência, abuso, discriminação ou ameaça — com canais oficiais.',
      ['Se o perigo está acontecendo agora, tente ir para um lugar com outras pessoas e ligue 190 (Polícia Militar).','Violência contra a mulher: Ligue 180, gratuito e 24 horas; também há WhatsApp oficial do Ligue 180.','Violação de direitos humanos, incluindo criança/adolescente, idoso e pessoa com deficiência: Disque 100, gratuito e 24 horas; também há WhatsApp oficial.','Se puder com segurança, guarde datas, mensagens e nomes. Não se coloque em risco para juntar prova.'],
      ['Você pode pedir orientação mesmo sem ter certeza do nome do que aconteceu.','Este guia não substitui polícia, saúde, assistência social, Conselho Tutelar, Defensoria ou outro serviço responsável.']),
    G('pedir-ajuda-sem-vergonha','Emoções e dificuldades','Como pedir ajuda sem vergonha','5 min','Frases prontas para começar uma conversa difícil com pessoa de confiança ou serviço público.',
      ['Comece pelo fato curto: “preciso de ajuda com uma coisa e não sei por onde começar”.','Diga o que você precisa agora: ouvir, acompanhar, explicar um papel, ajudar a ligar ou ficar por perto.','Se a primeira pessoa não acolher, isso não prova que seu problema é pequeno. Tente outra pessoa ou um serviço oficial.','Em posto de saúde, escola, CRAS/CREAS ou Conselho Tutelar, você pode pedir para falar em particular.'],
      ['Você não precisa contar tudo de uma vez.','Guardar segredo que machuca não é obrigação.']),
    G('alimentacao-simples-dia','Alimentação e culinária','Montar uma refeição simples do dia','7 min','Combinar base, proteína e vegetal com o que tem em casa, sem receita complicada.',
      ['Escolha uma base: arroz, macarrão, batata, mandioca ou pão.','Junte uma proteína possível: ovo, feijão, frango, sardinha, leite ou queijo, conforme o que há e o que você pode comer.','Acrescente um vegetal cru ou cozido: cenoura, tomate, couve, abobrinha ou o que estiver acessível.','Tempere aos poucos, prove e ajuste sal no final. Guarde sobra na geladeira em pote fechado e reaqueça bem.'],
      ['Comer simples e suficiente vale mais que pular refeição por vergonha de não saber cozinhar.','Alergia, diabetes, gravidez, doença renal ou outra condição pede orientação de saúde para dieta.'])
  ];
  const cat = window.AXJ_CATALOG;
  if (cat && Array.isArray(cat.guides)) {
    const ids = new Set(cat.guides.map(g => g.id));
    novos.forEach(g => { if (!ids.has(g.id)) cat.guides.push({ ...g, minutes: parseInt(g.time, 10) || 8, prepare: ['Um lugar calmo para ler sem pressa'], care: g.tips[0] || 'Com calma, um passo de cada vez.', mistakes: g.tips.slice(1) }); });
  }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function contatos() {
    try { return JSON.parse(localStorage.getItem('axj-contatos-confianca') || '[]'); } catch (e) { return []; }
  }
  function painel() {
    const lista = contatos();
    return `<section class="mae-ajuda" id="maeAjuda" aria-label="Ajuda e proteção">
      <div class="mae-ajuda-topo"><div><span class="eyebrow"><i></i> Acolhimento, sem julgamento</span>
      <h3>Precisa de ajuda agora?</h3>
      <p>Você pode perguntar qualquer coisa aqui, inclusive o que dá vergonha. A AXIA orienta e ensina, mas não substitui polícia, saúde ou outro serviço responsável, e não aciona socorro sozinha.</p></div>
      <button type="button" class="btn secundario" id="maeSairRapido">Sair rápido</button></div>
      <div class="mae-canais">
        <a class="mae-canal urgente" href="tel:190"><b>190</b><span>Polícia Militar — perigo acontecendo agora</span></a>
        <a class="mae-canal" href="tel:180"><b>180</b><span>Ligue 180 — violência contra a mulher, 24h</span></a>
        <a class="mae-canal" href="tel:100"><b>100</b><span>Disque 100 — direitos humanos, 24h</span></a>
        <a class="mae-canal" href="https://wa.me/5561996100180" target="_blank" rel="noopener"><b>WhatsApp 180</b><span>(61) 99610-0180 — canal oficial do Ligue 180</span></a>
        <a class="mae-canal" href="https://wa.me/5561996110100" target="_blank" rel="noopener"><b>WhatsApp 100</b><span>(61) 99611-0100 — canal oficial do Disque 100</span></a>
      </div>
      <p class="mae-nota">Não prometemos sigilo absoluto: quem pode ver este aparelho pode ver esta tela. O botão “Sair rápido” troca a página na hora, mas não apaga o histórico do navegador. Se não for seguro falar, use mensagem oficial ou procure um lugar com outras pessoas.</p>
      <details class="mae-detalhe"><summary>Meus contatos de confiança (só neste aparelho)</summary>
        <p>Guardados apenas no navegador deste aparelho, sem envio para o servidor. Toque num contato para ligar ou mandar mensagem pelo seu aplicativo.</p>
        <div id="maeContatos">${lista.length ? lista.map((c, i) => `<div class="mae-contato"><b>${esc(c.nome)}</b><span>${esc(c.numero)}</span><a href="tel:${esc(c.numero.replace(/[^+\d]/g, ''))}">Ligar</a><a href="https://wa.me/${esc(c.numero.replace(/\D/g, ''))}" target="_blank" rel="noopener">Mensagem</a><button type="button" data-mae-remover="${i}">Remover</button></div>`).join('') : '<p>Nenhum contato guardado ainda.</p>'}</div>
        <div class="mae-form"><input id="maeNome" placeholder="Nome de quem você confia" autocomplete="off"><input id="maeNumero" placeholder="Telefone com DDD" inputmode="tel" autocomplete="off"><button type="button" class="btn" id="maeSalvarContato">Guardar neste aparelho</button></div>
      </details>
      <details class="mae-detalhe"><summary>Localização e SOS do Android</summary>
        <p>A localização só é pedida se você tocar no botão abaixo, e nada é enviado automaticamente: você decide copiar e mandar para quem quiser.</p>
        <button type="button" class="btn secundario" id="maeLocalizacao">Mostrar minha localização para eu copiar</button>
        <p id="maeLocalizacaoSaida" role="status"></p>
        <p>No Android, muitos aparelhos têm SOS de emergência nas Configurações (procure por “SOS” ou “Emergência”). Ative e teste com calma antes de precisar; o caminho muda por fabricante. Este site não ativa esse recurso por você.</p>
      </details>
    </section>`;
  }
  function ligarPainel(el) {
    const sair = el.querySelector('#maeSairRapido');
    if (sair) sair.onclick = () => { try { document.body.innerHTML = ''; } catch (e) {} location.replace('https://www.google.com/'); };
    const salvar = el.querySelector('#maeSalvarContato');
    if (salvar) salvar.onclick = () => {
      const nome = el.querySelector('#maeNome').value.trim();
      const numero = el.querySelector('#maeNumero').value.trim();
      if (!nome || numero.replace(/\D/g, '').length < 8) return;
      const lista = contatos(); lista.push({ nome, numero });
      try { localStorage.setItem('axj-contatos-confianca', JSON.stringify(lista.slice(0, 10))); } catch (e) {}
      el.outerHTML = painel(); ligarPainel(document.getElementById('maeAjuda'));
    };
    el.querySelectorAll('[data-mae-remover]').forEach(b => b.onclick = () => {
      const lista = contatos(); lista.splice(Number(b.dataset.maeRemover), 1);
      try { localStorage.setItem('axj-contatos-confianca', JSON.stringify(lista)); } catch (e) {}
      el.outerHTML = painel(); ligarPainel(document.getElementById('maeAjuda'));
    });
    const loc = el.querySelector('#maeLocalizacao');
    if (loc) loc.onclick = () => {
      const saida = el.querySelector('#maeLocalizacaoSaida');
      if (!navigator.geolocation) { saida.textContent = 'Este navegador não oferece localização.'; return; }
      saida.textContent = 'Pedindo sua autorização…';
      navigator.geolocation.getCurrentPosition(
        p => { saida.textContent = 'Sua localização aproximada: ' + p.coords.latitude.toFixed(5) + ', ' + p.coords.longitude.toFixed(5) + '. Copie e envie só para quem você escolher; nada foi enviado.'; },
        () => { saida.textContent = 'Localização não autorizada ou indisponível. Nada foi enviado.'; },
        { timeout: 10000 }
      );
    };
  }
  /* Explicações ilustradas contextuais dentro do guia aberto: exemplo,
     como se faz, passo a passo (um desenho por passo real do guia) e
     explicação com desenhos — por vontade da pessoa, sem seção separada. */
  function inserirIlustradasGuia() {
    if (!window.AXJ_ILUSTRADAS) return;
    const passosEl = document.querySelector('.aula-corpo ol.passos');
    if (!passosEl) return;
    const corpo = passosEl.closest('.aula-corpo');
    if (!corpo || corpo.querySelector('[data-mae-ilustradas]')) return;
    const titulo = (corpo.querySelector('h1') || {}).textContent || 'este guia';
    const area = (corpo.querySelector('.eyebrow') || {}).textContent || '';
    const passos = [...passosEl.querySelectorAll('.passo-texto')].map(el => el.textContent.trim()).filter(Boolean);
    if (!passos.length) return;
    const html = '<div data-mae-ilustradas>' + window.AXJ_ILUSTRADAS.opcoes({
      contexto: 'mae',
      titulo: titulo.trim(),
      texto: [area, titulo, passos.join('. ')].join(' '),
      passos,
    }) + '</div>';
    const imagem = corpo.querySelector('figure.axj-imagem');
    if (imagem) imagem.insertAdjacentHTML('afterend', html);
    else passosEl.insertAdjacentHTML('beforebegin', html);
  }
  function inserir() {
    inserirIlustradasGuia();
    const busca = document.getElementById('buscaGuia');
    if (!busca || document.getElementById('maeAjuda')) return;
    busca.insertAdjacentHTML('beforebegin', painel());
    ligarPainel(document.getElementById('maeAjuda'));
  }
  if (typeof document !== 'undefined') {
    new MutationObserver(inserir).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', inserir);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { novos };
})();
