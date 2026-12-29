#!/usr/bin/env bash
set -u
git config user.name "Fabrica WF"; git config user.email "robo@editoradigital.invalid"
git add projeto/loja
git diff --cached --quiet || git commit -q -m "$1"
for k in 1 2 3 4 5 6; do
  git fetch -q origin main && { git rebase -q origin/main || git rebase --abort; }
  git push -q origin HEAD:main && exit 0
  sleep $(( k * 5 ))
done
echo "nao consegui enviar as imagens"; exit 1
