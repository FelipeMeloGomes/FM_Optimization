# Projeto

FM-Optimize — toolkit de otimização Windows.

- **Stack:** Electron + TypeScript, React 19, Tailwind CSS 4, electron-vite
- **Linter/Formatter:** Biome (`bun run lint`, `bun run lint:fix`, `bun run format`)
- **Testes:** Vitest (`bun run test`)
- **Package manager:** bun
- **Dados do usuário:** `%APPDATA%\fm-optimize\`
- **`.env.local` na raiz contém `GITHUB_TOKEN` — NUNCA commitar (já está no `.gitignore`)**
  - Token fine-grained (`github_pat_...`) ou classic PAT (`ghp_...`) — ambos funcionam via `Authorization: Bearer`

# Build

| Comando                           | O que gera                                                   |
| --------------------------------- | ------------------------------------------------------------ |
| `bun run dev`                     | Dev server com hot reload                                    |
| `bun run build`                   | Compila TS → `out/`                                          |
| `npx electron-builder --win`      | Instalável + `latest.yml`                                    |
| `npx electron-builder --win nsis` | Só o instalável (`dist/fm-optimize-setup.exe` + `.blockmap`) |

# Quality

Antes de qualquer commit, rodar na raiz do repo:

```powershell
bun run lint && bun run typecheck && bun run test
```

Se houver erros, corrigir antes de commitar.

A suíte do Vitest cobre `electron/main/**/*.test.ts` **e** `src/**/*.test.ts` (main process + renderer). Vale ler o que foi realmente coberto: um teste com catálogo transcrito à mão prova a aritmética, não a fiação com o `scripts.json` real.

## Testes e regressão

- **Sempre que criar algo novo** (função, componente, hook, contexto, lib ou página), adicione um teste que cobre o comportamento real do código, não uma reimplementação dele. Não existe código novo sem teste.
- **Sempre que corrigir um bug**, adicione um teste de regressão que falhe sem a correção e passe com ela (ciclo vermelho-verde). Antes de considerar o bug corrigido, rode o teste, reverta a correção, confirme que ele falha, e restaure a correção.
- Prefira testar o comportamento visível ao usuário/consome: texto renderizado, chamadas de API com os argumentos certos, estados de carregamento/erro/vazio, filtros e contadores. Evite asserções em mocks ou em estruturas internas.
- Mantenha o gate verde antes de commitar: `bun run lint && bun run typecheck && bun run test`.

## Tema e UI

- **Sempre que criar uma página ou componente**, seguir o tema da aplicação: usar os tokens do tema (`bg-primary`, `text-primary`, `bg-background`, `border-border`, `text-muted-foreground`, `bg-success` etc.) e reutilizar os componentes e variantes já existentes em `src/components/ui` e `src/components`.
- Não usar cores fixas (`#hex`, `white`, `black`, `gray-*` avulsos) nem estilos que fujam da paleta escura/ciano. Para estados e destaques, usar as variantes já definidas pelo componente — por exemplo, `status="accent"` nos cards de hardware, em vez de deixar o ícone no padrão cinza.
- Todo componente ou página novo deve ter teste que verifique o uso do tema (classes de cor, variantes e estados), além do teste do comportamento funcional.

# Commit

- Verificar se `README.md` foi atualizado com as últimas mudanças.
- Trabalhar sempre a partir da raiz do repositório.
- Manter as branches `main` e `beta` sempre sincronizadas (mesmo commit nos dois remotes). Ao commitar/pushar em uma, aplicar/mergear na outra e fazer push para que `main` e `beta` (local e origin) fiquem no mesmo HEAD.

# Release (GitHub)

## Regras rígidas

- NUNCA rode `electron-builder` antes de `npm version`
- NUNCA faça commit sem antes rodar `bun run typecheck`
- NUNCA crie release com working tree sujo
- NUNCA esqueça de verificar que `dist/latest.yml` contém a versão correta após o build
- NUNCA commite `.env.local`

## Rollback

Se o script falhar após `npm version` (bump + commit + tag local) mas antes do push:

```powershell
git tag -d vX.Y.Z
git reset --hard HEAD~1
```

Substituir `vX.Y.Z` pela tag que foi criada. Depois corrigir o problema e tentar novamente.

## Corpo da release

O body deve conter apenas mudanças relevantes para o usuário final, em português.
Agrupar em seções: **Novidades**, **Melhorias**, **Correções**.
Commits técnicos (chore, bump, docs, refactor) ficam em uma seção "Técnico" no final ou são omitidos.
**Se um campo estiver vazio, a seção não entra no corpo** — nada de cabeçalho órfão nem traço solto. O `scripts/release.ps1` aplica essa regra com `Build-ReleaseBody`.

Template:

```markdown
## vX.Y.Z - dd/MM/yyyy

### Novidades

-

### Melhorias

-

### Correções

-
```

## Ordem das operações

1. `npm version <tipo>` — bump no `package.json`, commit + tag local
2. `bun run build` — compila TypeScript
3. `npx electron-builder --win` — gera builds + `latest.yml`
4. Verificar que `dist/latest.yml` contém a versão correta
5. Perguntar/preencher corpo da release
6. `git push --follow-tags`
7. Criar release no GitHub + upload dos assets

**Por que a ordem importa:** o `electron-builder` grava a versão do `package.json` no `latest.yml`. Se o build rodar antes do `npm version`, o `latest.yml` terá a versão antiga e o `electron-updater` não oferecerá a atualização.

## Pré-requisitos

- [ ] `.env.local` na raiz com `GITHUB_TOKEN` (fine-grained `github_pat_...` ou classic `ghp_...`)
- [ ] `README.md` revisado e atualizado (se houver mudanças visuais/funcionais)
- [ ] Working directory é a raiz do repositório
- [ ] Working tree limpo (sem arquivos não commitados)

## Script

```powershell
.\scripts\release.ps1
```

O script faz tudo: pede o bump, builda, valida assets, pergunta o corpo da release, faz push e cria a release no GitHub.
