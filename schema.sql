-- Execute este script no SQL Editor do painel do Neon
-- Apaga as tabelas antigas (se existirem) para recriar do zero.
-- CUIDADO: isso apaga os dados que já estavam salvos.
DROP TABLE IF EXISTS anotacoes;
DROP TABLE IF EXISTS usuarios;

CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  cpf VARCHAR(11) NOT NULL UNIQUE,
  gmail TEXT NOT NULL UNIQUE,
  celular VARCHAR(11) NOT NULL,
  senha_hash TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE anotacoes (
  id SERIAL PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  conteudo TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
