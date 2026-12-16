import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, scrypt, createHmac, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { testConnection, createUser, findUserByCpf, listNotes, createNote } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = Fastify({ logger: true });
const scryptAsync = promisify(scrypt);

// Sem SESSION_SECRET no .env, todos precisam entrar de novo quando o servidor reinicia
const SECRET = process.env.SESSION_SECRET || randomBytes(32).toString('hex');
const DURACAO = 60 * 60 * 24; // 1 dia, em segundos

async function gerarHash(senha) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scryptAsync(senha, salt, 64);
  return `${salt}:${hash.toString('hex')}`;
}

async function conferirSenha(senha, guardado) {
  const [salt, hash] = guardado.split(':');
  const tentativa = await scryptAsync(senha, salt, 64);
  return timingSafeEqual(tentativa, Buffer.from(hash, 'hex'));
}

const assinar = (texto) => createHmac('sha256', SECRET).update(texto).digest('hex');

function abrirSessao(reply, usuarioId) {
  const dados = `${usuarioId}.${Date.now() + DURACAO * 1000}`;
  const seguro = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  reply.header(
    'Set-Cookie',
    `sessao=${dados}.${assinar(dados)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${DURACAO}${seguro}`,
  );
}

function usuarioDaSessao(request) {
  const match = /(?:^|;\s*)sessao=(\d+)\.(\d+)\.([a-f0-9]{64})/.exec(request.headers.cookie ?? '');
  if (!match) return null;
  const [, id, expira, assinatura] = match;
  const esperada = assinar(`${id}.${expira}`);
  if (!timingSafeEqual(Buffer.from(assinatura), Buffer.from(esperada))) return null;
  return Number(expira) > Date.now() ? Number(id) : null;
}

const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');
const digitos = (valor) => texto(valor).replace(/\D/g, '');

app.register(fastifyStatic, {
  root: path.join(__dirname, '..', 'public'),
});

app.setErrorHandler((err, request, reply) => {
  request.log.error(err);
  const status = err.statusCode || 500;
  reply.code(status).send({ error: status < 500 ? 'Requisição inválida.' : 'Erro no servidor.' });
});

app.get('/api/status', async () => testConnection());

app.post('/api/cadastro', async (request, reply) => {
  const body = request.body ?? {};
  const nome = texto(body.nome);
  const cpf = digitos(body.cpf);
  const gmail = texto(body.gmail).toLowerCase();
  const celular = digitos(body.celular);
  const senha = typeof body.senha === 'string' ? body.senha : '';

  let erro;
  if (!nome) erro = 'Informe o nome.';
  else if (cpf.length !== 11) erro = 'O CPF deve ter 11 dígitos.';
  else if (!/^[^\s@]+@gmail\.com$/.test(gmail)) erro = 'Informe um Gmail válido.';
  else if (celular.length !== 11) erro = 'O celular deve ter DDD e 9 dígitos.';
  else if (senha.length < 6) erro = 'A senha deve ter pelo menos 6 caracteres.';
  if (erro) return reply.code(400).send({ error: erro });

  try {
    const usuario = await createUser({ nome, cpf, gmail, celular, senhaHash: await gerarHash(senha) });
    abrirSessao(reply, usuario.id);
    return reply.code(201).send({ nome: usuario.nome });
  } catch (err) {
    if (err.code === '23505') {
      return reply.code(409).send({ error: 'CPF ou Gmail já cadastrado.' });
    }
    throw err;
  }
});

app.post('/api/login', async (request, reply) => {
  const body = request.body ?? {};
  const usuario = await findUserByCpf(digitos(body.cpf));
  const ok = usuario && typeof body.senha === 'string'
    && (await conferirSenha(body.senha, usuario.senha_hash));
  if (!ok) return reply.code(401).send({ error: 'CPF ou senha incorretos.' });

  abrirSessao(reply, usuario.id);
  return { nome: usuario.nome };
});

app.post('/api/logout', async (request, reply) => {
  reply.header('Set-Cookie', 'sessao=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  return { ok: true };
});

app.get('/api/notes', async (request, reply) => {
  const usuarioId = usuarioDaSessao(request);
  if (!usuarioId) return reply.code(401).send({ error: 'Faça login.' });
  return listNotes(usuarioId);
});

app.post('/api/notes', async (request, reply) => {
  const usuarioId = usuarioDaSessao(request);
  if (!usuarioId) return reply.code(401).send({ error: 'Faça login.' });

  const conteudo = texto(request.body?.conteudo);
  if (!conteudo) return reply.code(400).send({ error: 'Campo "conteudo" é obrigatório.' });

  return reply.code(201).send(await createNote(usuarioId, conteudo));
});

const port = Number(process.env.PORT) || 3000;

app.listen({ port, host: '0.0.0.0' }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});
