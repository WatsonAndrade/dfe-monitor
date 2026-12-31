# Monitor DFe

Os DFe's recebem atualização o tempo todo: NTs, schemas, tabelas, avisos. Eu precisava ficar sabendo de tudo isso sem me perder no meio e sem abrir os portais na mão, então fiz este projetinho. Ele olha os portais por mim e avisa quando sai algo novo.

Acompanha avisos, notícias, documentos e legislação dos portais DFe da SVRS
(`https://dfe-portal.svrs.rs.gov.br`): NF-e, NFC-e, CT-e, MDF-e, BP-e, DC-e, NF3e, NFCom, NFAg, NFGas, NF-e ABI e os demais.

## Como funciona

`dfe-monitor.js check` lê os portais e compara com `state/estado.json`. Se há novidade, escreve o resumo
e atualiza o estado. Na primeira execução só cria a linha de base.

`rodar-local.ps1` faz o ciclo completo: checa, abre uma issue com o resumo, guarda uma cópia em
`novidades/`, mostra um aviso do Windows e commita o estado. Está agendado no Agendador de Tarefas
("DFe Monitor", todos os dias às 08:15).

O portal não responde a partir dos servidores do GitHub Actions (timeout de conexão), por isso a execução é local.

## Uso

```bash
node dfe-monitor.js check --sem-salvar            # vê o que mudou sem gravar
node dfe-monitor.js check --sistemas nfabi,nfe    # só alguns portais
node dfe-monitor.js check --out changes.md        # grava o resumo em arquivo
```

Requer Node 18+. O `rodar-local.ps1` também usa `git` e `gh` (autenticado).
