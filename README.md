# 🏢 Virtual Office — Base Dockerizada

Base inicial de escritório virtual 2D com **áudio seguro por proximidade (WebRTC / LiveKit)**, movimentação em tempo real via **WebSockets (Django Channels)**, sistema de **convites para salas** e **personalização de mesas**.

## 📂 Estrutura do Projeto

```text
virtual-office-gather/
├── docker-compose.yml        # Orquestra Backend, Frontend, Redis e LiveKit
├── .env.                     # Variáveis de ambiente padrão
├── backend/                  # Django + DRF + SimpleJWT + Django Channels + LiveKit SDK
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── manage.py
│   ├── office_core/          # Configurações ASGI, JWT, CORS e URLs
│   └── workspace/            # Models (Room, Desk, Invitation), API REST e WebSocket Consumer
└── frontend/                 # React + Vite + LiveKit Client
    ├── Dockerfile
    ├── package.json
    └── src/
        ├── api.js            # Cliente HTTP com interceptador JWT
        ├── App.jsx           # Login, Lobby de Salas e Convites
        └── OfficeArena.jsx   # Mapa do Escritório, Mesas Personalizáveis e Voz por Proximidade
```

## 🚀 Como Executar no Docker

1. Suba os containers:
   ```bash
   docker compose up --build
   ```

2. Em outro terminal, rode as migrações e crie um usuário inicial:
   ```bash
   docker compose exec backend python manage.py migrate
   docker compose exec backend python manage.py createsuperuser
   ```

3. Acesse no navegador:
   - **Frontend (Escritório Virtual):** http://localhost:5173
   - **Admin Django:** http://localhost:8000/admin

4. **Testando Voz por Proximidade:**
   - Abra `http://localhost:5173` em duas abas (ou aba normal + aba anônima) com dois usuários diferentes.
   - Entre na mesma sala e mova os avatares com as **setas do teclado** ou **WASD**.
   - Quando os avatares estiverem a menos de `160px` de distância, o canal de áudio criptografado (DTLS-SRTP) será ativado automaticamente.
