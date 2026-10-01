#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 22.04/24.04 VPS. Run as root:
#   bash deploy/setup-vps.sh
set -euo pipefail

echo "==> Updating packages"
apt-get update -y && apt-get upgrade -y
apt-get install -y curl git ufw ca-certificates openssl

echo "==> Installing Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

echo "==> Adding 2GB swap (lets the Next.js/Medusa build run on a 1-2GB VPS)"
if ! swapon --show | grep -q '/swapfile'; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl vm.swappiness=10 && echo 'vm.swappiness=10' >> /etc/sysctl.conf
fi

echo "==> Firewall: allow SSH, HTTP, HTTPS only"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> Done. Next: cp .env.example .env, edit it, then run: bash deploy/deploy.sh"
