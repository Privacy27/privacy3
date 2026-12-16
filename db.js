import { neon } from '@neondatabase/serverless';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL não definida. Copie .env.example para .env e preencha.');
}

export const sql = neon(connectionString);

// Testa a conexão executando um SELECT simples
export async function testConnection() {
  try {
    await sql`SELECT 1`;
    return { connected: true };
  } catch (err) {
    console.error(err);
    return { connected: false, error: 'não foi possível acessar o banco' };
  }
}

export async function createUser({ nome, cpf, gmail, celular, senhaHash }) {
  const rows = await sql`
    INSERT INTO usuarios (nome, cpf, gmail, celular, senha_hash)
    VALUES (${nome}, ${cpf}, ${gmail}, ${celular}, ${senhaHash})
    RETURNING id, nome
  `;
  return rows[0];
}

export async function findUserByCpf(cpf) {
  const rows = await sql`SELECT id, nome, senha_hash FROM usuarios WHERE cpf = ${cpf}`;
  return rows[0];
}

export async function listNotes(usuarioId) {
  return sql`
    SELECT id, conteudo, criado_em FROM anotacoes
    WHERE usuario_id = ${usuarioId}
    ORDER BY id DESC
  `;
}

export async function createNote(usuarioId, conteudo) {
  const rows = await sql`
    INSERT INTO anotacoes (usuario_id, conteudo)
    VALUES (${usuarioId}, ${conteudo})
    RETURNING id, conteudo, criado_em
  `;
  return rows[0];
}
