# Monitor DFe

Os DFe's recebem atualização o tempo todo: NTs, schemas, tabelas, avisos. Eu precisava ficar sabendo de tudo isso sem me perder no meio e sem abrir os portais na mão, então fiz este projetinho. Ele olha os portais por mim e avisa quando sai algo novo.

Acompanha avisos, notícias, documentos e legislação dos portais DFe da SVRS
(`https://dfe-portal.svrs.rs.gov.br`): NF-e, NFC-e, CT-e, MDF-e, BP-e, DC-e, NF3e, NFCom, NFAg, NFGas, NF-e ABI e os demais.

## Como funciona

`dfe-monitor.js check` lê os portais e compara com `state/estado.json`. Se há novidade, escreve o resumo
e atualiza o estado. Na primeira execução só cria a linha de base.

`rodar-local.ps1` faz o ciclo completo: checa, abre uma issue com o resumo, guarda uma cópia em
`novidades/`, mostra um aviso do Windows e commita o estado.

O portal não responde a partir dos servidores do GitHub Actions (timeout de conexão), por isso a execução é local.

## Instalação (Windows)

1. Instale o [Node 18+](https://nodejs.org), o [Git](https://git-scm.com) e o [GitHub CLI](https://cli.github.com).
2. Faça um fork do repositório, clone o seu fork e entre na pasta.
3. Entre no GitHub pelo terminal:

   ```powershell
   gh auth login
   ```

4. Teste uma checagem sem gravar nada:

   ```powershell
   node dfe-monitor.js check --sem-salvar
   ```

5. Agende a execução diária no horário que quiser (o padrão é 08:15):

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\agendar.ps1 -Hora 07:30
   ```

   O `-ExecutionPolicy Bypass` vale só para esse comando. Sem ele, o Windows costuma bloquear scripts `.ps1` baixados da internet.

Pronto. A partir daí o Windows roda o `rodar-local.ps1` todo dia nessa hora. Se o PC estiver desligado, a checagem roda assim que ele ligar e houver rede.

Para mudar o horário, rode o mesmo comando com outra hora. Para parar:

```powershell
powershell -ExecutionPolicy Bypass -File .\agendar.ps1 -Remover
```

A issue e o commit do estado vão para o seu fork, usando o login do `gh`. O `state/estado.json` do repositório é o ponto de partida; para começar do zero, apague esse arquivo e a primeira execução recria a linha de base sem avisar nada.

## Uso

```bash
node dfe-monitor.js check --sem-salvar            # vê o que mudou sem gravar
node dfe-monitor.js check --sistemas nfabi,nfe    # só alguns portais
node dfe-monitor.js check --out changes.md        # grava o resumo em arquivo
```

Requer Node 18+. O `rodar-local.ps1` também usa `git` e `gh` (autenticado).
