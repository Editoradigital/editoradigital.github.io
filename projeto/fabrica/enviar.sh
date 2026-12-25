#!/usr/bin/env bash
# Grava as imagens novas no site. Se outra atualizacao entrou no meio, junta e tenta de novo; so termina bem se o envio deu certo.
set -u
git config user.name "Fabrica WF"; git config user.email "noreply@anthropic.com"
git add projeto/loja
git diff --cached --quiet || git commit -q -m "$1"
for k in 1 2 3 4 5 6; do
  git fetch -q origin main && { git rebase -q origin/main || git rebase --abort; }
  git push -q origin HEAD:main && exit 0
  sleep $(( k * 5 ))
done
echo "nao consegui enviar as imagens"; exit 1
