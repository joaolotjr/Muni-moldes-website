#!/usr/bin/env bash
# Mantém a API e o site de desenvolvimento sempre no ar, como serviços do
# systemd do usuário. Voltam sozinhos se caírem e quando a máquina reinicia.
#
# Uso: deploy/dev/servicos.sh instalar | remover | status | logs [api|site] | reiniciar [api|site]
#
# O site recarrega sozinho a cada mudança. A API roda compilada, para poupar
# memória: depois de mudar o código dela, "reiniciar api" compila e sobe de novo.
#
# Para rodarem sem ninguém logado, o usuário precisa de "linger" (uma vez só):
#   sudo loginctl enable-linger "$USER"
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
UNITS=(muni-api muni-site)
DEST="$HOME/.config/systemd/user"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"

case "${1:-}" in
  instalar)
    mkdir -p "$DEST"
    for unit in "${UNITS[@]}"; do
      sed "s|@REPO@|$REPO|g" "$REPO/deploy/dev/systemd/$unit.service" > "$DEST/$unit.service"
    done
    systemctl --user daemon-reload
    systemctl --user enable "${UNITS[@]/%/.service}"
    # restart, e não só start: aplica a versão nova do serviço se ele já estava rodando.
    systemctl --user restart "${UNITS[@]/%/.service}"
    if [[ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null)" != "yes" ]]; then
      echo "Atenção: sem linger, os serviços param quando você sai. Rode: sudo loginctl enable-linger $USER"
    fi
    systemctl --user --no-pager status "${UNITS[@]/%/.service}" | grep -E '●|Active:'
    ;;
  remover)
    systemctl --user disable --now "${UNITS[@]/%/.service}" || true
    for unit in "${UNITS[@]}"; do rm -f "$DEST/$unit.service"; done
    systemctl --user daemon-reload
    echo "Serviços removidos."
    ;;
  reiniciar)
    if [[ -n "${2:-}" ]]; then systemctl --user restart "muni-$2.service"; else systemctl --user restart "${UNITS[@]/%/.service}"; fi
    systemctl --user --no-pager status "${UNITS[@]/%/.service}" | grep -E '●|Active:'
    ;;
  status)
    systemctl --user --no-pager status "${UNITS[@]/%/.service}" | grep -E '●|Active:'
    ;;
  logs)
    # Filtra pelo serviço do usuário: funciona mesmo quando o diário não guarda
    # um arquivo por usuário (caso do Raspberry Pi OS).
    journalctl "_SYSTEMD_USER_UNIT=muni-${2:-api}.service" -n 80 -f
    ;;
  *)
    sed -n '2,14p' "$0"
    exit 1
    ;;
esac
