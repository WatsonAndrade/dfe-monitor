# NF-e ABI: novidades e o que implementar

Levantamento feito em 30/11/2026 e atualizado em 30/12/2026 (seção 7), a partir do portal DFe da SVRS (`https://dfe-portal.svrs.rs.gov.br/NFABI/`).
A base é a comparação arquivo a arquivo entre o pacote antigo (`PL_NFeABI_1.00.zip`, 01/09/2026) e o pacote da NT 2026.001 (`PL_NFeABI_1.00_NT2026.001_v1.06.zip`), mais o `LEIA-ME.txt` desse pacote e os avisos do portal.

Os pacotes ficam em `schemas/`:

- `schemas/PL_NFeABI_1.00_old/` e `schemas/PL_NFeABI_1.00_old.zip`: pacote antigo.
- `schemas/PL_NFeABI_1.00_NT2026.001_v1.06/` e `.zip`: pacote da NT 2026.001, substituído no portal pela v1.07.
- `schemas/PL_NFeABI_1.00_v1.07/` e `.zip`: pacote vigente (seção 7.1).

## 1. Situação geral

- Até 30/11/2026 o portal classificava a NF-e ABI como Minuta, à espera do ato conjunto normativo. Na checagem de 30/12/2026 essa frase não aparece mais na página inicial. Nenhum aviso explica a mudança, então vale confirmar na própria página.
- O pacote de schemas vigente é a v1.07 (seção 7), não a v1.06.
- A NT 2026.001 (Ajustes no Leiaute e nas Regras de Validação) mantém a implantação em produção em 14/12/2026, segundo o aviso nº 3022, de 12/11/2026.
- O pacote v1.06 incorpora a NT 2026.001 e tem duas revisões datadas de 18/11/2026.
- O FAQ do portal estava "EM CONSTRUÇÃO" e agora tem conteúdo publicado. Não li.

### O que ainda não foi confirmado

- As datas de homologação da NT 2026.001 da NF-e ABI não aparecem no portal.
- As URLs dos web services (autorização, eventos, consulta de situação e status do serviço), em homologação e produção, não estão publicadas. Detalhes na seção 6.
- O texto completo da NT 2026.001 (PDF) e as rejeições 1000 a 1051 não foram lidos. O que está abaixo vem dos schemas e do LEIA-ME.

## 2. O que mudou nos schemas

Arquivos alterados: `NFeABI_v1.00.xsd`, `nfeabiTiposBasico_v1.00.xsd`, `eventoNFeABITiposBasico_v1.00.xsd`, `tiposGeralNFeABI_v1.00.xsd`.
Arquivos novos: `evDesfazimAlienacNFeABI_v1.00.xsd`, `validar_eventos.py`.
Os outros 15 XSDs não mudaram.

### 2.1 Campos e grupos novos

| Campo/grupo | Onde | Detalhe |
|---|---|---|
| `tpPagAnt` (B18a) | `ide`, após `finNFe` | 0-1. `1` = pagamento antecipado; `2` = fornecimento com pagamento realizado anteriormente |
| `gPagAntecipado` (BB01) | `infNFeABI`, entre `NFref` e `emit` | 0-1, com `chNFePagAnt` (BB02, 1-99). Usado quando `tpPagAnt=2` |
| `gInfTribTransic` (UA01) | `infNFeABI`, após `gInfTrib` | 0-1. Regime de transição |
| `indRIP` (G08a), `nRIP` (G08b) | `imovel/cadastro`, após `nINCRA` | 0-1. `nRIP` obrigatório quando `indRIP=1` |
| `CNO` (H10b) | `infOper/gIncorpLote` | Alternativa a `cCIBObra` (H10a), em escolha (`xs:choice`, opcional). Padrão `[0-9]{2,60}` |
| `TGInfPagAntecip` (U09a) | tipo em `nfeabiTiposBasico` | `vPagAntecip`, `dtPagAntecip`, `indCNPJempImob`, `CNPJempImob` (0-1). Entra em `TGIBSCBS` como `gInfPagAntecip`, primeiro filho |
| Tipos UA05 a UA25 | `nfeabiTiposBasico` | `TIBSCBSTransic`, `TGExigSusp`, `TGIBSCBSTransic`, `TGIBSUFTransic`, `TGIBSMunTransic`, `TGCBSTransic`. Sem `gRed` |
| `vRecTotal` (UA15a) | `TGIBSCBSTransic`, entre `vRecFinRET` e `vBC` | 1-1. Regra UA15a-10 (cStat 1032): `vRecTotal = vRecRecebRET + vRecFinRET` |

