# Hydra Discord Bot — Railway

> Este pacote contém somente o bot Discord de status. O site Hydra Notifier não está incluído.

## Deploy rápido na Railway

Na Railway, crie um novo projeto a partir deste pacote ou de um repositório Git. A configuração `railway.json` já define `npm run build` como build e `npm start` como comando de produção. Não use `node dist/index.js` como comando manual se a configuração do projeto já estiver usando `npm start`.

Cadastre as variáveis no painel **Variables** da Railway antes do deploy. O token deve ser o novo token regenerado do bot e nunca deve ser colocado no código, no README ou no Git.

| Variável | Valor |
|---|---|
| `DISCORD_BOT_TOKEN` | Token privado do bot Discord |
| `DISCORD_GUILD_ID` | `1526298581873459220` |
| `DISCORD_BUYER_ROLE_ID` | `1536881467026571285` |
| `DISCORD_STATUS_CHANNEL_ID` | `1528902136060973318` |
| `HYDRA_API_URL` | URL pública do site Hydra após a publicação |
| `HYDRA_BOT_API_KEY` | Chave privada compartilhada com o site Hydra |

Depois, clique em **Deploy** ou **Redeploy** e confira os logs. O log esperado é uma conexão bem-sucedida do bot; o erro `DISCORD_BOT_TOKEN não configurado` significa que a variável não foi cadastrada com esse nome exato.



Bot separado do Hydra Notifier. Ele mantém uma conexão contínua com o Discord, consulta o snapshot privado do Hydra a cada 15 segundos, concede o cargo Buyer para Keys ativas, remove o cargo quando a Key expira/é pausada/removida e atualiza uma embed no canal de status.

## Variáveis

Crie um arquivo `.env` nesta pasta somente na hospedagem do bot:

```env
DISCORD_BOT_TOKEN=token_regenerado_do_bot
DISCORD_GUILD_ID=1526298581873459220
DISCORD_BUYER_ROLE_ID=1536881467026571285
DISCORD_STATUS_CHANNEL_ID=1528902136060973318
HYDRA_API_URL=https://URL_FINAL_DO_SITE_HYDRA
HYDRA_BOT_API_KEY=chave_compartilhada_gerada_para_o_bot
```

Enquanto o site não estiver publicado, `HYDRA_API_URL` permanece pendente. Sem essa URL o bot pode autenticar no Discord, mas não consegue consultar Keys e Slots.

## Instalação local ou em uma VM

```bash
cd discord-bot
npm install
npm run build
npm start
```

Em hospedagem Linux, o comando de produção é `npm run build && npm start`. Para manter o processo após desconexão SSH, use o supervisor da hospedagem ou, em uma VM própria, `sudo npm install -g pm2`, depois `pm2 start dist/index.js --name hydra-status-bot` e `pm2 save`.

Para desenvolvimento com reinício automático:

```bash
npm run dev
```

## Convite e permissões do bot

O bot deve ser convidado para o servidor `1526298581873459220` com os escopos `bot` e `applications.commands`. Ele precisa de `View Channel`, `Send Messages`, `Embed Links`, `Read Message History` e `Manage Roles`. O cargo do bot deve ficar acima do cargo Buyer `1536881467026571285` na hierarquia do servidor.

Um convite com permissões administrativas amplas não é necessário. Use o menor conjunto de permissões possível e configure as permissões específicas no canal `1528902136060973318`.

## Funcionamento

Após conectar, o bot executa uma sincronização imediata e depois repete o ciclo a cada 15 segundos. O site retorna somente compradores com Key ativa, não pausada e ainda não expirada. O bot compara essa lista com os membros do servidor, adiciona ou remove o cargo Buyer e atualiza uma única mensagem de embed no canal configurado.

A concessão do cargo acontece no primeiro ciclo após a compra da Key. A remoção ocorre no primeiro ciclo após expiração, pausa ou remoção. Para atualização imediata sem esperar o ciclo, o site também pode iniciar o processo de sincronização por evento quando a integração estiver ativa.

## Publicação na Discloud

O pacote precisa ser enviado com `discloud.config` na raiz. O arquivo já incluído aponta para `dist/index.js`:

```ini
TYPE=bot
MAIN=dist/index.js
RAM=100
VERSION=latest
```

Se estiver usando o painel da Discloud, carregue as variáveis de produção durante o upload. Se estiver usando o método pelo servidor Discord da Discloud, envie o ZIP pelo comando `.upconfig`. O ZIP deve conter `package.json`, `dist/`, `src/`, `tsconfig.json`, `.env.example`, `discloud.config` e `README.md` diretamente na raiz; não envie um ZIP que tenha uma pasta externa `discord-bot/` envolvendo tudo.

No upload, configure `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_BUYER_ROLE_ID`, `DISCORD_STATUS_CHANNEL_ID`, `HYDRA_API_URL` e `HYDRA_BOT_API_KEY`. O token não deve ser colocado no `package.json`, no README ou no código. Se a aplicação iniciar com `DISCORD_BOT_TOKEN não configurado`, a variável não foi cadastrada na aplicação correta ou o redeploy não foi executado após salvá-la.

Comandos para gerar e enviar o pacote localmente:

```bash
cd discord-bot
npm install
npm run build
cd ..
mkdir -p discloud-upload
cp -R discord-bot/package.json discord-bot/package-lock.json discord-bot/tsconfig.json discord-bot/discloud.config discord-bot/README.md discord-bot/.env.example discloud-upload/
cp -R discord-bot/src discord-bot/dist discloud-upload/
cd discloud-upload
zip -r ../hydra-discord-bot-discloud.zip .
```

Depois, no fluxo da Discloud, use `.upconfig` e envie `hydra-discord-bot-discloud.zip`. No dashboard, confirme que `DISCORD_BOT_TOKEN` aparece na seção de variáveis da aplicação antes de reiniciar.

## Publicação no site Hydra

O bot não acessa o banco diretamente. Ele consulta `GET /api/bot/snapshot` no site usando `Authorization: Bearer HYDRA_BOT_API_KEY`. Depois que o Hydra for publicado, preencha `HYDRA_API_URL` com a URL pública sem barra final e configure exatamente a mesma chave compartilhada no site e na hospedagem do bot. Sem esses dois valores, o bot consegue conectar ao Discord, mas não consegue saber quais Keys estão ativas.

## Segurança

Nunca publique `DISCORD_BOT_TOKEN` ou `HYDRA_BOT_API_KEY`. Se o token Discord aparecer em uma conversa, log, repositório ou print, faça Reset Token no Discord Developer Portal e atualize a variável na hospedagem do bot. A API do Hydra usa Bearer Token e não devolve Keys, scripts, saldos ou dados administrativos.
