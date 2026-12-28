# Zombie Detour

Tower defense cooperativo para navegador. As suas engenhocas formam o labirinto, e os zumbis precisam dar a volta. Uma ou duas pessoas, sem cadastro.

## Rodar no computador

```
npm install
npm run dev
```

Abra http://localhost:3000. Para testar em dupla, abra duas janelas.

## Publicar no Vercel

1. Em vercel.com, escolha **Add New > Project** e importe este repositório. Não é preciso mudar nenhuma configuração.
2. No projeto, abra **Storage**, crie um banco **Upstash for Redis** e conecte ao projeto. Ele precisa criar a variável `REDIS_URL` (ou `KV_URL`).
3. Faça um novo deploy para a variável valer.

Sem o Redis o jogo abre, mas duas pessoas podem cair em cópias diferentes do servidor e não se encontrar. Em `/api/ws`, a resposta `"shared": true` indica que o Redis está ligado.

## Arquivos

- `public/sim.js`: regras, equilíbrio, rodadas, runas, mutações (a partir da rodada 101) e tamanho da rua. Não usa relógio nem sorteio do navegador, então os dois jogadores calculam sempre o mesmo tabuleiro.
- `public/net.js`: partida em dupla. Quem cria a partida comanda o relógio e a ordem das ações.
- `public/room.js`: conexão com o servidor, com reconexão automática.
- `public/art.js`: desenhos. `public/main.js`: telas, toque e som.
- `api/ws.js`: servidor que repassa as mensagens entre os jogadores de um mesmo código.

`npm test` testa o servidor de partidas.