### 2.2 Valores e regras que mudaram

| Campo | Antes | Agora |
|---|---|---|
| `tpNF` (B08) | `[0-1]` | `[0-2]`, `2` = Transição |
| `indIncorpLote` (H09) | `[0-1]` | `[0-2]`, `2` = alienação por loteamento ou desmembramento |
| `tpEmit` (C18) | até `0[1-9]\|99` | aceita `11` (`0[1-9]\|1[01]\|99`) |
| `qrCode` (ZX02) | máx. 600 | máx. 1000 |
| `xNome` | máx. 60 | máx. 80 (4 pontos: 3 em `NFeABI_v1.00.xsd`, 1 em `nfeabiTiposBasico`). Não consta no LEIA-ME; apareceu no diff |
| `cStat` | `[0-9]{3}` | `[0-9]{3,4}` (em `TStat`, `protNFeABI`, `retNFeABI` e `retEvento`), por causa das rejeições 1000 a 1051 |

### 2.3 Ocorrência alterada (obrigatório / opcional)

Passaram a opcionais (0-1), antes obrigatórios:

- `gModNat` (B10): não informar quando `tpNF=2`
- `imovel` (G01), `infOper` (H01), `gInfTrib` (U01)
- `transmit` (E01) e `adquirente` (F01): de `1-99` para `0-99`
- `vTotalOperacao` (W03) e `vOperacIndiv` (W04): não informados para `tpNF=2` e `tpPagAnt=1`
- `vOperacIndiv` (U10)

Passaram a obrigatórios (1-1), antes opcionais:

- `cadastro` (G03)
- `enquadramento` (G11). O tipo `TImovel` também é usado em `gTorna/imovelTorna`, então a permuta com torna herda as mesmas ocorrências.

### 2.4 Tags renomeadas (quebram o XML do schema antigo)

| Antes | Agora | Campo |
|---|---|---|
| `nIptu` | `nIPTU` | G06 |
| `indIncra` | `indINCRA` | G07 |
| `nIncra` | `nINCRA` | G08 |

### 2.5 Eventos

`tpEvento` agora só aceita estes 4 códigos:

| Código | Evento | Schema |
|---|---|---|
| 110111 | Cancelamento | `evCancNFeABI` |
| 112310 | Pagamento de Parcela | `evPagParcelaNFeABI` |
| 112320 | Desfazimento da Alienação (novo) | `evDesfazimAlienacNFeABI` |
| 211310 | Apropriação de créditos individuais | `evApropCredIndNFeABI` |

O evento novo `evDesfazimAlienac` (ZZC01) tem os campos `descEvento`, `tpDesfaz`, `dtDesfaz` e `xDesfaz` (0-1). Ao contrário dos outros eventos, a tag do elemento não leva o sufixo `NFeABI`; o LEIA-ME registra isso como decisão da NT. O arquivo se chama `evDesfazimAlienacNFeABI_v1.00.xsd`.
O grupo `gRetCob` (ZZC05) saiu na revisão de 18/11/2026, porque não existe no leiaute publicado.

## 3. O que precisa ser implementado

### 3.1 Obrigatório para continuar emitindo

