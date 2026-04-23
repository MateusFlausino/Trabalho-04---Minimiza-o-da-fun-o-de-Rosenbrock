# Trabalho 04 - Minimizacao da funcao de Rosenbrock

Aplicacao didatica para demonstrar a minimizacao da funcao de Rosenbrock com
duas variaveis usando um algoritmo genetico com representacao binaria.

A funcao objetivo utilizada e:

```text
f(x, y) = (1 - x)^2 + 100 * (y - x^2)^2
```

O minimo global conhecido esta em `x = 1`, `y = 1`, com `f(x, y) = 0`.

## Objetivo

O trabalho mostra como uma populacao de individuos evolui ao longo das
geracoes para encontrar valores de `x` e `y` que minimizam a funcao de
Rosenbrock. Cada individuo possui um genoma binario, que e decodificado para
valores reais dentro dos intervalos configurados na interface.

## Funcionalidades

- Visualizacao da superficie da funcao de Rosenbrock em tempo real.
- Populacao representada por individuos sobre o dominio continuo.
- Selecao por torneio ou roleta.
- Crossover de um ponto.
- Mutacao bit a bit.
- Elitismo opcional para preservar os melhores individuos.
- Controles para populacao, taxa de crossover, taxa de mutacao, limites de `x`
  e `y`, quantidade de bits e numero de geracoes.
- Indicadores de melhor resultado, media da populacao, diversidade e melhor
  solucao global encontrada.
- Execucao passo a passo ou automatica.

## Tecnologias

- HTML, CSS e JavaScript moderno.
- Canvas 2D para renderizacao da simulacao.
- Node.js para servidor local estatico.
- Electron para execucao como aplicativo desktop.

## Como executar

Instale as dependencias:

```bash
npm install
```

Execute no navegador:

```bash
npm start
```

Depois acesse o endereco mostrado no terminal, normalmente:

```text
http://127.0.0.1:4173
```

Execute como aplicativo desktop:

```bash
npm run desktop
```

## Verificacao

O projeto inclui uma verificacao deterministica que executa varias rodadas do
algoritmo genetico e valida se a busca continua convergindo para o minimo
conhecido.

```bash
npm run verify
```

## Gerar executavel

Para gerar uma versao portable para Windows:

```bash
npm run dist
```

Os arquivos gerados ficam na pasta `dist/`, que nao e versionada no Git por ser
um artefato de build.

## Estrutura do projeto

```text
.
├── electron/        # Inicializacao da janela desktop com Electron
├── img/             # Imagens e arquivos usados pelo trabalho
├── src/
│   ├── app.js       # Interface, controles e renderizacao
│   └── ga-core.js   # Algoritmo genetico e funcao de Rosenbrock
├── index.html       # Estrutura da interface
├── server.js        # Servidor estatico local
├── styles.css       # Estilos da aplicacao
└── verify.js        # Verificacao automatica de convergencia
```

## Parametros padrao

- Bits por variavel: `12`
- Dominio de `x`: `[-2, 2]`
- Dominio de `y`: `[-1, 3]`
- Tamanho da populacao: `80`
- Taxa de crossover: `0.75`
- Taxa de mutacao: `0.06`
- Geracoes maximas: `140`
- Metodo de selecao: `torneio`
- Elitismo: ativado

## Autor

Mateus Flausino
