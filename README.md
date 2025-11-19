# shortlink-lite

Um encurtador de URLs minimalista e eficiente construído com Bun e SQLite.

## Características

- Encurtamento de URLs com códigos aleatórios de 6 caracteres
- Redirecionamento rápido para URLs originais
- Estatísticas de cliques por link
- Rate limiting (10 requisições por hora por IP)
- Sistema de migração de banco de dados SQLite
- API RESTful simples
- Suporte a Docker e Docker Compose
- Zero dependências externas (apenas Bun runtime)

## Requisitos

- [Bun](https://bun.sh) >= 1.1.0 (para desenvolvimento local)
- Docker e Docker Compose (para execução em container)

## Instalação

### Local

```bash
# Clone o repositório
git clone <repository-url>
cd shortlink-lite

# Instale as dependências
make install
# ou
bun install

# Configure as variáveis de ambiente
cp .env.example .env

# Execute as migrações do banco de dados
make migrate
# ou
bun run db:migrate

# Inicie o servidor de desenvolvimento
make dev
# ou
bun run dev
```

### Docker

```bash
# Build da imagem
make docker-build

# Inicie os serviços
make docker-up

# Visualize os logs
make docker-logs

# Pare os serviços
make docker-down
```

## Uso

### API Endpoints

#### 1. Health Check

```bash
GET /
```

Resposta:
```json
{
  "status": "ok",
  "service": "shortlink-lite",
  "version": "1.0.0"
}
```

#### 2. Criar Link Curto

```bash
POST /shorten
Content-Type: application/json

{
  "url": "https://example.com/very/long/url"
}
```

Resposta (201 Created):
```json
{
  "code": "aBc123",
  "original_url": "https://example.com/very/long/url",
  "short_url": "http://localhost:3000/aBc123",
  "created_at": "2025-10-01T12:34:56.789Z"
}
```

#### 3. Redirecionar para URL Original

```bash
GET /:code
```

Retorna um redirect 302 para a URL original e incrementa o contador de cliques.

#### 4. Visualizar Estatísticas

```bash
GET /stats/:code
```

Resposta:
```json
{
  "code": "aBc123",
  "original_url": "https://example.com/very/long/url",
  "created_at": "2025-10-01T12:34:56.789Z",
  "clicks": 42
}
```

### Exemplos com cURL

```bash
# Criar um link curto
curl -X POST http://localhost:3000/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://github.com"}'

# Obter estatísticas
curl http://localhost:3000/stats/aBc123

# Acessar link curto (será redirecionado)
curl -L http://localhost:3000/aBc123
```

## Estrutura do Projeto

```
shortlink-lite/
├── .github/
│   └── workflows/
│       └── ci.yml          # CI/CD pipeline
├── src/
│   ├── db.ts              # Configuração SQLite e queries
│   └── server.ts          # Servidor HTTP Bun
├── data/                  # Banco de dados SQLite (gitignored)
├── .env.example           # Variáveis de ambiente de exemplo
├── .gitignore
├── docker-compose.yml     # Configuração Docker Compose
├── Dockerfile             # Multi-stage Docker build
├── LICENSE                # Licença MIT
├── Makefile               # Comandos úteis
├── package.json
└── README.md
```

## Configuração

Variáveis de ambiente disponíveis (arquivo `.env`):

```env
PORT=3000                          # Porta do servidor
DATABASE_PATH=./data/shortlink.db  # Caminho do banco SQLite
NODE_ENV=development               # Ambiente (development/production)
```

## Desenvolvimento

### Comandos Make Disponíveis

```bash
make help          # Mostra todos os comandos disponíveis
make install       # Instala dependências
make dev           # Executa servidor em modo desenvolvimento
make start         # Executa servidor em modo produção
make migrate       # Executa migrações do banco de dados
make build         # Faz build do projeto
make test          # Executa testes
make clean         # Remove arquivos gerados e banco de dados
make docker-build  # Build da imagem Docker
make docker-up     # Inicia serviços Docker
make docker-down   # Para serviços Docker
make docker-logs   # Visualiza logs do Docker
make docker-shell  # Abre shell no container
```

## Rate Limiting

O sistema implementa rate limiting baseado em IP:
- Limite: 10 requisições por hora
- Janela de tempo: 1 hora
- Limpeza automática de registros antigos

## Banco de Dados

### Schema

**Tabela: links**
- `id`: INTEGER PRIMARY KEY
- `code`: TEXT UNIQUE NOT NULL
- `original_url`: TEXT NOT NULL
- `created_at`: DATETIME DEFAULT CURRENT_TIMESTAMP
- `clicks`: INTEGER DEFAULT 0

**Tabela: rate_limits**
- `ip`: TEXT PRIMARY KEY
- `count`: INTEGER DEFAULT 1
- `window_start`: DATETIME DEFAULT CURRENT_TIMESTAMP

### Migrações

As migrações são executadas automaticamente na inicialização do servidor ou podem ser executadas manualmente:

```bash
bun run db:migrate
```

## Docker

### Volumes

O Docker Compose configura um volume persistente para o banco de dados SQLite:
- Volume: `sqlite_data`
- Mount point: `/app/data`

### Health Check

O container inclui um health check que verifica se o servidor está respondendo:
- Intervalo: 30 segundos
- Timeout: 10 segundos
- Retries: 3
- Start period: 40 segundos

## CI/CD

O projeto inclui um workflow GitHub Actions que:
- Executa testes
- Faz build do projeto
- Valida o build Docker
- Verifica formatação de código

## Segurança

- Validação de URLs antes de criar links
- Rate limiting para prevenir abuso
- Geração de códigos aleatórios seguros
- SQLite em modo WAL para melhor concorrência
- Container Docker rodando como usuário não-root

## Performance

- Bun runtime para máxima velocidade
- SQLite com índices otimizados
- WAL mode habilitado para writes concorrentes
- Queries preparadas para melhor performance

## Limitações Conhecidas

- Códigos de 6 caracteres (62^6 = ~56 bilhões de combinações possíveis)
- Rate limiting baseado apenas em IP (pode ser melhorado com autenticação)
- Sem interface web (apenas API)
- Sem expiração automática de links

## Licença

MIT License - veja o arquivo [LICENSE](LICENSE) para detalhes.

## Contribuindo

Contribuições são bem-vindas! Por favor:

1. Faça fork do projeto
2. Crie uma branch para sua feature (`git checkout -b feature/nova-feature`)
3. Commit suas mudanças (`git commit -am 'Adiciona nova feature'`)
4. Push para a branch (`git push origin feature/nova-feature`)
5. Abra um Pull Request

## Suporte

Para reportar bugs ou solicitar features, abra uma [issue](https://github.com/seu-usuario/shortlink-lite/issues).