1. Trocar os schemas pelo pacote v1.07 e revalidar todo XML gerado.
2. Renomear as tags `nIptu`, `indIncra` e `nIncra` para `nIPTU`, `indINCRA` e `nINCRA`. XML com o nome antigo é rejeitado.
3. Preencher `cadastro` e `enquadramento` do imóvel em toda nota, inclusive no imóvel da permuta com torna.
4. Ajustar a ordem dos elementos, que o XSD valida: `tpPagAnt` após `finNFe`, `gPagAntecipado` entre `NFref` e `emit`, `gInfTribTransic` após `gInfTrib`, `indRIP` e `nRIP` após `nINCRA`.
5. Aceitar os novos domínios: `tpNF=2`, `indIncorpLote=2` e `tpEmit=11`.
6. Tratar `cStat` de 4 dígitos no retorno do autorizador (campo, banco e telas).
7. Aumentar o `xNome` para 80 caracteres no banco e na interface, e corrigir integrações que truncam em 60.
8. Restringir os eventos aos 4 códigos de `tpEvento`.

### 3.2 Novas funcionalidades

1. Evento de Desfazimento da Alienação (112320): fluxo de geração, envio e armazenamento do retorno.
2. Pagamento antecipado: informar `tpPagAnt`, referenciar a nota de antecipação em `gPagAntecipado/chNFePagAnt` e preencher `gInfPagAntecip` no IBS/CBS.
3. Regime de transição (`tpNF=2`): preencher o grupo `gInfTribTransic` (UA01) com os tipos UA05 a UA25. Nesse caso `gModNat`, `vTotalOperacao` e `vOperacIndiv` não são informados.
4. Opção `CNO` no lugar de `cCIBObra` na incorporação por lote.

### 3.3 Regras de negócio

O XSD não valida as regras condicionais. Elas são rejeições do autorizador (1000 a 1051), e a validação interna precisa repeti-las para evitar rejeição:

- `tpNF`, `tpPagAnt`, `indIncorpLote`, `indRIP`, `tpDesfaz`
- W03-10/20 e W04-10/20 (cStat 1038 a 1041)
- UA15a-10 (cStat 1032): `vRecTotal = vRecRecebRET + vRecFinRET`
- cStat 1035, 1036 e 1037

A lista completa está na NT 2026.001 (PDF), que ainda não li.

### 3.4 Segunda validação de eventos

O envelope `eventoNFeABI` usa `xs:any processContents="skip"`, então o XSD não valida o detalhe do evento. É preciso validá-lo numa segunda passada, contra o XSD do evento certo, e conferir se o `tpEvento` corresponde ao nome do elemento. O pacote traz o `validar_eventos.py` para isso (requer Python e lxml). A assinatura XMLDSig precisa ser verificada à parte.
O `validar_eventos.py` veio dentro do zip e não foi executado nem revisado. Leia o código antes de rodar.

## 4. Pontos em aberto

O próprio LEIA-ME deixa estes pontos sem decisão. Vale acompanhar o MOC e as próximas versões:

- `TProt` tem 16 dígitos em `evCancNFeABI/nProt`, enquanto `protNFeABI/nProt` e `retEvento/nProt` usam 15. O tamanho correto do protocolo precisa ser confirmado no MOC.
- `CNO` aceita de 2 a 60 dígitos, mas o CNO da RFB tem 12. Uma versão futura pode restringir.
- `CNPJIncImob` (UA12) continua obrigatório. Uma decisão normativa (arts. 485 e 486) pode mudar isso.
- Até 30/11/2026 o conjunto era Minuta, e uma mudança no ato conjunto normativo pode alterar o leiaute de novo.

## 5. Datas

| Data | Fato |
|---|---|
| 01/09/2026 | Pacote de schemas v1.00 publicado |
| 30/10/2026 | NT 2026.001 publicada |
| 12/11/2026 | Aviso 3022: NTs de outros DFe adiadas de 16/11 para 14/12. A NT 2026.001 da NF-e ABI mantém 14/12/2026 em produção |
| 18/11/2026 | Duas revisões do pacote de schemas (v1.05 e v1.06) |
| 14/12/2026 | Implantação em produção da NT 2026.001 |

## 6. URLs dos web services

A lista de URLs dos web services da NF-e ABI não está publicada.

- As páginas do portal que consulto (Home, Avisos, Notícias, Documentos, Legislação e FAQ) não trazem endereços de autorização, eventos, consulta ou status.
- O MOC Online (`moc.sped.fazenda.pr.gov.br/NFe_ABI/...`) carrega o conteúdo por script. Numa requisição simples, qualquer página dele devolve o mesmo índice, sem os endereços.
- Os endereços devem estar no MOC (PDF) ou sair em aviso futuro. Esses PDFs ainda não foram baixados nem lidos.

