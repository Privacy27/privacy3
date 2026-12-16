const TELEGRAM_URL = 'https://t.me/lais_ferreira00';

const form = document.getElementById('form');
const conteudoInput = document.getElementById('conteudo');
const notesList = document.getElementById('notes-list');

const telas = {
  cadastro: document.getElementById('tela-cadastro'),
  login: document.getElementById('tela-login'),
  notas: document.getElementById('tela-notas'),
};

function mostrarTela(nome) {
  for (const [chave, el] of Object.entries(telas)) el.hidden = chave !== nome;
}

document.querySelectorAll('[data-ir]').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    mostrarTela(link.dataset.ir === 'tela-login' ? 'login' : 'cadastro');
  });
});

function formatarData(iso) {
  return new Date(iso).toLocaleString('pt-BR');
}

async function enviar(url, dados) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
  const resposta = await res.json();
  if (!res.ok) throw new Error(resposta.error || 'Erro na requisição.');
  return resposta;
}

function aoEnviar(formulario, acao) {
  formulario.addEventListener('submit', async (event) => {
    event.preventDefault();
    const botao = formulario.querySelector('button');
    botao.disabled = true;
    try {
      await acao(Object.fromEntries(new FormData(formulario)));
    } catch (err) {
      alert(err.message);
    } finally {
      botao.disabled = false;
    }
  });
}

function itemDeLista(texto) {
  const li = document.createElement('li');
  li.textContent = texto;
  return li;
}

async function carregarNotas() {
  try {
    const res = await fetch('/api/notes');
    if (res.status === 401) return mostrarTela('login');

    const notas = await res.json();
    if (!res.ok) throw new Error(notas.error);

    mostrarTela('notas');
    notesList.replaceChildren();
    if (notas.length === 0) notesList.appendChild(itemDeLista('Nenhuma anotação ainda.'));

    for (const nota of notas) {
      const li = itemDeLista(nota.conteudo);
      const meta = document.createElement('span');
      meta.className = 'meta';
      meta.textContent = formatarData(nota.criado_em);
      li.appendChild(meta);
      notesList.appendChild(li);
    }
  } catch (err) {
    mostrarTela('notas');
    notesList.replaceChildren(itemDeLista(`Erro ao carregar anotações: ${err.message}`));
  }
}

aoEnviar(document.getElementById('form-cadastro'), async (dados) => {
  await enviar('/api/cadastro', dados);
  window.location.href = TELEGRAM_URL; // só chega aqui se a conta foi criada
});

aoEnviar(document.getElementById('form-login'), async (dados) => {
  await enviar('/api/login', dados);
  await carregarNotas();
});

aoEnviar(form, async () => {
  const conteudo = conteudoInput.value.trim();
  if (!conteudo) return;
  await enviar('/api/notes', { conteudo });
  conteudoInput.value = '';
  await carregarNotas();
});

document.getElementById('sair').addEventListener('click', async (event) => {
  event.preventDefault();
  await enviar('/api/logout', {});
  notesList.replaceChildren();
  mostrarTela('login');
});

carregarNotas();
