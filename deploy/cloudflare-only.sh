#!/usr/bin/env bash
# Lets only Cloudflare (and the server itself) reach the shop's ports 80 and 443, so nobody can skip Cloudflare by calling the
# server's IP directly. That matters for two things in the code: the rate limits trust the `cf-connecting-ip` header, which anyone
# could forge when talking to the origin directly (see lib/rate-limit.ts), and Cloudflare's own protection and caching are bypassed.
#
# Docker publishes ports straight into the firewall's FORWARD path, so `ufw allow/deny` does NOT cover them. The rules go in the
# DOCKER-USER chain, which Docker leaves alone. SSH (22) and the Dokploy panel (3000) are not touched.
#
#   bash deploy/cloudflare-only.sh status     what is set now (changes nothing)
#   bash deploy/cloudflare-only.sh apply      prints the rules; with --yes it applies them
#   bash deploy/cloudflare-only.sh remove     takes them away again (back to open)
#
# BEFORE `apply`: every shop domain must go through Cloudflare ("proxied", the orange cloud in DNS). A domain on grey cloud (DNS
# only) would stop working. Check:   dig +short keencares.com api.keencares.com staging.keencares.com api-staging.keencares.com
# Each should print Cloudflare addresses (104.x, 172.64-71.x, 188.114.x ...), not 169.58.227.117. Run as root.
#
# Not persistent across a reboot (the chain is rebuilt by Docker). To keep it: run `apply --yes` again from a systemd unit or
# cron @reboot after Docker starts, or install iptables-persistent. Cloudflare's ranges rarely change; run `apply --yes` again
# now and then (it refreshes the list). Untested on the live server: try it in a quiet moment, with `remove` ready.
set -uo pipefail

CHAIN=KC-CLOUDFLARE
SET=kc_cloudflare_v4
cmd="${1:-status}"; shift || true
YES=0; [ "${1:-}" = "--yes" ] && YES=1

[ "$(id -u)" = 0 ] || { echo "Run as root."; exit 1; }
command -v iptables >/dev/null || { echo "iptables is not installed."; exit 1; }

have_set() { ipset list "$SET" >/dev/null 2>&1; }
have_chain() { iptables -n -L "$CHAIN" >/dev/null 2>&1; }
hook() { iptables -C DOCKER-USER -j "$CHAIN" 2>/dev/null; }

case "$cmd" in
  status)
    if have_chain && hook; then echo "ON: ports 80/443 accept Cloudflare and local traffic only."; iptables -n -v -L "$CHAIN" | head -20
    else echo "OFF: nothing is restricted."; fi
    ;;

  apply)
    command -v ipset >/dev/null || { echo "ipset is not installed: apt-get install -y ipset"; exit 1; }
    ranges=$(curl -fsS -m 20 https://www.cloudflare.com/ips-v4) || { echo "Could not download Cloudflare's address list. Nothing changed."; exit 1; }
    n=$(printf '%s\n' "$ranges" | grep -cE '^[0-9.]+/[0-9]+$')
    [ "$n" -ge 10 ] || { echo "The list looks wrong ($n ranges). Nothing changed."; exit 1; }
    echo "Cloudflare IPv4 ranges: $n"
    echo "Rules to apply (DOCKER-USER, ports 80 and 443 as the visitor called them):"
    echo "  accept: Cloudflare ranges, 127.0.0.0/8, and Docker's own 172.16.0.0/12 (containers talking to each other via the host)"
    echo "  drop:   everything else"
    if [ "$YES" != 1 ]; then echo; echo "Dry run. Run again with --yes to apply."; exit 0; fi

    ipset create "$SET" hash:net -exist
    ipset flush "$SET"
    for r in $ranges; do ipset add "$SET" "$r" -exist; done

    iptables -N "$CHAIN" 2>/dev/null || iptables -F "$CHAIN"
    # --ctorigdstport: the port the visitor asked for, before Docker rewrote it to the container's port
    for port in 80 443; do
      iptables -A "$CHAIN" -p tcp -m conntrack --ctorigdstport "$port" -m set --match-set "$SET" src -j RETURN
      iptables -A "$CHAIN" -p tcp -m conntrack --ctorigdstport "$port" -s 127.0.0.0/8 -j RETURN
      iptables -A "$CHAIN" -p tcp -m conntrack --ctorigdstport "$port" -s 172.16.0.0/12 -j RETURN
      iptables -A "$CHAIN" -p tcp -m conntrack --ctorigdstport "$port" -j DROP
    done
    iptables -A "$CHAIN" -j RETURN
    hook || iptables -I DOCKER-USER 1 -j "$CHAIN"
    echo "Applied. Check the shop from outside (it should load), then: curl -k --resolve keencares.com:443:169.58.227.117 https://keencares.com/ -m 8"
    echo "from a computer NOT on Cloudflare: that direct call should now time out. If anything is wrong: bash $0 remove"
    ;;

  remove)
    hook && iptables -D DOCKER-USER -j "$CHAIN"
    if have_chain; then iptables -F "$CHAIN"; iptables -X "$CHAIN"; fi
    if have_set; then ipset destroy "$SET"; fi
    echo "Removed: ports 80/443 are open to everyone again."
    ;;

  *) echo "usage: $0 status|apply [--yes]|remove"; exit 2 ;;
esac