Sem os endereços, o ambiente de homologação não pode ser configurado com segurança. Para saber se saiu aviso novo, rode `node dfe-monitor.js check --sem-salvar`.

## 7. Atualizações depois da v1.06 (checagens de dezembro/2026)

### 7.1 Pacote de schemas v1.07

- Arquivo: `PL_NFeABI_1.00_v1.07.zip` (37.238 bytes). O pacote v1.06 saiu do portal. Local: `schemas/PL_NFeABI_1.00_v1.07/`.
- Download: https://dfe-portal.svrs.rs.gov.br/NFABI/DownloadArquivoEstatico/?sistema=NFABI&tipoArquivo=2&nomeArquivo=PL_NFeABI_1.00_v1.07.zip
- A única diferença em relação à v1.06 está em `eventoNFeABITiposBasico_v1.00.xsd`, no tipo `TProcEvento` (evento processado, `procEventoNFeABI`): o filho que guarda o evento original passou de `<eventoNFeABI>` para `<evento>`. O tipo (`TEvento`) e o outro filho (`retEventoNFeABI`) continuam iguais.
- Os outros 20 arquivos e o `LEIA-ME.txt` são idênticos aos da v1.06, então a mudança não está documentada, e o portal não diz o motivo.
- Quem monta ou lê o XML do evento processado precisa trocar a tag filha para `evento`. O envelope de envio continua `eventoNFeABI`.

### 7.2 Tabelas da Reforma Tributária (documentos novos)

São documentos do sistema DFe, compartilhados com os demais DFe, e aparecem na página de documentos da NF-e ABI. Não abri nenhum deles: o que sei vem da lista do portal.

| Documento | Situação | Download |
|---|---|---|
| Tabela de Alíquotas da CBS, com o Informe Técnico 2026.002 v2.00 | novo | https://dfe-portal.svrs.rs.gov.br/DFE/DownloadArquivoEstatico/?sistema=DFE&tipoArquivo=12&nomeArquivo=IT%202026.002%20v.2.00%20-%20Aliquotas%20da%20CBS.xlsx |
| Tabela de Redutor de Compras Governamentais para CBS, com o IT 2026.005 v1.00 | novo | https://dfe-portal.svrs.rs.gov.br/DFE/DownloadArquivoEstatico/?sistema=DFE&tipoArquivo=12&nomeArquivo=IT%202026.005%20v.1.00%20-%20Redutor%20de%20Compras%20Governamentais%20para%20CBS.xlsx |
| Tabela de Classificação Tributária (`cClassTrib`) v1.80, com o PDF do IT 2025.002 v1.80 | substitui a v1.71 | https://dfe-portal.svrs.rs.gov.br/DFE/DownloadArquivoEstatico/?sistema=DFE&tipoArquivo=12&nomeArquivo=IT%202025.002%20v.1.80%20-%20cClassTrib.xlsx |

Para implementar: trocar a tabela de `cClassTrib` pela v1.80 e validar com a tabela de alíquotas da CBS v2.00. O que mudou dentro dos arquivos ainda é desconhecido.

### 7.3 Avisos

- 04/12/2026: NT 2026.004 v1.02 e NT 2026.005 (Simples Nacional) v1.01 implantadas em homologação para CT-e, BP-e, NF3e, NFCom, NFAg e NFGas. O aviso não cita a NF-e ABI. A produção segue em 14/12.
- 09/11/2026: a homologação da SVRS aceita alíquotas de 2026 e simulações das regras de 2027 nos DFe que não são NF-e.

### 7.4 Documentos que não mudaram

MOC Visão Geral v1.00a, Anexo I v1.00a, NT 2026.001 (PDF), Informe Técnico NFe ABI 2026.003, Tabela de Códigos v1.01 e a legislação (LC 214/2025, LC 227/2026, Ato Conjunto RFB/CGIBS nº 1/2025 e Ato Técnico Conjunto nº 8 de 29/09/2026). Li só o título e o tamanho de cada um.
